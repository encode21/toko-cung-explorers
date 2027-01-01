// Puddle reflections in the gang, at Bundaran HI and in Bromo: seen after rain, only on High.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const output = process.env.QA_OUTPUT || "/tmp/puddles";
await mkdir(output, { recursive: true });
// Eye | target. Bromo heights are above the ground.
const views = {
  // Toko Cung is heavy already: no second scene may be drawn there.
  toko: ["kota", "9,2.3,21|-1,3.6,0"],
  gang: ["gang", "6001.5,1.7,3034|6000,0.6,3014"],
  hi: ["kota", "-141,2.2,-978.5|-160,0.5,-997"],
  jalan: ["kota", "-155,1.7,-826|-152.5,0.2,-837"],
  bromo: ["bromo", "-3585,1.8,-2323|-3596,0.2,-2312"],
};
const server = await createServer({
  configFile: false,
  cacheDir: root + "node_modules/.vite-travel",
  root: root + "tests/fixtures/travel-photos",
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
    port: 4276,
    strictPort: true,
    hmr: false,
    watch: null,
    fs: { allow: [root] },
  },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
const modules = {
  budget: "/@fs" + root + "src/game/engine/AdaptiveQuality.tsx",
  mirror: "/@fs" + root + "src/game/weather/ground-mirror.ts",
};
const errors = [];
const warnings = new Set();
try {
  const check = async (name, weather) => {
    const [place, view] = views[name];
    const [eye, at] = view.split("|");
    const page = await browser.newPage({ viewport: { width: 1000, height: 750 } });
    page.on("pageerror", (e) => errors.push(name + ": " + e.message));
    page.on("console", (m) => {
      if (!/WebGL|GL_|shader/i.test(m.text())) return;
      if (m.type() === "error") errors.push(m.text().slice(0, 900));
      else warnings.add(`${name}: ${m.text().slice(0, 300)}`);
    });
    await page.goto(
      `${server.resolvedUrls.local[0]}?place=${place}&eye=${eye}&at=${at}&koko=0,0,0&weather=${weather}`,
    );
    await page
      .waitForFunction(() => window.three, null, { timeout: 90000 })
      .catch(async (error) => {
        await page.screenshot({ path: `${output}/${name}-${weather}-failed.png` });
        throw error;
      });
    await page.waitForTimeout(12000);
    for (const tier of ["MEDIUM", "HIGH"]) {
      const result = await page.evaluate(
        async ([modules, tier]) => {
          const { useRenderBudget } = await import(modules.budget);
          const { groundMirror, freeGroundMirror } = await import(modules.mirror);
          useRenderBudget.setState({ tier, sharp: true });
          freeGroundMirror();
          await new Promise((done) => setTimeout(done, 2500));
          const { gl, scene, camera } = window.three;
          const ctx = gl.getContext(),
            pixel = new Uint8Array(4);
          const before = ctx.getError();
          gl.info.autoReset = false;
          gl.info.reset();
          const draw = () => gl.render(scene, camera);
          const settle = () => ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixel);
          draw();
          const calls = gl.info.render.calls;
          gl.info.autoReset = true;
          settle();
          const start = performance.now();
          for (let i = 0; i < 20; i++) draw();
          // A point on the pool at Bundaran HI.
          ctx.readPixels(430, 370, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixel);
          return {
            pool: pixel[0] + pixel[1] + pixel[2],
            tier,
            reflects: !!groundMirror.map.value,
            calls,
            ms: +((performance.now() - start) / 20).toFixed(2),
            before,
            error: ctx.getError(),
          };
        },
        [modules, tier],
      );
      console.log(name, weather, result);
      await page.screenshot({ path: `${output}/${name}-${weather}-${tier}.png` });
      assert.equal(result.error, 0);
      if (name === "hi") assert.ok(result.pool > 150, "the pool is black");
      const expected =
        tier === "HIGH" && (name === "hi" || (weather !== "clear" && name !== "toko"));
      assert.equal(result.reflects, expected, `${name} ${weather} ${tier}`);
    }
    await page.close();
  };
  // Puddles stay for a while after the rain. The pool at Bundaran HI reflects in dry weather too.
  await Promise.all(Object.keys(views).map((name) => check(name, "rainbow")));
  await Promise.all(["hi", "gang"].map((name) => check(name, "clear")));
  assert.deepEqual(errors, []);
  assert.ok(![...warnings].some((text) => text.includes("GL_INVALID")), "WebGL errors");
  console.log("PASS puddles");
} finally {
  console.log([...warnings].slice(0, 12));
  if (errors.length) console.log(errors.slice(0, 4));
  await browser.close();
  await server.close();
}
