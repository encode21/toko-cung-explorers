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
  server: { host: "127.0.0.1", port: 4268, strictPort: true, fs: { allow: [root] } },
});
await server.listen();
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const errors = [];
try {
  for (const [width, height] of [
    [844, 390],
    [1280, 720],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (e) => errors.push(e.message));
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
          unit(1, "motor", "Vespa LX 125", { hiring: true, busy: true, worker: "Budi" }),
          unit(2, "motor", "Vespa LX 125"),
          unit(3, "boat", "Kapal Pukat Besar", { model: "besar", hiring: true }),
        ],
        vacancies: [
          unit(9, "car", "Nissan GT-R", {
            owner: "Juragan Wati Sejahtera",
            workerPercent: 75,
            taken: false,
            hiring: true,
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
            casts: 2,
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
      window.juraganTransport = async (op, { action }) => {
        if (op === "fleet") return fleet;
        const trip = boat.boat.trip;
        if (action === "depart") {
          trip.status = "sailing";
          trip.returnsAt = new Date(Date.now() + 180000).toISOString();
        } else if (action === "cast") {
          trip.netOut = true;
          trip.biteAt = Date.now() + 4000;
        } else if (action === "haul") {
          trip.netOut = false;
          trip.biteAt = null;
          trip.casts++;
          trip.crates += 3;
        }
        return structuredClone(boat);
      };
    });
    for (const sheet of ["armada", "lowongan", "melaut"]) {
      await page.evaluate((s) => window.hud.getState().setSheet(s), sheet);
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
    await page.getByRole("button", { name: "Berangkat" }).click();
    const hud = page.locator(".sailing-hud");
    await page.locator('[data-phase="departing"]').first().waitFor();
    assert.equal(await page.locator(".game-modal").count(), 0);
    assert.equal(await hud.getByText("Tebar jaring").count(), 0);
    await page.waitForFunction(
      () => window.boatScene?.getObjectByName("FishingVoyage")?.position.x < -570,
    );
    await page.screenshot({ path: `${output}/berangkat-${width}x${height}.png` });
    await hud.getByRole("button", { name: "Tebar jaring" }).click();
    await page.waitForFunction(() => {
      const net = window.boatScene?.getObjectByName("CastNet");
      return net?.visible && net.getObjectByProperty("isLineSegments", true)?.scale.x > 2;
    });
    await page.screenshot({ path: `${output}/jaring-${width}x${height}.png` });
    await hud.getByText(/Tarik sekarang/).waitFor();
    await page.keyboard.press("Space");
    await hud.getByText(/Merapikan jaring/).waitFor();
    assert.ok(await hud.getByRole("button", { name: /Siap dalam/ }).isDisabled());
    await page.waitForFunction(() => !window.boatScene.getObjectByName("CastNet")?.visible);
    await hud.getByRole("button", { name: /Kecilkan/ }).click();
    await page.waitForFunction(() => !window.boatScene.getObjectByName("FishingVoyage"));
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("juragan phone sheets ok →", output);
} finally {
  await browser.close();
  await server.close();
}
