// Contact sheets of every avatar falling off and lifting a motorcycle. Look at the pictures.
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const output = process.env.QA_OUTPUT || "/tmp/bike-fall";
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  root: root + "tests/fixtures/bike-fall",
  publicDir: root + "public",
  cacheDir: root + "node_modules/.vite-bike-fall",
  plugins: [react()],
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  resolve: {
    alias: [
      { find: "@tanstack/react-start", replacement: root + "tests/fixtures/hud/server-fn.ts" },
      { find: "@/services/world/client", replacement: root + "tests/fixtures/hud/client.ts" },
      { find: "@/game/core/api.functions", replacement: root + "tests/fixtures/hud/core-api.ts" },
      { find: "@", replacement: root + "src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null, fs: { allow: [root] } },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
const errors = [];
const moments = {
  crash: [100, 300, 480, 750, 950, 1250, 1600, 1850, 2150, 2400],
  slide: [100, 300, 600, 1200, 1700, 2000, 2300, 2600, 2900, 3100],
  lift: [100, 350, 600, 800, 950, 1100, 1250, 1450, 1900, 2600],
};
try {
  // One page per story, side by side.
  await Promise.all(
    Object.entries(moments).map(async ([kind, ages]) => {
      const page = await browser.newPage({ viewport: { width: 1500, height: 400 } });
      page.on("pageerror", (e) => errors.push(e.stack));
      const view = kind === "lift" ? "&eye=1.5,2.6,-8&x=5.5" : "";
      await page.goto(`${server.resolvedUrls.local[0]}?kind=${kind}${view}`);
      await page.waitForFunction(() => window.fallQA, null, { timeout: 20000 });
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(7000);
      for (const age of ages) {
        await page.evaluate((age) => (window.fallQA.age = age), age);
        await page.waitForTimeout(500);
        await page.screenshot({ path: `${output}/${kind}-${String(age).padStart(4, "0")}.png` });
      }
    }),
  );
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) throw new Error([...new Set(errors)].join("\n").slice(0, 2000));
