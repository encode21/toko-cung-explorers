import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { brtStop } from "../src/game/world/transjakarta.ts";
import { SITES, venueWalkTarget } from "../src/game/venues/layout.ts";
import { RIMS } from "../src/game/vehicles/tuning.ts";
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
  const touchSession = await page.context().newCDPSession(page);
  async function swipe(box, vertical = false) {
    const touch = (type, distance) =>
      touchSession.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          type === "touchEnd"
            ? []
            : [
                {
                  x: box.x + (vertical ? 36 : distance),
                  y: box.y + (vertical ? distance : 24),
                },
              ],
      });
    const size = vertical ? box.height : box.width;
    await touch("touchStart", size - 18);
    for (let j = 1; j <= 6; j++) {
      await touch("touchMove", size - 18 - ((size - 36) * j) / 6);
    }
    await touch("touchEnd");
  }
  const list = page.locator(".garasi-vehicles");
  await list.waitFor({ timeout: 25000 });
  const search = page.getByRole("searchbox", { name: "Cari kendaraan" });
  for (const [width, height] of [
    [1792, 880],
    [1040, 460],
    [568, 320],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await list.evaluate((el) => (el.scrollTop = 0));
    const selected = list.locator('[aria-pressed="true"]');
    const before = await selected.getAttribute("aria-label");
    const box = await list.boundingBox();
    assert(await list.evaluate((el) => el.scrollWidth === el.clientWidth));
    assert(await page.locator(".garasi-panel").evaluate((el) => el.scrollWidth === el.clientWidth));
    assert(await list.evaluate((el) => el.children[2].offsetTop === el.children[0].offsetTop));
    if (width === 1040) {
      await list.hover();
      await page.mouse.wheel(0, 2000);
    } else if (width <= 844) {
      for (let n = 0; n < 12; n++) {
        await swipe(box, true);
        await page.waitForTimeout(100);
        if (await list.evaluate((el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 2))
          break;
      }
    }
    await page.waitForFunction(
      () => {
        const el = document.querySelector(".garasi-vehicles");
        return el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      },
      null,
      { timeout: 4000 },
    );
    assert.equal(
      await selected.getAttribute("aria-label"),
      before,
      "a swipe must not pick another car",
    );
    await page.getByRole("button", { name: "Mobil 16", exact: true }).click();
    assert.equal(await page.locator(".garasi-detail h3").textContent(), "Mobil 16");
    const spider = list.getByRole("button", { name: "Mak Lari Spider", exact: true });
    const tiers = page.getByRole("combobox", { name: "Filter tier" });
    await tiers.selectOption("Hypercar");
    assert.equal(await list.getByRole("button").count(), 1);
    assert.equal(await spider.locator(".garasi-vehicle-tier").textContent(), "Hypercar");
    assert.equal(await page.locator(".garasi-detail h3").textContent(), "Mak Lari Spider");
    await tiers.selectOption("Mobil biasa");
    assert.equal(await list.getByRole("button").count(), 16);
    assert.equal(await spider.count(), 0);
    await tiers.selectOption("");
    await page.getByRole("button", { name: "Cari kendaraan" }).click();
    await search.fill("tidak ada");
    await list.getByText("Kendaraan tidak ditemukan.").waitFor();
    await search.fill("  sPiDeR  ");
    assert.equal(await list.getByRole("button").count(), 1);
    await spider.click();
    await page.getByRole("button", { name: "Hapus pencarian" }).click();
    await page.waitForFunction(() => {
      const grid = document.querySelector(".garasi-vehicles");
      const current = grid.querySelector('[aria-pressed="true"]').getBoundingClientRect();
      const bounds = grid.getBoundingClientRect();
      return current.top >= bounds.top - 1 && current.bottom <= bounds.bottom + 1;
    });
    assert.equal(await page.locator(".garasi-detail h3").textContent(), "Mak Lari Spider");
    const label = spider.locator(".garasi-vehicle-name");
    assert(await label.evaluate((el) => el.scrollWidth <= el.clientWidth));
    const thumbnail = spider.locator("img");
    assert.equal(
      await thumbnail.getAttribute("src"),
      "/assets/vehicles/showroom/mclaren-spider.webp",
    );
    await thumbnail.evaluate((img) => img.decode());
    const artBox = await thumbnail.boundingBox();
    const nameBox = await label.boundingBox();
    assert(artBox.height >= 46 && artBox.height <= 50);
    assert(artBox.y + artBox.height <= nameBox.y, "garage thumbnails stay above vehicle names");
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
    await page.locator('[data-side-menu="right"] [data-side-action="inventory"]').waitFor();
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
        const [x, y, z] = venueWalkTarget(site);
        assert.deepEqual(state.position, [x, y + 0.83, z]);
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
  const fortuneLoads = [];
  page.on("request", (request) => {
    if (/\/mazda-rx7-fortune(-lite)?\.glb$/.test(new URL(request.url()).pathname))
      fortuneLoads.push(request.url());
  });
  const repair = page.getByRole("button", { name: /Servis · Rp75.000/ });
  const pay = page.getByRole("button", { name: "Bayar & perbaiki" });
  const chooseWorkshop = async (name) => {
    const button = page.getByRole("button", { name, exact: true });
    if (RIMS.some((rim) => rim.name === name)) {
      await button.evaluate((el) => el.scrollIntoView({ inline: "nearest", block: "nearest" }));
    }
    await button.click();
  };
  const paint = page.getByRole("button", { name: "Bayar & cat" });
  const buyArmor = page.getByRole("button", { name: "Beli & pasang", exact: true });
  const plate = page.getByRole("textbox", { name: "Teks plat" });
  const install = page.getByRole("button", { name: "Pasang gratis" });
  const selectedFinish = async (name) => {
    const option = page.getByRole("button", { name, exact: true });
    assert.equal(await option.getAttribute("aria-pressed"), "true", name + " is selected");
  };
  const checkDetail = async (description) => {
    assert(
      await page
        .locator(".workshop-screen .garasi-detail")
        .evaluate(
          (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1,
        ),
      description,
    );
  };
  const close = page.getByRole("button", { name: /Keluar Bengkel Jaya/ });
  const submitDuringExitCheck = async (button) => {
    // The request must still be pending when X arrives, even on a slow WebGL frame.
    await page.evaluate(() => (window.serviceTest.holdConfirmation = true));
    await button.click();
    await page.waitForFunction(() => !!window.serviceTest.confirm);
    assert(await close.isDisabled());
    await page.keyboard.press("x");
    assert.equal(await page.evaluate(() => window.serviceTest.phase), "quote");
    await page.evaluate(() => window.serviceTest.confirm());
  };
  const checkWorkshopHeader = async () => {
    const exit = await close.boundingBox();
    const services = await page.locator(".workshop-services").boundingBox();
    const detail = await page.locator(".workshop-screen .garasi-detail").boundingBox();
    const brand = await page.locator(".workshop-brand").boundingBox();
    assert(exit.width >= 44 && exit.height >= 44 && exit.x + exit.width <= services.x);
    assert(brand.x + brand.width <= exit.x, "vehicle name leaves room for the exit");
    assert(
      Math.abs(exit.y + exit.height / 2 - (services.y + services.height / 2)) < 1,
      "exit and services share a row",
    );
    const header = await page.locator(".workshop-header").boundingBox();
    const preview = await page.locator(".workshop-screen .garasi-panel").evaluate((panel) => {
      const style = getComputedStyle(panel);
      return {
        gap: parseFloat(style.columnGap),
        bottom: panel.getBoundingClientRect().bottom - parseFloat(style.paddingBottom),
      };
    });
    assert(
      Math.abs(detail.y - header.y - header.height - preview.gap) < 1,
      "detail starts one gap below the header",
    );
    assert(
      Math.abs(detail.y + detail.height - preview.bottom) < 1,
      "detail fills the available height for every workshop service",
    );
    assert(Math.abs(services.x - detail.x) < 1, "services align with the detail card");
    assert(Math.abs(services.width - detail.width) < 1, "services match the detail card width");
  };
  const parked = () =>
    page.waitForFunction(
      () => window.serviceTest.phase === "parked" && window.serviceTest.shutter === 1,
    );
  const shot = async (name) => {
    if (process.env.VENUE_SHOTS)
      await page.screenshot({ path: process.env.VENUE_SHOTS + "/bengkel-" + name + ".png" });
  };
  // Owners can still cancel a repair initiated on foot beside their parked car.
  await page.evaluate(() => window.showWorkshop());
  await parked();
  await shot("tampak-depan");
  await repair.click();
  await pay.waitFor();
  await page.waitForFunction(() => window.serviceTest.phase === "quote");
  const worldFrame = await page.evaluate(() => window.serviceTest.worldFrame);
  await page.waitForTimeout(300);
  assert.equal(
    await page.evaluate(() => window.serviceTest.worldFrame),
    worldFrame,
    "the full-screen workshop preview should not redraw the city",
  );
  await page.getByRole("button", { name: "Nanti" }).click();
  await parked();
  assert((await page.evaluate(() => window.serviceTest.worldFrame)) > worldFrame);
  assert(
    await page.evaluate(() => window.serviceTest.dented && !window.serviceTest.payments.length),
  );
  console.log("PASS workshop cancellation keeps the dent");

  for (const index of [0, 1]) {
    const width = index ? 844 : 1280;
    await page.setViewportSize({ width, height: index ? 390 : 720 });
    await page.evaluate((i) => window.showWorkshop(i, true), index);
    await page.waitForFunction(() => window.serviceTest.shutter < 0.04);
    assert.equal(await page.evaluate(() => window.serviceTest.phase), "parked");
    await shot("pintu-" + width);
    await page.evaluate(() => window.driveToWorkshop());
    await page.getByText("Masuk bengkel…").waitFor();
    assert.equal(await pay.count(), 0);
    await page.waitForFunction(() => window.serviceTest.depth < 4);
    await shot("masuk-" + width);
    await pay.waitFor();
    await page.locator(".workshop-screen [data-showroom-preview]").waitFor();
    const state = await page.evaluate(() => window.serviceTest);
    assert.equal(state.stopped.speed, 0);
    assert.deepEqual(state.stopped, state.pose);
    assert(state.dented && state.depth < 0.1);
    assert.equal(await page.locator(".workshop-bill b").textContent(), "Rp75.000");
    assert(await page.locator(".garasi-panel").evaluate((el) => el.scrollWidth === el.clientWidth));
    await checkWorkshopHeader();
    await shot("biaya-" + width);
    await chooseWorkshop("Armor");
    await buyArmor.waitFor();
    assert.equal(await page.locator(".workshop-bill b").textContent(), "Rp150.000");
    assert.match(await page.locator(".workshop-bill").textContent(), /Kas usaha/);
    await checkDetail("armor offer and purchase button fit the service card");
    await shot("armor-" + width);
    if (!index) {
      await page.evaluate(() => (window.serviceTest.failPayment = true));
      await buyArmor.click();
      await page.getByText(/Kas usaha tidak cukup untuk armor/).waitFor();
      assert.equal(await page.evaluate(() => window.serviceTest.vehicle.armor), false);
      await page.evaluate(() => (window.serviceTest.failPayment = false));
    }
    await submitDuringExitCheck(buyArmor);
    await page.getByText(/Armor terpasang/).waitFor();
    assert.equal(await buyArmor.count(), 0);
    const armored = await page.evaluate(() => window.serviceTest);
    assert(armored.vehicle.armor && armored.dented, "armor does not repair existing damage");
    assert.equal(armored.cash, state.cash - 150000);
    assert.deepEqual(armored.armorOrders, [["mine", 150000]]);
    console.log("PASS one armor charge, retry and original damage", width);
    await chooseWorkshop("Ganti warna");
    await checkWorkshopHeader();
    await selectedFinish("Glossy");
    await chooseWorkshop("Doff");
    await selectedFinish("Doff");
    assert.equal(await page.locator(".workshop-bill b").textContent(), "Gratis");
    await chooseWorkshop("Biru Langit");
    assert.equal(await page.locator(".workshop-bill b").textContent(), "Rp15.000");
    assert(
      await page.evaluate(
        () => window.serviceTest.dented && !window.serviceTest.paintOrders.length,
      ),
    );
    await chooseWorkshop("Batal");
    await selectedFinish("Glossy");
    assert.equal(await paint.count(), 0);
    await chooseWorkshop("Servis");
    if (!index) {
      await page.evaluate(() => (window.serviceTest.failPayment = true));
      await pay.click();
      await page.getByText(/Kas usaha tidak cukup/).waitFor();
      assert(await page.evaluate(() => window.serviceTest.dented));
      await page.evaluate(() => (window.serviceTest.failPayment = false));
    }
    await submitDuringExitCheck(pay);
    await page.getByText("Perbaikan selesai").waitFor();
    await page.waitForFunction(() => !window.serviceTest.dented);
    assert.equal(await page.locator(".workshop-bill p").textContent(), "Kas usaha");
    assert.equal(await pay.count(), 0);
    assert.equal(await page.evaluate(() => window.serviceTest.phase), "quote");
    await shot("lunas-" + width);
    await chooseWorkshop("Ganti warna");
    await chooseWorkshop("Biru Langit");
    await chooseWorkshop("Doff");
    await paint.waitFor();
    assert(
      await page
        .locator(".workshop-swatches")
        .evaluate((el) => el.scrollWidth === el.clientWidth && el.clientHeight <= 46),
    );
    await shot("cat-" + width);
    if (!index) {
      await page.evaluate(() => (window.serviceTest.failPayment = true));
      await paint.click();
      await page.getByText(/Kas usaha tidak cukup untuk cat/).waitFor();
      assert(
        await page.evaluate(
          () => !window.serviceTest.paintOrders.length && !window.serviceTest.vehicle.paintId,
        ),
      );
      await page.evaluate(() => (window.serviceTest.failPayment = false));
    }
    await submitDuringExitCheck(paint);
    await page.getByText(/Cat terpasang/).waitFor();
    assert.equal(await page.evaluate(() => window.serviceTest.vehicle.color), "#3b7dd8");
    assert.equal(await page.evaluate(() => window.serviceTest.vehicle.tuning.paintFinish), "doff");
    assert.equal(await page.locator(".workshop-bill p").textContent(), "Lunas · Kas usaha");
    await shot("cat-lunas-" + width);
    await chooseWorkshop("Cat asli");
    assert.equal(await page.locator(".workshop-bill b").textContent(), "Gratis");
    await chooseWorkshop("Pakai warna");
    await page.waitForFunction(() => !window.serviceTest.vehicle.paintId);
    await selectedFinish("Doff");
    await chooseWorkshop("Glossy");
    await chooseWorkshop("Pakai warna");
    await page.waitForFunction(() => window.serviceTest.vehicle.tuning.paintFinish === undefined);
    await selectedFinish("Glossy");
    await chooseWorkshop("Biru Langit");
    await chooseWorkshop("Pakai warna");
    await page.getByText(/Cat terpasang/).waitFor();
    assert.deepEqual(await page.evaluate(() => window.serviceTest.paintOrders), [
      ["mine", "stock", "biru-langit", 15000],
      ["mine", "biru-langit", "stock", 0],
      ["mine", "stock", "stock", 0],
      ["mine", "stock", "biru-langit", 0],
    ]);
    await chooseWorkshop("Putih");
    const picker = page.getByLabel("Pilih warna RGB");
    assert.equal(await picker.inputValue(), "#ffffff");
    await picker.fill("#12a4bc");
    await chooseWorkshop("Doff");
    assert.equal(await page.getByLabel("Hijau (G)").inputValue(), "164");
    await page.getByLabel("Biru (B)").fill("190");
    assert.equal(await picker.inputValue(), "#12a4be");
    assert.equal(await page.locator(".workshop-bill b").textContent(), "Rp15.000");
    await shot("rgb-" + width);
    await paint.click();
    const savedColor = page.getByRole("button", { name: "RGB #12A4BE" });
    await savedColor.waitFor();
    assert.equal(await page.evaluate(() => window.serviceTest.vehicle.color), "#12a4be");
    assert.equal(await page.evaluate(() => window.serviceTest.vehicle.tuning.paintFinish), "doff");
    await chooseWorkshop("Biru Langit");
    await chooseWorkshop("Pakai warna");
    await page.waitForFunction(() => window.serviceTest.vehicle.paintId === "biru-langit");
    await savedColor.click();
    await chooseWorkshop("Glossy");
    await checkDetail("finish selection, saved RGB swatches and paint actions fit");
    assert.equal(await page.locator(".workshop-bill b").textContent(), "Gratis");
    if (index) {
      await page.setViewportSize({ width: 568, height: 320 });
      await checkWorkshopHeader();
      await checkDetail("finish, saved RGB swatches and paint actions fit on short screens");
      await shot("rgb-568");
      await page.setViewportSize({ width, height: 390 });
    }
    await chooseWorkshop("Batal");
    await selectedFinish("Doff");
    console.log(
      "PASS Doff and Glossy preview, stock, RGB purchase, cancellation and free reuse",
      width,
    );
    await chooseWorkshop("Kaki-kaki");
    const tab = page.getByRole("button", { name: "Velg", exact: true });
    assert(
      await tab.evaluate(
        (el) =>
          !el.matches(":focus") &&
          getComputedStyle(el).color === "rgb(255, 255, 255)" &&
          getComputedStyle(el).backgroundColor === "rgb(85, 211, 232)",
      ),
    );
    const track = page.locator(".workshop-rims");
    const prev = page.getByRole("button", { name: "Velg sebelumnya" });
    const next = page.getByRole("button", { name: "Velg berikutnya" });
    await next.waitFor();
    assert(!(await prev.isVisible()));
    const box = await track.boundingBox();
    const start = await track.locator("button").first().boundingBox();
    const edge = await page.locator(".workshop-track").boundingBox();
    assert(Math.abs(start.x - edge.x) <= 1, "Bawaan starts at the left edge");
    assert.equal(await page.locator(".workshop-screen .vehicle-collection-close").count(), 0);
    if (index) await swipe({ ...box, width: box.width - 55 });
    else {
      await page.mouse.move(box.x + 150, box.y + 24);
      await page.mouse.down();
      await page.mouse.move(box.x + 30, box.y + 24, { steps: 6 });
      await page.mouse.up();
    }
    await prev.waitFor();
    // The longer rail takes several clicks. Disable smooth scrolling while
    // testing pagination so the next click cannot interrupt the last page.
    await page.emulateMedia({ reducedMotion: "reduce" });
    const browseToEdge = async (arrow) => {
      const remaining = () =>
        track.evaluate(
          (el, forward) =>
            forward ? el.scrollWidth - el.clientWidth - el.scrollLeft : el.scrollLeft,
          arrow === next,
        );
      let distance = await remaining();
      while (distance > 1) {
        await arrow.click();
        const after = await remaining();
        assert(after < distance, "arrow advances the rim catalog");
        distance = after;
      }
      await arrow.waitFor({ state: "hidden" });
    };
    await browseToEdge(next);
    assert(await prev.isVisible());
    const end = await track.locator("button").last().boundingBox();
    assert(Math.abs(end.x + end.width - edge.x - edge.width) <= 1);
    await browseToEdge(prev);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    assert(await next.isVisible());
    assert.equal(await page.locator(".workshop-model b").textContent(), "Velg bawaan");
    const rimReady = page.locator('[data-rim-status="ready"]');
    await chooseWorkshop("BBM CI-R");
    await rimReady.waitFor();
    await chooseWorkshop("Perunggu");
    await chooseWorkshop("Batal");
    assert.equal(
      await page.getByRole("button", { name: "Velg bawaan" }).getAttribute("aria-pressed"),
      "true",
    );
    const models = RIMS.filter(({ id }) => id !== "stock");
    const thumbnails = page.locator(".workshop-rims img");
    assert.equal(await thumbnails.count(), models.length);
    await thumbnails.evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
    for (const { name } of models) {
      await chooseWorkshop(name);
      await rimReady.waitFor();
      assert.equal(await page.locator(".workshop-model b").textContent(), name);
    }
    const installed = index ? "work-crag-s1j" : "work-meister-l1";
    // Start with a different model to exercise reset on model changes.
    await chooseWorkshop("Wira Wiri VS-XX");
    await rimReady.waitFor();
    const installedName = models.find(({ id }) => id === installed).name;
    const selectedColor = page.locator(".wheel-colors [aria-pressed=true]");
    await chooseWorkshop("Merah");
    await chooseWorkshop(installedName);
    await rimReady.waitFor();
    assert.equal(await selectedColor.getAttribute("aria-label"), "Asli");
    await chooseWorkshop("Biru");
    await chooseWorkshop(installedName);
    assert.equal(await selectedColor.getAttribute("aria-label"), "Biru");
    await chooseWorkshop("Asli");
    assert.equal(await selectedColor.getAttribute("aria-label"), "Asli");
    await chooseWorkshop("Perunggu");
    const dimension = (name) => page.getByRole("slider", { name, exact: true });
    assert.equal(await dimension("Diameter roda").inputValue(), "100");
    await chooseWorkshop("Tambah diameter roda");
    await chooseWorkshop("Tambah diameter velg");
    await chooseWorkshop("Tambah lebar roda");
    await chooseWorkshop("Depan");
    await dimension("Diameter velg").press("ArrowRight");
    await chooseWorkshop("Belakang");
    await chooseWorkshop("Reset ukuran roda");
    assert.equal(await dimension("Diameter velg").inputValue(), "100");
    await chooseWorkshop("Tambah lebar roda");
    await chooseWorkshop("Depan");
    assert.equal(await dimension("Diameter velg").inputValue(), "102");
    await chooseWorkshop("Semua");
    assert.equal(
      await dimension("Diameter velg").getAttribute("aria-valuetext"),
      "Belakang 100%, depan 102%",
    );
    const wheelSizes = {
      front: { wheelSize: 1, rimSize: 2, width: 1 },
      rear: { wheelSize: 0, rimSize: 0, width: 1 },
    };
    await page.waitForTimeout(1100);
    assert.equal(
      await page
        .locator(".workshop-install")
        .getByText(/Pratinjau|Terpasang/)
        .count(),
      0,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Pasang gratis" })
        .evaluate((el) => getComputedStyle(el).color),
      "rgb(255, 255, 255)",
    );
    await shot("velg-" + width);
    const checkRimLayout = async () => {
      await checkWorkshopHeader();
      const fits = await page.locator(".garasi-detail").evaluate((el) => {
        const buttons = [...document.querySelectorAll(".workshop-rims button")];
        return (
          buttons.length > 0 &&
          el.scrollWidth === el.clientWidth &&
          el.scrollHeight <= el.clientHeight + 1 &&
          buttons.every((button) => button.offsetWidth >= 44 && button.offsetHeight >= 44)
        );
      });
      assert(fits, "rim options and install controls fit the workshop panel");
    };
    await checkRimLayout();
    if (index) {
      await page.setViewportSize({ width: 740, height: 360 });
      await page.waitForFunction(() => {
        const rail = document.querySelector(".workshop-rims");
        const card = rail.querySelector('[aria-pressed="true"]').getBoundingClientRect();
        const view = rail.getBoundingClientRect();
        return card.left >= view.left - 1 && card.right <= view.right + 1;
      });
      await checkRimLayout();
      await page.setViewportSize({ width, height: 390 });
    }
    await chooseWorkshop("BBK");
    assert.equal(
      await page.getByRole("button", { name: "Kaki-kaki" }).getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(await page.locator(".workshop-model b").textContent(), installedName);
    const brakeKit = index ? "brembo" : "sport";
    const kitName = index ? "Bromo" : "Sport";
    await chooseWorkshop("Kuning");
    await chooseWorkshop(kitName);
    await rimReady.waitFor();
    assert.equal(await page.locator(".workshop-brake-reset").getAttribute("aria-pressed"), "true");
    await chooseWorkshop("Kuning");
    await chooseWorkshop("Asli");
    await chooseWorkshop("Lime");
    assert(
      await page.locator(".garasi-detail").evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    );
    await page.waitForTimeout(200);
    await shot("bbk-" + width);
    await chooseWorkshop("Lihat mobil");
    await page.waitForTimeout(650);
    await shot("mobil-" + width);
    await chooseWorkshop("Suspensi");
    await checkWorkshopHeader();
    const slider = page.getByRole("slider", { name: "Tinggi suspensi" });
    await chooseWorkshop("Tinggi");
    assert.equal(await slider.inputValue(), "8");
    await page.waitForTimeout(650);
    await shot("tinggi-" + width);
    await chooseWorkshop("Standar");
    await chooseWorkshop("Naikkan 1 cm");
    assert.equal(await slider.inputValue(), "1");
    await chooseWorkshop("Turunkan 1 cm");
    assert.equal(await slider.inputValue(), "0");
    await chooseWorkshop("Ceper");
    const height = index ? -2 : -4;
    assert.equal(await slider.inputValue(), String(height));
    assert(await page.getByRole("button", { name: "Turunkan 1 cm" }).isDisabled());
    await shot("ceper-" + width);
    // Keep the wheel, brake and height drafts while trying a personalized plate.
    await chooseWorkshop("Plat nomor");
    await checkWorkshopHeader();
    assert.equal(await plate.inputValue(), "");
    await chooseWorkshop("Bromo");
    assert.equal(await plate.inputValue(), "B 2026 TC");
    await plate.fill("---");
    assert(await install.isDisabled(), "a dash alone cannot be installed with the wheel changes");
    await plate.fill("");
    await plate.pressSequentially("x-77 tcw 9");
    assert.equal(await plate.inputValue(), "X-77 TCW 9", "typing X does not close the workshop");
    if (index) {
      await page.setViewportSize({ width, height: 210 });
      await checkDetail("focused field and confirmation fit above a landscape keyboard");
      await page.setViewportSize({ width, height: 390 });
    }
    for (const theme of ["Jakarta", "Senja", "Klasik", "Mandalika", "Toko Cung"]) {
      await chooseWorkshop(theme);
      const button = page.getByRole("button", { name: theme, exact: true });
      assert.equal(await button.getAttribute("aria-pressed"), "true");
    }
    assert.equal(
      await page.locator(".garasi-detail").getByText("Listrik").isVisible(),
      index === 1,
    );
    await checkDetail("plate themes, text field and install actions fit the workshop panel");
    await chooseWorkshop("Belakang saja");
    await checkDetail("rear-only option fits beside the plate text");
    await chooseWorkshop("Lihat plat depan");
    if (process.env.VENUE_SHOTS) {
      await page.waitForTimeout(650);
      await shot("plat-depan-" + width);
    }
    await chooseWorkshop("Lihat plat belakang");
    assert.equal(await plate.inputValue(), "X-77 TCW 9");
    if (process.env.VENUE_SHOTS) {
      await page.waitForTimeout(650);
      await shot("plat-belakang-" + width);
    }
    assert(
      await page.evaluate(
        () =>
          !window.serviceTest.tuneOrders.length &&
          window.serviceTest.vehicle.tuning.rim === "stock",
      ),
    );
    if (!index) {
      await page.evaluate(() => (window.serviceTest.failInstall = true));
      await chooseWorkshop("Pasang gratis");
      await page.getByText("Modifikasi gagal disimpan.").waitFor();
      assert(await page.evaluate(() => !window.serviceTest.tuneOrders.length));
      await page.evaluate(() => (window.serviceTest.failInstall = false));
    }
    await submitDuringExitCheck(install);
    await page.waitForFunction(() => window.serviceTest.tuneOrders.length === 1);
    await install.waitFor();
    assert(await install.isDisabled());
    assert.equal(
      await page
        .locator(".workshop-install")
        .getByText(/Pratinjau|Terpasang/)
        .count(),
      0,
    );
    assert.deepEqual(await page.evaluate(() => window.serviceTest.tuneOrders), [
      [
        "mine",
        {
          rim: installed,
          paintFinish: "doff",
          rimColor: "#bc8749",
          brakeKit,
          caliperColor: "#a6df29",
          height,
          wheelSizes,
          plateText: "X-77 TCW 9",
          plateTheme: "cung",
          plateRearOnly: true,
        },
      ],
    ]);
    assert.equal(await page.evaluate(() => window.serviceTest.vehicle.paintId), "biru-langit");
    await chooseWorkshop("Servis");
    await chooseWorkshop("Plat nomor");
    assert.equal(await plate.inputValue(), "X-77 TCW 9");
    await plate.fill("B 1965 TC");
    await chooseWorkshop("Senja");
    await chooseWorkshop("Batal");
    assert.equal(await plate.inputValue(), "X-77 TCW 9");
    assert.equal(
      await page
        .getByRole("button", { name: "Toko Cung", exact: true })
        .getAttribute("aria-pressed"),
      "true",
    );
    assert(await install.isDisabled());
    await chooseWorkshop("Bawaan");
    assert.equal(await plate.inputValue(), "");
    await install.click();
    await page.waitForFunction(() => window.serviceTest.tuneOrders.length === 2);
    const reset = await page.evaluate(() => window.serviceTest);
    assert.equal(reset.tuneOrders[1][1].plateText, "");
    assert.equal(reset.vehicle.tuning.plateText, undefined);
    assert.equal(reset.vehicle.tuning.plateTheme, undefined);
    assert(await install.isDisabled(), "server confirms a stock plate by omitting both fields");
    console.log("PASS custom plate, EV indicator, combined install, cancel and reset", width);
    await chooseWorkshop("Kaki-kaki");
    await chooseWorkshop("Reset ukuran roda");
    assert.equal(await dimension("Diameter velg").inputValue(), "100");
    await chooseWorkshop("Batal");
    assert.equal(await dimension("Diameter velg").inputValue(), "102");
    await chooseWorkshop("Belakang");
    assert.equal(await dimension("Lebar roda").inputValue(), "101");
    assert.equal(await dimension("Diameter velg").inputValue(), "100");
    await chooseWorkshop("Semua");
    assert.equal(
      await page.getByRole("button", { name: "Perunggu" }).getAttribute("aria-pressed"),
      "true",
    );
    await chooseWorkshop("BBK");
    assert.equal(
      await page.getByRole("button", { name: kitName, exact: true }).getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(
      await page.getByRole("button", { name: "Lime" }).getAttribute("aria-pressed"),
      "true",
    );
    await chooseWorkshop("Asli");
    await chooseWorkshop("Velg");
    await chooseWorkshop("BBM CI-R");
    console.log(
      "PASS workshop wheel preview, axle sizes, reset, caliper color, height, retry, save and cancel",
      width,
    );
    if (index) await page.keyboard.press("x");
    else await close.click();
    await page.getByText("Keluar bengkel…").waitFor();
    await page.waitForFunction(() => window.serviceTest.depth > 3);
    await shot("mundur-" + width);
    await parked();
    const after = await page.evaluate(() => window.serviceTest);
    assert.equal(after.vehicle.tuning.rim, installed);
    assert.equal(after.vehicle.tuning.paintFinish, "doff");
    assert(after.vehicle.armor);
    assert.equal(after.cash, state.cash - 150000 - 75000 - 2 * 15000);
    assert.deepEqual(after.vehicle.tuning.wheelSizes, wheelSizes);
    assert.equal(after.vehicle.tuning.brakeKit, brakeKit);
    assert.equal(after.vehicle.tuning.caliperColor, "#a6df29");
    assert.deepEqual(after.payments, [["mine", 10, 75000]]);
    assert.deepEqual(after.pose, state.stopped);
    assert(after.depth > 6);
    assert.equal(await repair.count(), 0);
    console.log(
      "PASS automatic shutter, entry, stopped heartbeat, repair, exit and reverse",
      width,
    );

    // Reopen the phone after discarding the last preview. The fixture returns the
    // confirmed vehicle paint, rims and brakes from the workshop transaction.
    await page.evaluate(() => window.showVenue("garage"));
    const saved = page.locator('.garasi-vehicles img[src^="data:image/"]');
    await saved.waitFor();
    assert(
      await saved.evaluate(async (img) => {
        await img.decode();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, 100, 54);
        const pixels = ctx.getImageData(0, 0, 100, 54).data;
        let blue = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] > 200 && pixels[i + 2] > pixels[i] + 45) blue++;
        }
        return blue > 100 && pixels[3] === 0;
      }),
      "confirmed blue paint is visible on a transparent thumbnail",
    );
    await shot("garasi-" + width);
    await page.evaluate(() => window.closeGarage());
    await list.waitFor({ state: "hidden" });
  }
  // An older backend still supports repainting without the new finish or protection fields.
  await page.evaluate(() => window.showWorkshop(0, true, true, { legacy: true }));
  await page.waitForFunction(() => window.serviceTest.shutter < 0.04);
  await page.evaluate(() => window.driveToWorkshop());
  await page.getByText("Kondisi baik").waitFor();
  await checkWorkshopHeader();
  assert.equal(await pay.count(), 0);
  assert.equal(await page.getByRole("button", { name: "Armor" }).count(), 0);
  await chooseWorkshop("Plat nomor");
  await plate.fill("X9");
  await page.getByText("Plat belum bisa disimpan di server ini.").waitFor();
  assert(await install.isDisabled());
  assert.deepEqual(await page.evaluate(() => window.serviceTest.tuneOrders), []);
  await chooseWorkshop("Ganti warna");
  assert.equal(await page.getByRole("button", { name: "Glossy" }).count(), 0);
  await chooseWorkshop("Hitam");
  await chooseWorkshop("Pakai warna");
  await page.getByText(/Cat terpasang/).waitFor();
  await chooseWorkshop("Pink Jambu");
  await close.click();
  await parked();
  assert.deepEqual(await page.evaluate(() => window.serviceTest.payments), []);
  assert.deepEqual(await page.evaluate(() => window.serviceTest.paintOrders), [
    ["mine", "stock", "hitam-doff", 0],
  ]);
  assert.equal(await page.evaluate(() => window.serviceTest.vehicle.color), "#23262a");
  console.log("PASS healthy car can leave without payment");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(() => window.showWorkshop(0, true, true, { rx7: true }));
  await page.waitForFunction(() => window.serviceTest.shutter < 0.04);
  assert.equal(
    fortuneLoads.length,
    0,
    "other vehicles and approaching the bay do not load Fortune",
  );
  await page.evaluate(() => window.driveToWorkshop());
  await page.getByText("Kondisi baik").waitFor();
  assert.equal(fortuneLoads.length, 1, "RX-7 starts loading Fortune before the Bodykit tab opens");
  await chooseWorkshop("Bodykit");
  await checkWorkshopHeader();
  const fortune = page.getByRole("button", { name: /Vila Said Fortuna/ });
  const card = await fortune.boundingBox();
  assert(card.height >= 44 && card.height <= 70, "compact, touchable Fortune row");
  await fortune.click();
  const purchase = page.getByRole("button", { name: "Rp500.000", exact: true });
  await purchase.waitFor();
  assert.equal(await purchase.locator(".workshop-payment-icon").count(), 1);
  await checkWorkshopHeader();
  await shot("fortune");
  await chooseWorkshop("Batal");
  assert.deepEqual(await page.evaluate(() => window.serviceTest.tuneOrders), []);
  await fortune.click();
  await chooseWorkshop("Plat nomor");
  await plate.fill("RX-7");
  await chooseWorkshop("Mandalika");
  await purchase.waitFor();
  await chooseWorkshop("Kaki-kaki");
  await purchase.click();
  await page.waitForFunction(() => window.serviceTest.vehicle.tuning.bodyKit === 1);
  await chooseWorkshop("Bodykit");
  await page.locator(".workshop-body .workshop-brake-reset").click();
  await chooseWorkshop("Pasang");
  await page.waitForFunction(() => window.serviceTest.vehicle.tuning.bodyKit === 0);
  await fortune.click();
  await chooseWorkshop("Pasang");
  await page.waitForFunction(() => window.serviceTest.vehicle.tuning.bodyKit === 1);
  assert.deepEqual(await page.evaluate(() => window.serviceTest.bodyKitFees), [500000, 0, 0]);
  assert.equal(await page.evaluate(() => window.serviceTest.vehicle.tuning.plateText), "RX-7");
  assert.equal(
    await page.evaluate(() => window.serviceTest.vehicle.tuning.plateTheme),
    "mandalika",
  );
  assert.equal(await page.evaluate(() => window.serviceTest.cash), 16035104 - 500000);
  assert.equal(fortuneLoads.length, 1, "reuse the entry GLB after cancel, install and reset");
  await close.click();
  await parked();
  console.log("PASS Fortune preload, compact offer, cancellation, single purchase and refit");

  await page.evaluate(() => window.travelCheck());
  console.log("PASS TravelLoader round trips at Ragunan, Istora, Akuatik and Madya");
  console.log("PASS Cung Motor and Cung Niaga isolate city audio until exit");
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
    await page.getByRole("button", { name: "Buka legenda peta" }).click();
    const locations = page.locator(".region-index");
    await locations.getByRole("button", { name: /^Halte Kampung\b/ }).waitFor();
    await locations.getByRole("button", { name: /^Toko Benih & Panen\b/ }).waitFor();
    if (width === 1440) await locations.getByRole("button", { name: /Rizki/ }).click();
    const card = page.locator(".gang-map-house[data-selected=true]");
    assert.equal(await card.getAttribute("title"), "Rizki");
    assert.equal(await card.locator(".world-map-disc svg").count(), 1);
    await takeShot("kampung-" + width);
    await page.locator('[data-world-location="mountain"]').click();
    await page.getByRole("button", { name: "Buka legenda peta" }).click();
    await page.locator(".region-index button").nth(2).click();
    assert.equal(
      await page.locator(".region-index button[aria-pressed=true] span:nth-child(2)").textContent(),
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
    assert.equal(await rent.textContent(), "50.000");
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
