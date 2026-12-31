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
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    const shot = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      await page.screenshot({ path: output + "/" + name + "-" + width + ".png" });
      const issues = await page.locator(".adventure").evaluateAll((nodes) =>
        nodes.flatMap((n) =>
          [...n.querySelectorAll("button,.adventure-body,.adventure-row")]
            .filter((el) => !el.closest("[hidden]"))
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
    // A cosmetic filter must never hide a game panel or its primary actions.
    await page.addStyleTag({
      content: '.ad-body, .ad-grid, .ad-row, [class^="ad-"] { display: none !important; }',
    });
    await page.evaluate(() => {
      localStorage.setItem("tc:seen:test:map-mountain", "1");
      window.dungeon.setState({ data: null });
      const stamps = [
        ["monas", "Monas", "Datangi pelataran tugu.", 1, 1, "Anak Jakarta"],
        ["summit", "Gunung Cung", "Tuntaskan pendakian sampai puncak.", 1, 1, "Pendaki Cung"],
        [
          "penanjakan",
          "Penanjakan 1",
          "Capai pelataran Penanjakan 1.",
          1,
          1,
          "Penakluk Penanjakan",
        ],
        ["sunrise", "Bromo", "Ke Penanjakan pukul 05–07 waktu game.", 1, 1, "Pemburu Fajar"],
        ["lap", "Mandalika", "Finis 10 kali di Time Trial.", 7, 10, "Legenda Sirkuit"],
        ["beach", "Pantai Cung", "Singgah di dermaga pancing.", 1, 1, "Anak Pantai"],
        ["airport", "Bandara", "Kunjungi konter check-in di terminal.", 0, 1, "Penerbang"],
        ["fish", "Ikan langka", "Tangkap ikan Rare atau lebih tinggi.", 1, 1, "Joran Emas"],
        ["drag", "Drag 1v1", "Menang duel dengan dua pembalap finis.", 0, 1, "Raja Sprint"],
        ["meet", "Car Meet", "Kumpulkan tiga suara untuk satu mobil.", 2, 3, "Favorit Pit"],
        ["angler", "Duel Dermaga", "Menang duel memancing.", 0, 1, "Jago Dermaga"],
        ["gbk", "GBK", "Masuk kawasan Gelora Bung Karno di Senayan.", 1, 1, "Anak Senayan"],
        ["ragunan", "Ragunan", "Datangi gerbang Ragunan.", 0, 1, "Sahabat Satwa"],
        ["pasar", "Pasar Cung", "Jalan-jalan ke Pasar Cung.", 1, 1, "Langganan Pasar"],
        ["tour-mas", "Gunung Mas", "Singgah di Gunung Mas, Puncak.", 0, 1, "Anak Puncak"],
        ["tour-tea", "Ciwidey", "Singgah di kebun teh Ciwidey.", 0, 1, "Juragan Teh"],
        ["tour-lake", "Situ Patenggang", "Singgah di Situ Patenggang.", 0, 1, "Sahabat Situ"],
        ["tour-pass", "Gardu Pandang Batu", "Lewat jalur Batu.", 0, 1, "Pemandang Batu"],
        ["tour-bay", "Teluk Selatan", "Lewat jalur pantai selatan.", 0, 1, "Anak Selatan"],
        ["tour-malang", "Alun-Alun Malang", "Sampai di Alun-Alun Malang.", 0, 1, "Arek Malang"],
        // The server can offer a stamp before this client knows its icon.
        ["baru", "Stempel baru", "Belum dikenal versi ini.", 0, 1, "Pelopor"],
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
        "Anak Tongkrongan",
        "Penjelajah",
        "Kenalan Sekampung",
        "Jagoan Gang",
        "Andalan Kampung",
        "Tokoh Mampang",
        "Bintang Jakarta",
        "Sesepuh Cung",
        "Legenda Jakarta",
        "Legenda Cung",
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
      const entries = [
        { id: "a", name: "Ayu", color: "#fe4040", model: "cung-velocity", votes: 7, mine: 0 },
        { id: "b", name: "Raka", color: "#e4bd2b", model: "cung-raptor", votes: 6, mine: 0 },
      ];
      window.adventureTransport = async (op, d) => {
        if (op === "mobility" && d.raceAction === "enter") {
          entries.push({
            id: "own",
            name: "Cung Explorer",
            color: vehicles[0].color,
            model: vehicles[0].model,
            votes: 0,
            mine: 1,
          });
          return { vehicles, carries: [], serverTime: Date.now(), race: { status: "saved" } };
        }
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
            ...(d.mode === "lap" ? { medals: [180000, 150000, 110000] } : { target: 12000 }),
            offers: [{ id: "id", class: "Sport", model: "cung-supra", name: "Raka" }],
            entries: structuredClone(entries),
          };
        if (d.action === "level") levels.find((i) => i.level === d.level).claimed = true;
        if (d.action === "equip")
          book.equipped = stamps.find((s) => s.code === d.code)?.badge ?? null;
        return structuredClone(book);
      };
      window.channels.setState({ lease: { channel: "CHANNEL-01" }, sceneReady: true });
      window.net.setState({
        roster: [
          ...window.net.getState().roster.filter((p) => p.id !== window.connectionId),
          { id: window.connectionId, name: "Cung Explorer", kalderaTier: 4 },
        ],
      });
    });
    try {
      await page.locator(".adventure-welcome").waitFor();
      await shot("welcome");
      await page.locator(".adventure-welcome .adventure-action").click();
      await page.locator(".adventure-level-list").waitFor();
      await shot("levels");
      await page.locator(".adventure-level-list .game-button:enabled").first().click();
      await page.getByText("Diklaim", { exact: true }).nth(2).waitFor();
      await page.keyboard.press("Escape");
      await page.locator(".adventure-level-list").waitFor({ state: "hidden" });
      // Profile recap: one level left to claim, nine stamps with one dungeon boss, both one tap away.
      await page.evaluate(() => window.hud.getState().setSheet("profile"));
      const recapTab = page.locator(".profile-navigation button").nth(1);
      await recapTab.locator(".profile-claimable").filter({ hasText: "1" }).waitFor();
      await shot("profile-home");
      await recapTab.click();
      await page.getByText("9 / 24 stempel terkumpul", { exact: true }).waitFor();
      assert.equal(await page.locator(".profile-achievements article").count(), 9);
      await shot("profile-recap");
      await page.locator(".profile-achievements .profile-channel").nth(1).click();
      await page.locator(".adventure-stamps").waitFor();
      await page.evaluate(() => window.hud.getState().setSheet("profile"));
      await page.locator(".profile-level-rewards").click();
      await page.locator(".adventure-level-list").waitFor();
      await page.keyboard.press("Escape");
      await page.locator(".adventure-level-list").waitFor({ state: "hidden" });
      await page.evaluate(() => {
        window.mobility.setState({ vehicles: [], race: null });
        window.hud.getState().setSheet("phone");
      });
      await page.locator('[data-phone-app="racing"]').click();
      await page.getByRole("heading", { name: "Pacu satu putaran" }).waitFor();
      await page.getByRole("button", { name: "Drag 1v1" }).click();
      await page.getByRole("heading", { name: "Tantang satu lawan" }).waitFor();
      await page.locator(".adventure-racing [data-game-close]").click();
      await page.evaluate(() => window.hud.getState().setSheet("phone"));
      await page.locator('[data-phone-app="passport"]').click();
      await page.locator(".adventure-stamps").waitFor();
      await page.getByText("Pamerkan", { exact: true }).click();
      await page.getByText("Lepas", { exact: true }).waitFor();
      await shot("passport");
      await page.locator(".adventure-stamps button").nth(21).click();
      await page.getByText("Pedang Emas", { exact: true }).waitFor();
      await page.getByText("Lepas pedang", { exact: true }).click();
      await page.getByText("Pasang pedang", { exact: true }).click();
      await shot("passport-boss");
      await page.getByRole("button", { name: "Album" }).click();
      await page.getByText("0 / 60 foto").waitFor();
      await shot("album");
      await page.getByRole("button", { name: "Paspor" }).click();
      await page.locator(".adventure-stamps button").nth(4).click();
      await page.evaluate(() => {
        window.game.setState({ playerPos: [-4922, 1, 5003], inside: false, nearby: null });
        window.mobility.setState({ vehicles: window.testCars, confirmedAt: performance.now() });
        window.renderedVehicles.set("ride", window.testCars[0].pose);
      });
      await page.locator(".adventure-stamp-info .game-button").click();
      await page.locator(".adventure-racing").waitFor();
      await shot("racing");
      await page.locator(".adventure-racing .game-panel-header-accessory button").click();
      for (const [i, name] of ["lap", "drag", "rank", "meet"].entries()) {
        await page.locator(".adventure-racing nav button").nth(i).click();
        assert.equal(await page.locator(".adventure-guide li").count(), 3);
        await shot("guide-" + name);
      }
      await page.locator(".adventure-guide .adventure-action").click();
      await page.evaluate(() => {
        window.raceCamera.position.set(-5262, 3.9, 4993);
        window.raceCamera.lookAt(-5190, 2, 4987);
        window.game.setState({ playerPos: [-5254, 1, 4993] });
      });
      await shot("pin");
      if (width > 900) {
        const camera = page.locator('.vehicle-shortcut[data-vehicle-drive-action="camera"]');
        const exit = page.locator("[data-vehicle-context-exit]");
        const help = page.locator('.vehicle-shortcut[aria-keyshortcuts="F1"]');
        for (const hint of [camera, exit, help]) assert.equal(await hint.count(), 0);
        await shot("drive-hidden");
        await page.keyboard.press("F1");
        await page.locator(".game-hotkeys").waitFor();
        await page.keyboard.press("F1");
        await page.locator(".game-hotkeys").waitFor({ state: "hidden" });
        await page.keyboard.press("v");
        await page.getByRole("button", { name: "Menu", exact: true }).click();
        await page.getByText("Pengaturan", { exact: true }).click();
        const hints = page.getByRole("switch", { name: /Petunjuk berkendara/ });
        assert.equal(await hints.isChecked(), false);
        await hints.click();
        assert.equal(await hints.isChecked(), true);
        await shot("drive-settings");
        await page.keyboard.press("Escape");
        await exit.waitFor();
        assert.equal(await camera.getAttribute("aria-pressed"), "true");
        await camera.click();
        assert.equal(await camera.getAttribute("aria-pressed"), "false");
        await shot("drive-desktop");
        await help.click();
        await page.locator(".game-hotkeys").waitFor();
      } else {
        assert.equal(await page.locator(".vehicle-shortcut").count(), 0);
        await page.getByRole("button", { name: "Menu", exact: true }).click();
        await shot("drive-menu");
        await page.getByText("Panduan kontrol", { exact: true }).click();
      }
      assert.equal(await page.locator("[data-help-panel] h3").first().innerText(), "Berkendara");
      await shot("drive-guide");
      await page.keyboard.press("Escape");
      await page.locator("[data-help-panel]").waitFor({ state: "hidden" });
      await page.locator(".adventure-race-clock").filter({ hasText: "Pit Car Meet" }).click();
      await page.locator("#meet-reason").waitFor();
      assert.ok(await page.getByText("Daftar mobil", { exact: true }).isDisabled());
      await shot("locked");
      await page.evaluate(() => {
        window.game.setState({ playerPos: [-5175, 1, 4979] });
        window.hud.setState({ racePin: null });
      });
      assert.ok(await page.getByText("Daftar mobil", { exact: true }).isEnabled());
      await page.locator(".adventure-racing nav button").first().click();
      for (const [i, name] of [
        [1, "drag"],
        [2, "rank"],
        [3, "meet"],
      ]) {
        await page.locator(".adventure-racing nav button").nth(i).click();
        await shot(name);
      }
      await page.locator(".adventure-car").first().click();
      await page.locator("[data-showroom-preview]").waitFor({ timeout: 20000 });
      await shot("preview");
      await page.locator(".adventure-preview").getByText("Kembali").click();
      await page.getByText("Daftar mobil", { exact: true }).click();
      await page.getByText("Terdaftar", { exact: true }).waitFor();
      assert.ok(await page.getByText("Terdaftar", { exact: true }).isDisabled());
      await page.locator(".adventure-racing [data-game-close]").click();
      await page.evaluate(() => {
        window.raceCamera.position.set(-5192, 3.6, 4987);
        window.raceCamera.lookAt(-5188, 1.25, 4975);
        window.game.setState({ playerPos: [-5192, 1, 4982] });
      });
      await page.waitForFunction(
        () => ["a", "b", "own"].every((id) => window.raceScene.getObjectByName("meet-" + id)),
        null,
        { timeout: 30000 },
      );
      await shot("parked");
      await page.locator(".adventure-race-clock").click();
      await page.evaluate(() => {
        window.raceCamera.position.set(-4930, 3.5, 5003);
        window.raceCamera.lookAt(-4912, 1.15, 5003);
        window.game.setState({ playerPos: [-4922, 1, 5003] });
      });
      await page.locator(".adventure-racing nav button").first().click();
      await page.getByText("Mulai Time Trial").click();
      await page.locator(".adventure-race-clock").waitFor();
      await shot("hud");
      await page.evaluate(() => {
        const car = window.raceScene.getObjectByName("race-qa-car");
        car.position.set(-5477, 0.04, 5708.7);
        car.rotation.y = 2.1;
        window.raceCamera.position.set(-5484, 3.8, 5713);
        window.raceCamera.lookAt(-5468, 1.3, 5697);
        window.game.setState({ playerPos: [-5477, 1, 5708.7] });
        const { race, vehicles } = window.mobility.getState();
        window.mobility.setState({
          vehicles: vehicles.map((v) => ({ ...v, pose: { ...v.pose, yaw: 2.1 } })),
          race: { ...race, gate: 8, position: 600, recovering: true },
        });
      });
      await page.locator(".adventure-rejoin").filter({ hasText: "Gerbang 9/16" }).waitFor();
      await shot("rejoin");
      await page.evaluate(() => {
        const race = window.mobility.getState().race;
        window.mobility.setState({ race: { ...race, recovering: false } });
      });
      await page.locator(".adventure-rejoin").waitFor({ state: "hidden" });
      await page.locator(".adventure-race-clock").filter({ hasText: "Gerbang 9/16" }).waitFor();
      await page.goto(server.resolvedUrls.local[0] + "?toll");
      await page.waitForFunction(() => window.game && window.mobility);
      await page.evaluate(async (root) => {
        const { useDriveGuide } = await import(
          "/@fs" + root + "src/game/navigation/drive-guide.ts"
        );
        const pose = { x: 673.7, y: 0, z: 17, yaw: Math.PI / 2, speed: 0 };
        window.mobility.setState({
          vehicles: [
            {
              id: "car",
              mine: true,
              personal: true,
              model: "cung-rx7",
              pose,
              occupants: [{ connectionId: window.connectionId, seat: 0, status: "active" }],
            },
          ],
        });
        window.renderedVehicles.set("car", pose);
        window.game.setState({
          playerPos: [pose.x, 1, 17],
          toast: "Tol Rp50.000 dibayar dari Kas usaha.",
        });
        useDriveGuide.setState({
          points: [pose, { x: 699, z: 17, name: "Jl. MT Haryono" }],
          distance: 115,
        });
      }, root);
      const picker = page.getByRole("group", { name: "Tujuan tol" });
      await picker.getByText("Bandara Soekarno-Hatta").click();
      await page.locator(".drive-nav").getByText("Jl. MT Haryono").waitFor();
      const nav = await page.locator(".drive-nav").boundingBox();
      const choices = await picker.boundingBox();
      const receipt = await page.locator(".game-toast").boundingBox();
      assert(nav.y + nav.height <= choices.y && choices.y + choices.height <= receipt.y);
      await shot("toll-picker");
      await picker.getByText("Malang · Bromo").click();
      await page.evaluate(() => {
        window.renderedVehicles.delete("car");
        window.game.setState({ playerPos: [681, 1, 17], toast: null });
      });
      for (const destination of ["Malang", "Jakarta"]) {
        if (destination === "Jakarta")
          await page.evaluate(() => {
            const v = window.mobility.getState().vehicles[0];
            window.mobility.setState({
              vehicles: [
                {
                  ...v,
                  mine: false,
                  occupants: [{ connectionId: window.connectionId, seat: 1, status: "active" }],
                },
              ],
            });
            window.game.setState({ playerPos: [-8497, 371, 3375] });
          });
        await page.evaluate(
          (out) => window.game.setState({ playerPos: out ? [-8503, 371, 3340] : [676, 1, 23] }),
          destination === "Malang",
        );
        await page
          .locator('[data-travel-variant="tunnel"]')
          .filter({ hasText: destination })
          .waitFor();
        await shot("toll-" + destination);
        await page.locator("[data-travel-loader]").waitFor({ state: "hidden" });
      }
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
