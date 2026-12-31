// Solo duel, solo minigame and fish-of-the-week panels: real components with fixture data.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/hud";
const output = process.env.QA_OUTPUT || "/tmp/tokocung-solo-qa";
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  cacheDir: output + "/vite-cache",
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
const errors = [];
try {
  for (const [width, height] of [
    [844, 390],
    [1280, 800],
    [740, 360],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 900 });
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    const shot = async (name) => {
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${output}/${name}-${width}.png` });
    };
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForFunction(() => window.hud && window.dungeon, null, { timeout: 45000 });
    await page.evaluate((src) => (window.srcRoot = src), root + "src");
    await page.evaluate(async () => {
      localStorage.setItem("tc:seen:test:map-mountain", "1");
      window.dungeon.setState({ data: null });
      window.sent = [];
      window.channels.setState({ lease: { channel: "CHANNEL-01" }, sceneReady: true });
      window.communityTransport = async (d) => {
        window.sent.push(d.action);
        const board = {
          match: null,
          leaders: [],
          week: "2027-01-04",
          now: Date.now(),
          count: 1,
          reward: { kas: 25000, done: true, claimed: false },
        };
        return d.action === "inbox" ? { invitations: [], peers: {}, visits: [] } : board;
      };
      window.activityTransport = async () => ({
        leaders: [
          { name: "Raka", cm: 48.2 },
          { name: "Ayu", cm: 45 },
        ],
      });
      const { useCommunity } = await import("/@fs" + window.srcRoot + "/game/social/community.ts");
      useCommunity.setState({ tab: "board" });
      const { useFishing } = await import("/@fs" + window.srcRoot + "/game/fishing/state.ts");
      useFishing.setState({
        data: {
          rods: [],
          ownedRods: [],
          fish: [],
          collection: [],
          cast: null,
          catch: null,
          weekly: {
            week: "2027-01-04",
            fishId: "nila",
            name: "Nila",
            goalsCm: [22, 32.5, 41.5],
            bestCm: 33,
            medal: 2,
            rank: "Pemancing Kampung",
            points: 9,
            next: { points: 12, title: "Jagoan Dermaga" },
          },
        },
      });
      window.hud.getState().setSheet("community");
    });
    const npc = page.getByRole("button", { name: "Lawan Pak Darto" });
    await npc.waitFor();
    await npc.scrollIntoViewIfNeeded();
    await shot("duel");
    await npc.click();
    await page.waitForFunction(() => window.sent.includes("duelNpc"));
    await page.evaluate(() => window.hud.getState().setSheet("fishing-settings"));
    await page.locator(".fish-weekly").waitFor();
    await shot("fish");
    await page.getByRole("button", { name: "Lihat 10 terpanjang" }).click();
    await page.getByText("1. Raka").waitFor();
    assert.equal(await page.locator('.fish-weekly li[data-earned="true"]').count(), 2);
    await shot("fish-board");
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("Solo panels OK");
} finally {
  await browser.close();
  await server.close();
}
