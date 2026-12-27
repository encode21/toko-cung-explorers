// Optional browser harness: install Playwright separately or set PLAYWRIGHT_MODULE.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url)),
  qa = root + "/tests/fixtures/club";
const output = "/tmp/toko-venue-qa";
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  root: qa,
  publicDir: root + "/public",
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  plugins: [react(), tailwind()],
  resolve: {
    alias: [
      {
        find: "@/services/aiApi/npc.functions",
        replacement: root + "/tests/fixtures/hud/npc-api.ts",
      },
      { find: "@tanstack/react-start", replacement: root + "/tests/fixtures/hud/server-fn.ts" },
      { find: "@/game/core/api.functions", replacement: root + "/tests/fixtures/hud/core-api.ts" },
      { find: "@/services/world/client", replacement: qa + "/client.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: { host: "127.0.0.1", port: 4219, strictPort: true, fs: { allow: [root] } },
});
await server.listen();
const browser = await chromium.launch({
  headless: true,
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});

const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 740, height: 360 }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:4219/?night&worldTime=23:00&weather=rain");
  await page.waitForFunction(() => window.game?.getState().playerPos[0] > 40);
  await page.waitForTimeout(1800);
  const inspect = () => {
    const scene = window.three.scene;
    const car = scene.getObjectByName("vehicle-car");
    const road = [];
    const lenses = [];
    scene.traverse((o) => {
      if (o.name === "VehicleRoadLight")
        road.push({
          intensity: o.intensity,
          shadows: o.castShadow,
          x: o.position.x,
          z: o.position.z,
          target: o.target.position.toArray(),
        });
      if (o.name === "VehicleHeadlights")
        o.traverse((m) => {
          if (m.material?.emissiveIntensity) lenses.push(m.material.emissiveIntensity);
        });
    });
    const beams = !!car.getObjectByName("TwinRoadBeams");
    const glints = scene.getObjectByName("WetVehicleLights");
    return {
      glints: glints.visible ? glints.count : 0,
      fill: scene.getObjectByName("NightVisibilityFill").intensity,
      road,
      lenses,
      beams,
    };
  };
  const night = await page.evaluate(inspect);
  assert(night.fill > 0.7);
  assert(night.lenses.length >= 3);
  assert(night.road.length <= 2 && night.road.some((l) => l.intensity > 0));
  assert(night.road.every((l) => !l.shadows));
  assert(night.beams);
  assert.equal(night.glints, 6, "two headlamp and tail pairs plus a motorcycle");
  await page.screenshot({ path: output + "/night-visibility.png" });
  const changeDriver = async (active) => {
    await page.evaluate((value) => window.setNightDriver(value), active);
    await page.waitForFunction(
      (value) =>
        !!window.three.scene.getObjectByName("vehicle-car").getObjectByName("TwinRoadBeams") ===
        value,
      active,
    );
    // The light pool and the brake materials update on the next frame.
    await page.evaluate(() => new Promise(requestAnimationFrame));
    return page.evaluate(inspect);
  };
  const parked = await changeDriver(false);
  assert.equal(parked.glints, 2, "only motorcycle lights reflect");
  assert.equal(parked.lenses.length, 0, "front and rear lamps off");
  assert.equal(
    parked.road.filter((l) => l.intensity > 0).length,
    1,
    "motorcycle alone lights the road",
  );
  const back = await changeDriver(true);
  assert.equal(back.lenses.length, night.lenses.length);
  assert(back.road.every((l) => l.intensity > 0));
  await page.evaluate(() => window.sceneTime.setWorldTime("12:00"));
  await page.waitForTimeout(400);
  const day = await page.evaluate(inspect);
  assert.equal(day.glints, 0);
  assert.equal(day.fill, 0);
  assert(day.road.every((l) => l.intensity === 0));
  assert.equal(day.lenses.length, 0);
  await page.screenshot({ path: output + "/day-visibility.png" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: night venue lighting, driver exit and return, daytime lights off, mobile render",
    JSON.stringify(night),
  );
} finally {
  await browser.close();
  await server.close();
}
