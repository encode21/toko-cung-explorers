// Test the live 3D room with the regular HUD and a per-account in-memory World transport.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdirSync, realpathSync } from "node:fs";
import catalog from "../src/game/home/decor.json" with { type: "json" };
import { checkHomeFurniture } from "../tests/fixtures/hud/check-home-furniture.mjs";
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
      const yaw = await page.evaluate(() => window.useEditView.getState().yaw);
      await page.mouse.move(width * 0.54, height * 0.69);
      await page.mouse.down();
      await page.mouse.move(width * 0.62, height * 0.68, { steps: 4 });
      await page.mouse.up();
      assert.notEqual(await page.evaluate(() => window.useEditView.getState().yaw), yaw);
      await press("Pusatkan kamera");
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
      const start = await pos(0, 0, 0.5);
      const end = await pos(3, 0);
      if (touch) await page.touchscreen.tap(...end);
      else {
        await page.mouse.move(...start);
        await page.mouse.down();
        const base = await pos(0, 0);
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
      await press("Pindah dinding");
      assert.notEqual(await page.evaluate(() => window.design.getState().moving.wall), "back");
      assert.equal(await button("Pasang").isEnabled(), true);
      await shot("pindah-dinding");
      await press("Batal");
      assert.equal(
        await page.evaluate(() => window.homeScene.getObjectByName("Lemari").visible),
        true,
      );
      await press("Toko Perabot");
      assert.equal(await page.evaluate(() => window.design.getState().moving), null);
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
      await press("Meja");
      await press("Meja Bistro");
      await press("Dapur");
      await press("Kabinet Dapur");
      await press("Wastafel");
      await press("Naikkan");
      await press("Pindah dinding");
      await shot("toko-wastafel");
      const nextWall = await button("Pindah dinding").boundingBox();
      for (const label of ["Turunkan", "Naikkan", "Geser barang"]) {
        const control = await button(label).boundingBox();
        assert.ok(
          control.y + control.height <= nextWall.y,
          label + " must stay clear of wall navigation",
        );
      }
      const wallPreview = await page.evaluate(() => window.design.getState().moving);
      assert.equal(wallPreview.pending, true);
      assert.notEqual(wallPreview.wall, "back");
      await press("Pasang");
      await press("Urungkan");
      assert.equal(await page.locator(".house-cart").count(), 0);
      await press("Toko Perabot");
      await press("Kursi & Sofa");
      await press("Kursi Kantin");
      const selected = await page.evaluate(() => window.design.getState().moving);
      assert.equal(selected.itemId, "kantin");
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
      await press("Toko Perabot");
      await press("Kursi Kantin");
      await press("Pasang");
      assert.equal(await cart.locator(".house-price").innerText(), "76.000");
      assert.equal(await cart.locator(".house-cart-count").innerText(), "2");
      assert.equal(await page.evaluate(() => window.design.getState().kas.cash), 1200000);
      await shot("keranjang");
      await buy();
      await assertWhite(button("Konfirmasi beli"));
      assert.doesNotMatch(await page.locator(".house-order-lines").innerText(), /Rp/);
      await shot("konfirmasi-kursi");
      await press("Batal");
      assert.equal(await page.evaluate(() => window.design.getState().owned.kantin ?? 0), 0);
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
      const summary = await page.locator(".house-order-total").boundingBox();
      const footer = await page.locator(".house-dialog .game-panel-footer").boundingBox();
      assert.ok(
        summary.y + summary.height < footer.y,
        "the total is visible above the checkout buttons",
      );
      await press("Hapus Kulkas Mint");
      assert.equal(await cart.locator(".house-cart-count").innerText(), "3");
      await press("Urungkan");
      await buy();
      await press("Konfirmasi beli");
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
      if (width === 1280) await checkHomeFurniture(page, root);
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
