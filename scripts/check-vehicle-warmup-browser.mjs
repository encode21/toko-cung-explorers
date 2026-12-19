// First-appearance hitches of road vehicles and the city's draw-call cost, on the real renderer.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const server = await createServer({
  configFile: false,
  root: root + "/tests/fixtures/vehicle-warmup",
  publicDir: root + "/public",
  cacheDir: "/tmp/tokocung-vehicle-warmup-vite-cache",
  plugins: [react()],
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
async function open(device, query = "") {
  const [width, height] = devices[device];
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: device === "mobile",
    isMobile: device === "mobile",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url + query);
  await page.waitForFunction(() => window.warmupQA?.frames > 60, null, { timeout: 120000 });
  return page;
}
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
try {
  await (await open("desktop", "?city")).close(); // Prebundle first so Vite never reloads mid-run.
  for (const device of Object.keys(devices)) {
    let page = await open(device, process.env.COLD ? "" : "?warm");
    const started = Date.now();
    if (!process.env.COLD) {
      await page.evaluate(() => window.warmupQA.warm.setState({ scene: true }));
      await page.waitForFunction(() => window.warmupQA.warm.getState().done === 6);
      console.log(device, "warm in ms", Date.now() - started);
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
    for (const kind of ["city-car", "family-mpv", "baja-ev", "angkot", "truck"]) {
      await page.evaluate((k) => {
        window.warmupQA.gaps.length = 0;
        window.warmupQA.spawn(k);
      }, kind);
      await page.waitForTimeout(3000);
      rows.push({ kind, ...(await stats(page)) });
      await page.evaluate(() => window.warmupQA.spawn(null));
      await page.waitForTimeout(400);
    }
    console.table(rows);
    if (!process.env.COLD)
      for (const { kind, worstMs } of rows) assert(worstMs < 150, `${kind}: ${worstMs} ms hitch`);
    await page.close();
    page = await open(device, "?city");
    await page.waitForTimeout(6000);
    const city = [];
    for (const [spot, p, t] of [
      ["toko", [0, 3.5, 30], [0, 1, 12]],
      ["jalan", [-46, 3.2, 18.3], [27, 1, 21]],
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
  // A failed download counts as handled: entry must never wait on one broken file.
  const page = await browser.newPage();
  await page.route("**/mikrotrans.glb", (route) => route.abort());
  await page.goto(url + "?warm");
  await page.waitForFunction(() => window.warmupQA?.frames > 10);
  await page.evaluate(() => window.warmupQA.warm.setState({ scene: true }));
  await page.waitForFunction(() => window.warmupQA.warm.getState().done === 6);
  console.log("PASS: entry survives a blocked vehicle file");
  if (errors.length) throw new Error(errors.join("\n"));
} finally {
  await browser.close();
  await server.close();
}
