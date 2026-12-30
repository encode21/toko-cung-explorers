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
    ["cisarua", "main", 133],
    ["perkebunan", "main", 490, 0.48],
    ["lembah", "main", 400, 1.17, 13],
    ["panorama-puncak", "main", 378, 0.92, 15],
    ["panorama-teh", "main", 486, 1.55, 14],
    ["lereng", "main", 369, 0.76],
    ["kebun", "main", 1040, -0.83],
    ["puncak", "main", 369],
    ["gunung-mas", "main", 435],
    ["rancabali", "main", 1040],
    ["situ", "main", 1214, 1.16],
    ["simpang", "main", 1228],
    ["pantai", "coast", 450, 0.51],
    ["batu", "high", 620],
    ["malang", "town", 108, 1.45],
    ["pakis", "pakis", 146],
  ]) {
    await page.evaluate(([r, i, a, height]) => window.move(r, i, a, height), [r, i, a, height]);
    await page.waitForFunction(
      (name) => window.ready(name),
      name === "situ" ? "Saung" : "TouringRoad",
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
    await page.screenshot({ path: output + "/" + name + ".jpg", quality: 92 });
    console.log(name);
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
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
