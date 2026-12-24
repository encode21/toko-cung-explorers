// Records trailer shots frame by frame on a virtual clock, so motion is smooth at any render speed.
// node art/marketing/trailer/capture.mjs <outDir> [--stills] [--vertical] shot[:seconds] ...
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { mkdir, writeFile } from "node:fs/promises";

const root = fileURLToPath(new URL("../../..", import.meta.url)).replace(/\/$/, "");
const [out, ...rest] = process.argv.slice(2);
const stills = rest.includes("--stills");
const shots = rest.filter((a) => !a.startsWith("--"));
const size = rest.includes("--vertical")
  ? { width: 1080, height: 1920 }
  : { width: 1920, height: 1080 };
const FPS = 30;
const hud = root + "/tests/fixtures/hud";
const warung = root + "/tests/fixtures/warung";
const make = (dir, alias, port) =>
  createServer({
    configFile: false,
    root: dir,
    logLevel: "error",
    envDir: dir,
    cacheDir: `/tmp/tokocung-trailer-vite-${port}`,
    publicDir: root + "/public",
    // The trailer leaves the Bromo jeep and horses out, even parked ones.
    plugins: [
      {
        name: "no-jeep-or-horse",
        enforce: "pre",
        load(id) {
          const file = id.split("?")[0];
          if (file.endsWith("/bromo/JeepFleet.tsx")) return "export const JeepFleet = () => null;";
          if (file.endsWith("/bromo/HorseRide.tsx"))
            return "export const Horse = () => null, HorseRide = () => null;";
        },
      },
      react(),
      tailwind(),
    ],
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
    },
    resolve: {
      alias: [...alias, { find: "@", replacement: root + "/src" }],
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
// Transport is faked exactly as in the QA fixtures: nothing here reaches the live game.
const servers = [
  await make(
    root + "/art/marketing/trailer",
    [
      { find: "@/services/aiApi/npc.functions", replacement: hud + "/npc-api.ts" },
      { find: "@tanstack/react-start", replacement: hud + "/server-fn.ts" },
      { find: "@/services/world/client", replacement: root + "/tests/fixtures/mountain/client.ts" },
      { find: "@/game/core/api.functions", replacement: hud + "/core-api.ts" },
    ],
    4391,
  ),
  await make(
    warung,
    [
      { find: "@/services/world/client", replacement: warung + "/client.ts" },
      { find: "@/net/useWorldChannel", replacement: warung + "/world-channel.ts" },
    ],
    4392,
  ),
];
for (const s of servers) await s.listen();
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
let failed = false;
try {
  const queue = [...shots];
  const record = async (spec) => {
    const [name, seconds = "3"] = spec.split(":");
    const isWarung = name.startsWith("warung-");
    // The HUD is laid out at phone-like size, then drawn at 1080p so it reads in a feed.
    const page = await browser.newPage(
      isWarung
        ? { viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 }
        : { viewport: size },
    );
    let lastResponse = Date.now();
    page.on("response", () => (lastResponse = Date.now()));
    let broken;
    const crash = new Promise((_, reject) => (broken = reject));
    crash.catch(() => {});
    page.on("pageerror", (e) => broken(e));
    page.on("console", (m) => m.type() === "error" && console.log(name, m.text().slice(0, 200)));
    await page.addInitScript(() => {
      const realNow = performance.now.bind(performance);
      const realDate = Date.now.bind(Date);
      const realRaf = window.requestAnimationFrame.bind(window);
      let manual = false,
        now = 0,
        shift = 0,
        queue = [],
        id = 0;
      performance.now = () => (manual ? now : realNow());
      Date.now = () => (manual ? Math.round(now + shift) : realDate());
      window.requestAnimationFrame = (cb) => {
        if (!manual) return realRaf((t) => (manual ? queue.push([0, cb]) : cb(t)));
        queue.push([++id, cb]);
        return id;
      };
      const cancel = window.cancelAnimationFrame.bind(window);
      window.cancelAnimationFrame = (i) => {
        queue = queue.filter(([q]) => q !== i);
        cancel(i);
      };
      window.film = {
        start() {
          now = realNow();
          shift = realDate() - now;
          manual = true;
          window.shotT = 0;
        },
        step(ms) {
          now += ms;
          window.shotT += ms / 1000;
          const run = queue;
          queue = [];
          for (const [, cb] of run) cb(now);
        },
      };
    });
    const [base, extra] = name.split("@");
    await page.goto(
      isWarung
        ? `http://127.0.0.1:4392/?state=${name.slice(7)}`
        : `http://127.0.0.1:4391/?shot=${base}${extra ? "&" + extra : ""}`,
      { timeout: 90000 }, // The first load compiles the whole game.
    );
    try {
      if (isWarung) await page.waitForSelector("canvas", { timeout: 60000 });
      else
        await Promise.race([
          crash, // A broken scene never becomes ready, so stop at its first error.
          page.waitForFunction(() => window.ready > 20 && window.drawCalls > 8, null, {
            timeout: 40000,
          }),
        ]);
      // Settled: no asset has arrived for 2.5 s (the page never goes fully idle).
      const limit = Date.now() + 25000;
      while (Date.now() - lastResponse < 2500 && Date.now() < limit) await page.waitForTimeout(250);
    } catch (e) {
      failed = true;
      console.log(name, "FAILED", e.message.slice(0, 200));
      await page.close();
      return;
    }
    const dir = stills ? out : `${out}/${base}`;
    await mkdir(dir, { recursive: true });
    await page.evaluate(() => window.film.start());
    await page.waitForTimeout(120);
    const total = Math.round(+seconds * FPS);
    const grab = async (file) => {
      if (isWarung) return page.screenshot({ path: file, type: "jpeg", quality: 95 });
      const url = await page.evaluate(() =>
        document.querySelector("canvas").toDataURL("image/jpeg", 0.95),
      );
      await writeFile(file, Buffer.from(url.split(",")[1], "base64"));
    };
    // Serve the customer for real: two items into the bag, then hand over the order.
    const taps =
      name === "warung-serve" ? { 14: "Mi instan", 28: "Teh gelas", 44: "Serahkan pesanan" } : {};
    for (let i = 0; i < total; i++) {
      if (taps[i])
        await page.locator("button", { hasText: taps[i] }).first().click({ timeout: 4000 });
      await page.evaluate((ms) => window.film.step(ms), 1000 / FPS);
      if (!stills) await grab(`${dir}/${String(i).padStart(4, "0")}.jpg`);
      else if (i === 2 || i === total - 1)
        await grab(`${dir}/${(extra ?? base).replace(/[^\w.-]/g, "_")}-${i === 2 ? "a" : "b"}.jpg`);
    }
    console.log("ok", name, total);
    await page.close();
  };
  // Three pages at once: independent clocks, and the GPU still has headroom.
  await Promise.all(
    [0, 1, 2].map(async () => {
      while (queue.length) await record(queue.shift());
    }),
  );
} finally {
  await browser.close();
  for (const s of servers) await s.close();
}
process.exit(failed ? 1 : 0);
