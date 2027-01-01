// Landscape checks for the streamed road, both forks and the rest areas.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const output = process.env.QA_OUTPUT || "/tmp/touring";
const server = await createServer({
  configFile: false,
  cacheDir: root + "node_modules/.vite-touring",
  root: root + "tests/fixtures/touring",
  publicDir: root + "public",
  plugins: [react(), tailwind()],
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  resolve: {
    alias: [
      { find: "@tanstack/react-start", replacement: root + "tests/fixtures/hud/server-fn.ts" },
      { find: "@/services/world/client", replacement: root + "tests/fixtures/mountain/client.ts" },
      {
        find: "@/services/aiApi/npc.functions",
        replacement: root + "tests/fixtures/hud/npc-api.ts",
      },
      { find: "@/game/core/api.functions", replacement: root + "tests/fixtures/hud/core-api.ts" },
      { find: "@", replacement: root + "src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: {
    host: "127.0.0.1",
    port: 0,
    strictPort: true,
    hmr: false,
    watch: null,
    fs: { allow: [root] },
  },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  await mkdir(output, { recursive: true });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
  page.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 200));
  });
  await page.goto(server.resolvedUrls.local[0] + "?worldTime=08:00");
  await page.waitForFunction(() => !!window.move);
  for (const [name, r, i, a = 0, height = 0] of [
    ["gerbang", "main", 0],
    ["lalu-lintas", "main", 369],
    ["cipanas", "main", 629, 0.64],
    ["cianjur", "main", 805, 0.54],
    ["soreang", "main", 975, -0.78],
    ["ciwidey", "main", 1157, 0.55],
    ["kebun-apel", "high", 960, 0.85],
    ["lembah-batu", "high", 984, 1.26, 11],
    ["dermaga", "main", 1496, 1.56, 8],
    ["balekambang", "coast", 847, -1.04, 6],
    ["teluk", "coast", 1063, -1.2, 6],
    ["kayutangan", "town", 57],
    ["jami", "town", 99, -0.2],
    ["sawah-pakis", "pakis", 94, 0.92],
    ["cisarua", "main", 133],
    ["perkebunan", "main", 490, 0.48],
    ["lembah", "main", 400, 1.17, 13],
    ["panorama-puncak", "main", 378, 0.92, 15],
    ["panorama-teh", "main", 486, 1.55, 14],
    ["lereng", "main", 369, 0.76],
    ["kebun", "main", 1322, -0.83],
    ["puncak", "main", 369],
    ["gunung-mas", "main", 435],
    ["rancabali", "main", 1322],
    ["situ", "main", 1496, 1.16],
    ["simpang", "main", 1510],
    ["pantai", "coast", 818, 0.51],
    ["batu", "high", 936],
    ["malang", "town", 99, 1.45],
    ["alun-malang", "town", 99, -1.27],
    ["pakis", "pakis", 146],
  ]) {
    if (name === "lalu-lintas") await page.evaluate(() => window.schedule());
    await page.evaluate(([r, i, a, height]) => window.move(r, i, a, height), [r, i, a, height]);
    await page.waitForFunction(
      (name) => window.ready(name),
      name === "gerbang" ? "JakartaBuildings" : name === "situ" ? "Saung" : "TouringRoad",
    );
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          let n = 0;
          function frame() {
            if (++n > 6) resolve();
            else requestAnimationFrame(frame);
          }
          frame();
        }),
    );
    if (name === "gerbang") {
      assert.deepEqual(await page.evaluate(() => window.clearance(0)), []);
    }
    if (name === "lalu-lintas") {
      const distances = await page.evaluate(() => window.clearance(369));
      assert.ok(
        distances.every((d) => d > 6.85 && d < 7.4),
        JSON.stringify(distances),
      );
      await page.waitForFunction(() => window.traffic().length > 0, null, { timeout: 4800 });
      const before = await page.evaluate(() => window.traffic());
      assert.ok(before.length <= 2);
      await page.waitForTimeout(1250);
      await page.waitForFunction(() => window.nearTraffic(), null, { timeout: 18000 });
      const after = await page.evaluate(() => window.traffic());
      assert.ok(
        after.some(
          ([id, p]) =>
            id === before[0][0] && Math.hypot(p.x - before[0][1].x, p.z - before[0][1].z) > 1,
        ),
      );
    }
    await page.screenshot({ path: output + "/" + name + ".jpg", quality: 92 });
    if (name === "situ") {
      await page.evaluate(() => window.lakeside());
      await page.waitForTimeout(450);
      await page.screenshot({ path: output + "/tepi-situ.jpg", quality: 94 });
      await page.waitForFunction(() => window.ready("PatenggangLaunch"));
      // The launch waits at the pier between tours.
      const [berth] = await page.evaluate(() => window.launch());
      await page.waitForFunction((x) => Math.abs(window.launch()[0] - x) > 1, berth, {
        timeout: 40000,
      });
      const start = await page.evaluate(() => window.launch(true));
      await page.waitForTimeout(450);
      const end = await page.evaluate(() => window.launch());
      assert.ok(end.every(Number.isFinite));
      assert.ok(
        end.every((value, i) => value !== start[i]),
        "cruise, heave, pitch and roll",
      );
      await page.screenshot({ path: output + "/kapal-situ.jpg", quality: 94 });
    }
    if (name === "alun-malang") {
      await page.waitForFunction(() => window.ready("MalangPool") && window.ready("MalangGarden"));
      await page.evaluate(() => window.sceneTime.setWorldTime("18:21"));
      await page.waitForTimeout(550);
      await page.screenshot({ path: output + "/alun-malang-senja.jpg", quality: 92 });
      await page.evaluate(() => window.sceneTime.setWorldTime("08:00"));
    }
    console.log(name);
  }
  for (const [name, i, time] of [
    ["pagi", 369, "07:15"],
    ["lembah-pagi", 396, "07:12"],
    ["tikungan", 319, "09:00"],
    ["gunung-mas-pagi", 435, "07:32"],
    ["gunung-mas-siang", 435, "12:30"],
    ["gunung-mas-sore", 435, "16:43"],
    ["gunung-mas-malam", 435, "21:00"],
    ["hutan", 195, "16:55"],
    ["rancabali-sore", 1322, "16:55"],
  ]) {
    await page.evaluate(
      ([i, time]) => {
        window.sceneTime.setWorldTime(time);
        window.move("main", i);
      },
      [i, time],
    );
    await page.waitForTimeout(600);
    await page.screenshot({ path: output + "/" + name + ".jpg", quality: 94 });
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(() => {
    window.sceneTime.setWorldTime("21:00");
    window.move("main", 370, 0);
    window.showPanel();
  });
  await page.waitForFunction(() => !!document.querySelector(".touring-panorama"));
  await page.waitForTimeout(750);
  await page.screenshot({ path: output + "/malam.jpg", quality: 94 });
  await page.evaluate(() => window.convoy());
  await page.waitForFunction(() => window.lights() >= 4);
  await page.screenshot({ path: output + "/lampu.jpg", quality: 94 });
  await page.evaluate(() => window.rear());
  await page.waitForTimeout(330);
  await page.screenshot({ path: output + "/belakang.jpg", quality: 94 });
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.evaluate(() => window.sceneTime.setWorldTime("09:30"));
  await page.getByRole("button", { name: "Rekam panorama" }).click();
  await page.waitForTimeout(4800);
  await page.screenshot({ path: output + "/panorama.jpg", quality: 94 });
  await page.getByRole("button", { name: /Stop/ }).waitFor({ state: "hidden" });
  const download = page.waitForEvent("download");
  await page.getByText("Simpan video").click();
  const file = await download;
  await file.saveAs(output + "/" + file.suggestedFilename());
  await page.getByRole("button", { name: "Tutup rekaman" }).click();
  await page.getByRole("button", { name: "Rekam panorama" }).waitFor();
  await page.evaluate(() => window.sceneTime.setWorldTime("07:05"));
  for (const [name, index] of [
    ["mas", 1],
    ["ciwidey", 2],
    ["situ", 3],
    ["batu", 4],
    ["pantai", 5],
  ]) {
    if (index === 3) await page.setViewportSize({ width: 844, height: 390 });
    await page.evaluate((i) => window.park(i), index);
    await page.waitForFunction(() => window.ready("Saung"));
    await page.waitForTimeout(500);
    const hits = await page.evaluate((i) => window.restClearance(i), index);
    for (const wood of ["bench", "post", "lamp", "rail", "seat"])
      assert.ok(hits[wood] > 0.8 && hits[wood] < 1.6, name + " " + wood + JSON.stringify(hits));
    for (const gap of ["entrance", "shelter", "left", "right", "pier"])
      assert.equal(hits[gap], null, name + " " + gap);
    await page.getByRole("button", { name: "Panorama udara" }).click();
    const shutter = page.getByRole("button", { name: "Ambil foto" });
    await shutter.waitFor();
    await page.waitForTimeout(750);
    await page.screenshot({ path: output + "/parkir-" + name + ".jpg", quality: 94 });
    if (index === 1 || index === 3) {
      await page.locator("[data-photo-frame]").press("ArrowUp");
      await page.locator("[data-photo-frame]").press("ArrowRight");
      await shutter.click();
      await page.getByAltText("Hasil foto di Toko Cung").waitFor();
      const save = page.waitForEvent("download");
      await page.getByRole("button", { name: "Unduh" }).click();
      await (await save).saveAs(output + "/udara-" + name + ".png");
    }
    await page.getByRole("button", { name: "Tutup kamera" }).click();
    await page.getByRole("button", { name: "Panorama udara" }).waitFor();
    if (index === 1) {
      await page.evaluate(() => window.sceneTime.setWorldTime("20:30"));
      await page.getByRole("button", { name: "Panorama udara" }).click();
      await shutter.waitFor();
      await page.waitForTimeout(450);
      await page.screenshot({ path: output + "/parkir-malam.jpg", quality: 94 });
      await page.getByRole("button", { name: "Tutup kamera" }).click();
      await page.evaluate(() => window.sceneTime.setWorldTime("07:05"));
    }
    console.log("parking", name);
  }
  // Same bend and two fixed cameras for sunrise and lighting regressions.
  await page.setViewportSize({ width: 1280, height: 736 });
  for (const [name, time] of [
    ["pagi", "07:05"],
    ["siang", "12:30"],
    ["malam", "21:00"],
    ["hujan", "07:05"],
  ]) {
    if (name === "pagi" || name === "hujan") {
      const weather = name === "hujan" ? "rain" : "clear";
      await page.goto(server.resolvedUrls.local[0] + "?worldTime=" + time + "&weather=" + weather);
      await page.waitForFunction(() => !!window.estate);
    }
    await page.evaluate((t) => window.sceneTime.setWorldTime(t), time);
    for (const drone of [false, true]) {
      await page.evaluate((d) => window.estate(1001, d), drone);
      await page.waitForFunction(
        () => window.ready("TouringRoad") && window.ready("VehicleLensGlow"),
      );
      await page.waitForTimeout(750);
      await page.screenshot({
        path: output + "/rancabali-" + name + (drone ? "-drone" : "-motor") + ".jpg",
        quality: 96,
      });
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
