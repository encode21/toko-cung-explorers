// Armada, Lowongan and Melaut phone sheets on the real HUD with a controlled transport (no live account).
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/hud";
const output = process.env.QA_OUTPUT || "/tmp/tokocung-juragan-qa";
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
  server: { host: "127.0.0.1", port: 4268, strictPort: true, watch: null, fs: { allow: [root] } },
});
await server.listen();
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const errors = [];
try {
  for (const [width, height] of [
    [1280, 720],
    [844, 390],
  ]) {
    const touch = width === 844;
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
    });
    page.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    await page.goto(`http://127.0.0.1:4268/?boat${width === 844 ? "&night" : ""}`);
    await page.waitForFunction(() => window.hud);
    await page.evaluate(() => {
      const kas = { cash: 420000, savings: 0, wallet: "cash" };
      const unit = (id, kind, name, extra = {}) => ({
        id,
        kind,
        model: kind,
        name,
        hiring: false,
        busy: false,
        capacity: kind === "boat" ? 3 : null,
        ...extra,
      });
      const fleet = {
        kas,
        career: {
          motorTrips: 14,
          carTrips: 20,
          rating: 4.6,
          gocarUnlocked: true,
          hireUnlocked: true,
          next: null,
        },
        catalog: {
          motors: [],
          boats: [
            { id: "perahu", name: "Perahu Jukung", capacity: 1, price: 150000 },
            { id: "sedang", name: "Kapal Motor Sedang", capacity: 2, price: 450000 },
            { id: "besar", name: "Kapal Pukat Besar", capacity: 3, price: 1100000 },
          ],
        },
        split: { workerPercent: 75, ownerPercent: 25, rentalDriverPercent: 50 },
        units: [
          unit(1, "motor", "Waspada LX 125", { hiring: true, busy: true, worker: "Budi" }),
          unit(2, "motor", "Waspada LX 125"),
          unit(3, "boat", "Kapal Pukat Besar", { model: "besar", hiring: true }),
        ],
        vacancies: [
          unit(9, "car", "Nissan GT-R", {
            owner: "Juragan Wati Sejahtera",
            workerPercent: 75,
            taken: false,
            hiring: true,
          }),
          unit(11, "boat", "Kapal Motor Sedang", {
            model: "sedang",
            owner: "Bu Sari",
            workerPercent: 75,
            taken: true,
            busy: true,
            hiring: true,
            capacity: 2,
            voyage: { status: "sailing", room: "CHANNEL-01", members: 2 },
          }),
          unit(10, "boat", "Perahu Jukung", {
            model: "perahu",
            owner: "Pak Harjo",
            workerPercent: 75,
            taken: true,
            hiring: true,
            capacity: 1,
          }),
        ],
        assignment: null,
        receipts: [{ amount: 5000, item: "alun-alun", at: new Date().toISOString() }],
      };
      const boat = {
        kas,
        boat: {
          rating: 4.7,
          tripsToday: 1,
          tripsPerDay: 3,
          routeSeconds: 180,
          haulsPerTrip: 4,
          cratePrice: 6000,
          publicPercent: 50,
          workerPercent: 75,
          contracts: [
            { id: "dasar", target: 4, crate_price: 7000, min_rating: 0, available: true },
            { id: "sedang", target: 7, crate_price: 8500, min_rating: 4, available: true },
            { id: "besar", target: 10, crate_price: 10000, min_rating: 4.6, available: true },
          ],
          trip: {
            id: 5,
            boat: "besar",
            room: "CHANNEL-02",
            status: "boarding",
            capacity: 3,
            role: "owner",
            contract: "sedang",
            casts: 0,
            crates: 5,
            rare: 1,
            netOut: false,
            biteAt: null,
            returnsAt: null,
            crew: [{ name: "Sari", role: "owner", contract: "sedang", casts: 2, crates: 5 }],
          },
          lastPayment: null,
        },
      };
      const boarding = boat.boat.trip;
      boarding.unitId = 3;
      boarding.crew[0].me = true;
      boarding.crew[0].playerId = "test";
      boarding.crew[0].castAt = null;
      boarding.crew.push({
        name: "Budi",
        role: "worker",
        me: false,
        casts: 3,
        crates: 7,
        castAt: null,
      });
      boat.boat.trip = null;
      window.boatData = boat.boat;
      window.communityTransport = async () => ({ invitations: [], peers: {}, visits: [] });
      window.channels.setState({ lease: { channel: "CHANNEL-02", playerId: "test" } });
      window.juraganTransport = async (op, { action, unitId, hiring, tripId }) => {
        if (op === "fleet") {
          if (action === "set_hiring") fleet.units.find((u) => u.id === unitId).hiring = hiring;
          return structuredClone(fleet);
        }
        const trip = boat.boat.trip;
        if (action === "board") {
          if (unitId !== 3) throw new Error("wrong unit");
          boat.boat.trip = boarding;
        } else if (action === "dock") {
          if (trip.id !== tripId || trip.casts !== 4) throw new Error("early dock");
          boat.boat.trip = null;
          boat.boat.tripsToday = 3;
          boat.boat.lastPayment = {
            boat: "besar",
            crates: trip.crates,
            rare: 1,
            net: 85000,
            value: 85000,
            sharePercent: 100,
            contract: { met: true },
          };
        } else if (action === "depart") {
          trip.status = "sailing";
          trip.casts = 2;
          trip.returnsAt = new Date(Date.now() + 180000).toISOString();
        } else if (action === "cast") {
          trip.netOut = true;
          trip.crew[0].castAt = Date.now();
          trip.biteAt = Date.now() + 4000;
        } else if (action === "haul") {
          trip.netOut = false;
          trip.biteAt = null;
          trip.casts++;
          trip.crew[0].casts = trip.casts;
          trip.crew[0].castAt = null;
          trip.crates += 3;
        }
        return structuredClone(boat);
      };
    });
    await page.evaluate(() => {
      window.ojekTransport = async () => ({
        ojek: {
          cash: 420000,
          savings: 0,
          hasWarung: true,
          motor: { name: "Trail MX" },
          tripsThisHour: 3,
          order: null,
          offer: null,
          ride: null,
          job: null,
        },
        spots: [],
        motors: [],
      });
      window.warung.setState({
        data: {
          warung: {
            id: 1,
            name: "Warung Pak Jaya",
            level: 3,
            levelName: "Grosir",
            openHour: 7,
            closeHour: 21,
            cash: 420000,
            stock: [],
            isOpen: true,
            totalSales: 0,
            hiring: false,
            maxStock: 100,
          },
          debts: [],
          debtHistory: [],
          journal: [],
          events: [],
          catalog: [],
          levels: [],
          rent: { daily: 10000, owedDays: 0, owed: 0 },
        },
      });
      window.hud.getState().setSheet("usaha");
    });
    const business = page.locator(".game-usaha-sheet");
    await business.getByText("Trail MX").waitFor();
    await business.getByText(/3 unit/).waitFor();
    await business.getByText("Sisa 2 trip").waitFor();
    assert.equal(await business.locator("[data-usaha-row] button").count(), 6);
    assert.ok(
      await business
        .locator(".warung-panel-body")
        .evaluate(
          (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1,
        ),
    );
    await page.waitForFunction(
      () => window.boatScene?.getObjectByName("MooredBoat-3")?.children[0]?.children.length,
    );
    await page.screenshot({ path: `${output}/usaha-${width}x${height}.png` });
    await business.locator('[data-usaha-row="armada"] button').click();
    await page.locator('[data-juragan="armada"]').waitFor();
    for (const sheet of ["armada", "lowongan", "melaut"]) {
      if (sheet === "melaut") {
        await page.evaluate(() => {
          window.hud.getState().setSheet(null);
          window.game.setState({ playerPos: [-564, 1.03, -61.4], nearby: null });
        });
        const prompt = page.locator("[data-context-action] button");
        await prompt.waitFor();
        assert.equal(await prompt.textContent(), touch ? "" : "FPilih kapalNelayan");
        await page.screenshot({ path: `${output}/dermaga-${width}x${height}.png` });
        await page.evaluate(() => {
          window.boatCamera.position.set(-559, 10, -48);
          window.boatCamera.lookAt(-559, 0, -61);
        });
        await page.waitForTimeout(350);
        await page.screenshot({ path: `${output}/pelabuhan-${width}x${height}.png` });
        await page.evaluate(() => {
          window.boatCamera.position.set(-555, 3.35, -46);
          window.boatCamera.lookAt(-559, 1.15, -54);
        });
        await page.waitForTimeout(350);
        await page.screenshot({ path: `${output}/loket-${width}x${height}.png` });
        await page.evaluate(() => {
          window.boatCamera.position.set(-563, 4.35, -54);
          window.boatCamera.lookAt(-563, 0.3, -63);
        });
        if (touch) await prompt.tap();
        else await page.keyboard.press("f");
      } else await page.evaluate((s) => window.hud.getState().setSheet(s), sheet);
      const root = page.locator(`[data-juragan="${sheet}"]`);
      await root.waitFor();
      await page.waitForFunction(
        (s) => !document.querySelector(`[data-juragan="${s}"]`)?.textContent?.includes("Memuat"),
        sheet,
      );
      const box = await page.evaluate((s) => {
        const el = document.querySelector(`[data-juragan="${s}"]`);
        const scroller = el.closest(".game-scroll-flush") ?? el;
        const r = el.getBoundingClientRect();
        return {
          left: r.left,
          right: r.right,
          overflowX: scroller.scrollWidth - scroller.clientWidth,
        };
      }, sheet);
      assert.ok(box.left >= 0 && box.right <= width + 0.5, `${sheet} ${width}: outside viewport`);
      assert.ok(box.overflowX <= 1, `${sheet} ${width}: horizontal overflow ${box.overflowX}`);
      const firstAction = root.getByRole("button").first();
      assert.ok(await firstAction.isVisible(), `${sheet} ${width}: no visible action`);
      await page.screenshot({ path: `${output}/${sheet}-${width}x${height}.png` });
    }
    await page.waitForFunction(() => window.boatScene?.getObjectByName("OpenOcean"));
    assert.ok(await page.getByRole("button", { name: "Di laut" }).isDisabled());
    assert.ok(
      await page.locator(".boat-card").first().getByRole("button", { name: "Naik" }).isEnabled(),
    );
    await page.locator(".boat-card").last().getByRole("button", { name: "Naik" }).click();
    await page.getByText("Sari · Budi").waitFor();
    await page.getByRole("button", { name: /Tutup lowongan/ }).click();
    await page.getByRole("button", { name: "Ajak awak" }).click();
    await page.getByText(/Teman satu channel/).waitFor();
    await page.screenshot({ path: `${output}/crew-${width}x${height}.png` });
    await page.waitForFunction(
      () => window.getBoat()?.end === null && !!window.boatScene.getObjectByName("MooredBoat-3"),
    );
    await page.getByRole("button", { name: "Berangkat" }).click();
    const hud = page.locator(".sailing-hud");
    await page.locator('[data-phase="departing"]').first().waitFor();
    assert.equal(await page.locator(".game-modal").count(), 0);
    assert.equal(await hud.getByText("Tebar jaring").count(), 0);
    await page.waitForFunction(
      () => window.boatScene?.getObjectByName("FishingVoyage")?.position.x < -570,
    );
    await page.screenshot({ path: `${output}/berangkat-${width}x${height}.png` });
    await hud.getByRole("button", { name: "Kecilkan tampilan melaut" }).click();
    await page.waitForFunction(
      () =>
        !!window.getBoat()?.end &&
        !!window.boatScene.getObjectByName("FishingVoyage-5") &&
        !window.boatScene.getObjectByName("MooredBoat-3"),
    );
    await page.evaluate(() => window.hud.getState().setSheet("melaut"));
    await hud.getByRole("button", { name: "Tebar jaring" }).waitFor();
    await page.evaluate(() => {
      const boat = window.getBoat();
      window.remoteStates.set("bob", {
        id: "bob",
        name: "Budi",
        x: -564,
        y: 1.03,
        z: -61,
        ry: 0,
        boat: { ...boat, seat: 1, casts: 3, castAt: Date.now() },
      });
    });
    await page.waitForFunction(
      () => window.boatScene.getObjectByName("Angler-1")?.getObjectByName("CastNet")?.visible,
    );
    await page.waitForFunction(() => !window.boatScene.getObjectByName("remote-bob")?.visible);
    await hud.getByRole("button", { name: "Tebar jaring" }).click();
    await page.waitForFunction(() => {
      const net = window.boatScene?.getObjectByName("CastNet");
      return net?.visible && net.getObjectByProperty("isLineSegments", true)?.scale.x > 2;
    });
    await page.screenshot({ path: `${output}/jaring-${width}x${height}.png` });
    if (touch) {
      await hud.getByText(/Tarik sekarang/).waitFor();
      await hud.getByRole("button", { name: "Tarik jaring" }).tap();
    } else {
      const meter = hud.getByRole("progressbar", { name: "Tegangan tali" });
      await meter.waitFor();
      await page.keyboard.down("Space");
      await page.waitForFunction(
        () => document.querySelector(".sailing-haul")?.hasAttribute("data-ease"),
        null,
        { timeout: 4800 },
      );
      await page.keyboard.up("Space");
      await page.screenshot({ path: `${output}/tarik-${width}x${height}.png` });
      await page.waitForFunction(
        () => document.querySelector('[aria-label="Tegangan tali"]').value < 0.05,
      );
      const hold = await hud.locator(".sailing-haul button").boundingBox();
      await page.mouse.move(hold.x + 15, hold.y + 15);
      await page.mouse.down();
      await hud.getByText(/Merapikan jaring/).waitFor({ timeout: 5000 });
      await page.mouse.up();
    }
    await hud.getByText(/Merapikan jaring/).waitFor();
    assert.ok(await hud.getByRole("button", { name: /Siap dalam/ }).isDisabled());
    await page.waitForFunction(
      () => !window.boatScene.getObjectByName("Angler-0").getObjectByName("CastNet").visible,
    );
    const sent = await page.evaluate(
      () =>
        window.chatSendCalls?.find((m) => m.event === "state" && m.payload.boat?.castAt)?.payload,
    );
    assert.ok(sent?.boat.castAt && sent.boat.seat === 0);
    assert.equal(sent.boat.biteAt, undefined);
    await page.evaluate(() => {
      window.remoteStates.delete("bob");
      window.boatData.trip.crew[1].casts = 3;
      window.boatData.trip.casts = 4;
      window.boatData.trip.crew[0].casts = 4;
      window.fleet.setState({ castReadyAt: 0, boat: { boat: structuredClone(window.boatData) } });
    });
    await hud.getByText(/Menunggu awak/).waitFor();
    assert.equal(await hud.getByRole("button", { name: "Bersandar" }).count(), 0);
    await page.evaluate(() => {
      window.boatData.trip.crew[1].casts = 4;
      window.fleet.setState({ castReadyAt: 0, boat: { boat: structuredClone(window.boatData) } });
    });
    await hud.getByRole("button", { name: "Bersandar" }).waitFor();
    await page.waitForFunction(
      () => !window.boatScene.getObjectByName("Angler-1").getObjectByName("CastNet").visible,
    );
    await page.screenshot({ path: `${output}/bersandar-${width}x${height}.png` });
    await hud.getByRole("button", { name: "Bersandar" }).click();
    await page.getByText("Hasil terakhir").waitFor();
    await page.screenshot({ path: `${output}/bayar-${width}x${height}.png` });
    await page.waitForFunction(() => !window.boatScene.getObjectByName("FishingVoyage"));
    await page.evaluate((sent) => {
      window.hud.getState().setSheet(null);
      window.boatCamera.position.set(-564, 3, -63);
      window.boatCamera.lookAt(-588, 0, -78);
      sent.id = "sari";
      sent.name = "Sari";
      const bob = window.net.getState().roster[0];
      window.net.setState({ roster: [bob, { ...bob, id: sent.id, name: sent.name }] });
      window.remoteStates.set(sent.id, sent);
      window.remoteStates.set("bob", {
        ...sent,
        id: "bob",
        name: "Budi",
        boat: { ...sent.boat, seat: 1 },
      });
    }, sent);
    await page.waitForFunction(() => {
      const boat = window.boatScene.getObjectByName("FishingVoyage-5");
      return [0, 1].every(
        (i) => boat?.getObjectByName("Angler-" + i)?.getObjectByName("CastNet")?.visible,
      );
    });
    const visible = await page.evaluate(() => {
      const boat = window.boatScene.getObjectByName("FishingVoyage-5");
      window.boatCamera.lookAt(boat.position);
      return window.boatScene.children.filter((c) => c.name === "FishingVoyage-5").length;
    });
    assert.equal(visible, 1);
    assert.ok(
      await page.evaluate(() => {
        const scene = window.boatScene;
        return (
          !scene.getObjectByName("MooredBoat-3") &&
          ["1", "perahu", "2"].every((id) => scene.getObjectByName("MooredBoat-" + id))
        );
      }),
    );
    await page.waitForFunction(() =>
      window.boatScene.getObjectByName("SailingCrew")?.children[0]?.text?.includes("Sari"),
    );
    await page.screenshot({ path: `${output}/penonton-${width}x${height}.png` });
    // A second party can book the same model without docking the first party.
    await page.evaluate((sent) => {
      window.boatCamera.position.set(-559, 10, -48);
      window.boatCamera.lookAt(-559, 0, -61);
      window.net.setState({
        roster: [...window.net.getState().roster, { id: "adi", name: "Adi" }],
      });
      window.remoteStates.set("adi", {
        ...sent,
        id: "adi",
        name: "Adi",
        boat: { ...sent.boat, trip: 6, end: null, casts: 0, castAt: null },
      });
    }, sent);
    await page.waitForFunction(
      () =>
        !!window.boatScene.getObjectByName("FishingVoyage-5") &&
        !!window.boatScene.getObjectByName("MooredBoat-3")?.children[0]?.children.length,
    );
    await page.evaluate(() => {
      const adi = window.remoteStates.get("adi");
      adi.boat = { ...adi.boat, end: new Date(Date.now() + 177000).toISOString() };
    });
    await page.waitForFunction(() => {
      const s = window.boatScene;
      return (
        !s.getObjectByName("MooredBoat-3") &&
        !!s.getObjectByName("FishingVoyage-5") &&
        s.getObjectByName("FishingVoyage-6")?.position.z < -70
      );
    });
    await page.screenshot({ path: `${output}/lepas-tambat-${width}x${height}.png` });
    await page.evaluate(() => window.remoteStates.clear());
    await page.waitForFunction(
      () =>
        !window.boatScene.getObjectByName("FishingVoyage-5") &&
        !!window.boatScene.getObjectByName("MooredBoat-3")?.children[0]?.children.length,
    );
    await page.evaluate(() => {
      window.warung.setState({
        data: { ...window.warung.getState().data, warung: null, savings: 12500 },
      });
      window.ojekTransport = async () => ({
        ojek: {
          cash: null,
          savings: 12500,
          hasWarung: false,
          tripsThisHour: 0,
          order: null,
          offer: null,
          ride: null,
          job: null,
          motor: null,
        },
        motors: [],
        spots: [],
      });
      const request = window.juraganTransport;
      window.juraganTransport = async (...args) => ({
        ...(await request(...args)),
        kas: { cash: null, savings: 12500 },
      });
      window.hud.getState().setSheet("usaha");
    });
    await business.getByText("Tabungan modal Rp12.500").waitFor();
    await business.getByRole("button", { name: "Buka warung" }).waitFor();
    await business.getByText("Motor umum").waitFor();
    await business.getByRole("button", { name: "Lihat hasil" }).click();
    await page.getByText("Hasil terakhir").waitFor();
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("juragan phone sheets ok →", output);
} finally {
  await browser.close();
  await server.close();
}
