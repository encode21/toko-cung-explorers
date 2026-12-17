import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { brtStop } from "../src/game/world/transjakarta.ts";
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
      { find: "@/services/world/client", replacement: root + "/tests/fixtures/venues/client.ts" },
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
    args: ["--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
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
  await page.goto(server.resolvedUrls.local[0] + "?weather=storm");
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
  await page.evaluate(() => window.showCity());
  const stage = page.locator(".world-map-stage");
  await stage.locator("canvas").waitFor();
  const pin = stage.locator('button[aria-label^="Lihat Republic"]');
  const pinPos = () =>
    pin.evaluate((el) => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) }));
  await page.waitForFunction(() => document.querySelector(".world-map-stage canvas")?.width > 350);
  const orig = await pinPos();
  const rect = await stage.boundingBox();
  const mid = { x: rect.width / 2, y: rect.height / 2 };
  await page.evaluate(() => {
    const canvas = document.querySelector(".world-map-stage canvas");
    const ctx = canvas.getContext("2d");
    window.emptyMapFrames = 0;
    function sample() {
      if (!canvas.isConnected) return;
      if (ctx.getImageData(8, 8, 1, 1).data[3] === 0) window.emptyMapFrames++;
      requestAnimationFrame(sample);
    }
    sample();
  });
  await page.mouse.move(orig.x, orig.y);
  await page.mouse.down();
  await page.mouse.move(orig.x + 80, orig.y + 38, { steps: 12 });
  await page.mouse.up();
  assert.equal(await page.getByRole("dialog").count(), 0);
  const moved = await pinPos();
  assert(Math.abs(moved.x - orig.x - 80) < 1 && Math.abs(moved.y - orig.y - 38) < 1);
  await page.getByRole("button", { name: "Perkecil peta" }).click();
  await page.waitForTimeout(620);
  const out = await pinPos();
  assert(Math.abs((out.x - mid.x) / (moved.x - mid.x) - 0.8) < 0.01);
  await page.getByRole("button", { name: "Perbesar peta" }).click();
  await page.waitForTimeout(620);
  const back = await pinPos();
  assert(Math.abs(back.x - moved.x) < 0.5 && Math.abs(back.y - moved.y) < 0.5);
  await page.mouse.move(back.x, back.y);
  await page.mouse.wheel(0, -106);
  await page.waitForTimeout(610);
  assert(Math.abs((await pinPos()).x - back.x) < 1);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, distances) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: distances.map((d, id) => ({ id, x: mid.x + d, y: mid.y })),
    });
  await touch("touchStart", [-55, 55]);
  await touch("touchMove", [-77, 77]);
  await page.waitForTimeout(100);
  const pinch = await pinPos();
  await touch("touchEnd", []);
  assert(Math.abs((pinch.x - mid.x) / (back.x - mid.x) - 1.4) < 0.03);
  assert.equal(await page.evaluate(() => window.emptyMapFrames), 0);
  await pin.click();
  await page.getByRole("button", { name: "Petunjuk Jalan" }).waitFor({ timeout: 2000 });
  await page.evaluate(() => window.closeGarage());
  await stage.waitFor({ state: "hidden" });
  console.log(
    "PASS city drag from pin, zoom in/out, cursor anchor, pinch, no blank frames and location click",
  );

  for (const width of [1792, 844]) {
    await page.setViewportSize({ width, height: width === 844 ? 390 : 880 });
    await page.evaluate(() => window.showVenue("city-dock"));
    const phone = page.locator('[data-side-menu="right"] [data-side-action="phone"]');
    // On resize the previous match phone can still be mounted until React commits the city HUD.
    await page.locator('[data-side-menu="right"] [data-side-action="explore"]').waitFor();
    const cityPhone = await phone.boundingBox();
    assert(cityPhone);
    for (const site of SITES) {
      await page.evaluate((k) => window.showVenue(k, "ticket"), site.key);
      await page
        .getByRole("button", { name: "Bayar " + site.fee + " & masuk" })
        .waitFor({ timeout: 3000 });
      await page
        .locator(".game-panel.game-light.visit-modal .game-light-card")
        .first()
        .waitFor({ timeout: 2000 });
      if (site.key === "republic" && process.env.VENUE_SHOTS)
        await page.screenshot({ path: process.env.VENUE_SHOTS + "/" + width + "-ticket.png" });
      if (site.key === "ragunan" && process.env.VENUE_SHOTS)
        await page.screenshot({
          path: process.env.VENUE_SHOTS + "/" + width + "-ragunan-ticket.png",
        });
      if (site.key === "ragunan" && width === 1792) {
        await page.evaluate(() => (window.gateTest = { ready: false, requests: [] }));
        const buy = page.getByRole("button", { name: "Bayar " + site.fee + " & masuk" });
        await buy.click();
        await page.getByText(/Saldo belum dipotong/).waitFor({ timeout: 2400 });
        await page.evaluate(() => (window.gateTest.ready = true));
        await buy.click();
        await page.waitForFunction(() => window.gateTest.requests.includes("join"), null, {
          timeout: 3000,
        });
        const state = await page.evaluate(() => {
          const t = window.gateTest;
          delete window.gateTest;
          return t;
        });
        assert.deepEqual(state.requests, ["mobility", "mobility", "venues", "join"]);
        assert.deepEqual(state.position, site.returnPoint);
        console.log(
          "PASS failed sync never charges, fresh gate pose precedes payment and lease refresh",
        );
      }
      await page.evaluate((k) => window.showVenue(k), site.key);
      await page.waitForFunction((k) => document.body.dataset.ready === k, site.key, {
        timeout: 17000,
      });
      if (site.sport === "basketball") {
        assert.equal(
          await page.locator("body").getAttribute("data-hall"),
          "covered",
          "indoor court",
        );
      }
      if (site.courts) {
        const menu = page.getByRole("navigation", { name: "Menu lapangan" });
        await menu.getByText(site.label, { exact: true }).waitFor();
        assert.deepEqual(await phone.boundingBox(), cityPhone, "phone stays in the city slot");
        for (const name of ["Pilih lapangan", "Ambil foto", "Chat", "Handphone", "Keluar"]) {
          const button = menu.getByRole("button", { name, exact: true });
          const box = await button.boundingBox();
          assert(box && box.width >= 44 && box.height >= 44, name + " must be touch-sized");
          await button.click({ trial: true, timeout: 3000 });
        }
        await page.getByRole("button", { name: "Pilih lapangan" }).click();
        await page.getByRole("button", { name: "Lawan Bot" }).waitFor();
        assert.equal(
          await page.locator(".visit-grid button").count(),
          site.courts > 1 ? site.courts : 0,
        );
        const solo = page.getByRole("button", { name: "Lawan Bot" });
        const create = page.getByRole("button", { name: "Buat Ruang" });
        const red = page.getByRole("button", { name: "Tim Merah" });
        const blue = page.getByRole("button", { name: "Tim Biru" });
        assert((await solo.isDisabled()) && (await create.isDisabled()));
        await blue.click();
        assert.equal(await blue.getAttribute("aria-pressed"), "true");
        await red.click();
        assert.equal(await red.getAttribute("aria-pressed"), "true");
        assert.equal(await blue.getAttribute("aria-pressed"), "false");
        assert((await solo.isEnabled()) && (await create.isEnabled()));
        if (process.env.VENUE_SHOTS && ["gbk", "basketball"].includes(site.key))
          await page.screenshot({
            path: process.env.VENUE_SHOTS + "/" + width + "-" + site.key + "-teams.png",
          });
        if (site.key === "basketball") {
          if (width === 844) {
            await page.evaluate(() => window.showWaitingCourt());
            const retry = page.getByRole("button", { name: "Coba lagi" });
            await retry.waitFor({ timeout: 7500 });
            await retry.click();
            await page.getByText("Menghubungkan ke pertandingan…").waitFor();
            assert.deepEqual(await page.evaluate(() => window.gateTest.requests), ["join"]);
          }
          await page.evaluate(() => window.showFullTeam());
          await page.getByText("Tim penuh").waitFor();
          assert(await red.isDisabled());
          assert(await page.getByRole("button", { name: "Gabung tim" }).isDisabled());
          await blue.click();
          assert(await page.getByRole("button", { name: "Gabung Tim Biru" }).isEnabled());
          if (process.env.VENUE_SHOTS)
            await page.screenshot({ path: process.env.VENUE_SHOTS + "/" + width + "-lobby.png" });
        }
        await page.keyboard.press("Escape");
        if (site.sport === "football") {
          await page.evaluate(() => window.showVenue("gbk", "watch"));
          await page.getByRole("button", { name: "Tonton pertandingan" }).click();
          await page.getByRole("button", { name: "Tonton di tepi lapangan" }).click();
          await page.locator(".court-picker").getByText("Biru 0 – 0 Merah").waitFor();
          assert.equal(await page.locator(".visit-actions, .football-tactics").count(), 0);
          assert(await phone.isVisible());
        }
        await page.evaluate((k) => window.showVenue(k, "match"), site.key);
        await page.locator(".visit-score").getByText("Kamu", { exact: true }).waitFor();
        const basket = site.sport === "basketball";
        if (site.sport === "football") {
          for (const [owner, labels] of [
            [2, ["Sprint", "Minta", "Terobos"]],
            [7, ["Jaga", "Sprint", "Rebut", "Tekan"]],
            [0, ["Dribel", "Sprint", "Oper", "Tembak"]],
          ]) {
            await page.evaluate((i) => window.footballPossession(i), owner);
            for (const name of labels)
              await page
                .getByRole("button", { name, exact: true })
                .click({ trial: true, timeout: 3000 });
            assert.equal(await page.locator(".visit-actions button").count(), labels.length);
            if (process.env.VENUE_SHOTS)
              await page.screenshot({
                path: process.env.VENUE_SHOTS + "/" + width + "-gbk-" + owner + ".png",
              });
          }
          const pad = await page.locator(".football-controls").boundingBox();
          const tactic = await page.locator(".football-tactics").boundingBox();
          assert.equal(await phone.count(), 0, "no phone on the football pitch");
          assert(
            tactic.x + tactic.width <= pad.x || tactic.y + tactic.height <= pad.y,
            "tactics clear of actions",
          );
          for (const name of ["Bertahan", "Seimbang", "Menyerang"])
            await page
              .getByRole("button", { name, exact: true })
              .click({ trial: true, timeout: 3000 });
        } else assert.equal(await page.locator(".visit-actions button").count(), basket ? 4 : 2);
        if (basket) {
          await page.locator(".basket-clock", { hasText: "24" }).waitFor();
          await page.getByText("3:00", { exact: true }).waitFor();
          for (const name of ["Silang", "Terobos", "Oper", "Tembak"]) {
            await page
              .getByRole("button", { name, exact: true })
              .click({ trial: true, timeout: 3000 });
          }
          await page.getByRole("button", { name: "Tembak", exact: true }).click();
        }
        if (site.sport !== "football") {
          assert.deepEqual(await phone.boundingBox(), cityPhone, "phone stays put during play");
          await phone.click({ trial: true, timeout: 3000 });
        }
        await page.getByRole("button", { name: "Keluar pertandingan" }).waitFor();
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
      if (site.key === "basketball" && width === 844) {
        const started = await page.evaluate(() => window.finishCourt([12, 10]));
        await page.locator(".match-finale").waitFor({ timeout: 3000 });
        assert.equal(await page.locator(".match-result, .quest-confetti").count(), 0);
        assert.equal(await page.evaluate(() => window.finishCourt([12, 10])), started);
        await page.locator(".match-result").waitFor({ timeout: 7000 });
        await page.locator(".quest-confetti").waitFor({ timeout: 2000 });
        assert.deepEqual(await page.locator(".match-final-score strong").allTextContents(), [
          "12",
          "10",
        ]);
        await page.evaluate(() => window.showVenue("basketball", "match"));
        await page.locator(".visit-score").waitFor();
        assert.equal(await page.locator(".match-result, .quest-confetti").count(), 0);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.evaluate(() => window.finishCourt([10, 10]));
        await page.getByText("Hasil seri").waitFor({ timeout: 2000 });
        assert.equal(await page.locator(".match-finale, .quest-confetti").count(), 0);
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.evaluate(() => window.showVenue("basketball", "match"));
        await page.locator(".visit-score").waitFor();
        console.log("PASS celebration before score, confetti, replay and reduced-motion draw");
      }
      console.log("PASS", width, site.label, site.fee);
    }
  }
  await page.evaluate(() => window.expireVisit());
  console.log("PASS expired visit returns to the gate and clears the match");
  await page.evaluate(() => window.showBus());
  const kemang = page.getByRole("button", { name: /Halte Kemang/ });
  await kemang.waitFor({ timeout: 2500 });
  if (process.env.VENUE_SHOTS)
    await page.screenshot({ path: process.env.VENUE_SHOTS + "/halte-antasari.png" });
  await kemang.click({ timeout: 2500 });
  await page.getByText(/Posisi belum tersambung/).waitFor({ timeout: 2200 });
  await page.evaluate(() => (window.gateTest.ready = true));
  await kemang.click({ timeout: 2500 });
  await kemang.waitFor({ state: "hidden", timeout: 2500 });
  const bus = await page.evaluate(() => window.finishBus());
  assert.deepEqual(bus.requests, ["bus", "mobility", "mobility", "bus"]);
  assert.deepEqual(bus.position, brtStop("tj-antasari").board);
  assert.equal(bus.ticket.from, "tj-antasari");
  assert.equal(bus.ticket.to, "tj-kemang");
  assert.equal(bus.ticket.channel, "CHANNEL-01");
  assert.equal(bus.ticket.departureAt, 12000);
  assert(bus.currentTab && bus.arrived && bus.paid === 6500);
  console.log("PASS Antasari → Kemang, sync retry, one fare, arrival");
  await page.evaluate(() => window.resumeAudioContext());
  if (process.env.VENUE_SHOTS) {
    await page.evaluate(() => window.showFront());
    await page.waitForTimeout(1250);
    await page.screenshot({ path: process.env.VENUE_SHOTS + "/republic-front.png" });
  }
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
    await page.waitForFunction(
      (outside) =>
        document.body.dataset.weather === String(outside) &&
        document.body.dataset.audio === String(outside),
      level !== 1,
      { timeout: 4500 },
    );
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
    if (level === 1 && process.env.VENUE_SHOTS) {
      await page.getByRole("button", { name: /Pelataran Cawan/ }).waitFor();
      await page.screenshot({ path: process.env.VENUE_SHOTS + "/monas-lift.png" });
    }
    if (level !== 0)
      await page
        .getByRole("button", {
          name:
            level === 1 ? /Pelataran Cawan/ : level === 2 ? /Pelataran Puncak/ : /Keluar ke Medan/,
        })
        .click();
  }
  console.log("PASS Monas storm and outdoor audio off in museum, restored at 17 m, 115 m and exit");
  await page.evaluate(() => window.showWorkshop());
  const repair = page.getByRole("button", { name: /Servis · Rp75.000/ });
  const pay = page.getByRole("button", { name: "Bayar Rp75.000" });
  const parked = () =>
    page.waitForFunction(
      () => window.serviceTest.phase === "parked" && window.serviceTest.shutter === 1,
    );
  await parked();
  for (const purchase of [false, true]) {
    await repair.click();
    await page.getByText("Masuk bengkel…").waitFor();
    assert.equal(await pay.count(), 0);
    if (!purchase && process.env.VENUE_SHOTS) {
      await page.waitForTimeout(1180);
      await page.screenshot({ path: process.env.VENUE_SHOTS + "/bengkel-masuk.png" });
    }
    await pay.waitFor();
    await page.waitForFunction(() => window.serviceTest.shutter < 0.04);
    if (purchase && process.env.VENUE_SHOTS)
      await page.screenshot({ path: process.env.VENUE_SHOTS + "/bengkel-biaya.png" });
    await (purchase ? pay : page.getByRole("button", { name: "Nanti" })).click();
    await page.getByText("Keluar bengkel…").waitFor();
    await parked();
    const state = await page.evaluate(() => window.serviceTest);
    assert.equal(state.dented, !purchase);
    assert.deepEqual(state.payments, purchase ? [["mine", 10, 75000]] : []);
  }
  assert.equal(await repair.count(), 0);
  console.log("PASS workshop shutter, entry, quote, cancel, payment, repaired exit");
  await page.evaluate(() => window.travelCheck());
  console.log("PASS TravelLoader round trips at Ragunan, Istora, Akuatik and Madya");
  await page.evaluate(() => window.showRegions());
  const takeShot = async (name) => {
    if (!process.env.VENUE_SHOTS) return;
    await page.waitForTimeout(320);
    await page.screenshot({ path: process.env.VENUE_SHOTS + "/" + name + ".png" });
  };
  for (const [width, height] of [
    [1440, 810],
    [740, 360],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator('[data-world-location="kampung"]').click();
    if (width === 1440) await page.locator(".region-index button").nth(3).click();
    assert.equal(
      await page.locator(".gang-map-house[data-selected=true] strong").textContent(),
      "4",
    );
    await takeShot("kampung-" + width);
    await page.locator('[data-world-location="mountain"]').click();
    await page.locator(".region-index button").nth(2).click();
    assert.equal(
      await page.locator(".region-index button[aria-pressed=true] span").textContent(),
      "Pos Jembatan",
    );
    await takeShot("pegunungan-" + width);
  }
  await page.evaluate(() => window.closeGarage());
  await page.locator(".location-map").waitFor({ state: "detached" });
  for (const [from, width, height] of [
    ["city", 1440, 810],
    ["mountain", 740, 360],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate((origin) => window.showFlight(origin), from);
    const rent = page.locator("[data-flight-rent]");
    await rent.waitFor({ timeout: 5000 });
    assert.equal(await page.locator("[data-flight-confirm]").textContent(), "Terbang gratis");
    assert.equal(await rent.textContent(), "Sewa · Rp50.000");
    await takeShot("cung-air-" + width);
    await rent.click();
    await page.getByText("Konfirmasi belum diterima").waitFor({ timeout: 5000 });
    await rent.click();
    await page.locator(".flight-instruments").waitFor({ timeout: 5000 });
    const ticket = await page.evaluate(() => window.gateTest.ticket);
    assert.equal(ticket.action, "rent");
    assert.equal(ticket.fare, 50000);
    assert.equal(ticket.from, from);
    assert.deepEqual(
      await page.evaluate(() => window.landFlight()),
      from === "city" ? [65, 0.91, 49] : [1005, 4.87, 300],
    );
  }
  console.log("PASS regional maps, EC 135 rental at both pads, idempotent retry, landing");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
