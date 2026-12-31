// Goal card, mission rows and the Usaha phase block, real components with isolated fixture data.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/hud";
const output = process.env.QA_OUTPUT || "/tmp/tokocung-journey-qa";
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
      { find: "@/services/aiApi/npc.functions", replacement: qa + "/npc-api.ts" },
      { find: "@tanstack/react-start", replacement: qa + "/server-fn.ts" },
      { find: "@/services/world/client", replacement: qa + "/client.ts" },
      { find: "@/net/useWorldChannel", replacement: qa + "/world-channel.ts" },
      { find: "@/game/core/api.functions", replacement: qa + "/core-api.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: { host: "127.0.0.1", port: 0, fs: { allow: [root] }, hmr: false, watch: null },
});
await server.listen();
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const row = (key, title, metric, progress, target, kas) => ({
  key,
  title,
  metric,
  progress,
  target,
  kas,
  xp: 50,
  points: 0,
  claimed: false,
  ready: progress >= target,
  locked: false,
});
const board = {
  gameDay: 1,
  week: "2026-W53",
  daily: [
    row("daily-ojek", "Antar 2 penumpang ojek", "ojek_trip", 1, 2, 4000),
    row("daily-event", "Ikut 1 acara warga", "town_event", 0, 1, 0),
    row("daily-talk", "Sapa 3 warga", "talk", 3, 3, 0),
  ],
  weekly: [],
  lines: [],
  regulars: [],
  dailyBonus: { ...row("daily-bonus", "Bonus harian", null, 1, 3, 0), locked: true },
  journey: {
    phase: 2,
    phases: 5,
    name: "Pemilik Usaha",
    next: "Pengusaha",
    goals: [
      { label: "Naikkan warung ke level 2", metric: "warung_level", progress: 1, target: 2 },
      { label: "Layani 30 pembeli", metric: "serve", progress: 30, target: 30, done: true },
    ],
    main: {
      kind: "phase",
      why: "Menuju Pengusaha",
      label: "Selesaikan 15 trip dengan motor sendiri",
      metric: "ojek_own",
      progress: 4,
      target: 15,
    },
    leisure: { metric: "fish", label: "Mancing cari ikan besar" },
  },
};
const errors = [];
try {
  for (const [width, height] of [
    [844, 390],
    [1280, 800],
    [740, 360],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 900 });
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(e.message));
    const shot = async (name) => {
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${output}/${name}-${width}.png` });
    };
    await page.addInitScript((value) => {
      window.missionBoard = value;
    }, board);
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForFunction(() => window.hud && window.dungeon, null, { timeout: 45000 });
    await page.evaluate(async (src) => {
      window.dungeon.setState({ data: null });
      const { useAccount } = await import(`/@fs${src}/auth/useSession.ts`);
      useAccount.setState({ user: { id: "test" } });
    }, root + "src");
    const pill = page.locator(".journey-card .activity-quest-pill");
    await pill.waitFor().catch(async (error) => {
      await shot("failed");
      throw error;
    });
    await shot("pill");
    await pill.click();
    const card = page.locator(".journey-card");
    await card.getByText("Mancing cari ikan besar").waitFor();
    const box = await card.locator(".mmo-tracker").boundingBox();
    assert(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height, "Card fits");
    await shot("card");
    const action = await card.getByRole("button", { name: "Buka Ojek" }).boundingBox();
    const fold = await card.locator(".mmo-tracker").boundingBox();
    assert(action.y + action.height <= fold.y + fold.height, "The main action is not cut off");
    await card.locator(".activity-quest-pill").click();
    await page.evaluate(() => window.hud.getState().setSheet("daily-missions"));
    await page.getByText("Antar 2 penumpang ojek").waitFor();
    await shot("missions");
    await page.evaluate(() => window.hud.getState().setSheet("usaha"));
    await page.locator('[data-usaha-row="phase"]').waitFor();
    await shot("usaha");
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("Journey HUD OK, screenshots in", output);
} finally {
  await browser.close();
  await server.close();
}
