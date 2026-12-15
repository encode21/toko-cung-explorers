import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { SITES } from "../src/game/venues/layout.ts";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const server = await createServer({
  configFile: false,
  root: root + "/tests/fixtures/venues",
  publicDir: root + "/public",
  plugins: [react(), tailwind()],
  resolve: {
    alias: [
      { find: "@/services/world/client", replacement: root + "/tests/fixtures/hud/client.ts" },
      {
        find: "@/services/aiApi/npc.functions",
        replacement: root + "/tests/fixtures/hud/npc-api.ts",
      },
      { find: "@tanstack/react-start", replacement: root + "/tests/fixtures/hud/server-fn.ts" },
      { find: "@/game/core/api.functions", replacement: root + "/tests/fixtures/hud/core-api.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: {
    host: "127.0.0.1",
    port: 4297,
    strictPort: true,
    hmr: false,
    watch: null,
    fs: { allow: [root] },
  },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1792, height: 880 }, hasTouch: true });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e.message.slice(0, 400));
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 200));
  });
  await page.goto(server.resolvedUrls.local[0]);
  const list = page.locator(".garasi-vehicles");
  await list.waitFor({ timeout: 25000 });
  for (const width of [1792, 844]) {
    if (width === 844) await page.setViewportSize({ width, height: 390 });
    await list.evaluate((el) => (el.scrollLeft = 0));
    const box = await list.boundingBox();
    assert(box.x + box.width < width - 40);
    assert(await page.locator(".garasi-panel").evaluate((el) => el.scrollWidth === el.clientWidth));
    if (width === 1792) {
      await list.hover();
      await page.mouse.wheel(0, 2000);
    } else {
      const c = await page.context().newCDPSession(page);
      for (let n = 0; n < 12; n++) {
        const touch = (type, x) =>
          c.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: type === "touchEnd" ? [] : [{ x, y: box.y + 24 }],
          });
        await touch("touchStart", box.x + box.width - 10);
        for (let j = 1; j <= 6; j++)
          await touch("touchMove", box.x + box.width - 10 - ((box.width - 24) * j) / 6);
        await touch("touchEnd");
        await page.waitForTimeout(90);
        if (await list.evaluate((el) => el.scrollLeft + el.clientWidth >= el.scrollWidth - 2))
          break;
      }
    }
    await page.waitForFunction(
      () => {
        const el = document.querySelector(".garasi-vehicles");
        return el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
      },
      null,
      { timeout: 4000 },
    );
    await page.getByRole("button", { name: "Mobil 16", exact: true }).click();
    assert.equal(await page.locator(".garasi-detail h3").textContent(), "Mobil 16");
    console.log("PASS garage", width);
  }
  const notice = page.locator(".spending-notice");
  await page.evaluate(() => {
    window.showSpending({ amount: 0, wallet: "cash" });
    const ticket = { id: "unique", amount: 21500, balance: 0, reason: "speed", wallet: "savings" };
    window.receiveTicket(ticket);
    window.receiveTicket(ticket);
    window.showSpending({ amount: 100000, wallet: "cash" });
  });
  await notice.getByText(/Tilang/).waitFor({ timeout: 3000 });
  assert.match(await notice.textContent(), /Tabungan−Rp21.500/);
  await page.waitForTimeout(280);
  if (process.env.VENUE_SHOTS)
    await page.screenshot({ path: process.env.VENUE_SHOTS + "/debit.png" });
  await notice.getByText(/Kas usaha/).waitFor({ timeout: 4300 });
  assert.match(await notice.textContent(), /−Rp100.000/);
  await notice.waitFor({ state: "hidden", timeout: 3000 });
  console.log("PASS spending, ticket acknowledgement and queue");
  await page.evaluate(() => window.closeGarage());
  await list.waitFor({ state: "hidden" });
  for (const width of [1792, 844]) {
    await page.setViewportSize({ width, height: width === 844 ? 390 : 880 });
    for (const site of SITES) {
      await page.evaluate((k) => window.showVenue(k, "ticket"), site.key);
      await page
        .getByRole("button", { name: "Bayar " + site.fee + " & masuk" })
        .waitFor({ timeout: 3000 });
      await page.evaluate((k) => window.showVenue(k), site.key);
      await page.waitForFunction((k) => document.body.dataset.ready === k, site.key, {
        timeout: 17000,
      });
      if (site.courts) {
        await page.getByRole("button", { name: "Pilih lapangan" }).click();
        await page.getByRole("button", { name: "Lawan Bot" }).waitFor();
        await page.keyboard.press("Escape");
        await page.evaluate((k) => window.showVenue(k, "match"), site.key);
        await page.locator(".visit-score").waitFor();
      }
      assert(
        await page.evaluate(() =>
          Array.from(document.querySelectorAll(".visit-hud button")).every((b) => {
            const r = b.getBoundingClientRect();
            return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
          }),
        ),
      );
      if (process.env.VENUE_SHOTS) await page.waitForTimeout(400);
      if (process.env.VENUE_SHOTS)
        await page.screenshot({
          path: process.env.VENUE_SHOTS + "/" + width + "-" + site.key + ".png",
        });
      console.log("PASS", width, site.label, site.fee);
    }
  }
  await page.evaluate(() => window.expireVisit());
  console.log("PASS expired visit returns to the gate and clears the match");
  await page.evaluate(() => window.showMonas());
  await page.waitForFunction(() => document.body.dataset.closed === "true", null, {
    timeout: 9500,
  });
  if (process.env.VENUE_SHOTS)
    await page.screenshot({ path: process.env.VENUE_SHOTS + "/monas-closed.png" });
  await page.evaluate(() => window.approachMonas());
  for (const [index, level] of [0, 1, 2, 3, 0].entries()) {
    await page.waitForFunction((i) => document.body.dataset.ready === "monas-" + i, level, {
      timeout: 9500,
    });
    if (level === 0)
      await page.waitForFunction(() => document.body.dataset.open === "true", null, {
        timeout: 5000,
      });
    if (process.env.VENUE_SHOTS) {
      await page.waitForTimeout(200);
      await page.screenshot({ path: process.env.VENUE_SHOTS + "/monas-" + level + ".png" });
    }
    if (index === 4) break;
    await page.evaluate(() => window.openLift());
    if (level !== 0)
      await page
        .getByRole("button", {
          name:
            level === 1 ? /Pelataran Cawan/ : level === 2 ? /Pelataran Puncak/ : /Keluar ke Medan/,
        })
        .click();
  }
  console.log("PASS Monas lift, museum, 17 m, 115 m and exit");
  await page.evaluate(() => window.showWorkshop());
  await page.getByRole("button", { name: /Servis · Rp75.000/ }).click();
  await page.getByRole("button", { name: "Bayar Rp75.000" }).waitFor();
  await page.getByRole("button", { name: "Nanti" }).click();
  await page.getByRole("button", { name: /Servis · Rp75.000/ }).waitFor();
  console.log("PASS workshop quote and cancellation");
  await page.evaluate(() => window.travelCheck());
  console.log("PASS TravelLoader city → Ragunan → city");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
