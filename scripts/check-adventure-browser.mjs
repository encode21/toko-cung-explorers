// Adventure panels and driving HUD, real components with isolated fixture data.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/hud";
const output = process.env.QA_OUTPUT || "/tmp/tokocung-adventure-qa";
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
  server: { host: "127.0.0.1", port: 0, fs: { allow: [root] } },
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
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    const shot = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      await page.screenshot({ path: output + "/" + name + "-" + width + ".png" });
      const issues = await page
        .locator(".adventure")
        .evaluateAll((nodes) =>
          nodes.flatMap((n) =>
            [...n.querySelectorAll("button,.ad-body,.ad-row")]
              .filter(
                (el) =>
                  el.scrollWidth > el.clientWidth + 2 ||
                  (el.tagName === "BUTTON" && el.offsetHeight < 44),
              )
              .map((el) => [
                el.className,
                el.offsetHeight,
                el.scrollWidth,
                el.clientWidth,
                getComputedStyle(el).minHeight,
                getComputedStyle(el).zoom,
              ]),
          ),
        );
      assert.deepEqual(issues, []);
    };
    await page.goto(server.resolvedUrls.local[0] + "?mandalika");
    await page.waitForFunction(() => window.raceScene?.getObjectByName("Mandalika"), null, {
      timeout: 45000,
    });
    await page.waitForFunction(() => window.hud && window.dungeon);
    await page.evaluate(() => {
      localStorage.setItem("tc:seen:test:map-mountain", "1");
      window.dungeon.setState({ data: null });
      const stamps = [
        ["monas", "Monas", "Datangi pelataran tugu.", 1, 1, "Anak Jakarta"],
        ["summit", "Gunung Cung", "Tuntaskan pendakian sampai puncak.", 1, 1, "Pendaki Cung"],
        ["sunrise", "Bromo", "Ke Penanjakan pukul 05–07 waktu game.", 1, 1, "Pemburu Fajar"],
        ["lap", "Mandalika", "Finis 10 kali di Time Trial.", 7, 10, "Legenda Sirkuit"],
        ["beach", "Pantai Cung", "Singgah di dermaga pancing.", 1, 1, "Anak Pantai"],
        ["airport", "Bandara", "Dekati tangga jet di terminal.", 0, 1, "Penerbang"],
        ["fish", "Ikan langka", "Tangkap ikan Rare atau lebih tinggi.", 1, 1, "Joran Emas"],
        ["drag", "Drag 1v1", "Menang duel dengan dua pembalap finis.", 0, 1, "Raja Sprint"],
        ["meet", "Car Meet", "Kumpulkan tiga suara untuk satu mobil.", 2, 3, "Favorit Pit"],
      ].map(([code, name, hint, count, target, badge]) => ({
        code,
        name,
        hint,
        count,
        target,
        badge,
      }));
      const levels = [
        "Warga Cung",
        "Nakama",
        "Penjelajah",
        "Juragan",
        "Koordinator",
        "Pengawas Distribusi",
        "Mitra Principal",
        "Ahli Logistik",
        "Duta Principal",
        "Perintis Jaringan",
        "Legenda Distribusi",
      ].map((title, i) => ({
        title,
        code: "level-" + (i + 2),
        level: i + 2,
        xp: [500, 1200, 2100, 3200, 4600, 6300, 8300, 10600, 13200, 16100, 19300][i],
        kas: (i + 2) * 10000,
        claimed: i < 2,
      }));
      const book = { stamps, levels, equipped: null, savings: false, xp: 3930, level: 5 };
      const pose = { x: -4922, z: 5003, y: 0, speed: 0, yaw: 1.57 };
      const vehicles = [
        {
          id: "ride",
          personal: true,
          mine: true,
          model: "cung-rx7",
          color: "#ffc324",
          revision: 1,
          pose,
          occupants: [{ seat: 0, status: "active", connectionId: window.connectionId }],
        },
      ];
      window.testCars = vehicles;
      window.adventureTransport = async (op, d) => {
        if (op === "mobility")
          return {
            vehicles,
            carries: [],
            serverTime: Date.now(),
            race: {
              id: "race1",
              mode: "lap",
              status: "running",
              class: "Sport",
              start: Date.now() - 34567,
              gate: 0,
              position: 4,
              ghostModel: "cung-rx7",
              ghost: [
                [0, 91, -2, 1.57],
                [100000, 120, -2, 1.57],
              ],
            },
          };
        if (d.action === "welcome")
          return {
            visit: 34,
            since: "2026-12-17T17:52:00+07:00",
            sales: 67800,
            missions: 3,
            votes: 0,
            record: { class: "Sport", elapsed: 112499 },
            claim: 4,
            market: { name: "Bawang merah", before: 41000, price: 46000 },
          };
        if (d.action === "board")
          return {
            week: "2026-12-14",
            leaders: [
              { name: "Ayu", time: 108740 },
              { name: "Cung Explorer", time: 112499 },
            ],
            best: d.mode === "lap" ? 112499 : null,
            offers: [{ id: "id", class: "Sport", model: "cung-supra", name: "Raka" }],
            entries: [
              { id: "a", name: "Ayu", color: "#fe4040", model: "cung-velocity", votes: 7, mine: 0 },
              { id: "b", name: "Raka", color: "#e4bd2b", model: "cung-raptor", votes: 6, mine: 0 },
            ],
          };
        if (d.action === "level") levels.find((i) => i.level === d.level).claimed = true;
        if (d.action === "equip")
          book.equipped = stamps.find((s) => s.code === d.code)?.badge ?? null;
        return structuredClone(book);
      };
      window.channels.setState({ lease: { channel: "CHANNEL-01" }, sceneReady: true });
    });
    try {
      await page.locator(".ad-welcome").waitFor();
      await shot("welcome");
      await page.locator(".ad-welcome .ad-action").click();
      await page.locator(".ad-level-list").waitFor();
      await shot("levels");
      await page.locator(".ad-level-list .game-button:enabled").first().click();
      await page.getByText("Diklaim", { exact: true }).nth(2).waitFor();
      await page.keyboard.press("Escape");
      await page.evaluate(() => window.hud.getState().setSheet("phone"));
      await page.locator('[data-phone-app="passport"]').click();
      await page.locator(".ad-stamps").waitFor();
      await page.getByText("Pamerkan", { exact: true }).click();
      await page.getByText("Lepas", { exact: true }).waitFor();
      await shot("passport");
      await page.locator(".ad-stamps button").nth(3).click();
      await page.evaluate(() => {
        window.game.setState({ playerPos: [-4922, 1, 5003], inside: false, nearby: null });
        window.mobility.setState({ vehicles: window.testCars, confirmedAt: performance.now() });
        window.renderedVehicles.set("ride", window.testCars[0].pose);
      });
      await page.locator(".ad-stamp-info .game-button").click();
      await page.locator(".ad-racing").waitFor();
      await shot("racing");
      for (const [i, name] of [
        [1, "drag"],
        [2, "rank"],
        [3, "meet"],
      ]) {
        await page.locator(".ad-racing nav button").nth(i).click();
        await shot(name);
      }
      await page.locator(".ad-car").first().click();
      await page.locator("[data-showroom-preview]").waitFor({ timeout: 20000 });
      await shot("preview");
      await page.locator(".ad-racing nav button").first().click();
      await page.getByText("Mulai Time Trial").click();
      await page.locator(".ad-race-clock").waitFor();
      await shot("hud");
      console.log(width, "OK");
    } catch (error) {
      console.log((await page.locator("body").innerText()).slice(-850));
      await page.screenshot({ path: output + "/error.png" });
      throw error;
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
