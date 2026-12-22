// Exercise the house shortcut, the existing venue gates and the basketball instructions.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import { SITES, atGate } from "../src/game/venues/layout.ts";
import { chromium } from "playwright";
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/hud";
const server = await createServer({
  configFile: false,
  cacheDir: root + "node_modules/.vite/home-games",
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
  server: {
    host: "127.0.0.1",
    port: 0,
    fs: { allow: [root, realpathSync(root + "node_modules")] },
  },
});
await server.listen();
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const errors = [];
try {
  for (const [width, height] of [
    [568, 320],
    [740, 360],
    [855, 400],
    [1266, 585],
  ]) {
    const touch = height <= 400;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch });
    page.setDefaultTimeout(9000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("tc:seen:test:map-mountain", "1"));
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForFunction(() => window.hud && window.game);
    await page.evaluate(async (dir) => {
      const { useHome } = await import("/@fs" + dir + "src/game/home/store.ts");
      const { useVisit } = await import("/@fs" + dir + "src/game/venues/store.ts");
      Object.assign(window, { home: useHome, visit: useVisit });
      window.hud.getState().setSheet(null);
      window.dungeon.setState({ data: null });
      window.game.setState({ inside: false, nearby: null });
    }, root);
    const shortcut = page.locator("[data-home-games]");
    const button = (name) => page.getByRole("button", { name, exact: true });
    const press = (name) => (touch ? button(name).tap() : button(name).click());
    assert.equal(await shortcut.count(), 0);
    await page.evaluate(() => window.home.setState({ inside: true }));
    await press("Main Game");
    const modal = page.getByRole("dialog", { name: "Game Party Bersama" });
    await modal.waitFor();
    for (const name of ["Tenis", "Sepak Bola", "Basket", "Padel"]) {
      await press(name);
      assert.equal(await button(name).getAttribute("aria-pressed"), "true");
      assert.equal(
        await modal.locator(".game-scroll").evaluate((e) => e.scrollHeight - e.clientHeight),
        0,
        name + " fits " + width,
      );
    }
    for (const venue of SITES.filter((s) => s.sport === "padel")) {
      await page.getByLabel("Pilih lokasi padel").selectOption(venue.key);
      await modal.getByRole("img", { name: venue.label }).evaluate((img) => img.decode());
    }
    await press("Cara main Padel");
    await modal.getByText(/Beli tiket di gerbang/).waitFor();
    await press("Cara main Padel");
    await page.keyboard.press("Escape");
    await shortcut.waitFor();
    await page.waitForFunction(() => document.activeElement?.hasAttribute("data-home-games"));
    if (width === 855) {
      await press("Main Game");
      await page.getByLabel("Pilih lokasi padel").selectOption("fork");
      await press("Panggil teman");
      await page.waitForFunction(() => window.hud.getState().sheet === "chat");
      assert.match(await page.evaluate(() => window.hud.getState().chatDraft), /Fork Padel/);
      assert.equal(await page.evaluate(() => window.chatSendCalls?.length ?? 0), 0);
      await page.evaluate(() => window.hud.getState().setSheet(null));
      await press("Main Game");
      await press("Tenis");
      await press("Panggil teman");
      assert.match(await page.evaluate(() => window.hud.getState().chatDraft), /Fork Padel/);
      await page.evaluate(() => window.hud.getState().setSheet(null));
    }
    const [game, key] =
      width === 740
        ? ["Basket", "basketball"]
        : width === 855
          ? ["Padel", "sva"]
          : width === 568
            ? ["Tenis", "tennis"]
            : ["Sepak Bola", "gbk"];
    const site = SITES.find((s) => s.key === key);
    await press("Main Game");
    await press(game);
    if (game === "Padel") await page.getByLabel("Pilih lokasi padel").selectOption(key);
    await modal.getByRole("img", { name: site.label }).evaluate((img) => img.decode());
    if (game === "Basket") {
      await press("Cara main Basket");
      await modal.getByText(/24 detik/).waitFor();
      await press("Cara main Basket");
    }
    const price = modal.getByRole("button", { name: site.fee, exact: true });
    assert.equal(await price.innerText(), site.price.toLocaleString("id-ID"));
    await price.locator(".home-games-price svg[aria-hidden=true]").waitFor();
    assert.equal(
      await price.evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(64, 197, 237)",
    );
    await press(site.fee);
    const arrival = await page.evaluate(() => ({
      inside: window.home.getState().inside,
      position: window.game.getState().pendingTeleport,
      sheet: window.hud.getState().sheet,
      visit: window.visit.getState().visit,
    }));
    assert.deepEqual(arrival, {
      inside: false,
      position: site.returnPoint,
      sheet: null,
      visit: null,
    });
    assert.ok(atGate(site, arrival.position));
    assert.equal(await shortcut.count(), 0);
    // Simulate the physics update after travel. The real gate must still ask for payment.
    await page.evaluate((playerPos) => {
      window.channels.setState({ lease: { channel: "CHANNEL-01" } });
      window.game.setState({ playerPos, pendingTeleport: null });
    }, arrival.position);
    await page.waitForFunction((id) => window.contextAction()?.id === id, site.id);
    await page.evaluate((id) => window.performContextAction(id), site.id);
    await button("Bayar " + site.fee + " & masuk").waitFor();
    assert.equal(await page.evaluate(() => window.visit.getState().visit), null);
    console.log(width, game, site.label, "OK");
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
