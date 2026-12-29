// Photos on the travel loader, taken in the game. Retake one after its place changes:
// node scripts/build-travel-photos.mjs gang bromo
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const output = process.env.PHOTO_OUTPUT || root + "public/assets/travel";
// Eye | target | Koko's side, distance and ground height, when he is in the picture.
const views = {
  kota: "-110,30,-1190|-160,50,-1380",
  grosir: "9,2.3,21|-1,3.6,0|1.3,4.8,0",
  gang: "6003,2.4,3026|5990,2.3,3004|1.3,4.8,0",
  warung: "5994,2.2,3018|5986,2.2,3003|1.3,4.8,0",
  garasi: "0,3,10.3|0,1.2,-4|1.3,4.8,0",
  klub: "0,-11.6,3|0,-11.9,-6",
  misi: "0,2.4,11|0,1.8,-6|1.3,4.8,0",
  kaldera: "0,2.3,10|0,1.8,-6|1.3,4.8,0",
  cawang: "296,2.15,-29|292,3.3,-53|1.3,5.25,0",
  showroom: "350,2.4,365|348,2.2,348|1.3,4.8,0",
  cinema: "361.91,2.24,5.22|361.91,1.67,-6.8|1.25,5,0.02",
  arcade: "-370.4,2.35,4.63|-370.4,1.85,-6|1.3,4.8,0.02",
  bowling: "163.62,2.55,-461.64|163.62,1.35,-444|1.3,4.8,0.02",
  niaga: "350,2.4,411|349,2.1,400|1.3,4.8,0",
  bandara: "3082,2.6,-3034|3052,3.4,-2992|1.3,4.8,0",
  mandalika: "-4930,2.6,5010|-4900,2.2,4996|1.3,4.8,0",
  bromo: "-5190,24,-6420|-5275,2,-6465",
  gunung: "1051,83,243|987,29,138",
  ragunan: "-3000,2.5,70|-3000,2.1,50|1.3,4.8,0",
  padel: "-3000,2.5,346|-3000,1.9,330|1.3,4.8,0",
  tennis: "-3000,2.5,1821|-3000,1.9,1800|1.3,4.8,0",
  gbk: "-3000,2.6,2142|-3000,3,2110|1.3,4.8,0",
  basketball: "-2995,2.5,2421|-2999,1.9,2400|1.3,4.8,0",
  istora: "-3000,2.5,2729|-3000,2.4,2700|1.3,4.8,0",
  akuatik: "-3000,2.5,3035|-3000,2.4,3000|1.3,4.8,0",
  madya: "-3000,2.5,3350|-3000,2.4,3310|1.3,4.8,0",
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
const wanted = process.argv.slice(2);
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const queue = Object.entries(views).filter(([name]) => !wanted.length || wanted.includes(name));
  async function shoot([name, view]) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 750 } });
    page.on("pageerror", (e) => console.error(name, e.message));
    page.on("console", (m) => m.type() === "error" && console.error(name, m.text().slice(0, 300)));
    const [eye, at, koko = "0,0,0"] = view.split("|");
    // Every padel club shares one photo; a warung is recognised by its front, in the gang.
    const place = { padel: "republic", warung: "gang" }[name] ?? name;
    await page.goto(
      `http://127.0.0.1:4276/?weather=clear&place=${place}&eye=${eye}&at=${at}&koko=${koko}`,
      { waitUntil: "commit" },
    );
    try {
      await page.waitForFunction(() => window.photoDraw?.triangles > 2000, null, {
        timeout: 25000,
      });
      await page.waitForTimeout(3500);
      await sharp(await page.screenshot())
        .resize(800, 600)
        .webp({ quality: 78 })
        .toFile(`${output}/${name}.webp`);
      console.log(name, await page.evaluate(() => window.photoDraw.triangles));
    } catch (e) {
      console.error(name, e.message.split("\n")[0]);
      process.exitCode = 1;
    }
    await page.close();
  }
  // The first page alone, so Vite prepares its dependencies once; then four at a time.
  await shoot(queue.shift());
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) await shoot(next);
    }),
  );
} finally {
  await browser?.close();
  await server.close();
}
