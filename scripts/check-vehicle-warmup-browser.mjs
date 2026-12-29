// First-appearance hitches of road vehicles and the city's draw-call cost, on the real renderer.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
// Cache-only probes appear in Playwright's request events even on a miss.
// Count GLBs that actually reach the server.
const downloads = [];
const server = await createServer({
  configFile: false,
  root: root + "/tests/fixtures/vehicle-warmup",
  publicDir: root + "/public",
  cacheDir: "/tmp/tokocung-vehicle-warmup-vite-cache",
  plugins: [
    react(),
    {
      name: "vehicle-downloads",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (/^\/assets\/vehicles\/.*\.glb(\?|$)/.test(req.url)) {
            downloads.push(req.url);
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
          next();
        });
      },
    },
  ],
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  resolve: {
    alias: [
      { find: "@tanstack/react-start", replacement: root + "/tests/fixtures/hud/server-fn.ts" },
      { find: "@/services/world/client", replacement: root + "/tests/fixtures/hud/client.ts" },
      { find: "@/game/core/api.functions", replacement: root + "/tests/fixtures/hud/core-api.ts" },
      {
        find: "@/game/world/city-banner.functions",
        replacement: root + "/tests/fixtures/city-refresh/banner-functions.ts",
      },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null, fs: { allow: [root] } },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
const errors = [];
const devices = { desktop: [1280, 720], mobile: [844, 390] };
let profile;
async function open(device, query = "") {
  const [width, height] = devices[device];
  const options = {
    viewport: { width, height },
    hasTouch: device === "mobile",
    isMobile: device === "mobile",
  };
  // Incognito's memory cache can evict GLBs before the whole fleet has loaded.
  if (query.startsWith("?warm"))
    profile = await chromium.launchPersistentContext("", {
      ...options,
      channel: "chrome",
      args: ["--use-angle=metal"],
    });
  const page = profile ? await profile.newPage() : await browser.newPage(options);
  page.on("pageerror", (e) => errors.push(e.message));
  if (query === "?city")
    await page.route("**/cdn.jsdelivr.net/**/unicode-font-resolver@*/**", (route) => {
      errors.push("City signs requested an external font: " + route.request().url());
      return route.abort();
    });
  // Let a check skip the minute a phone waits before it unloads a vehicle.
  await page.addInitScript(() => {
    const { setTimeout } = window;
    window.setTimeout = (fn, ms, ...args) =>
      setTimeout(fn, window.fastUnload && ms === 60_000 ? 500 : ms, ...args);
  });
  await page.goto(url + query);
  await page.waitForFunction(() => window.warmupQA?.frames > 60, null, { timeout: 120000 });
  return page;
}
const gpuResources = (page) =>
  page.evaluate(() => {
    const { programs, memory } = window.warmupQA.gl.info;
    return { programs: programs.length, textures: memory.textures, geometries: memory.geometries };
  });
const stats = (page) =>
  page.evaluate(() => {
    const g = window.warmupQA.gaps.toSorted((a, b) => a - b);
    const { calls, triangles } = window.warmupQA;
    return {
      calls,
      triangles,
      medianMs: +g[g.length >> 1]?.toFixed(1),
      p95Ms: +g[Math.floor(g.length * 0.95)]?.toFixed(1),
      worstMs: +g.at(-1)?.toFixed(0),
    };
  });
async function checkTablet() {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    userAgent: "Mozilla/5.0 (iPad; CPU OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "deviceMemory", { value: 8 });
    Object.defineProperty(navigator, "hardwareConcurrency", { value: 8 });
  });
  await page.goto(url + "?warm&city&worldTime=10:00");
  await page.waitForFunction(() => window.warmupQA?.frames > 30);
  await page.evaluate(() => window.warmupQA.warm.setState({ cached: true }));
  await page.waitForFunction(() => window.warmupQA.frames > 90);
  assert.deepEqual(
    await page.evaluate(() => {
      const qa = window.warmupQA;
      return [qa.canEnter(), qa.warm.getState().done];
    }),
    [true, 0],
    "cached tablets can enter before vehicle shaders are prepared under city lights",
  );
  await page.evaluate(() => {
    const qa = window.warmupQA;
    qa.view([-39, 3.2, 13.4], [-30, 0.9, 15.2]);
    qa.warm.setState({ scene: true });
  });
  await page.waitForFunction(() => window.warmupQA.ready());
  await page.waitForFunction(() => {
    const qa = window.warmupQA;
    return qa.frames > 120 && !qa.warm.getState().pending.length;
  });
  await page.evaluate(() => {
    const qa = window.warmupQA;
    const compile = qa.gl.compile.bind(qa.gl);
    const context = qa.gl.getContext();
    const upload = context.texSubImage2D.bind(context);
    qa.uploads = {};
    context.texSubImage2D = (...args) => {
      const image = args.at(-1);
      if (image instanceof HTMLImageElement || image instanceof ImageBitmap)
        qa.uploads[qa.frames] = (qa.uploads[qa.frames] || 0) + 1;
      return upload(...args);
    };
    qa.batches = {};
    qa.gl.compile = (...args) => {
      const materials = compile(...args);
      qa.batches[qa.frames] = (qa.batches[qa.frames] || 0) + materials.size;
      return materials;
    };
    qa.gaps.length = 0;
    qa.mobility.setState({
      vehicles: [
        {
          id: "tablet",
          model: "sport",
          mine: true,
          personal: true,
          color: "#d7604b",
          pose: { x: -32, y: 0, z: 15.2, yaw: Math.PI / 2, speed: 0 },
          revision: 1,
          occupants: [],
        },
      ],
    });
  });
  await page.waitForFunction(() =>
    window.warmupQA.scene.getObjectByName("ride-visual-tablet")?.getObjectByName("gt-body-paint"),
  );
  const carStats = () =>
    page.evaluate(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const qa = window.warmupQA;
      const car = qa.scene.getObjectByName("ride-visual-tablet");
      let meshes = 0,
        casters = 0;
      car.traverseVisible((part) => {
        if (!part.isMesh) return;
        meshes++;
        if (part.castShadow) casters++;
      });
      return { meshes, casters, paint: car.getObjectByName("gt-body-paint").castShadow };
    });
  const auto = await carStats();
  const batches = await page.evaluate(() => Object.values(window.warmupQA.batches));
  const uploads = await page.evaluate(() => Object.values(window.warmupQA.uploads));
  console.log("Tablet city spawn", auto, await stats(page), "peak uploads", Math.max(...uploads));
  assert(uploads.length > 1 && Math.max(...uploads) <= 2, "limit new vehicle textures per frame");
  assert(auto.paint && auto.casters < auto.meshes / 2, "only the car silhouette casts shadows");
  assert(batches.length > 1 && Math.max(...batches) <= 4, "limit materials per frame");
  await page.evaluate(() => window.warmupQA.settings.setState({ graphics: "HIGH" }));
  const high = await carStats();
  assert.equal(auto.meshes, high.meshes);
  assert(high.casters > auto.casters);
  await page.evaluate(() => window.warmupQA.settings.setState({ graphics: "AUTO" }));
  assert.deepEqual(await carStats(), auto);
  // The road model must be ready even if the player never opens the 3D preview.
  for (const [model, file] of [
    ["cung-rx7", "mazda-rx7-lite.glb"],
    ["cung-eclipse", "ducati-v4r-lite.glb"],
    ["cung-raptor", "ford-f150-raptor.glb"],
  ]) {
    await page.evaluate((model) => window.warmupQA.preview(model), model);
    await page.getByRole("button", { name: "Lihat 3D" }).waitFor();
    assert.equal(await page.locator(".garasi-preview canvas").count(), 0);
    await page.waitForFunction((file) => {
      const { pending, deferred } = window.warmupQA.warm.getState();
      return ![...pending, ...deferred].some((a) => a.url.includes(file));
    }, file);
    await page.evaluate((model) => {
      const qa = window.warmupQA;
      qa.closePreview();
      qa.uploads = {};
      qa.gaps.length = 0;
      const [car] = qa.mobility.getState().vehicles;
      qa.mobility.setState({ vehicles: [{ ...car, id: model, model }] });
    }, model);
    await page.waitForFunction((model) => {
      const qa = window.warmupQA;
      const ride = qa.scene.getObjectByName("ride-visual-" + model);
      return qa.gaps.length >= 30 && ride?.getObjectByName("VehicleHeadlights");
    }, model);
    assert.deepEqual(await page.evaluate(() => window.warmupQA.uploads), {});
    console.log("Tablet summon from garage", model, await stats(page));
  }
  assert.equal(
    await page.evaluate(
      () =>
        window.warmupQA.scene
          .getObjectByName("ride-visual-cung-raptor")
          ?.getObjectByName("gt-body-trim")?.castShadow,
    ),
    false,
  );
  await page.evaluate(() => window.warmupQA.preview("cung-raptor"));
  await page.getByRole("button", { name: "Lihat 3D" }).click();
  await page.locator(".garasi-preview [data-showroom-preview]").waitFor();
  await page.evaluate(() => window.warmupQA.closePreview());
  await page.evaluate(() => {
    const { mobility } = window.warmupQA;
    const [car] = mobility.getState().vehicles;
    const tuning = {
      rim: "n40-ck11",
      brakeKit: "brembo",
      rimColor: "stock",
      caliperColor: "stock",
      height: 0,
    };
    mobility.setState({ vehicles: [{ ...car, tuning }] });
  });
  await page.waitForFunction(() =>
    window.warmupQA.scene
      .getObjectByName("ride-visual-cung-raptor")
      ?.getObjectByName("gt-wheel-batch"),
  );
  const boarding = await page.evaluate(async () => {
    const { scene, mobility } = window.warmupQA;
    const part = (name) => scene.getObjectByName("ride-visual-cung-raptor").getObjectByName(name);
    const wheel = part("gt-wheel-batch");
    const [car] = mobility.getState().vehicles;
    const update = async (occupants) => {
      mobility.setState({ vehicles: [structuredClone({ ...car, occupants })] });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return Math.abs(part("gt-door-0").rotation.y);
    };
    const transition = {
      phase: "entering",
      startedAt: Date.now() - 5000,
      durationMs: 10000,
      from: [-32, 0, 14],
      to: [-32, 0, 15],
    };
    const open = await update([{ seat: 0, connectionId: "qa", status: "active", transition }]);
    const closed = await update([]);
    return { open, closed, sameWheels: part("gt-wheel-batch") === wheel };
  });
  assert(boarding.open > 0.5 && boarding.closed === 0, "doors follow the latest seat transition");
  assert(boarding.sameWheels, "occupant updates must keep the existing wheel instances");
  // Moving past the market and park should only reveal the already prepared districts.
  for (const [x, visible] of [
    [-32, false],
    [60, true],
    [-32, false],
  ]) {
    await page.evaluate((x) => window.warmupQA.view([x - 7, 3, 15], [x, 1, 15]), x);
    await page.waitForFunction(
      (visible) =>
        ["market", "park"].every(
          (id) => window.warmupQA.scene.getObjectByName("district-" + id)?.visible === visible,
        ),
      visible,
    );
  }
  await page.close();
}

try {
  await checkTablet();
  await (await open("desktop", "?city")).close(); // Prebundle first so Vite never reloads mid-run.
  for (const device of Object.keys(devices)) {
    downloads.length = 0;
    // A fast lobby can already have the entire phone entry list cached before the scene mounts.
    let page = await open(
      device,
      process.env.COLD ? "?worldTime=22:00" : "?warm&skipLobby&worldTime=22:00&weather=rain",
    );
    const started = Date.now();
    if (!process.env.COLD) {
      const coldEntry = await page.evaluate(() => {
        const qa = window.warmupQA;
        qa.warm.setState({ scene: true });
        return qa.canEnter();
      });
      assert.equal(coldEntry, false, "a cold entry must wait for vehicles");
      await page.waitForFunction(() => window.warmupQA.canEnter(), null, { timeout: 60000 });
      const early = await page.evaluate(() => {
        window.warmupQA.gaps.length = 0;
        return window.warmupQA.warm.getState().done;
      });
      assert(early < 10, `a first visit waited for ${early} vehicles`);
      await page.waitForFunction(() => window.warmupQA.ready(), null, { timeout: 60000 });
      if (device === "desktop")
        console.log(device, "first visit background ms", (await stats(page)).worstMs);
      assert.equal(await page.evaluate(() => window.warmupQA.warm.getState().stalled), false);
      const urls = await page.evaluate(() => window.warmupQA.urls);
      assert.equal(await page.evaluate(() => window.warmupQA.warm.getState().done), urls.length);
      assert.deepEqual(downloads.toSorted(), urls.toSorted());
      console.log(device, urls.length, "GLBs warm in ms", Date.now() - started);
      downloads.length = 0;
    }
    console.log(
      device,
      "renderer",
      await page.evaluate(() => {
        const gl = window.warmupQA.gl.getContext();
        return gl.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        );
      }),
    );
    await page.waitForTimeout(1500);
    const rows = [];
    for (const kind of [
      "city-car",
      "family-mpv",
      "baja-ev",
      "angkot",
      "truck",
      "sport",
      "cung-rx7",
      "cung-eclipse",
    ]) {
      const before =
        !process.env.COLD && (kind === "city-car" || (kind === "sport" && device === "desktop"))
          ? await gpuResources(page)
          : null;
      const slow =
        !process.env.COLD && device === "mobile" && kind === "sport"
          ? await page.context().newCDPSession(page)
          : null;
      if (slow) {
        await slow.send("Network.enable");
        await slow.send("Network.emulateNetworkConditions", {
          offline: false,
          latency: 100,
          downloadThroughput: 500000,
          uploadThroughput: 125000,
        });
        await slow.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      }
      await page.evaluate((k) => {
        window.warmupQA.gaps.length = 0;
        window.warmupQA.spawn(k);
      }, kind);
      if (slow) {
        // Verify a visible temporary body and continuous updates through the first download.
        await page.waitForFunction(() => {
          const qa = window.warmupQA;
          const car = qa.scene.getObjectByName("vehicle-sport");
          return (
            qa.warm.getState().pending.length && car?.getObjectByProperty("isInstancedMesh", true)
          );
        });
        const start = await page.evaluate(() => window.warmupQA.frames);
        await page.waitForFunction(() =>
          window.warmupQA.scene.getObjectByName("vehicle-sport")?.getObjectByName("r34-kit-hood"),
        );
        assert((await page.evaluate(() => window.warmupQA.frames)) > start + 30);
        await slow.detach();
      }
      await page.waitForTimeout(3000);
      rows.push({ kind, ...(await stats(page)) });
      if (before) {
        const rendered = await page.evaluate((k) => {
          const car = window.warmupQA.scene.getObjectByName("vehicle-" + k);
          return (
            car?.getObjectByName("TwinRoadBeams")?.visible &&
            (k !== "sport" || !!car.getObjectByName("r34-kit-hood"))
          );
        }, kind);
        assert(rendered, `${kind}: missing headlights or V-Spec hood`);
        assert.deepEqual(await gpuResources(page), before, `${kind}: new GPU resources at spawn`);
      }
      await page.evaluate(() => window.warmupQA.spawn(null));
      await page.waitForTimeout(400);
    }
    console.table(rows);
    if (!process.env.COLD) {
      for (const { kind, worstMs } of rows) assert(worstMs < 150, `${kind}: ${worstMs} ms hitch`);
      if (device === "mobile") {
        const initial = await page.evaluate(() => window.warmupQA.urls);
        assert(
          downloads.length > 0 && downloads.every((url) => !initial.includes(url)),
          "only additional cars and fitted parts should download when summoned",
        );
        downloads.length = 0;
      }
      // Reload the page to drop JS and GPU caches while retaining the GLB files.
      await page.goto(url + "?warm&worldTime=22:00&again");
      await page.waitForFunction(() => {
        const qa = window.warmupQA;
        return qa?.frames >= 10 && qa.warm.getState().cached !== null;
      });
      const entry = await page.evaluate(() => {
        const qa = window.warmupQA;
        qa.warm.setState({ scene: true });
        qa.gaps.length = 0;
        qa.spawn("sport");
        return { canEnter: qa.canEnter(), done: qa.warm.getState().done };
      });
      assert(entry.canEnter && entry.done < 10, "a cached entry waited for the GPU");
      await page.waitForFunction(() =>
        window.warmupQA.scene.getObjectByName("vehicle-sport")?.getObjectByName("r34-kit-hood"),
      );
      const complete = await page.evaluate(() => window.warmupQA.warm.getState().done);
      assert(complete <= entry.done + 5, "summoned GT-R and wheels were not prioritized");
      const spawn = await stats(page);
      await page.waitForFunction(() => window.warmupQA.ready());
      const background = await stats(page);
      console.log(
        device,
        "cache hit",
        entry,
        "spawn ms",
        spawn.worstMs,
        "background ms",
        background.worstMs,
      );
      assert(background.worstMs < 100, `background hitch: ${background.worstMs} ms`);
      assert.equal(await page.evaluate(() => window.warmupQA.gl.getContext().getError()), 0);
      assert.deepEqual(downloads, [], "cached entry must not transfer GLBs");
      // Switch channels while the previous canvas still has shaders in flight.
      for (const interrupt of [true, false]) {
        await page.evaluate(() => window.warmupQA.rejoin());
        await page.waitForFunction(() => {
          const qa = window.warmupQA;
          return qa.previousRenderer !== qa.gl && !qa.warm.getState().scene;
        });
        await page.evaluate(() => window.warmupQA.warm.setState({ scene: true }));
        await page.waitForFunction(
          (interrupt) =>
            interrupt ? window.warmupQA.warm.getState().done >= 6 : window.warmupQA.ready(),
          interrupt,
        );
      }
      assert.deepEqual(downloads, [], "spawning and rejoining must reuse the warm GLBs");
      // A fitted full body is optional at entry. It must use its own rig and saved finish.
      const robocar = await page.evaluate(() => {
        const qa = window.warmupQA;
        const kit = qa.warm
          .getState()
          .deferred.find((a) => a.bodyKit && a.model === "cung-eclipse-gsx");
        qa.spawn("cung-eclipse-gsx");
        return kit.url;
      });
      await page.waitForFunction(() => {
        const car = window.warmupQA.scene.getObjectByName("vehicle-cung-eclipse-gsx");
        return car?.getObjectByName("gt-body-gsx-carbon");
      });
      assert.deepEqual(downloads, [robocar], "only the fitted Robocar body should load");
      assert.equal(
        await page.evaluate(() => {
          const qa = window.warmupQA;
          const car = qa.scene.getObjectByName("vehicle-cung-eclipse-gsx");
          return (
            qa.warm.getState().done === qa.urls.length &&
            car.getObjectByName("gt-body-paint").material.roughness === 0.78
          );
        }),
        true,
        "the optional upload preserves entry progress and matte paint",
      );
      console.log("PASS", device, "on-demand Robocar with Doff paint");
      if (device === "mobile") {
        await page.evaluate(() => {
          window.fastUnload = true;
          window.warmupQA.spawn(null);
        });
        await page.waitForTimeout(1500);
        const empty = await gpuResources(page);
        const left = [];
        for (const round of [1, 2, 3]) {
          await page.evaluate(() => window.warmupQA.spawn("sport"));
          await page.waitForFunction(() =>
            window.warmupQA.scene.getObjectByName("vehicle-sport")?.getObjectByName("r34-kit-hood"),
          );
          await page.waitForTimeout(1500);
          const shown = await gpuResources(page);
          assert(shown.textures > empty.textures + 20, `round ${round}: the GT-R has no textures`);
          await page.evaluate(() => window.warmupQA.spawn(null));
          await page.waitForTimeout(1500);
          const { textures } = await gpuResources(page);
          console.log("unload", round, empty.textures, shown.textures, textures);
          left.push(textures);
          // Textures shared by every car load once and stay.
          assert(
            textures <= empty.textures + 2,
            `round ${round}: a departed car kept its textures`,
          );
        }
        assert.equal(left.at(-1), left[0], "textures grow with every visit");
        assert.equal(await page.evaluate(() => window.warmupQA.gl.getContext().getError()), 0);
        console.log("PASS a departed vehicle leaves GPU memory and comes back intact");
      }
    }
    await page.close();
    await profile?.close();
    profile = undefined;
    page = await open(device, "?city");
    await page.waitForTimeout(6000);
    const city = [];
    for (const [spot, p, t] of [
      ["toko", [0, 3.5, 30], [0, 1, 12]],
      ["jalan", [-46, 3.2, 18.3], [27, 1, 21]],
      ["bengkel", [-15, 4, -20], [-27, 1, -20]],
      ["pasar", [80, 3.5, 24], [110, 1, 20]],
    ])
      for (const hide of ["", "walkers", "vehicles"]) {
        await page.evaluate(
          ([p, t, hide]) => {
            window.warmupQA.hide = hide;
            window.warmupQA.view(p, t);
          },
          [p, t, hide],
        );
        await page.waitForTimeout(hide ? 400 : 4000);
        await page.evaluate(() => (window.warmupQA.gaps.length = 0));
        await page.waitForTimeout(2500);
        city.push({ spot, tanpa: hide || "-", ...(await stats(page)) });
      }
    console.table(city);
    await page.close();
  }
  // A rejected file is skipped immediately. A hung file must release entry and the queue.
  const page = await browser.newPage();
  await page.route("**/mikrotrans.glb", (route) => route.abort());
  let stuck;
  await page.route("**/toyota-alphard-2025.glb", (route) => {
    stuck = route;
  });
  await page.goto(url + "?warm");
  await page.waitForFunction(() => window.warmupQA?.frames > 10);
  await page.evaluate(() => window.warmupQA.warm.setState({ scene: true }));
  await page.waitForFunction(() => window.warmupQA.warm.getState().stalled);
  assert(stuck);
  await page.waitForFunction(() => window.warmupQA.ready(), null, { timeout: 60000 });
  await stuck.continue();
  await page.waitForTimeout(500);
  assert.equal(
    await page.evaluate(() => window.warmupQA.warm.getState().done),
    await page.evaluate(() => window.warmupQA.urls.length),
    "a late download must not advance the queue twice",
  );
  console.log("PASS: entry and remaining models survive failed and stalled vehicle files");
  if (errors.length) throw new Error(errors.join("\n"));
} finally {
  await profile?.close();
  await browser.close();
  await server.close();
}
