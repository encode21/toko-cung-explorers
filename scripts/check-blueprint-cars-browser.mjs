import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const output = process.env.QA_OUTPUT || root + "/docs/qa/blueprint-vehicles";
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  root: root + "/tests/fixtures/blueprint-cars",
  publicDir: root + "/public",
  cacheDir: "/tmp/tokocung-blueprint-vite-cache",
  plugins: [react()],
  // Prebundle the wheel loader so the first visit can finish without a Vite reload.
  optimizeDeps: {
    include: ["three/addons/libs/meshopt_decoder.module.js", "three/addons/loaders/GLTFLoader.js"],
  },
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  resolve: {
    alias: [
      { find: "@tanstack/react-start", replacement: root + "/tests/fixtures/hud/server-fn.ts" },
      { find: "@/services/world/client", replacement: root + "/tests/fixtures/hud/client.ts" },
      { find: "@/game/core/api.functions", replacement: root + "/tests/fixtures/hud/core-api.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null, fs: { allow: [root] } },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [],
  images = [],
  doors = [];

async function checkTraffic(memory) {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  await page.addInitScript((value) => {
    Object.defineProperty(navigator, "deviceMemory", { value });
    Object.defineProperty(navigator, "hardwareConcurrency", { value: 8 });
  }, memory);
  page.on("pageerror", (error) => errors.push(error.message));
  const loaded = new Set();
  page.on("response", (r) => {
    if (r.ok()) loaded.add(new URL(r.url()).pathname);
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.carsQA?.model && window.carsQA?.renderer);
  await page.evaluate(() => (window.carsQA.renderer.shadowMap.enabled = false));
  const results = {};
  for (const npc of [true, false]) {
    for (const model of ["sedan", "family-mpv", "baja-ev", "sport", "cung-rx7", "cung-supra"]) {
      await page.evaluate(([kind, traffic]) => window.carsQA.model(kind, traffic), [model, npc]);
      await page.waitForFunction(
        (kind) => window.carsQA.current === kind && window.carsQA.ready(),
        model,
      );
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      const name = model + (npc ? "-npc" : "-player");
      const triangles = await page.evaluate(() => window.carsQA.renderer.info.render.triangles);
      assert(triangles > 20000, name + " must render the GLB");
      if (npc) {
        assert.equal(loaded.has(`/assets/vehicles/fleet/traffic-${model}.glb`), memory === 4);
      }
      results[name] = triangles;
      await page.screenshot({ path: `${output}/${memory}gb-${name}.png` });
    }
  }
  await page.close();
  return results;
}

async function checkBlueprints() {
  const page = await browser.newPage({ viewport: { width: 800, height: 520 } });
  page.on("pageerror", (e) => errors.push(e.message));
  const loaded = new Set();
  page.on("response", (r) => {
    if (r.ok()) loaded.add(new URL(r.url()).pathname);
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.carsQA?.model);
  const names = await page.evaluate(() => window.carsQA.names);
  for (const [model, name] of Object.entries(names)) {
    await page.evaluate((model) => {
      window.carsQA.model(model);
      window.carsQA.view(false);
    }, model);
    await page.waitForFunction(
      (model) => window.carsQA.current === model && window.carsQA.ready(),
      model,
    );
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const buffer = await page.screenshot({ path: `${output}/${model}.png` });
    images.push({ model, name, data: buffer.toString("base64") });
    await page.evaluate(() => window.carsQA.view(true));
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${output}/${model}-rear.png` });
    await page.evaluate((model) => {
      window.carsQA.view(false);
      window.carsQA.door(["city-car", "sedan"].includes(model) ? 2 : 0);
    }, model);
    await page.waitForTimeout(200);
    const angle = await page.evaluate(() => window.carsQA.doorAngle());
    assert(
      angle > 1 && angle < 1.1,
      `${model}: boarding opens the physical door, including a rear passenger's shared front door`,
    );
    doors.push({ model, angle });
    if (model === "luxury-van") {
      const closed = await page.evaluate(() => window.carsQA.rearDoorZ());
      await page.evaluate(() => window.carsQA.door(2));
      await page.waitForFunction(
        (z) => window.carsQA.rearDoorZ() < z - 1 && window.carsQA.doorAngle() < 0.001,
        closed,
      );
      await page.screenshot({ path: output + "/alphard-sliding.png" });
      await page.evaluate(() => window.carsQA.door(null));
      await page.waitForFunction((z) => Math.abs(window.carsQA.rearDoorZ() - z) < 0.001, closed);
    }
  }
  // Traffic passes a fleet colour and no RideVehicle. Verify that this route
  // loads each lightweight model instead of the old procedural body.
  for (const [model, file] of [
    ["baja-ev", "mazda-3-hatchback-2020-lite.glb"],
    ["family-mpv", "toyota-innova-zenix-2023-lite.glb"],
    ["city-car", "wuling-air-ev-lite.glb"],
  ]) {
    await page.evaluate((kind) => window.carsQA.model(kind, true), model);
    await page.waitForFunction(
      (kind) => window.carsQA.current === kind && window.carsQA.ready(),
      model,
    );
    assert(loaded.has("/assets/vehicles/garage/" + file), model + " traffic uses the GLB");
    await page.screenshot({ path: output + "/" + model + "-npc.png" });
  }
  assert.deepEqual(errors, []);
  await page.setViewportSize({ width: 1600, height: 850 });
  await page.setContent(`<html lang="id"><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;background:#101d29;color:#eef4f7;font-family:Arial,sans-serif;padding:42px 48px}
    .tag{font-size:12px;letter-spacing:3px;color:#77c9e2;margin:0 0 12px}h1{font-size:38px;font-weight:600;margin:0 0 10px}
    .intro{font-size:17px;color:#b5c6d2;margin:0 0 30px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:22px}
    article{border:1px solid #354756;border-radius:16px;overflow:hidden;background:#1c2c39}img{display:block;width:100%;aspect-ratio:800/520}
    .label{padding:18px 20px 21px}.num{font-size:11px;color:#77c9e2;margin-bottom:8px;letter-spacing:2px}h2{font-size:19px;margin:0;font-weight:500}
    footer{margin-top:27px;display:flex;justify-content:space-between;color:#91a8b9;font-size:13px}
  </style><p class="tag">TOKO CUNG WORLD · VEHICLE DESIGN</p><h1>Koleksi mobil Toko Cung</h1>
  <p class="intro">Proporsi mengikuti referensi • Panel membulat • Kaca gelap • Detail lampu dan pelek</p><div class="grid">${images.map((v, i) => `<article><img src="data:image/png;base64,${v.data}"><div class="label"><div class="num">${String(i + 1).padStart(2, "0")} / ${images.length}</div><h2>${v.name}</h2></div></article>`).join("")}</div><footer><span>Render model 3D yang dipakai di dalam game</span><span>${new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}</span></footer></html>`);
  await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
  await page.screenshot({ path: output + "/preview.png", fullPage: true });
  await writeFile(
    output + "/render.json",
    JSON.stringify({ errors, models: images.map((v) => v.model), doors }, null, 2),
  );
  console.log(
    "PASS: " +
      images.length +
      " actual vehicle renders and door animations; preview saved to " +
      output,
  );
}

try {
  if (process.env.QA_4GB === "1") {
    const standard = await checkTraffic(8);
    const constrained = await checkTraffic(4);
    assert.deepEqual(errors, []);
    for (const [name, triangles] of Object.entries(standard)) {
      if (name.endsWith("-npc")) assert(constrained[name] < triangles * 0.6, name);
      else assert.equal(constrained[name], triangles, name);
    }
    await writeFile(output + "/traffic.json", JSON.stringify({ standard, constrained }, null, 2));
    console.log("PASS: lighter NPCs and unchanged player geometry", output);
  } else await checkBlueprints();
} finally {
  await browser.close();
  await server.close();
}
