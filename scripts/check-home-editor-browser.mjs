// Test the live 3D room with the regular HUD and a per-account in-memory World transport.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdirSync, realpathSync } from "node:fs";
import catalog from "../src/game/home/decor.json" with { type: "json" };
import {
  checkHomeFurniture,
  checkHomeDoors,
  checkHomeDevices,
} from "../tests/fixtures/hud/check-home-furniture.mjs";
import { chromium } from "playwright";
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/hud";
const server = await createServer({
  configFile: false,
  cacheDir: root + ".cache/check-house",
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
    hmr: false,
    port: 0,
    fs: { allow: [root, realpathSync(root + "public"), realpathSync(root + "node_modules")] },
  },
});
await server.listen();
const browser = await chromium.launch({
  headless: true,
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const output = process.env.HOME_PREVIEW_DIR || root + ".cache/home-previews";
mkdirSync(output, { recursive: true });
const errors = [];
try {
  for (const [width, height, level] of [
    [1280, 720, 4],
    [844, 390, 1],
    [568, 320, 5],
    [1024, 768, 3],
  ]) {
    const touch = height < 600;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch });
    page.setDefaultTimeout(18000);
    page.on("pageerror", (error) => {
      errors.push(error.message);
      console.error(error.stack?.slice(0, 700));
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") console.error(msg.text().slice(0, 320));
    });
    const shot = async (name) => {
      await page.waitForTimeout(300);
      await page.screenshot({ path: output + "/" + width + "-" + name + ".png" });
    };
    const button = (name) => page.getByRole("button", { name, exact: true });
    const press = (name) => (touch ? button(name).tap() : button(name).click());
    try {
      await page.addInitScript(() => localStorage.setItem("tc:seen:test:map-mountain", "1"));
      await page.goto(server.resolvedUrls.local[0] + "?house");
      await page.waitForFunction(() => window.hud && window.game);
      await page.evaluate(
        async ({ root, level, catalog }) => {
          const { useHome, enterHome } = await import("/@fs" + root + "src/game/home/store.ts");
          const { useHomeDesign } = await import("/@fs" + root + "src/game/home/design-store.ts");
          const { editView, useEditView } = await import(
            "/@fs" + root + "src/game/home/edit-view.ts"
          );
          const snap = {
            level,
            revision: 0,
            owned: Object.fromEntries(
              catalog.items.filter((i) => i.starter).map((i) => [i.id, i.starter]),
            ),
            prices: Object.fromEntries(catalog.items.map((i) => [i.id, i.price])),
            wall: "plaster",
            flooring: "oak",
            placements: catalog.initial,
            kas: { cash: 1200000, savings: 0 },
          };
          window.homeTransport = async (cmd) => {
            if (cmd.action === "checkout" || cmd.action === "save") {
              if (cmd.revision !== snap.revision) throw Error("Stale revision");
              if (cmd.placements.some((p) => "pending" in p || p.id === "preview"))
                throw Error("Uncommitted placement metadata");
              if (cmd.action === "checkout") {
                const total = cmd.items.reduce(
                  (sum, line) => sum + line.expectedPrice * line.quantity,
                  0,
                );
                if (
                  cmd.wallet !== "cash" ||
                  total > snap.kas.cash ||
                  !cmd.items.length ||
                  cmd.items.some(
                    (line) =>
                      line.expectedPrice !== snap.prices[line.itemId] ||
                      !Number.isInteger(line.quantity) ||
                      !line.requestId,
                  )
                )
                  throw Error("Invalid debit");
                snap.kas.cash -= total;
                for (const line of cmd.items)
                  snap.owned[line.itemId] = (snap.owned[line.itemId] ?? 0) + line.quantity;
              }
              Object.assign(snap, {
                wall: cmd.wall,
                flooring: cmd.flooring,
                placements: cmd.placements,
                revision: snap.revision + 1,
              });
            }
            return structuredClone(snap);
          };
          Object.assign(window, {
            home: useHome,
            design: useHomeDesign,
            snap,
            editView,
            useEditView,
            enterHome,
          });
          window.hud.getState().setSheet(null);
          window.dungeon.setState({ data: null });
          enterHome();
          window.game.setState({
            playerPos: [9001.2, 0.83, 3001.6],
            pendingTeleport: null,
            inside: false,
            nearby: null,
          });
        },
        { root, level, catalog },
      );
      await page.waitForFunction(
        () => window.homeScene?.getObjectByName("HomeScene") && window.design.getState().ready,
      );
      await shot("rumah");
      assert.equal(
        await page
          .locator("[data-home-edit] svg")
          .evaluate((el) => el.getBoundingClientRect().width),
        38,
      );
      assert.ok(
        await page
          .locator("[data-home-edit]")
          .evaluate((el) => el.getBoundingClientRect().height >= 44),
      );
      await press("Atur rumah");
      await button("Inventori").waitFor();
      await shot("atur");
      // Keyboard and touch use the same walk/run boundary as regular gameplay.
      const stick = await button("Gerakkan karakter").boundingBox();
      await page.keyboard.down("w");
      await page.waitForFunction(
        () =>
          Math.hypot(window.useEditView.getState().walkX, window.useEditView.getState().walkZ) >
          0.99,
      );
      assert.equal(await page.evaluate(() => window.useEditView.getState().walkRun), false);
      await page.keyboard.down("Shift");
      await page.waitForFunction(() => window.useEditView.getState().walkRun);
      await page.keyboard.up("Shift");
      await page.keyboard.up("w");
      await page.waitForFunction(() => !window.useEditView.getState().walkRun);
      if (touch) {
        const session = await page.context().newCDPSession(page);
        for (const [type, radius] of [
          ["touchStart", 0.17],
          ["touchMove", 0.4],
          ["touchEnd", 0],
        ]) {
          await session.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: radius
              ? [{ x: stick.x + stick.width * (0.5 + radius), y: stick.y + stick.height / 2 }]
              : [],
          });
          await page.waitForFunction((r) => {
            const v = window.useEditView.getState();
            return (
              v.walkRun === r > 0.3 &&
              Math.abs(Math.hypot(v.walkX, v.walkZ) - Math.min(1, r / 0.34)) < 0.07
            );
          }, radius);
        }
        await session.detach();
      }
      const yaw = await page.evaluate(() => window.useEditView.getState().yaw);
      await page.mouse.move(width * 0.54, height * 0.69);
      await page.mouse.down();
      await page.mouse.move(width * 0.62, height * 0.68, { steps: 4 });
      await page.mouse.up();
      assert.notEqual(await page.evaluate(() => window.useEditView.getState().yaw), yaw);
      await press("Pusatkan kamera");
      // Keep the tap destination outside the bounds of the initial preview.
      await page.evaluate(() => window.useEditView.setState({ x: 0, z: 0, yaw: 0 }));
      await press("Inventori");
      await press("Kursi Terakota");
      await shot("inventori");
      await press("Taruh");
      await button("Pasang").waitFor();
      const pos = (x, z, h = 0) =>
        page.evaluate(
          ([x, z, h]) => {
            const { level, floor } = window.design.getState();
            return window.editView(level, floor).point(x, z, h);
          },
          [x, z, h],
        );
      const initial = await page.evaluate(() => window.design.getState().moving);
      const aim = (x, z, yaw = 0) =>
        page.evaluate(
          ({ x, z, yaw }) =>
            window.useEditView.setState({ x, z, yaw, pitch: 0.57, zoom: 1, y: 0.9 }),
          { x, z, yaw },
        );
      const start = await pos(initial.x, initial.z, 0.5);
      const end = await pos(3, 0);
      if (touch) await page.touchscreen.tap(...end);
      else {
        await page.mouse.move(...start);
        await page.mouse.down();
        const base = await pos(initial.x, initial.z);
        await page.mouse.move(end[0] + start[0] - base[0], end[1] + start[1] - base[1], {
          steps: 5,
        });
        await page.mouse.up();
      }
      await press("Putar kanan");
      await shot("geser");
      await press("Pasang");
      assert.equal(await page.evaluate(() => window.design.getState().placements.at(-1).x), 3);
      const chair = await pos(3, 0, 0.5);
      if (touch) await page.touchscreen.tap(...chair);
      else await page.mouse.click(...chair);
      await press("Putar kiri");
      if (level >= 4) await press("Lt. 2");
      await press("Pasang");
      assert.equal(
        await page.evaluate(() => window.design.getState().placements.at(-1).rotation),
        0,
      );
      await press("Urungkan");
      if (level >= 4) await press("Lt. 1");
      assert.equal(await page.evaluate(() => window.design.getState().placements.at(-1).floor), 0);
      // Aim at the back wall to exercise both camera targeting and occlusion handling.
      await page.evaluate(() => window.useEditView.setState({ x: 2.5, z: -4, yaw: 0 }));
      await press("Inventori");
      await press("Dekorasi");
      await press("Rak Handuk");
      await press("Taruh");
      await button("Naikkan").waitFor();
      const info = await page.evaluate(() => window.design.getState().moving);
      const wallZ = -{ 1: 5, 3: 7, 4: 8.5, 5: 10 }[level];
      await press("Naikkan");
      assert.equal(
        await page.evaluate(() => window.design.getState().moving.height),
        Math.round((info.height + 0.1) * 10) / 10,
      );
      await shot("rak");
      if (level === 3 || level === 4)
        assert.equal(
          await page.evaluate(() => window.homeScene.getObjectByName("Lemari").visible),
          false,
          "wardrobe does not hide the selected rack",
        );
      const tap = async (pt) => (touch ? page.touchscreen.tap(...pt) : page.mouse.click(...pt));
      await tap(await pos(info.x - 1.45, wallZ + 2));
      assert.equal(await button("Pasang").isDisabled(), true);
      await tap(await pos(info.x + 0.4, wallZ, 2.45));
      await button("Pasang").waitFor();
      assert.equal(await button("Pasang").isEnabled(), true);
      await press("Pasang");
      const rack = await page.evaluate(() => window.design.getState().placements.at(-1));
      assert.equal(rack.wall, "back");
      assert.equal(rack.height, 2.1);
      if (level === 3 || level === 4) {
        // The newly selectable wardrobe is in front of this section of wall.
        await tap(await pos(rack.x, rack.z, 2.42));
        assert.equal(await page.evaluate(() => window.design.getState().moving.itemId), "wardrobe");
        await press("Batal");
        await press("Inventori");
        await press("Dekorasi");
        await press("Rak Handuk");
        await press("Atur · Lt. 1");
      } else {
        await tap(await pos(rack.x, rack.z, 2.42));
      }
      await button("Naikkan").waitFor();
      await shot("atur-dinding");
      if (level >= 4) {
        await press("Lt. 2");
        await aim(-4.4, -6.6, Math.PI / 2);
        await tap(await pos(-5.6, -6.6, 1.7));
        assert.equal(await page.evaluate(() => window.design.getState().moving.wall), "west-left");
        await shot("sekat-kamar");
        await press("Pasang");
        assert.equal(
          await page.evaluate(() => window.design.getState().placements.at(-1).wall),
          "west-left",
        );
        await press("Urungkan");
        await press("Lt. 1");
        await press("Inventori");
        await press("Dekorasi");
        await press("Rak Handuk");
        await press("Atur · Lt. 1");
      }
      assert.equal(await button("Pindah dinding").count(), 0);
      const halfWidth = { 1: 6, 3: 8, 4: 10, 5: 12 }[level];
      await aim(halfWidth - 1, -3.5, -Math.PI / 2);
      await tap(await pos(halfWidth, -3.5, 1.05));
      assert.equal(await page.evaluate(() => window.design.getState().moving.wall), "right");
      assert.equal(await button("Pasang").isEnabled(), true);
      await shot("pindah-dinding");
      await press("Batal");
      assert.equal(
        await page.evaluate(() => window.homeScene.getObjectByName("Lemari").visible),
        true,
      );
      await aim(3, 0);
      await press("Toko Perabot");
      assert.equal(await page.evaluate(() => window.design.getState().moving), null);
      assert.equal(await page.evaluate(() => window.useEditView.getState().x), 3);
      await tap(await pos(3, 0, 0.5));
      await button("Putar kanan").waitFor();
      await page.keyboard.press("ArrowRight");
      await press("Pasang");
      assert.equal(await page.evaluate(() => window.design.getState().placements.at(-1).x), 3.1);
      assert.equal(await page.evaluate(() => window.design.getState().panel), "shop");
      assert.equal(await page.locator(".house-cart").count(), 0);
      const prices = page.locator(".house-items .house-price");
      assert.equal(await button("Kursi Kantin").locator(".house-price").innerText(), "38.000");
      assert.ok(
        await prices.evaluateAll((nodes) =>
          nodes.every(
            (el) =>
              !el.textContent.includes("Rp") &&
              el.querySelector("svg") &&
              el.getBoundingClientRect().width <=
                el.closest("button").getBoundingClientRect().width,
          ),
        ),
        "catalogue prices fit inside each card with a cash icon",
      );
      await shot("toko");
      if (touch) {
        const list = await page.locator(".house-results").boundingBox();
        const session = await page.context().newCDPSession(page);
        const swipe = async (type, fraction) =>
          session.send("Input.dispatchTouchEvent", {
            type,
            touchPoints:
              type === "touchEnd"
                ? []
                : [{ x: list.x + list.width * 0.4, y: list.y + list.height * fraction }],
          });
        await swipe("touchStart", 0.93);
        for (let step = 1; step <= 8; step++) await swipe("touchMove", 0.93 - step * 0.1);
        await swipe("touchEnd");
        await session.detach();
        await page.waitForFunction(() => document.querySelector(".house-results").scrollTop > 0);
      }
      await press("Sofa Ratih");
      assert.ok(await page.locator(".house-results").evaluate((el) => el.scrollTop > 0));
      await page.getByLabel("Filter tier").selectOption("epic");
      assert.equal(await button("Kursi Kantin").count(), 0);
      await press("Sofa Ratih");
      await shot("epik");
      await press("Laci & Rak");
      const locationFilter = page.getByLabel("Filter letak");
      const storageItems = page.locator(".house-items button");
      const shelves = catalog.items.filter((i) => i.section === "storage" && i.mount === "wall");
      await press("Lemari Lavender");
      await button("Putar kanan").waitFor();
      assert.equal(await button("Naikkan").count(), 0);
      await shot("lemari");
      assert.equal(await storageItems.locator(".house-mount-tag").count(), shelves.length);
      await locationFilter.selectOption("wall");
      assert.equal(await storageItems.count(), shelves.length);
      assert.equal(await storageItems.locator(".house-mount-tag").count(), 0);
      assert.equal(await button("Lemari Lavender").count(), 0);
      await press("Rak Dinding Provence");
      await shot("semua-rak-dinding");
      await page.getByLabel("Filter tier").selectOption("rare");
      await press("Rak Dinding Provence");
      await button("Naikkan").waitFor();
      assert.equal(await button("Putar kanan").count(), 0);
      const wallHeight = await page.evaluate(() => window.design.getState().moving.height);
      await press("Naikkan");
      await shot("rak-dinding");
      await press("Pasang");
      assert.equal(await locationFilter.inputValue(), "wall");
      assert.equal(await page.getByLabel("Filter tier").inputValue(), "rare");
      const shelf = await page.evaluate(() => window.design.getState().placements.at(-1));
      assert.ok(shelf.wall);
      assert.equal(shelf.height, Math.round((wallHeight + 0.1) * 10) / 10);
      await locationFilter.selectOption("floor");
      assert.equal(await button("Rak Dinding Provence").count(), 0);
      await aim(0, 0);
      await press("Lemari Lavender");
      await press("Putar kanan");
      await press("Pasang");
      assert.equal(
        await page.evaluate(() => window.design.getState().placements.at(-1).wall),
        undefined,
      );
      assert.equal(await page.locator(".house-cart-count").innerText(), "2");
      await shot("laci-keranjang");
      await press("Tutup katalog");
      await press("Urungkan");
      await press("Urungkan");

      await press("Toko Perabot");
      await press("Elektronik");
      for (const mount of ["floor", "wall", "table"])
        assert.ok(await page.locator(".house-mount-tag[data-mount=" + mount + "]").count());
      assert.equal(await button("Laci & Rak").count(), 0);
      await shot("katalog-elektronik");
      await locationFilter.selectOption("wall");
      await press("Telepon Dinding Biru");
      await button("Naikkan").waitFor();
      await shot("telepon-dinding");
      await locationFilter.selectOption("floor");
      await press("PC Full Tower Warna-Warni");
      await button("Putar kanan").waitFor();
      await shot("pc-lantai");
      await locationFilter.selectOption("table");
      assert.equal(await button("PC Full Tower Warna-Warni").count(), 0);
      await page.getByLabel("Filter tier").selectOption("epic");
      await aim(-4.53, 0.72);
      await press("TV Kelinci Imut");
      await button("Pindah meja").waitFor();
      await shot("tv-meja");
      await press("Pasang");
      assert.equal(await locationFilter.inputValue(), "table");
      const tvOnTable = await page.evaluate(() => window.design.getState().placements.at(-1));
      assert.equal(tvOnTable.tableId, catalog.initial.find((p) => p.itemId === "coffee").id);
      assert.equal(tvOnTable.height, catalog.items.find((i) => i.id === "coffee").tabletop[2]);
      await page.getByLabel("Filter tier").selectOption("");
      await press("TV Mewah");
      await button("Cari meja").waitFor();
      await shot("perlu-meja");
      await press("Cari meja");
      await page.getByText("Meja yang muat").waitFor();
      assert.equal(await button("Meja Kopi").count(), 0);
      await press("Meja Minimalis");
      await press("Pasang");
      await press("Elektronik");
      await locationFilter.selectOption("table");
      await press("TV Mewah");
      await button("Pindah meja").waitFor();
      await shot("tv-mewah");
      await press("Pasang");
      assert.equal(await page.locator(".house-cart-count").innerText(), "3");
      await press("Tutup katalog");
      await press("Urungkan");
      await press("Urungkan");
      await press("Urungkan");
      await press("Toko Perabot");
      await press("Meja");
      await press("Meja Bistro");
      await press("Dekorasi");
      await press("Lampu");
      for (const [mount, count] of Object.entries({ floor: 29, wall: 10, table: 15 }))
        assert.equal(
          await page.locator(".house-mount-tag[data-mount=" + mount + "]").count(),
          count,
        );
      await shot("katalog-lampu");
      await locationFilter.selectOption("wall");
      assert.equal(await button("Lampu Laser").count(), 0);
      await press("Lampu Par Atas");
      await button("Naikkan").waitFor();
      await shot("lampu-dinding");
      await press("Pasang");
      assert.ok(await page.evaluate(() => window.design.getState().placements.at(-1).wall));
      await locationFilter.selectOption("floor");
      await press("Lampu Laser");
      await button("Putar kanan").waitFor();
      await shot("lampu-lantai");
      await press("Pasang");
      await locationFilter.selectOption("table");
      await aim(-4.53, 0.72);
      await press("Lampu Meja Puding");
      await button("Pindah meja").waitFor();
      await shot("lampu-meja");
      await press("Pasang");
      const pudding = await page.evaluate(() => window.design.getState().placements.at(-1));
      assert.equal(pudding.tableId, catalog.initial.find((p) => p.itemId === "coffee").id);
      assert.equal(await page.locator(".house-cart-count").innerText(), "3");
      await press("Tutup katalog");
      for (let i = 0; i < 3; i++) await press("Urungkan");
      await press("Toko Perabot");
      await press("Kamar Mandi");
      assert.equal(await page.locator('.house-mount-tag[data-mount="wall"]').count(), 11);
      assert.equal(await page.locator('.house-mount-tag[data-mount="floor"]').count(), 17);
      assert.equal(await locationFilter.locator('option[value="table"]').count(), 0);
      await shot("katalog-mandi");
      await locationFilter.selectOption("wall");
      assert.equal(await button("Bak Mandi Lavender").count(), 0);
      await press("Rak Putih Kamar Mandi");
      await button("Naikkan").waitFor();
      assert.equal(await button("Putar kanan").count(), 0);
      await shot("mandi-dinding");
      await press("Pasang");
      assert.ok(await page.evaluate(() => window.design.getState().placements.at(-1).wall));
      await locationFilter.selectOption("floor");
      assert.equal(await button("Rak Putih Kamar Mandi").count(), 0);
      await press("Bak Mandi Lavender");
      await button("Putar kanan").waitFor();
      assert.equal(await button("Naikkan").count(), 0);
      await shot("mandi-lantai");
      await press("Pasang");
      assert.equal(await page.locator(".house-cart-count").innerText(), "2");
      await press("Tutup katalog");
      await press("Urungkan");
      await press("Urungkan");
      await press("Toko Perabot");
      await press("Dapur");
      const kitchen = catalog.items.filter((i) => i.section === "kitchen");
      assert.equal(await page.locator(".house-mount-tag").count(), kitchen.length);
      await shot("katalog-dapur");
      await press("Alat Dapur");
      assert.equal(await page.locator('.house-mount-tag[data-mount="table"]').count(), 15);
      assert.equal(await page.locator('.house-mount-tag[data-mount="floor"]').count(), 38);
      assert.equal(await locationFilter.locator('option[value="wall"]').count(), 0);
      await shot("katalog-alat");
      await locationFilter.selectOption("floor");
      assert.equal(await button("Mesin Es Krim Restoran").count(), 0);
      await press("Kompor Gas Vintage Kuning");
      await button("Putar kanan").waitFor();
      assert.equal(await button("Pindah meja").count(), 0);
      await shot("alat-lantai");
      await locationFilter.selectOption("table");
      assert.equal(await button("Kulkas Mini").count(), 0);
      await press("Mesin Kopi Toska");
      await press("Cari meja");
      await page.getByText("Meja yang muat").waitFor();
      assert.equal(await button("Meja Dapur Liv").count(), 1);
      await press("Meja Dapur Vintage Kuning");
      await press("Pasang");
      const support = await page.evaluate(() => window.design.getState().placements.at(-1).id);
      await press("Alat Dapur");
      await locationFilter.selectOption("table");
      await press("Mesin Kopi Toska");
      await button("Pindah meja").waitFor();
      await shot("alat-meja");
      await press("Pasang");
      const machine = await page.evaluate(() => window.design.getState().placements.at(-1));
      assert.equal(machine.tableId, support);
      assert.equal(machine.height, 0.92);
      assert.equal(await page.locator(".house-cart-count").innerText(), "2");
      assert.equal(await locationFilter.inputValue(), "table");
      await press("Tutup katalog");
      await press("Urungkan");
      await press("Urungkan");
      await press("Toko Perabot");
      await press("Dapur");
      await locationFilter.selectOption("floor");
      await press("Wastafel Dapur Vintage Merah");
      await button("Putar kanan").waitFor();
      assert.equal(await button("Naikkan").count(), 0);
      assert.equal(await button("Showcase Kue Manis").count(), 0);
      await shot("dapur-vintage");
      await press("Wastafel Besar Restoran");
      await shot("dapur-bak");
      await press("Display Roti");
      await shot("dapur-display");
      await press("Rak Pengering Roti");
      await shot("dapur-rak");
      await locationFilter.selectOption("table");
      assert.equal(await page.locator(".house-items button").count(), 1);
      assert.equal(await button("Showcase Kue Manis").count(), 1);
      await page.getByLabel("Filter tier").selectOption("epic");
      await press("Showcase Kue Manis");
      await button("Cari meja").waitFor();
      await press("Cari meja");
      await page.getByText("Meja yang muat").waitFor();
      assert.equal(await button("Meja Memasak Restoran (1 Slot)").count(), 0);
      await press("Meja Dapur Toko Roti");
      await press("Pasang");
      const counterId = await page.evaluate(() => window.design.getState().placements.at(-1).id);
      await press("Dapur");
      await locationFilter.selectOption("table");
      await press("Showcase Kue Manis");
      await button("Pindah meja").waitFor();
      assert.equal(await page.evaluate(() => window.design.getState().moving.tableId), counterId);
      await shot("dapur-showcase");
      await press("Pasang");
      assert.equal(await page.locator(".house-cart-count").innerText(), "2");
      assert.equal(await locationFilter.inputValue(), "table");
      await press("Tutup katalog");
      await press("Urungkan");
      await press("Urungkan");
      await press("Toko Perabot");
      await press("Dapur");
      await press("Meja Memasak Restoran (2 Slot)");
      await press("Pasang");
      await locationFilter.selectOption("table");
      await press("Showcase Kue Manis");
      await shot("dapur-meja");
      await press("Pasang");
      await press("Elektronik");
      await locationFilter.selectOption("table");
      await press("Telepon Kantor");
      // The preview now chooses the counter in view. Cycle through the other supports and back.
      const stationId = await page.evaluate(() => window.design.getState().placements.at(-2).id);
      assert.equal(await page.evaluate(() => window.design.getState().moving.tableId), stationId);
      await press("Pindah meja");
      for (
        let i = 0;
        i < 3 && (await page.evaluate(() => window.design.getState().moving.tableId)) !== stationId;
        i++
      )
        await press("Pindah meja");
      await press("Pasang");
      const [station, display, phone] = await page.evaluate(() =>
        window.design.getState().placements.slice(-3),
      );
      assert.equal(display.tableId, station.id);
      assert.equal(phone.tableId, station.id);
      assert.notEqual(display.x, phone.x);
      await press("Tutup katalog");
      for (let n = 0; n < 3; n++) await press("Urungkan");
      await page.evaluate(() =>
        window.design.setState({ owned: { ...window.snap.owned, showkue: 1, restodua: 1 } }),
      );
      await press("Inventori");
      await press("Dapur");
      await press("Meja Memasak Restoran (2 Slot)");
      await press("Taruh");
      await press("Pasang");
      await press("Inventori");
      await press("Dapur");
      await locationFilter.selectOption("table");
      await press("Showcase Kue Manis");
      await shot("dapur-inventori");
      await press("Taruh");
      await button("Pindah meja").waitFor();
      await press("Pasang");
      assert.equal(await page.locator(".house-cart").count(), 0);
      await press("Urungkan");
      await press("Urungkan");
      await page.evaluate(() => window.design.setState({ owned: { ...window.snap.owned } }));
      await press("Toko Perabot");
      await press("Dapur");
      await press("Kabinet Dapur");
      await press("Wastafel");
      await press("Naikkan");
      assert.equal(await button("Pindah dinding").count(), 0);
      await aim(-2.7, wallZ + 1);
      await tap(await pos(-2.7, wallZ, 1.4));
      assert.equal(await button("Pasang").isDisabled(), true, "window remains protected");
      await aim(4.5, wallZ + 1);
      await tap(await pos(4.5, wallZ, 1.4));
      await shot("toko-wastafel");
      const wallPreview = await page.evaluate(() => window.design.getState().moving);
      assert.equal(wallPreview.pending, true);
      assert.equal(wallPreview.wall, "back");
      await press("Pasang");
      assert.equal(await page.evaluate(() => window.design.getState().panel), "shop");
      await press("Tutup katalog");
      await press("Urungkan");
      assert.equal(await page.locator(".house-cart").count(), 0);
      await press("Toko Perabot");
      await press("DIY");
      await press("Partisi");
      const partitionImages = page.locator(".house-items .home-decor-preview");
      assert.equal(await partitionImages.count(), 106);
      await partitionImages.evaluateAll((images) => Promise.all(images.map((i) => i.decode())));
      assert.equal(await locationFilter.count(), 0);
      await shot("partisi");
      await press("Partisi Pintu Poligonal Pink");
      await button("Putar kanan").waitFor();
      await shot("sekat");
      await press("Pasang");
      assert.equal(await page.evaluate(() => window.design.getState().panel), "shop");
      await press("Tutup katalog");
      await press("Urungkan");
      await press("Toko Perabot");
      await press("DIY");
      await press("Pintu/Jendela");
      const diyImages = page.locator(".house-items .home-decor-preview");
      assert.equal(await diyImages.count(), 32);
      await diyImages.evaluateAll((images) => Promise.all(images.map((i) => i.decode())));
      assert.equal(await locationFilter.locator("option").count(), 3);
      assert.equal(await page.locator('.house-mount-tag[data-mount="floor"]').count(), 12);
      assert.equal(await page.locator('.house-mount-tag[data-mount="wall"]').count(), 20);
      await shot("diy");
      for (const [mount, count, name, control] of [
        ["wall", 20, "Jendela Bunga Kaca Patri", "Naikkan"],
        ["floor", 12, "Pintu Natural", "Putar kanan"],
      ]) {
        await locationFilter.selectOption(mount);
        assert.equal(await diyImages.count(), count);
        await press(name);
        await button(control).waitFor();
        await shot("diy-" + mount);
        await press("Pasang");
        const placed = await page.evaluate(() => window.design.getState().placements.at(-1));
        assert.equal(!!placed.wall, mount === "wall");
        assert.equal(!!placed.tableId, false);
      }
      assert.equal(await page.locator(".house-cart-count").innerText(), "2");
      await press("Tutup katalog");
      await press("Urungkan");
      await press("Urungkan");
      await press("Toko Perabot");
      await press("Dekorasi");
      await press("Tanaman");
      const plantImages = page.locator(".house-items .home-decor-preview");
      assert.equal(await plantImages.count(), 88);
      await plantImages.evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
      for (const [mount, count] of Object.entries({ floor: 59, wall: 6, table: 23 }))
        assert.equal(
          await page.locator(".house-mount-tag[data-mount=" + mount + "]").count(),
          count,
        );
      await shot("tanaman");
      for (const [mount, name, control] of [
        ["floor", "Sikas", "Putar kanan"],
        ["wall", "Ivy", "Naikkan"],
        ["table", "Vas Tulip Tipe B", "Pindah meja"],
      ]) {
        await locationFilter.selectOption(mount);
        assert.equal(await button("Ivy").count(), mount === "wall" ? 1 : 0);
        await press(name);
        await button(control).waitFor();
        await shot("tanaman-" + mount);
        await press("Pasang");
        const placed = await page.evaluate(() => window.design.getState().placements.at(-1));
        assert.equal(!!placed.wall, mount === "wall");
        assert.equal(!!placed.tableId, mount === "table");
        if (placed.tableId)
          assert.equal(placed.tableId, catalog.initial.find((p) => p.itemId === "coffee").id);
      }
      assert.equal(await page.locator(".house-cart-count").innerText(), "3");
      await press("Tutup katalog");
      for (let i = 0; i < 3; i++) await press("Urungkan");
      await press("Inventori");
      await press("Dekorasi");
      await press("Tanaman");
      await locationFilter.selectOption("floor");
      await button("Palem Tropis").waitFor();
      await button("Vas Ilalang").waitFor();
      await press("Tutup katalog");
      await press("Toko Perabot");
      await press("Kursi & Sofa");
      await aim(4.2, 2.2);
      await press("Kursi Kantin");
      const selected = await page.evaluate(() => window.design.getState().moving);
      assert.equal(selected.itemId, "kantin");
      // Level one needs one step back to keep access to the chair clear.
      assert.deepEqual([selected.x, selected.z], [4.2, level === 1 ? 1.7 : 2.2]);
      await page.waitForFunction(
        (id) => !!window.homeScene.getObjectByName("HomeItem-" + id),
        selected.id,
      );
      const assertWhite = async (target) => {
        assert.equal(
          await target.evaluate((el) => getComputedStyle(el).color),
          "rgb(255, 255, 255)",
        );
      };
      await assertWhite(button("Pasang"));
      await shot("pilih-kursi");
      // Real touch and mouse drags in the portion of the 3D room next to the shop.
      const grip = await button("Geser barang").boundingBox();
      const x = grip.x + grip.width / 2,
        y = grip.y + grip.height / 2;
      const dx = -Math.round(height * 0.09);
      if (touch) {
        const session = await page.context().newCDPSession(page);
        for (const [type, offset] of [
          ["touchStart", 0],
          ["touchMove", dx / 2],
          ["touchMove", dx],
          ["touchEnd", dx],
        ])
          await session.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: type === "touchEnd" ? [] : [{ x: x + offset, y }],
          });
        await session.detach();
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y, { steps: 4 });
        await page.mouse.up();
      }
      await press("Putar kanan");
      const shifted = await page.evaluate(() => window.design.getState().moving);
      assert.notEqual(shifted.x, selected.x);
      assert.equal(shifted.rotation, (selected.rotation + 3) % 4);
      assert.equal(await page.evaluate(() => window.design.getState().panel), "shop");
      await shot("geser-kursi");
      await press("Pasang");
      const cart = page.locator(".house-cart");
      const buy = async () => (touch ? cart.tap() : cart.click());
      await assertWhite(cart);
      assert.match(await cart.innerText(), /38\.000/);
      assert.equal(await button("Kursi Kantin").getAttribute("aria-pressed"), "false");
      assert.equal(await page.locator(".house-no-space").count(), 0);
      await press("Kursi Kantin");
      assert.equal(await cart.locator(".house-cart-count").innerText(), "1");
      await shot("pilih-lagi");
      await press("Pasang");
      assert.equal(await cart.locator(".house-price").innerText(), "76.000");
      assert.equal(await cart.locator(".house-cart-count").innerText(), "2");
      assert.equal(await page.evaluate(() => window.design.getState().kas.cash), 1200000);
      await shot("keranjang");
      await buy();
      await assertWhite(button("Konfirmasi beli"));
      assert.equal(await button("Konfirmasi beli").innerText(), "76.000");
      assert.doesNotMatch(await page.locator(".house-order-lines").innerText(), /Rp/);
      await shot("konfirmasi-kursi");
      await press("Tutup Konfirmasi Pembelian");
      assert.equal(await page.evaluate(() => window.design.getState().owned.kantin ?? 0), 0);
      await press("Tutup katalog");
      await press("Keluar tanpa menyimpan");
      await press("Lanjut atur");
      assert.equal(await cart.locator(".house-cart-count").innerText(), "2");
      await press("Toko Perabot");
      await press("Dinding");
      await press("Hijau Sage");
      assert.equal(await page.evaluate(() => window.design.getState().previewWall), "sage");
      await shot("dinding");
      await press("Tutup katalog");
      assert.equal(await page.evaluate(() => window.design.getState().previewWall), null);
      assert.equal(await page.evaluate(() => window.design.getState().wall), "plaster");
      await press("Toko Perabot");
      await press("Lantai");
      await press("Ubin Catur");
      await shot("lantai");
      await press("Pakai");
      assert.equal(await cart.locator(".house-cart-count").innerText(), "3");
      assert.match(await cart.innerText(), /166\.000/);
      await press("Tutup katalog");
      if (level >= 4) await press("Lt. 2");
      await press("Toko Perabot");
      await press("Elektronik");
      await press("Kulkas Mint");
      await press("Tutup katalog");
      await press("Pasang");
      if (level >= 4) await shot("lantai-atas");
      assert.equal(await cart.locator(".house-cart-count").innerText(), "4");
      assert.match(await cart.innerText(), /356\.000/);
      await shot("keranjang-lengkap");
      await press("Selesai");
      await shot("konfirmasi");
      const pay = await button("Konfirmasi beli").boundingBox();
      assert.ok(
        pay.y + pay.height <= height && pay.height >= 44,
        "the payment button stays on screen",
      );
      assert.equal(await page.locator(".house-order-lines li").count(), 3);
      await press("Hapus Kulkas Mint");
      assert.match(
        await page.locator(".house-order .game-button.purchase-pay").innerText(),
        /166\.000/,
      );
      await press("Tutup Konfirmasi Pembelian");
      assert.equal(await cart.locator(".house-cart-count").innerText(), "3");
      await press("Urungkan");
      await press("Toko Perabot");
      await press("Meja");
      await press("Meja Direktur");
      await shot("meja");
      const preview = await page.evaluate(() => window.design.getState().moving.id);
      await buy();
      await press("Konfirmasi beli");
      await page.locator(".house-order").waitFor({ state: "detached" });
      assert.equal(await page.evaluate(() => window.design.getState().moving.id), preview);
      assert.equal(await page.evaluate(() => window.snap.owned.direktur ?? 0), 0);
      await press("Batal");
      await press("Dekorasi");
      await press("Karpet");
      const rugs = catalog.items.filter((item) => item.rug);
      const pictures = page.locator(".house-items .home-decor-preview");
      assert.equal(await pictures.count(), rugs.length);
      await pictures.evaluateAll((images) => Promise.all(images.map((i) => i.decode())));
      await aim(0, 0);
      await press("Karpet Target Besar");
      await shot("koleksi-karpet");
      await page.getByLabel("Filter tier").selectOption("epic");
      await press("Karpet Unicorn");
      await press("Putar kanan");
      await shot("karpet-unicorn");
      await press("Pasang");
      assert.equal(await cart.locator(".house-price").innerText(), "315.000");
      assert.equal(
        await page.evaluate(() => window.design.getState().placements.at(-1).rotation),
        3, // A clockwise quarter turn is -1 modulo 4.
      );
      await button("Karpet Unicorn").waitFor();
      await page.getByLabel("Filter tier").selectOption("");
      await press("Karpet Seruni");
      await shot("karpet");
      await press("Pasang");
      assert.equal(await cart.locator(".house-cart-count").innerText(), "2");
      await press("Tutup katalog");
      await press("Urungkan");
      await press("Urungkan");
      await button("Selesai").waitFor();
      assert.equal(await cart.count(), 0);
      assert.equal(await page.evaluate(() => window.snap.owned.kantin), 2);
      assert.equal(await page.evaluate(() => window.snap.revision), 1);
      const paid = await page.evaluate(
        (id) => window.snap.placements.find((p) => p.id === id),
        selected.id,
      );
      delete shifted.pending;
      assert.deepEqual(paid, shifted);
      await press("Selesai");
      await button("Atur rumah").waitFor();
      const snap = await page.evaluate(() => window.snap);
      assert.equal(snap.kas.cash, 844000);
      assert.deepEqual(
        snap.placements.find((p) => p.itemId === "towel"),
        rack,
      );
      assert.equal(snap.flooring, "chess");
      assert.equal(snap.placements.at(-1).floor, level >= 4 ? 1 : 0);
      assert.equal(snap.placements.at(-1).itemId, "fridge");
      await page.evaluate(() => window.enterHome());
      await press("Atur rumah");
      await press("Inventori");
      await press("Elektronik");
      await locationFilter.selectOption("floor");
      await press("Kulkas Mint");
      await press("Atur · Lt. " + (level >= 4 ? 2 : 1));
      await press("Simpan ke inventori");
      if (width === 1280) {
        await page.setViewportSize({ width: 1000, height: 600 });
        await page.waitForFunction(
          () => document.querySelector(".house-workspace").clientWidth === 1000,
        );
        await page.waitForTimeout(300);
      }
      await press("Selesai");
      await button("Atur rumah").waitFor();
      if (width === 1280) {
        await page.waitForFunction(() => Math.abs(window.homeCamera.aspect - 1000 / 600) < 0.001);
      }
      assert.equal(
        await page.evaluate(() => window.snap.placements.some((p) => p.itemId === "fridge")),
        false,
      );
      await press("Atur rumah");
      await press("Toko Perabot");
      assert.equal(await button("Kasur").count(), 0);
      await press("Inventori");
      await press("Laci & Rak");
      await page.getByLabel("Filter letak").selectOption("floor");
      await press("Lemari");
      await button("Atur · Lt. 1").waitFor();
      await press("Semua");
      await press("Kasur");
      await shot("bawaan");
      await press("Atur · Lt. 1");
      await button("Putar kanan").waitFor();
      assert.equal(await button("Simpan ke inventori").count(), 0);
      if (level >= 4) {
        await press("Lt. 2");
        await press("Putar kanan");
        await shot("pindah-kasur");
        await press("Pasang");
        await press("Selesai");
        await button("Atur rumah").waitFor();
        await page.evaluate(() => window.enterHome());
        await page.waitForFunction(() => window.design.getState().ready);
        const beds = await page.evaluate(() =>
          window.design.getState().placements.filter((p) => p.itemId === "bed"),
        );
        assert.equal(beds.length, 1);
        assert.equal(beds[0].floor, 1);
        assert.equal(beds[0].rotation, 3);
        assert.equal(await page.evaluate(() => window.snap.kas.cash), 844000);
      } else {
        await press("Batal");
        await press("Selesai");
      }
      if (level >= 4) await checkHomeDoors(page, root);
      if (width === 1280) await checkHomeFurniture(page, root);
      if (width === 844 || width === 1280) await checkHomeDevices(page, shot, wallZ);
      console.log("OK", width, height, level);
    } catch (error) {
      await shot("error");
      console.error((await page.locator("body").innerText()).slice(-710));
      throw error;
    } finally {
      await page.close();
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
