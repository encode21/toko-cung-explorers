// Longest frame right after a hard crash. The dent must appear without a shader-compile stall.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const server = await createServer({
  configFile: false,
  logLevel: "error",
  root: root + "/tests/fixtures/blueprint-cars",
  publicDir: root + "/public",
  cacheDir: "/tmp/tokocung-crash-vite-cache",
  plugins: [react()],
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
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 520 } });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  page.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 300)));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.carsQA?.model);
  const worst = {};
  for (const model of ["sport", "sedan", "car"]) {
    await page.evaluate((m) => window.carsQA.model(m), model);
    await page.waitForFunction(
      (m) => window.carsQA.current === m && window.carsQA.renderer?.info.render.calls > 10,
      model,
    );
    // Let the GLB and its reflections finish, so only the crash is measured.
    await page.waitForTimeout(3000);
    worst[model] = await page.evaluate(
      async (damage) => {
        const { recordDent, repairVehicle } = await import(damage);
        const frame = () => new Promise((r) => requestAnimationFrame(r));
        const longest = async (count) => {
          let last = await frame(),
            max = 0;
          for (let i = 0; i < count; i++) {
            const now = await frame();
            max = Math.max(max, now - last);
            last = now;
          }
          return Math.round(max);
        };
        const idle = await longest(40);
        const programs = window.carsQA.renderer.info.programs.length;
        recordDent({ id: "ride-preview", x: 0.4, z: 1, power: 0.95, at: Date.now() });
        const crash = await longest(60);
        const compiled = window.carsQA.renderer.info.programs.length - programs;
        repairVehicle("ride-preview");
        await frame();
        return { idle, crash, compiled };
      },
      "/@fs" + root + "/src/game/vehicles/damage.ts",
    );
  }
  console.log(worst);
  for (const [model, { crash, compiled }] of Object.entries(worst)) {
    assert(compiled > 0, `${model}: the dent never reached the body`);
    assert(crash < 100, `${model}: a crash froze the picture for ${crash} ms`);
  }
} finally {
  await browser.close();
  await server.close();
}
