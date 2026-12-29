// Actual city geometry/materials/physics in a transport-only fixture. No production account calls.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const output = process.env.QA_OUTPUT || "/tmp/tokocung-city-refresh-qa";
const port = Number(process.env.QA_PORT || 4273);
const traffic = process.env.QA_TRAFFIC === "1" || process.env.QA_TRAFFIC === "burst";
const phone = traffic || process.env.QA_4GB === "1";
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  root: root + "/tests/fixtures/city-refresh",
  publicDir: root + "/public",
  plugins: [react()],
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  resolve: {
    alias: [
      {
        find: "@tanstack/react-start",
        replacement: root + "/tests/fixtures/hud/server-fn.ts",
      },
      {
        find: "@/services/world/client",
        replacement: root + "/tests/fixtures/hud/client.ts",
      },
      {
        find: "@/game/core/api.functions",
        replacement: root + "/tests/fixtures/hud/core-api.ts",
      },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    hmr: false,
    watch: null,
    fs: { allow: [root] },
  },
});
await server.listen();
const browser = await chromium.launch({
  headless: true,
  channel: "chrome",
  args: traffic ? ["--enable-precise-memory-info"] : ["--enable-unsafe-swiftshader"],
});
const results = [];
try {
  for (const [device, width, height] of [
    ["desktop", 1280, 720],
    ["mobile", 844, 390],
  ]) {
    if (phone && device === "desktop") continue;
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: device === "mobile",
      isMobile: device === "mobile",
    });
    const errors = [];
    const models = new Set();
    if (phone) {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "deviceMemory", { value: 4 });
        Object.defineProperty(navigator, "hardwareConcurrency", { value: 8 });
      });
      page.on("request", (request) => {
        const path = new URL(request.url()).pathname;
        if (path.endsWith(".glb")) models.add(path.split("/").at(-1));
      });
    }
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (/Shader Error|VALIDATE_STATUS|program not valid/.test(m.text())) errors.push(m.text());
    });
    const headers = { "Access-Control-Allow-Origin": "*" };
    await page.route("https://cashier.tokocung.com/api/banner", (route) =>
      route.fulfill({
        headers,
        json: {
          status: true,
          data: [
            {
              id: 701,
              name: "Promo QA",
              type: "popup",
              sort_order: 1,
              image: "https://storage.googleapis.com/niflheim/banner/test.png",
            },
          ],
        },
      }),
    );
    await page.route(
      "https://storage.googleapis.com/download/storage/v1/b/niflheim/o/banner%2Ftest.png?alt=media",
      (route) =>
        route.fulfill({
          headers,
          path: root + "/public/ads/promo-abc.png",
          contentType: "image/png",
        }),
    );
    await page.addInitScript(() => {
      window.customerShops = [
        { name: "Toko Melati", area: "mampang" },
        { name: "Warung Sumber Rezeki Bersama", area: "mampang" },
        { name: "Pojok Senja", area: "mampang-vii" },
        { name: "Kios Sari", area: "cipete-utara" },
        { name: "Kedai Pagi", area: null },
      ];
    });
    await page.goto(`http://127.0.0.1:${port}/?worldTime=14:30${traffic ? "&traffic" : ""}`);
    await page.waitForFunction(() => window.cityQA?.frames > 15, null, {
      timeout: 90000,
    });
    await page.waitForTimeout(1800);
    if (traffic) {
      const { profileTraffic } = await import("./traffic-profile.mjs");
      results.push(await profileTraffic(browser, page, output));
      assert.deepEqual(errors, []);
      break;
    }
    assert.equal(
      await page.evaluate(() => !!window.cityQA.scene.getObjectByName("CityAdvertising")),
      true,
    );
    assert.equal(
      await page.evaluate(() => !!window.cityQA.scene.getObjectByName("NaturalCityTrees")),
      true,
    );
    await page.waitForFunction(() =>
      ["pusat-01", "pusat-02", "kampung-01", "pasar-01"].every((id) => {
        const board = window.cityQA.scene.getObjectByName(`city-ad-${id}`);
        return board?.userData.campaignId === 701 && board.userData.imageLoaded;
      }),
    );
    const faces = await page.evaluate(() => {
      const board = window.cityQA.scene.getObjectByName("city-ad-pusat-01");
      const meshes = board.children.filter((m) => m.isMesh && m.material.map);
      return (
        meshes.length === 2 &&
        meshes[0].material.map === meshes[1].material.map &&
        meshes.every(
          (m) =>
            m.material.map.image.src.includes("banner%2Ftest.png") &&
            m.material.depthTest &&
            m.material.depthWrite &&
            !m.material.transparent,
        )
      );
    });
    assert(faces, "Both faces use the campaign texture and respect objects in front");
    if (phone) {
      const deferred = ["gbk.glb", "monas.glb", "yacht.glb", "plane_water_low.glb"];
      for (const asset of deferred) assert(!models.has(asset), asset + " loaded at spawn");
      await page.evaluate(() => {
        const boards = window.cityQA.scene.getObjectByName("CityAdvertising").children;
        const maps = boards.map((b) => b.children.find((o) => o.material?.map).material.map);
        if (new Set(maps).size !== 1) throw new Error("Duplicate campaign textures");
        maps[0].addEventListener("dispose", () => (window.cityQA.adDisposed = true));
      });
      const store = [
        [0, 3.2, 18],
        [0, 1.6, 8],
      ];
      for (const [name, position, target] of [
        ["toko", ...store],
        ["jalan", [-46, 3.2, 18.3], [-36, 2, 18.6]],
        ["pasar", [105, 2.7, 22.8], [96, 2, 27.6]],
        ["semanggi", [-163, 3.2, -511], [-163, 1.5, -500]],
        ["kembali", ...store],
        ["pantai", [-550, 4, -43], [-571, 2, -46]],
        ["monas", [-160, 5, -1324], [-160, 12, -1380]],
        ["akhir", ...store],
        ["pantai-lagi", [-550, 4, -43], [-571, 2, -46]],
      ]) {
        await page.evaluate(([p, t]) => window.cityQA.view(p, t), [position, target]);
        if (name.startsWith("pantai")) {
          await page.waitForFunction(() =>
            ["OpenOcean", "Yacht-city"].every((n) =>
              window.cityQA.scene.getObjectByName(n)?.getObjectByProperty("isMesh", true),
            ),
          );
          if (name === "pantai")
            await page.evaluate(() => {
              const qa = window.cityQA;
              qa.released = new Set();
              for (const n of ["OpenOcean", "Yacht-city"]) {
                const mesh = qa.scene.getObjectByName(n).getObjectByProperty("isMesh", true);
                mesh.geometry.addEventListener("dispose", () => qa.released.add(n));
              }
            });
        }
        if (name === "monas")
          await page.waitForFunction(() => !!window.cityQA.scene.getObjectByName("SlideLeft"));
        if (name === "akhir") await page.waitForFunction(() => window.cityQA.released.size === 2);
        await page.waitForTimeout(1800);
        if (name === "toko" || name === "jalan" || name === "kembali") {
          const truck = await page.evaluate(() => {
            const { scene, ground, truckStart } = window.cityQA;
            const mission = scene.getObjectByName("DeliveryMission");
            return {
              visible: mission.getObjectByName("vehicle-truck").parent.visible,
              solid: ground(truckStart.x, truckStart.z) > 0.5,
            };
          });
          assert.deepEqual(truck, { visible: name !== "jalan", solid: true });
        }
        const sample = await page.evaluate(async () => {
          const qa = window.cityQA;
          const calls = [],
            triangles = [],
            gaps = [];
          let last = await new Promise(requestAnimationFrame);
          for (let i = 0; i < 90; i++) {
            const next = await new Promise(requestAnimationFrame);
            calls.push(qa.calls);
            triangles.push(qa.triangles);
            gaps.push(next - last);
            last = next;
          }
          const quantile = (values, q) =>
            values.sort((a, b) => a - b)[Math.floor(values.length * q)];
          return {
            calls: quantile(calls, 0.5),
            triangles: quantile(triangles, 0.5),
            p95ms: +quantile(gaps, 0.95).toFixed(1),
            ...qa.gl.info.memory,
          };
        });
        if (name === "akhir")
          assert(
            await page.evaluate(
              () => !["OpenOcean", "SlideLeft"].some((n) => window.cityQA.scene.getObjectByName(n)),
            ),
          );
        results.push({ name, ...sample, models: models.size });
        await page.screenshot({ path: `${output}/${name}.png` });
      }
      for (const asset of deferred) assert(models.has(asset), asset + " missing on approach");
      await page.evaluate(() => window.cityQA.startDelivery());
      await page.waitForFunction(() => {
        const mission = window.cityQA.scene.getObjectByName("DeliveryMission");
        return mission.getObjectByName("vehicle-truck").parent.visible;
      });
      assert.deepEqual(errors, []);
      console.table(results);
      await page.evaluate(() => window.cityQA.mode("ad"));
      await page.waitForFunction(() => window.cityQA.adDisposed);
      assert.deepEqual(errors, []);
      await page.close();
      continue;
    }
    assert.equal(await page.locator('img[alt="Promo QA"]').count(), 0);
    const shops = await page.evaluate(() => window.cityQA.shops());
    assert.equal(new Set(shops.map((s) => s.id)).size, 5);
    const shopViews = shops.map(({ front, position }, i) => {
      const [x, , z] = position;
      if (i < 2) assert.equal(front.block.split("-")[0], "mampang");
      else if (i === 2) assert(Math.hypot(x - 58, z + 72) < 40);
      else if (i === 3) assert(Math.hypot(x + 250, z - 248) < 40);
      else assert(Math.hypot(x, z) < 120);
      const camera = [x + 6 * Math.sin(front.yaw), 2.4, z + 6 * Math.cos(front.yaw)];
      return [
        `customer-shop-${i}`,
        "city",
        camera,
        [front.sign[0], i === 2 ? 3.15 : 2.32, front.sign[2]],
      ];
    });
    const shots = [
      ...shopViews,
      ["overview", "city", [-58, 38, 56], [-3, 2, -3]],
      ["street", "city", [-46, 3.2, 18.3], [27, 3.2, 21]],
      ["ruko", "city", [-6, 4.1, 18], [-11, 3.5, 35]],
      ["houses", "city", [-31, 3.2, -8], [-44, 2.3, -7]],
      ["advertising", "city", [43.6, 2.7, 22.5], [36.6, 3.9, 27.6]],
      ["advertising-reverse", "city", [29.6, 2.7, 22.5], [36.6, 3.9, 27.6]],
      ["advertising-west", "city", [-39, 2.7, 22.8], [-48, 4, 29.3]],
      ["advertising-kampung", "city", [-32.7, 2.7, -4], [-34.15, 3.35, -13]],
      ["advertising-pasar", "city", [105, 2.7, 22.8], [96, 4, 29.3]],
      ["cleared-signs", "city", [20, 3.3, 3], [27.5, 1.8, -8.5]],
      ["truck", "truck", [7, 3.5, 8], [0, 1.25, 0]],
      ["truck-side", "truck", [10, 2.5, 0], [0, 1.3, 0]],
      ["mpv", "mpv", [5.7, 3.3, 7], [0, 1, 0]],
      ["mpv-rear", "mpv", [-5.5, 2.9, -7], [0, 1, 0]],
    ];
    for (const [name, mode, position, target] of shots.filter(
      ([name]) => !process.env.QA_SHOTS || process.env.QA_SHOTS.split(",").includes(name),
    )) {
      await page.evaluate(
        ([mode, position, target]) => {
          window.cityQA.mode(mode);
          window.cityQA.view(position, target);
        },
        [mode, position, target],
      );
      await page.waitForTimeout(1400);
      if (name.startsWith("customer-shop-")) {
        const { id, label } = shops[Number(name.split("-").at(-1))];
        await page.waitForFunction(
          ({ id, label }) => {
            const group = window.cityQA.scene.getObjectByName(id);
            return group?.getObjectByProperty("text", label)?.textRenderInfo;
          },
          { id, label },
        );
      }
      await page.screenshot({ path: `${output}/${device}-${name}.png` });
      results.push({
        device,
        name,
        ...(await page.evaluate(() => ({
          calls: window.cityQA.calls,
          triangles: window.cityQA.triangles,
        }))),
      });
    }
    // A replacement image loads, and missing/invalid replacements fall back without losing the city.
    await page.evaluate(() => {
      window.cityQA.mode("ad");
      window.cityQA.view([0, 4.4, 8], [0, 4.4, 0]);
      window.cityQA.ad("/assets/mountain/forest-ground.webp");
    });
    await page.waitForFunction(
      () => window.cityQA.scene.getObjectByName("city-ad-qa")?.userData.imageLoaded === true,
    );
    await page.route("**/missing-campaign.webp", (route) =>
      route.fulfill({ status: 404, body: "Missing campaign" }),
    );
    await page.evaluate(() => window.cityQA.ad("/missing-campaign.webp"));
    await page.waitForTimeout(400);
    assert.equal(
      await page.evaluate(
        () => window.cityQA.scene.getObjectByName("city-ad-qa").userData.imageLoaded,
      ),
      false,
    );
    await page.evaluate(() => window.cityQA.ad("javascript:alert(1)"));
    assert.equal(
      await page.evaluate(
        () => window.cityQA.scene.getObjectByName("city-ad-qa").userData.imageLoaded,
      ),
      false,
    );
    // Road and crossing surfaces retain their shared metre-based physics.
    await page.evaluate(() => {
      window.cityQA.mode("city");
      window.cityQA.view([0, 5, 25], [0, 1, 20]);
    });
    const samples = [-40, -15, 0, 10, 40];
    await page.waitForFunction(
      (xs) =>
        xs.every((x) => {
          const height = window.cityQA.ground(x, 20);
          return height !== null && Math.abs(height - 0.042) < 0.05;
        }),
      samples,
      { timeout: 30000 },
    );
    assert.deepEqual(errors, []);
    console.log(
      `PASS ${device}: city, portraits, ads replacement/fallback, natural trees, road collision; no shader errors`,
    );
    await page.close();
  }
  await writeFile(
    output + "/results.json",
    JSON.stringify(
      {
        environment: traffic
          ? "Chrome headless, 844x390 touch, deviceMemory=4, AUTO, no physical RAM limit"
          : phone
            ? "Chrome headless, 844x390 touch, simulated deviceMemory=4, uncapped scene, no physical RAM limit"
            : "Chrome headless SwiftShader; not a physical phone FPS benchmark",
        results,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  await server.close();
}
