// Real Player + Rapier + production HUD. Only backend transport is a fixture.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/obby";
const output = process.env.FISHING_QA_OUTPUT || "/tmp/toko-fishing-qa";
const port = Number(process.env.FISHING_QA_PORT || 4253);
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  cacheDir: "/tmp/toko-fishing-vite-cache",
  root: qa,
  publicDir: root + "/public",
  plugins: [react(), tailwind()],
  optimizeDeps: { include: ["zustand/react/shallow"] },
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  resolve: {
    alias: [
      {
        find: "@/services/aiApi/npc.functions",
        replacement: root + "/tests/fixtures/hud/npc-api.ts",
      },
      { find: "@tanstack/react-start", replacement: root + "/tests/fixtures/hud/server-fn.ts" },
      { find: "@/services/world/client", replacement: qa + "/client.ts" },
      { find: "@/game/core/api.functions", replacement: root + "/tests/fixtures/hud/core-api.ts" },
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
const report = [];
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  for (const [width, height, mobile] of [
    [1280, 720, false],
    [740, 360, true],
  ].filter(([, , mobile]) => !process.env.FISHING_QA_MOBILE_ONLY || mobile)) {
    const label = mobile ? "mobile-landscape" : "desktop";
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
    });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await page.addInitScript(() => {
      window.bites = [];
      Object.defineProperty(navigator, "vibrate", {
        value: (pattern) => {
          window.bites.push(pattern);
          return true;
        },
      });
    });
    await page.goto(`http://127.0.0.1:${port}/?world&fishing`);
    await page.waitForFunction(() => window.obbyQA?.ready, null, { timeout: 60000 });
    console.log(label, "ready");
    const cdp = await page.context().newCDPSession(page);
    let held = null,
      origin = null;
    const stop = async () => {
      if (held) await page.keyboard.up(held);
      held = null;
      if (origin) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      origin = null;
      await page.waitForTimeout(120);
    };
    const move = async (axis, sign, radius = 0.9) => {
      await stop();
      if (!mobile) {
        held = axis === "x" ? (sign > 0 ? "d" : "a") : sign > 0 ? "s" : "w";
        await page.keyboard.down(held);
      } else {
        const rect = await page
          .locator("[data-mobile-joystick]")
          .evaluate((n) => n.getBoundingClientRect().toJSON());
        origin = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ id: 1, ...origin }],
        });
        const active = await page
          .locator("[data-mobile-joystick]")
          .evaluate((n) => n.getBoundingClientRect().toJSON());
        origin = { x: active.x + active.width / 2, y: active.y + active.height / 2 };
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [
            {
              id: 1,
              x: origin.x + (axis === "x" ? sign * 44 * radius : 0),
              y: origin.y + (axis === "z" ? sign * 44 * radius : 0),
            },
          ],
        });
      }
    };
    const go = async (axis, target) => {
      const start = await page.evaluate(() => window.obbyQA.sample);
      const sign = Math.sign(target - start[axis]);
      await move(axis, sign);
      await page.waitForFunction(
        ({ axis, target, sign }) => sign * (window.obbyQA.sample[axis] - target) >= -0.08,
        { axis, target, sign },
        { timeout: 15000 },
      );
      await stop();
    };
    const act = async () => {
      if (mobile) await page.getByRole("button", { name: "Memancing · Dermaga Cung" }).tap();
      else await page.keyboard.press("f");
      await page.waitForFunction(
        () => window.fishing.getState().open && !window.fishing.getState().busy,
      );
    };
    const press = async (name) => {
      const b =
        name === "Lempar kail" || name === "Coba lagi"
          ? mobile
            ? page.locator("[data-mobile-fishing]")
            : page.locator("[data-fishing-hud]").getByRole("button", { name, exact: true })
          : page.getByRole("button", { name, exact: true });
      if (mobile) {
        await b.scrollIntoViewIfNeeded();
        const r = await b.boundingBox();
        await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
      } else await b.click();
    };
    // Use the live player, pier geometry, context action and camera with a local trade fixture.
    await page.evaluate(() => {
      window.obbyQA.place(-559, 1.09, -45);
      const rods = ["Karang", "Bebek", "Laguna", "Marlin", "Aurora", "Surya"].map((name, i) => ({
        id: ["coral", "duck", "lagoon", "sailfish", "aurora", "sun"][i],
        name: "Pancing " + name,
        rareChance: [23, 23, 26, 26, 29, 32][i],
        rareBonus: [15, 15, 30, 30, 45, 60][i],
        price: [18000, 32000, 58000, 85000, 145000, 250000][i],
        waitMin: [3200, 3400, 2200, 2500, 2000, 1800][i],
        waitMax: [5400, 5500, 3700, 4000, 3300, 3000][i],
        window: [3200, 3800, 2800, 3800, 4000, 4500][i],
        tier: ["Uncommon", "Uncommon", "Rare", "Rare", "Epic", "Legendary"][i],
        detail:
          i === 1 ? "Pelampung bebek dengan waktu tarik panjang." : "Joran ringan untuk pemula.",
      }));
      const fishNames = {
        koi: "Koi Senja",
        nila: "Nila Pita",
        arwana: "Arwana Aurora",
        wader: "Wader Madu",
        perch: "Perch Mint",
        naga: "Naga Danau",
      };
      let fishForSale = Array.from({ length: 18 }, (_, i) => ({
        id: String(i),
        fishId: Object.keys(fishNames)[i % 6],
        tier: ["Rare", "Basic", "Epic", "Basic", "Uncommon", "Legendary"][i % 6],
        price: [8000, 1200, 17000, 1000, 2400, 41000][i % 6] + i * 100,
        sizeCm: [48, 14, 66, 9, 23, 102][i % 6] + i / 10,
      }));
      let cash = 330000,
        remaining = 10;
      const ownedRods = ["bamboo", "river"];
      window.townTransport = async (op, d) => {
        if (op !== "jobs") return { events: [], gameDay: 1, kas: { cash: null } };
        let paid = 0;
        if (d.action === "buy_rod") {
          ownedRods.push(d.rodId);
          cash -= d.expectedPrice;
        }
        if (d.action === "sell_selected") {
          const sold = fishForSale.filter((f) => d.fishIds.includes(f.id));
          paid = sold.reduce((n, f) => n + f.price, 0);
          if (paid !== d.expectedPrice || sold.length > remaining) throw Error("Bad order");
          fishForSale = fishForSale.filter((f) => !sold.includes(f));
          remaining -= sold.length;
          cash += paid;
        }
        return structuredClone({
          paid,
          kas: { cash, savings: 0 },
          jobs: { kuli: null, basket: {}, fishForSale },
          shop: { rods, ownedRods, fishNames, remaining },
        });
      };
    });
    await page.waitForTimeout(1400);
    const shopShot = async (name) => {
      await page.waitForTimeout(600);
      await page.screenshot({ path: output + "/" + label + "-shop-" + name + ".png" });
    };
    await press("Tanya · Bang Bayu");
    await page.getByText("Beli alat pancing").waitFor({ timeout: 6000 });
    await shopShot("talk");
    const stand = await page.evaluate(() => {
      const { camera, scene, gl } = window.three;
      const view = camera.clone();
      view.clearViewOffset();
      view.position.set(-556.8, 3.15, -50.2);
      view.lookAt(-559, 2.38, -42.6);
      gl.render(scene, view);
      return gl.domElement.toDataURL("image/png").split(",")[1];
    });
    await writeFile(output + "/" + label + "-stand.png", Buffer.from(stand, "base64"));

    await press("Beli alat pancing");
    await press("Pancing Bebek");
    assert.match(await page.locator(".bayu-product strong").innerText(), /3,4–5,5 dtk/);
    assert.match(await page.locator(".bayu-odds").innerText(), /Ikan Rare 23%.*?\+15%/s);
    await shopShot("rods");
    await press("Beli Pancing Bebek");
    await page.getByText("Dipakai", { exact: true }).waitFor({ timeout: 4000 });
    assert.equal(await page.evaluate(() => window.fishing.getState().rodId), "duck");
    await press("Pancing Surya");
    await page
      .locator(".bayu-odds")
      .getByText(/Ikan Rare 32%/)
      .waitFor();
    await page.waitForTimeout(200);
    assert.ok(await page.locator(".bayu-carousel").evaluate((n) => n.scrollLeft > 0));
    await press("Kembali ke Bang Bayu");
    await press("Jual ikan");
    const cards = page.locator(".bayu-grid button");
    await cards.nth(1).click();
    await cards.nth(3).click();
    assert.ok(
      await cards
        .first()
        .evaluate(
          (n) =>
            n.offsetHeight >= n.scrollHeight - 1 &&
            n.parentElement.scrollHeight > n.parentElement.offsetHeight,
        ),
      "All fish, sizes and prices fit their cards",
    );
    await cards.nth(2).click();
    await shopShot("sale");
    assert.equal(await page.locator(".bayu-tick").count(), 3);
    await page.locator(".bayu-pay").click();
    await page.getByText(/Sisa kuota hari ini · 7/).waitFor({ timeout: 4000 });
    assert.equal(await cards.count(), 15);
    await press("Urutkan · Harga tertinggi");
    await press("Pilih Otomatis");
    assert.equal(await page.locator(".bayu-tick").count(), 7);
    await press("Batal pilih");
    await page.getByLabel("Filter tier").selectOption("Basic");
    assert.equal(await cards.count(), 6);
    await press("Tutup Jual Ikan");
    await page.waitForTimeout(1200);
    assert.ok(await page.evaluate(() => !window.three.camera.view?.enabled));
    await page.evaluate(() => {
      delete window.townTransport;
      window.fishing.setState({ rodId: "bamboo" });
    });
    assert.deepEqual(errors, []);
    // Start on the current pier and walk the last metres to the fishing spot.
    await page.evaluate(() => {
      window.obbyQA.place(-564, 1.09, -62);
      window.game.getState().setWaypoint("venue-fishing");
    });
    await page.waitForFunction(() => window.obbyQA.sample.x < -563);
    await go("z", -65.35).catch(async (e) => {
      console.log("Approach", await page.evaluate(() => window.obbyQA.sample));
      throw e;
    });
    const reached = await page.evaluate(() => window.obbyQA.sample);
    assert(reached.y > 1 && reached.y < 1.2, `dock support: ${reached.y}`);
    assert.equal(await page.locator("[data-mobile-jump]").count(), mobile ? 1 : 0);
    await page.screenshot({ path: `${output}/${label}-dock.png` });
    if (!mobile) {
      const overview = await page.evaluate(() => {
        const { camera, scene, gl } = window.three;
        const view = camera.clone();
        view.position.set(-588, 20, -82);
        view.lookAt(-555, 0, -51);
        gl.render(scene, view);
        return gl.domElement.toDataURL("image/png").split(",")[1];
      });
      await writeFile(`${output}/pier-overview.png`, Buffer.from(overview, "base64"));
    }
    await page.evaluate(() => (window.dropPierSync = true));
    await act();
    await page.getByText(/Posisi belum terhubung/).waitFor({ timeout: 4000 });
    assert.equal(
      await page.evaluate(
        () => window.obbyRequests.filter((r) => r.operation === "fishing").length,
      ),
      0,
      "no read or cast before the position sync succeeds",
    );
    await press("Coba lagi");
    await page.waitForFunction(() => window.fishing.getState().data?.cast?.status === "waiting");
    const syncs = await page.evaluate(() =>
      window.obbyRequests.filter((r) => r.operation === "mobility").map((r) => r.data),
    );
    assert.equal(syncs.length, 2);
    assert.equal(syncs[1].available, false, "fishing keeps carry invites disabled during sync");
    const [x, , z] = syncs[1].position;
    assert(Math.hypot(x + 564, z + 66) <= 2.4);
    const reel = page.locator(mobile ? "[data-mobile-fishing]" : ".fish-hook");
    const hook = async () => {
      if (mobile) {
        const box = await reel.boundingBox();
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      } else await page.keyboard.press("Space");
    };
    const reelRequests = () =>
      page.evaluate(() =>
        window.obbyRequests
          .filter(
            ({ operation, data }) =>
              operation === "fishing" &&
              data.action === "reel" &&
              data.castId === window.fishing.getState().data.cast.id,
          )
          .map(({ data }) => data),
      );
    const checkProgress = async (value, max) => {
      const progress = page.locator(
        '[data-fishing-phase="bite"] progress[aria-label="Tarikan ikan"]',
      );
      assert.deepEqual(
        await progress.evaluate((bar) => [bar.value, bar.max], null, { timeout: 800 }),
        [value, max],
      );
      assert.equal(await reel.getAttribute("aria-label"), "Tarik kail");
      assert.equal(await page.evaluate(() => window.fishing.getState().data.catch), null);
      assert.deepEqual(await reelRequests(), [], "partial pulls should stay local");
    };
    const reelIn = async (target) => {
      await checkProgress(0, target);
      assert.equal(
        await page.locator(".fish-reel [role=status]").innerText(),
        mobile ? "Ketuk terus!" : "Tarik terus!",
      );
      assert(await page.getByRole("timer", { name: "Waktu menarik ikan" }).isVisible());
      for (let count = 1; count <= target; count++) {
        if (!mobile && count === 1) {
          await page.keyboard.down("Space");
          await page.waitForTimeout(120);
          await page.keyboard.down("Space"); // Browser key repeat is not another pull.
          await page.keyboard.up("Space");
        } else await hook();
        if (count < target) {
          await page.waitForTimeout(100);
          await checkProgress(count, target);
          if (count === 2 && target === 4)
            await page.screenshot({ path: `${output}/${label}-reeling.png` });
        }
      }
      const requests = await reelRequests();
      assert.equal(requests.length, 1, "only the last tap submits a reel");
      const { step, tapTimes, pulledAt } = requests[0];
      assert.equal(step, 0);
      assert.equal(tapTimes.length, target);
      assert.equal(tapTimes.at(-1), pulledAt);
      assert(tapTimes.every((time, i) => i === 0 || time - tapTimes[i - 1] >= 70));
    };
    await reel.locator("[data-reel-icon]").waitFor({ timeout: 3000 });
    assert.equal(await reel.innerText(), "Tarik");
    assert.equal(await reel.getAttribute("aria-label"), "Tarik kail");
    assert.equal(
      await page.evaluate(() => window.three.scene.getObjectByName("FishingTackle")?.visible),
      true,
      "rod, line and bobber visible while waiting",
    );
    if (mobile) {
      const controls = await page
        .locator("[data-fishing-hud] button:visible")
        .evaluateAll((nodes) =>
          nodes.map((n) => {
            const r = n.getBoundingClientRect();
            return { width: r.width, height: r.height, top: r.top, bottom: r.bottom };
          }),
        );
      for (const rect of controls)
        assert(
          rect.width >= 44 && rect.height >= 44 && rect.top >= 0 && rect.bottom <= height,
          JSON.stringify(rect),
        );
      assert.equal(
        await page.locator("[data-mobile-jump]").count(),
        0,
        "jump is replaced during fishing",
      );
      const jumpRect = await page.locator("[data-mobile-fishing]").boundingBox();
      const stickRect = await page
        .locator("[data-mobile-joystick]")
        .evaluate((n) => n.getBoundingClientRect().toJSON());
      await page.screenshot({ path: `${output}/${label}-controls.png` });
      for (const rect of controls)
        assert(
          rect.top >= jumpRect.y + jumpRect.height || rect.bottom <= jumpRect.y,
          `fishing controls leave action and analog clear: ${JSON.stringify({ rect, jumpRect, stickRect })}`,
        );
    }
    await page.waitForFunction(() => window.three.scene.getObjectByName("FishShadow")?.visible);
    assert.equal(
      await page.locator(".mmo-topbar:visible, [data-mobile-joystick]:visible").count(),
      0,
    );
    await page.waitForTimeout(1050);
    await page.screenshot({ path: `${output}/${label}-fishing.png` });
    assert.equal(await page.evaluate(() => window.fishing.getState().data.catch), null);
    await page.waitForSelector('[data-fishing-phase="bite"]', { timeout: 7000 });
    assert.equal(await page.locator(".timing-ring").count(), 0);
    assert.equal(await page.evaluate(() => window.bites.length), 1);
    if (mobile)
      assert.equal(
        await page.locator('[data-mobile-fishing][data-fishing-bite="true"]').count(),
        1,
      );
    await page.screenshot({ path: `${output}/${label}-bite.png` });
    await page.evaluate(() => (window.loseFishingResponse = true));
    await reelIn(4);
    await page.getByText("Respons terputus. Coba lagi.").waitFor({ timeout: 3000 });
    await press("Coba lagi");
    await page.waitForSelector('[data-fishing-phase="caught"]');
    const retry = await reelRequests();
    assert.equal(retry.length, 2);
    assert.deepEqual(retry[1], retry[0], "retry must resend the original inputs");
    const resultText = await page.locator('[data-fishing-phase="caught"]').innerText();
    for (const expected of ["Wader Madu", "Baru", "12.5 cm"]) assert(resultText.includes(expected));
    await page.waitForTimeout(500);
    assert.equal(
      await page.evaluate(() => window.three.scene.getObjectByName("CaughtFish")?.visible),
      true,
      "authoritative fish is lifted from water",
    );
    await page.screenshot({ path: `${output}/${label}-catch.png` });
    assert(!resultText.includes("Masuk inventory"));
    await page.locator('.fish-prize .fish-disc[data-tier="Basic"]').waitFor();
    await page.evaluate(() => {
      window.townTransport = async (op) =>
        op === "jobs"
          ? {
              kas: { cash: null },
              jobs: {
                kuli: null,
                basket: { mangga: 2, rambutan: 1 },
                fishForSale: Object.values(window.fishingBackend.casts)
                  .filter((c) => c.catch && !c.favorite)
                  .map((c) => ({ ...c.catch, id: c.id, price: 100 })),
              },
            }
          : { events: [], gameDay: 1, kas: { cash: null } };
      window.kebunTransport = async () => ({
        catalog: [
          { id: "wortel", name: "Wortel" },
          { id: "tomat", name: "Tomat" },
          { id: "jagung", name: "Jagung" },
          { id: "semangka", name: "Semangka" },
        ],
        seeds: { wortel: 3, tomat: 4 },
        produce: { jagung: 2, semangka: 1 },
      });
    });
    await press("Simpan");
    await press("Pengaturan memancing");
    await page.getByRole("radio", { name: "Pancing Sungai", exact: true }).click();
    await page.getByText("Pancing aktif · Ikan Rare 20%").waitFor();
    await press("Koleksi ikan");
    await page.getByRole("dialog").waitFor();
    await page.locator(".fishing-grid article").first().waitFor();
    assert.equal(await page.locator(".fishing-grid article").count(), 1);
    await page.locator(".fishing-grid").getByText("12.5 cm").waitFor();
    await page.getByText(/Ikan 1\/16 jenis/).waitFor();
    for (const mode of ["Kualitas tertinggi", "Kualitas terendah", "Tanggal dapat", "Favorit"]) {
      await page.locator(".fish-sort button").click();
      await page.locator(".fish-sort [role=status]").getByText(mode).waitFor();
    }
    await page.screenshot({ path: output + "/" + label + "-collection.png" });
    await page.locator(".fish-open").click();
    await press("Favorit");
    await page.locator('.fish-detail [aria-pressed="true"]').waitFor();
    await page.screenshot({ path: output + "/" + label + "-detail.png" });
    await press("Pamerkan");
    await page.waitForFunction(() => window.three.scene.getObjectByName("HeldFish")?.visible);
    const shown = await page.evaluate(() => window.fishing.getState().trophy.show);
    await press("Pamer");
    await page.waitForFunction((before) => window.fishing.getState().trophy.show > before, shown);
    await page.waitForFunction(() => {
      let visible = false;
      window.three.scene.traverseVisible((obj) => {
        if (obj.name.startsWith("chat-bubble-")) visible = true;
      });
      return visible;
    });
    await page.waitForTimeout(450);
    const trophy = await page.evaluate(() => {
      const { scene, gl, camera } = window.three;
      const view = camera.clone();
      view.position.set(-564, 1.65, -68.5);
      view.lookAt(-564, 1.3, -66);
      gl.render(scene, view);
      return gl.domElement.toDataURL("image/png").split(",")[1];
    });
    await writeFile(`${output}/${label}-trophy.png`, Buffer.from(trophy, "base64"));
    // Inspect the actual three.js prop through takeoff, flight and landing, not just the bag entry.
    await page.evaluate(() => {
      const fish = window.three.scene.getObjectByName("HeldFish");
      const check = (window.jumpWithFish = { airborne: false, landed: false, lost: false });
      const watch = () => {
        const anim = window.obbyQA.sample.anim;
        if (anim === "Jump" || anim === "JumpFall") check.airborne = true;
        if (!fish.visible || !fish.parent || !document.querySelector(".fish-show"))
          check.lost = true;
        if (check.airborne && anim === "CarryBox") check.landed = true;
        else requestAnimationFrame(watch);
      };
      watch();
    });
    if (mobile) await press("Loncat");
    else await page.keyboard.press("Space");
    await page.waitForFunction(() => window.jumpWithFish.landed, null, { timeout: 6000 });
    assert.equal(
      await page.evaluate(() => window.jumpWithFish.lost),
      false,
      "fish remains held throughout a jump",
    );
    await go("z", -66.25);
    assert(await page.evaluate(() => window.three.scene.getObjectByName("HeldFish")?.visible));
    await page.evaluate(() => window.hud.getState().setSheet("phone"));
    await press("Inventory");
    await page.getByRole("dialog").getByText("1 ekor", { exact: true }).waitFor();
    await page.locator('.fish-star[aria-pressed="true"]').click();
    await page.locator('.fish-star[aria-pressed="false"]').waitFor();
    await page.waitForFunction(() => window.jobs.getState().fishBag.length === 1);
    await page.locator(".fish-open").click();
    await press("Simpan");
    await page.waitForFunction(() => !window.three.scene.getObjectByName("HeldFish"));
    await page.waitForTimeout(300);
    await page.screenshot({ path: output + "/" + label + "-return.png" });
    await page.locator('[data-side-action="inventory"]').click();
    await press("Alat Pancing");
    await page.locator(".rod-grid article").first().waitFor();
    assert.equal(await page.locator(".rod-grid article").count(), 2);
    assert.equal(await page.locator(".rod-grid").getByText("Ikan Rare 20%").count(), 2);
    await page.screenshot({ path: output + "/" + label + "-rods.png" });
    await press("Pakai Pancing Sungai");
    await page.waitForFunction(() => window.three.scene.getObjectByName("RodDisplay")?.visible);
    await page.screenshot({ path: output + "/" + label + "-shoulder.png" });
    await press("Simpan pancing");
    await page.waitForFunction(() => !window.three.scene.getObjectByName("RodDisplay"));
    assert.equal(await page.evaluate(() => window.fishing.getState().rodId), "river");
    await page.locator('[data-side-action="inventory"]').click();
    await press("Farm");
    await page.getByText("Benih Wortel").waitFor();
    await page.screenshot({ path: output + "/" + label + "-farm.png" });
    await press("Sayuran & Buah");
    assert.equal(await page.locator(".inventory-grid article").count(), 4);
    await press("Benih");
    assert.equal(await page.locator(".inventory-grid article").count(), 2);
    await page.locator(".inventory-panel [data-game-close]").click();
    await page.evaluate(() => (window.rareFish = true));
    await act();
    assert.equal(await page.evaluate(() => window.fishing.getState().data.collection[0].count), 1);
    assert.equal(await page.evaluate(() => window.fishing.getState().data.cast.rodId), "river");
    assert.equal(await page.evaluate(() => Object.keys(window.fishingBackend.casts).length), 2);
    assert.equal(await reel.getAttribute("aria-label"), "Melempar kail");
    if (mobile) await reel.tap({ force: true });
    else await page.keyboard.press("Space");
    await reel.locator("[data-reel-icon]").waitFor({ timeout: 3000 });
    assert.equal(await reel.innerText(), "Tarik");
    assert.equal(await page.evaluate(() => window.fishing.getState().data.cast.status), "waiting");
    await page.waitForFunction(() => window.three.scene.getObjectByName("FishShadow")?.visible);
    await page.waitForTimeout(1320);
    await page.screenshot({ path: `${output}/${label}-rare.png` });
    assert.equal(await page.evaluate(() => window.bites.length), 1);
    await page.waitForSelector('[data-fishing-phase="bite"]');
    await reelIn(6);
    await page.waitForSelector('[data-fishing-phase="caught"]', { timeout: 9000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${output}/${label}-rare-catch.png` });
    await page.locator('.fish-prize .fish-disc[data-tier="Rare"]').waitFor();
    await press("Pamer");
    await page.waitForFunction(() => window.fishing.getState().trophy?.bestCm === 58.6);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${output}/${label}-pamer.png` });
    await press("Simpan ikan yang dipamerkan");
    await act();
    // One valid pull is insufficient. Early and post-expiry pulls cannot award a fish either.
    for (const [reason, message] of [
      ["early", "Terlalu cepat."],
      ["partial", "Tarikan belum penuh."],
      ["late", "Terlambat."],
    ]) {
      if (reason !== "early") await press("Lempar kail");
      await page.waitForSelector('[data-fishing-phase="waiting"]');
      await page.waitForFunction(() => window.three.scene.getObjectByName("FishShadow")?.visible);
      const before = await page.evaluate(() => Object.keys(window.fishingBackend.casts).length);
      if (reason === "early") {
        await page.waitForTimeout(1600);
        await hook();
      } else if (reason === "partial") {
        await page.waitForSelector('[data-fishing-phase="bite"]');
        await hook();
        await page.waitForTimeout(120);
        await checkProgress(1, 6);
      } else {
        await page.waitForSelector('[data-fishing-phase="bite"]');
        await checkProgress(0, 6);
      }
      await page.getByText(message + " Ikan kabur!").waitFor({ timeout: 6000 });
      if (reason !== "early") await hook();
      await page.waitForTimeout(280);
      await page.screenshot({ path: `${output}/${label}-${reason}.png` });
      await page.waitForFunction(() => !window.three.scene.getObjectByName("FishShadow")?.visible);
      await page.waitForTimeout(140);
      assert.equal(
        await page.evaluate(() => Object.keys(window.fishingBackend.casts).length),
        before,
      );
      assert.equal(await page.evaluate(() => window.fishing.getState().data.catch), null);
      assert.equal(
        await page.evaluate(() =>
          window.fishing.getState().data.collection.reduce((sum, r) => sum + r.count, 0),
        ),
        2,
      );
    }
    // Late cast replies cannot reopen the HUD after moving away.
    await page.evaluate(() => {
      window.fishingDelay = 550;
    });
    await press("Lempar kail");
    await move("z", 1);
    await page.waitForFunction(() => !window.fishing.getState().open);
    await stop();
    await page.waitForTimeout(1250);
    assert.equal(
      await page.evaluate(
        () =>
          Object.values(window.fishingBackend.casts).filter(
            (c) => c.status === "waiting" && c.expiresAt >= Date.now(),
          ).length,
      ),
      0,
    );
    assert.equal(await page.evaluate(() => window.fishing.getState().open), false);
    await page.evaluate(() => {
      window.fishingDelay = 60;
    });
    // Hook stays available at a boarding point and disappears inland.
    const coastHook = page.getByRole("button", { name: /^Memancing · / });
    await page.evaluate(() => window.obbyQA.place(-552, 1.09, -61.4));
    await page.getByRole("button", { name: /Pilih kapal/ }).waitFor({ timeout: 6000 });
    await coastHook.waitFor({ timeout: 3000 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: output + "/" + label + "-boarding.png" });
    for (const [x, y, z, area, name] of [
      [-552, 1.09, -66, "Dermaga Cung", "east"],
      [-556, 1.09, -30, "Pantai Cung", "jetty"],
      [-571, 0.66, -7, "Pantai Cung", "sand"],
    ]) {
      await page.evaluate((p) => window.obbyQA.place(...p), [x, y, z]);
      await page.waitForFunction(
        ({ x, z }) => Math.hypot(window.obbyQA.sample.x - x, window.obbyQA.sample.z - z) < 0.4,
        { x, z },
        { timeout: 5000 },
      );
      await page.waitForTimeout(600);
      if (name === "sand")
        await page.screenshot({ path: output + "/" + label + "-beach-hook.png" });
      await press("Memancing · " + area);
      await page.waitForSelector('[data-fishing-phase="waiting"]', { timeout: 5000 });
      await page.waitForTimeout(1300);
      await page.screenshot({ path: output + "/" + label + "-" + name + ".png" });
      await page.evaluate(() => window.obbyQA.place(-558, 0.98, -10));
      await page.waitForFunction(() => !window.fishing.getState().open, null, { timeout: 5000 });
      await coastHook.waitFor({ state: "hidden", timeout: 4000 });
    }
    assert.deepEqual(errors, []);
    // The old pond has become continuous dry ground, with no residual hole/collider.
    await page.evaluate(() => window.obbyQA.place(42, 0.9, -45));
    await page.waitForFunction(() => Math.abs(window.obbyQA.sample.x - 42) < 0.1);
    await go("x", 46);
    assert((await page.evaluate(() => window.obbyQA.sample.y)) > 0.6);
    assert(!(await page.evaluate(() => window.obbyQA.sample.anim))?.startsWith("Swim"));
    // Existing open-space movement: actual stick edge vs middle, plus sensitivity independence.
    await page.evaluate(() => window.obbyQA.place(26.2, 0.95, -8));
    if (mobile) {
      await move("z", 1, 0.6);
      await page.waitForTimeout(400);
      assert.equal(await page.evaluate(() => window.touchDrive.getState().running), false);
      assert((await page.evaluate(() => Math.abs(window.obbyQA.sample.vz))) < 4.3);
      await stop();
      await page.evaluate(() => {
        window.settings.setState({ joystickSensitivity: 0.5 });
      });
      await move("z", -1, 1);
      await page.waitForTimeout(500);
      assert.equal(await page.evaluate(() => window.touchDrive.getState().running), true);
      assert((await page.evaluate(() => Math.abs(window.obbyQA.sample.vz))) > 7);
      const shift = async (radius) =>
        cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ id: 1, x: origin.x, y: origin.y - 44 * radius }],
        });
      await shift(0.85);
      assert.equal(await page.evaluate(() => window.touchDrive.getState().running), true);
      await shift(0.74);
      await page.waitForFunction(() => !window.touchDrive.getState().running, null, {
        timeout: 2000,
      });
      assert.equal(await page.evaluate(() => window.touchDrive.getState().running), false);
      await stop();
      assert.equal(await page.evaluate(() => window.touchDrive.getState().running), false);
      await page.evaluate(() => window.settings.setState({ joystickSensitivity: 1 }));
      await move("z", -1, 1);
    } else {
      await page.keyboard.down("Shift");
      await move("z", -1);
    }
    await page.waitForFunction(
      () =>
        window.three.scene.getObjectByName("CharacterVisual").getObjectByName("Body")?.rotation.x >
        0.09,
      null,
      { timeout: 3000 },
    );
    const runPose = await page.evaluate(() => {
      const scene = window.three.scene.getObjectByName("CharacterVisual");
      return {
        speed: Math.hypot(window.obbyQA.sample.vx, window.obbyQA.sample.vz),
        lean: scene.getObjectByName("Body")?.rotation.x,
        arm: scene.getObjectByName("RightArm")?.rotation.x,
        leg: scene.getObjectByName("RightLeg")?.rotation.x,
      };
    });
    assert(runPose.speed > 7, JSON.stringify(runPose));
    assert(runPose.lean > 0.09, JSON.stringify(runPose));
    const swing = await (
      await page.waitForFunction(
        (pose) => {
          const avatar = window.three.scene.getObjectByName("CharacterVisual");
          const arm = avatar.getObjectByName("RightArm").rotation.x,
            leg = avatar.getObjectByName("RightLeg").rotation.x;
          return Math.abs(arm - pose.arm) > 0.1 && Math.abs(leg - pose.leg) > 0.1 && { arm, leg };
        },
        runPose,
        { timeout: 2000 },
      )
    ).jsonValue();
    assert(
      Math.abs(swing.arm - runPose.arm) > 0.1 && Math.abs(swing.leg - runPose.leg) > 0.1,
      "arms and legs visibly stride",
    );
    await page.screenshot({ path: `${output}/${label}-running.png` });
    await stop();
    if (!mobile) await page.keyboard.up("Shift");
    await page.evaluate(() => {
      window.townTransport = (op, data) => {
        if (op !== "jobs") return { events: [], gameDay: 1, kas: { cash: null } };
        window.picks ??= 0;
        if (data.action === "pick") window.picks++;
        return {
          jobs: {
            basket: { mangga: window.picks },
            fishForSale: [],
            kuli: null,
            regrowMs: window.picks ? { "mangga-1": 45000 } : {},
          },
          kas: { cash: null },
        };
      };
      window.obbyQA.place(95, 0.94, 104);
    });
    const pick = async () => {
      if (mobile) await page.locator(".context-action-button").tap();
      else await page.keyboard.press("f");
    };
    await page.getByRole("button", { name: /Petik Mangga/ }).waitFor({ timeout: 5000 });
    await page.waitForFunction(() => Math.abs(window.three.camera.position.x - 95) < 5);
    await page.waitForTimeout(500);
    await pick();
    await page.locator(".timing-ring").waitFor();
    await pick();
    await page.waitForFunction(() => !window.jobs.getState().harvest);
    assert.equal(await page.evaluate(() => window.picks ?? 0), 0);
    await pick();
    await page.locator(".timing-ring").waitFor();
    await page.screenshot({ path: `${output}/${label}-fruit.png` });
    await page.evaluate(async () => {
      const { harvest } = window.jobs.getState();
      await new Promise((r) => setTimeout(r, harvest.greenAt - Date.now() - 65));
    });
    await pick();
    await page.getByText(/Mangga matang lagi/).waitFor({ timeout: 3500 });
    assert.equal(await page.evaluate(() => window.picks), 1);
    await page.evaluate(() => {
      window.obbyQA.place(26, 0.95, -8);
      window.game.getState().setToast(null);
      window.showDebits("cash", 64500, "STAFF_RESTOCK=64500");
      window.dailyRecap = {
        date: "2026-12-15",
        warung: { sales: 378200, costs: 415900, profit: -37700 },
      };
      window.account.setState({ user: { id: "qa", guest: false } });
    });
    await page.getByText("Kulakan oleh kurir").waitFor();
    await page.waitForTimeout(400);
    assert.equal(await page.locator(".daily-recap").count(), 0);
    const seenDay = () => page.evaluate(() => localStorage.getItem("world-recap-seen:qa"));
    assert.equal(await seenDay(), null, "A queued recap has not been seen yet");
    await page.screenshot({ path: `${output}/${label}-debit.png` });
    const recap = page.getByRole("dialog", { name: "Rekap harian" });
    await recap.waitFor({ timeout: 5000 });
    await page.waitForTimeout(300);
    assert.equal(await page.locator(".spending-notice").count(), 0);
    assert.ok(await seenDay());
    assert.equal(await recap.locator("time").getAttribute("datetime"), "2026-12-15");
    assert.equal(await recap.locator(".daily-recap-result dd").innerText(), "Rp37.700");
    await page.screenshot({ path: `${output}/${label}-recap.png` });
    await press("Lihat laporan");
    await page
      .getByRole("button", { name: "Untung/rugi", pressed: true })
      .waitFor({ timeout: 4000 });
    assert.deepEqual(errors, []);
    report.push({
      label,
      viewport: [width, height],
      physicsHz: await page.evaluate(() => window.obbyQA.physicsHz),
      dock: reached.y,
      catch: "Basic · 12.5 cm",
      retryCount: 1,
      runPose,
      errors,
    });
    await page.close();
  }
  await writeFile(output + "/report.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
