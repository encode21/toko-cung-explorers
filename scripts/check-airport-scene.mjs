// Stills of the airport. QA_OUTPUT=/tmp/airport node scripts/check-airport-scene.mjs
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const output = process.env.QA_OUTPUT || root + "docs/qa/airport";
// name: eye, target
const views = {
  parkir: "3106,4,-2989|3155,7,-2990",
  konter: "3156.75,2,-2990|3164,2,-2990",
  garbarata: "3206,4.4,-2990|3230,4.4,-2990",
  apron: "3212,10,-3020|3241,4,-2993",
  runway: "3474,27,-2410|3424,4,-2566",
  kabin: "3232,4,-2994|3235,3.96,-2994",
};
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  cacheDir: root + "node_modules/.vite-airport",
  root: root + "tests/fixtures/airport",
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
    port: 4272,
    strictPort: true,
    hmr: false,
    watch: null,
    fs: { allow: [root] },
  },
});
await server.listen();
const film = process.argv.includes("film");
let browser;
const errors = [];
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1100, height: 620 } });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  if (film) {
    // Stills from the jet film at these seconds on its own clock.
    await page.goto("http://127.0.0.1:4272/?film=1");
    for (const at of [1, 6, 14, 19, 24, 31, 34, 45, 54]) {
      await page.waitForFunction((t) => window.jetFilm?.t >= t, at, { timeout: 180000 });
      await page.screenshot({ path: `${output}/film-${at}.png` });
      console.log("film", at);
    }
  }
  for (const [name, view] of Object.entries(film ? {} : views)) {
    if (process.argv.length > 2 && !process.argv.includes(name)) continue;
    const [eye, at] = view.split("|");
    await page.goto(
      `http://127.0.0.1:4272/?eye=${eye}&at=${at}${name === "kabin" ? "&cabin=1" : name === "garbarata" ? "&paid=1" : ""}`,
    );
    await page.waitForFunction(() => window.draw?.triangles > 5000, null, { timeout: 60000 });
    await page.waitForTimeout(2500);
    if (name === "konter" || name === "garbarata") {
      const trip = await page.evaluate(() => window.walk(3106, -2990, 137));
      if (name === "konter") {
        assert.ok(trip.x > 3170 && trip.x < 3171, "Gate must stop unpaid visitors");
        assert.ok(
          await page.evaluate(() => window.walk(3132, -3129, 305).x > 3430),
          "Walkers can still reach the runway",
        );
      } else assert.ok(trip.atDoor, "Paid passengers must reach the aircraft door on foot");
    }
    await page.screenshot({ path: `${output}/${name}.png` });
    console.log(name, await page.evaluate(() => window.draw));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
