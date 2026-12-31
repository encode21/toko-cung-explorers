// The soft photo background, in the real mountain scene: same colours, sharp player, clean close.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const fixture = root + "/tests/fixtures/mountain";
const output = process.env.MOUNTAIN_QA_OUTPUT || "/tmp/tokocung-photo-lens-qa";
const port = Number(process.env.MOUNTAIN_QA_PORT || 4261);
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  root: fixture,
  cacheDir: "/tmp/tokocung-photo-lens-vite-cache",
  publicDir: root + "/public",
  plugins: [react(), tailwind()],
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
      { find: "@/services/world/client", replacement: fixture + "/client.ts" },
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
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`http://127.0.0.1:${port}/?lighting`);
  await page.waitForFunction(() => window.mountainQA?.ready, null, { timeout: 60000 });
  await page.evaluate(() => {
    const p = window.plan.summit.position;
    window.game.getState().requestTeleport([p[0], p[1] + 0.83, p[2]]);
  });
  await page.waitForFunction(() => window.game.getState().playerPos[1] > 50);
  await page.evaluate(() => window.hud.getState().setSheet("camera"));
  await page.waitForFunction(() => window.photo.getState().ready);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: output + "/selfie.png" });
  const result = await page.evaluate(async (file) => {
    const { photoLens } = await import("/@fs" + file);
    const { gl, scene, camera } = window.three;
    const ctx = gl.getContext(),
      w = ctx.drawingBufferWidth,
      h = ctx.drawingBufferHeight;
    const read = () => {
      const data = new Uint8Array(w * h * 4);
      ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, data);
      return data;
    };
    const lens = (focus) => {
      photoLens.focus = focus;
      for (let i = 0; i < 60; i++) photoLens.draw(scene, camera);
      return read();
    };
    const difference = (a, b, x0, x1, y0, y1) => {
      let sum = 0,
        n = 0;
      for (let y = Math.floor(y0 * h); y < y1 * h; y++)
        for (let x = Math.floor(x0 * w); x < x1 * w; x++, n++)
          for (let c = 0; c < 3; c++)
            sum += Math.abs(a[4 * (y * w + x) + c] - b[4 * (y * w + x) + c]) / 3;
      return sum / n;
    };
    const subject = photoLens.focus;
    gl.render(scene, camera);
    const plain = read();
    const flat = lens(1e6),
      soft = lens(subject);
    return {
      subject,
      samples: ctx.getContextAttributes().antialias,
      glError: ctx.getError(),
      colours: difference(plain, flat, 0, 1, 0, 1),
      background: difference(flat, soft, 0, 0.35, 0, 1),
      player: difference(flat, soft, 0.48, 0.52, 0.45, 0.6),
    };
  }, root + "src/game/photo/photo-lens.ts");
  console.log(result);
  assert(result.subject > 0.5 && result.subject < 2.5, "a selfie focuses on the player");
  assert.equal(result.glError, 0);
  assert(result.colours < 1, "an unfocused lens matches the normal picture");
  assert(result.background > 3 * Math.max(0.2, result.player), "only the background softens");
  await page.getByRole("button", { name: "Kamera Belakang", exact: true }).click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: output + "/rear.png" });
  await page.evaluate(() => window.hud.getState().setSheet(null));
  await page.waitForTimeout(500);
  await page.screenshot({ path: output + "/closed.png" });
  const closed = await page.evaluate(
    async (file) => (await import("/@fs" + file)).photoLens.draw,
    root + "src/game/photo/photo-lens.ts",
  );
  assert.equal(closed, null, "closing the camera frees the lens");
  assert.deepEqual(errors, []);
  console.log("PASS photo lens");
} finally {
  if (errors.length) console.log(errors.slice(0, 5));
  await browser.close();
  await server.close();
}
