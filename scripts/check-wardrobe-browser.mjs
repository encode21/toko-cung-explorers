// Isolated real HUD components, mocked transport; no live account required.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/hud";
const output = process.env.HUD_QA_OUTPUT || "/tmp/toko-wardrobe-qa";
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
      { find: "@/game/core/api.functions", replacement: qa + "/core-api.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: { host: "127.0.0.1", port: 4221, strictPort: true, fs: { allow: [root] } },
});
await server.listen();
const browser = await chromium.launch({ headless: true, channel: "chrome" });

const errors = [];
try {
  for (const [width, height] of [
    [667, 375],
    [740, 360],
    [844, 390],
    [1280, 720],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1280 });
    const savings = width === 740;
    const walletName = savings ? "Tabungan modal" : "Kas usaha";
    await page.addInitScript((value) => (window.noWarung = value), savings);
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await page.goto("http://127.0.0.1:4221");
    const open = async () => {
      await page.getByRole("button", { name: "Buka profil dan progression" }).click();
      await page.getByRole("button", { name: "Penampilan", exact: true }).click();
      await page.getByRole("button", { name: "Toko", exact: true }).click();
    };
    await open();
    const topTabs = page.getByRole("navigation", { name: "Kustomisasi", exact: true });
    const buy = page.getByRole("button", { name: "Beli", exact: true });
    assert(await buy.isDisabled(), "buy requires an item selection");
    assert.equal(await buy.locator(".appearance-buy-money").count(), 1);
    assert.equal(await page.getByRole("button", { name: "Simpan", exact: true }).count(), 0);
    assert.deepEqual(await topTabs.getByRole("button").allTextContents(), ["Sesuaikan", "Toko"]);
    const wallet = page.locator(".appearance-catalog-header [data-hud-resource]");
    assert.equal(await wallet.getAttribute("aria-label"), `${walletName} Rp1.250.000`);
    const walletBounds = await wallet.boundingBox();
    const shopTabBounds = await topTabs
      .getByRole("button", { name: "Toko", exact: true })
      .boundingBox();
    assert(walletBounds.x >= shopTabBounds.x + shopTabBounds.width, "Kas sits beside the shop tab");
    const sideTabs = page.getByRole("navigation", { name: "Bagian penampilan", exact: true });
    assert.deepEqual(await sideTabs.getByRole("button").allTextContents(), ["", "", ""]);
    assert.deepEqual(
      await sideTabs
        .getByRole("button")
        .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label"))),
      ["Penampilan", "Lemari", "Emote"],
    );
    await sideTabs.getByRole("button", { name: "Penampilan", exact: true }).click();
    const lookTabs = page.getByRole("navigation", { name: "Kategori penampilan" });
    await lookTabs.getByRole("button", { name: "Rambut", exact: true }).click();
    for (const [name, id] of [
      ["Kuncir dua", "twintails"],
      ["Bergelombang", "waves"],
      ["Kepang", "braids"],
    ]) {
      await page.getByRole("button", { name, exact: true }).click();
      assert.equal(await page.evaluate(() => window.profile.getState().appearanceDraft.hair), id);
    }
    await page.getByRole("button", { name: "Kuncir", exact: true }).click();
    assert.equal(
      await page.evaluate(() => window.profile.getState().appearanceDraft.hair),
      "ponytail",
    );
    assert.equal(
      await page.evaluate(() => window.profile.getState().appearanceDraft.explorer.headwear),
      "none",
    );
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${output}/hair-${width}x${height}.png` });
    await lookTabs.getByRole("button", { name: "Wajah", exact: true }).click();
    await page.getByRole("button", { name: "Ceria", exact: true }).click();
    await page.screenshot({ path: `${output}/face-${width}x${height}.png` });
    await lookTabs.getByRole("button", { name: "Tubuh", exact: true }).click();
    for (const label of ["Perempuan", "Anak-anak", "Gemuk"])
      await page.getByRole("button", { name: label, exact: true }).click();
    const custom = await page.evaluate(() => window.profile.getState().appearanceDraft);
    assert.equal(custom.expression, "grin");
    assert.equal(custom.explorer.gender, "female");
    assert.equal(custom.explorer.age, "child");
    assert.equal(custom.explorer.build, "heavy");
    const targets = await page
      .locator(".explorer-look-grid button")
      .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().height));
    assert(
      targets.every((height) => height >= 44),
      "appearance choices have touch targets",
    );
    await page.screenshot({ path: `${output}/body-${width}x${height}.png` });
    await lookTabs.getByRole("button", { name: "Warna", exact: true }).click();
    const dye = page.getByRole("button", { name: "Warna rambut Biru malam", exact: true });
    await dye.click();
    assert.equal(await dye.getAttribute("aria-pressed"), "true");
    await page.screenshot({ path: `${output}/dye-${width}x${height}.png` });
    const swatch = await page.locator(".wardrobe-colors button").first().boundingBox();
    assert(
      Math.abs(swatch.width - swatch.height) < 1 && swatch.width === 44,
      `compact swatches remain circular: ${JSON.stringify(swatch)}`,
    );
    const glow = page.getByLabel("Warna trailing bebas");
    await glow.fill("#cc66ee");
    assert.equal(
      await page.evaluate(() => window.profile.getState().appearanceDraft.explorer.colors.glow),
      "#cc66ee",
    );
    await page.screenshot({ path: `${output}/colors-${width}x${height}.png` });
    const beforeEmote = await page.evaluate(() => window.profile.getState().appearanceDraft);
    await sideTabs.getByRole("button", { name: "Emote", exact: true }).click();
    await page.getByRole("button", { name: "Duduk", exact: true }).click();
    assert.equal(
      await page.getByRole("button", { name: "Duduk", exact: true }).getAttribute("aria-pressed"),
      "true",
    );
    assert.deepEqual(
      await page.evaluate(() => window.profile.getState().appearanceDraft),
      beforeEmote,
      "previewing an emote does not change appearance data",
    );
    await page.getByRole("button", { name: "Duduk", exact: true }).click();
    assert.equal(
      await page.getByRole("button", { name: "Duduk", exact: true }).getAttribute("aria-pressed"),
      "false",
    );
    await topTabs.getByRole("button", { name: "Toko", exact: true }).click();
    assert.equal(
      await page.getByRole("textbox", { name: "Cari kosmetik" }).count(),
      0,
      "shop has no search field",
    );
    assert.equal(
      await page.getByRole("combobox", { name: "Filter kepemilikan" }).count(),
      0,
      "shop has no ownership filter",
    );
    await sideTabs.getByRole("button", { name: "Lemari", exact: true }).click();
    assert.equal(
      await page.getByRole("textbox", { name: "Cari kosmetik" }).count(),
      0,
      "closet has no search field",
    );
    assert.equal(
      await page.getByRole("combobox", { name: "Filter kepemilikan" }).count(),
      0,
      "closet has no ownership filter",
    );
    assert((await page.locator(".appearance-item").count()) > 0, "closet shows owned items");
    const thumbnail = await page.locator(".appearance-item img").first().boundingBox();
    const itemCard = await page.locator(".appearance-item").first().boundingBox();
    assert.equal(thumbnail.width, thumbnail.height, "item thumbnails remain circular");
    assert(itemCard.height > thumbnail.height, "item labels have room below the thumbnail");
    await topTabs.getByRole("button", { name: "Toko", exact: true }).click();
    const starter = page.getByRole("button", { name: "Coba Jaket Explorer", exact: true });
    await starter.click();
    assert(await starter.locator(".appearance-owned-ribbon").isVisible());
    assert(await buy.isDisabled(), "owned starter items cannot be purchased");
    const tshirt = page.getByRole("button", { name: "Coba Kaus Cung", exact: true });
    assert.equal(
      await tshirt.locator(".appearance-kas-price svg").count(),
      1,
      "item prices use the Kas banknote icon",
    );
    assert.equal((await tshirt.locator(".appearance-kas-price").innerText()).trim(), "Rp80.000");
    assert.equal(await tshirt.locator(".appearance-owned-ribbon").count(), 0);
    await tshirt.click();
    assert.equal(
      await page.evaluate(() => window.profile.getState().appearanceDraft.explorer.top),
      "tshirt",
    );
    assert.equal(await page.evaluate(() => window.wardrobeFixture.balance), 1250000);
    assert.equal((await buy.innerText()).trim(), "80.000");
    await buy.click();
    const dialog = page.locator(".appearance-purchase-modal");
    assert.equal(
      await dialog.getByRole("button", { name: "Konfirmasi beli" }).innerText(),
      "80.000",
    );
    assert((await dialog.innerText()).includes(`${walletName} Rp1.250.000 → Sisa Rp1.170.000`));
    await page.screenshot({ path: `${output}/purchase-${width}x${height}.png` });
    await page.getByRole("button", { name: "Konfirmasi beli", exact: true }).evaluate((el) => {
      el.click();
      el.click();
    });
    await tshirt.locator(".appearance-owned-ribbon").waitFor();
    assert(await buy.isDisabled(), "successful purchase prevents buying the owned item again");
    await page.getByRole("button", { name: "Pakai", exact: true }).click();
    assert.equal(await page.evaluate(() => window.wardrobeFixture.balance), 1170000);
    assert.equal(
      await page.evaluate(() => window.core.getState().snapshot.wallet.current_balance),
      1250,
    );
    assert.equal(
      await wallet.getAttribute("aria-label"),
      `${walletName} Rp1.170.000`,
      "header follows the confirmed purchase balance",
    );
    assert.equal(
      await page.evaluate(() => window.wardrobeFixture.calls),
      1,
      "double click sends one purchase",
    );
    await page.getByRole("button", { name: "Topi & bando", exact: true }).click();
    await page.getByRole("button", { name: "Coba Bando kucing", exact: true }).click();
    await buy.click();
    await page.evaluate(() => {
      window.wardrobeFixture.loseResponse = true;
    });
    await page.getByRole("button", { name: "Konfirmasi beli", exact: true }).click();
    await page.getByRole("alert").waitFor();
    await page.getByRole("button", { name: "Konfirmasi beli", exact: true }).click();
    await page.getByRole("button", { name: "Pakai", exact: true }).click();
    assert.equal(await page.evaluate(() => window.wardrobeFixture.balance), 1110000);
    await topTabs.getByRole("button", { name: "Sesuaikan", exact: true }).click();
    assert.equal(await buy.count(), 0, "customize keeps Save instead of Buy");
    await page.getByRole("button", { name: "Simpan", exact: true }).click();
    await page.waitForFunction(
      () => window.profile.getState().profile.avatar.explorer?.headwear === "cat-band",
    );
    await page.reload();
    await page.getByRole("button", { name: "Buka profil dan progression" }).click();
    assert.equal(
      await page.evaluate(() => window.profile.getState().profile.avatar.explorer.top),
      "tshirt",
      "saved appearance reloads",
    );
    const persisted = await page.evaluate(() => window.profile.getState().profile.avatar);
    assert.equal(persisted.hair, "ponytail");
    assert.equal(persisted.explorer.colors.hair, "#21233f");
    assert.equal(persisted.expression, "grin");
    assert.equal(persisted.explorer.colors.glow, "#cc66ee");
    assert.equal(persisted.explorer.gender, "female");
    assert.equal(persisted.explorer.age, "child");
    assert.equal(persisted.explorer.build, "heavy");
    await page.getByRole("button", { name: "Penampilan", exact: true }).click();
    await page.getByRole("button", { name: "Toko", exact: true }).click();
    await page.getByRole("button", { name: "Atasan", exact: true }).click();
    await page.getByRole("button", { name: "Coba Hoodie", exact: true }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${output}/shop-${width}x${height}.png` });
    assert.equal(
      await page.evaluate(
        () =>
          document.documentElement.scrollHeight > innerHeight ||
          document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    const grid = await page.locator(".wardrobe-grid").boundingBox();
    assert(grid.height >= 50, "catalog remains visible");
    const footer = await page.locator(".appearance-footer").boundingBox();
    assert(footer.y + footer.height <= height, "footer accessible");
    const trialBeforeReset = await page.evaluate(() => window.profile.getState().appearanceDraft);
    const savedBeforeReset = await page.evaluate(() => window.profile.getState().profile.avatar);
    await page.getByRole("button", { name: "Reset penampilan", exact: true }).click();
    assert.deepEqual(
      await page.evaluate(() => window.profile.getState().appearanceDraft),
      trialBeforeReset,
      "opening reset does not change the draft",
    );
    await page.getByRole("button", { name: "Tidak", exact: true }).click();
    assert.deepEqual(
      await page.evaluate(() => window.profile.getState().appearanceDraft),
      trialBeforeReset,
      "declining reset preserves the draft",
    );
    await page.getByRole("button", { name: "Reset penampilan", exact: true }).click();
    await page.getByRole("button", { name: "Iya", exact: true }).click();
    assert.equal(
      await page.evaluate(() => window.profile.getState().appearanceDraft.explorer.top),
      "tshirt",
      "confirmed reset restores the last saved outfit",
    );
    assert.deepEqual(
      await page.evaluate(() => window.profile.getState().profile.avatar),
      savedBeforeReset,
      "reset does not save or mutate the profile",
    );
    await page.getByRole("button", { name: "Kembali ke profil", exact: true }).click();
    assert.equal(
      await page.evaluate(() => window.profile.getState().profile.avatar.explorer.top),
      "tshirt",
    );
    assert.equal(await page.evaluate(() => window.profile.getState().appearanceDraft), null);
    await page.getByRole("button", { name: "Penampilan", exact: true }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${output}/closet-${width}x${height}.png` });
    await page.getByRole("button", { name: "Toko", exact: true }).click();
    await page.getByRole("button", { name: "Tas & sayap", exact: true }).click();
    await page.getByRole("button", { name: "Coba Sayap Serafim", exact: true }).click();
    await page.waitForTimeout(350);
    const wing = await page.evaluate(() => window.profile.getState().appearanceDraft.explorer);
    assert.equal(wing.back, "seraph");
    assert.equal(wing.colors.backpack, "#fbfcff");
    await page.screenshot({ path: `${output}/wings-${width}x${height}.png` });
    await page.getByRole("button", { name: "Trailing", exact: true }).click();
    await page.getByRole("button", { name: "Coba Hujan Kelopak", exact: true }).click();
    await page.waitForTimeout(350);
    const trail = await page.evaluate(() => window.profile.getState().appearanceDraft.explorer);
    assert.equal(trail.aura, "sakura-rain");
    assert.notEqual(trail.back, "seraph");
    await page.screenshot({ path: `${output}/trail-${width}x${height}.png` });
    await page.getByRole("button", { name: "Set outfit", exact: true }).click();
    await page.getByRole("button", { name: "Coba Set Festival Sakura", exact: true }).click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${output}/festival-${width}x${height}.png` });
    const preview = await page.evaluate(() => window.profile.getState().appearanceDraft.explorer);
    assert.equal(preview.aura, "none");
    assert.equal(preview.back, "monarch");
    await page.getByRole("button", { name: "Coba Set Streetwear", exact: true }).click();
    await buy.click();
    await page.getByRole("button", { name: "Konfirmasi beli", exact: true }).click();
    await page.getByRole("button", { name: "Pakai", exact: true }).click();
    assert.equal(
      await page.evaluate(() => window.profile.getState().appearanceDraft.explorer.top),
      "hoodie",
    );
    await page.getByRole("button", { name: "Trailing", exact: true }).click();
    await page.getByRole("button", { name: "Coba Hujan Kelopak", exact: true }).click();
    await buy.click();
    await page.getByRole("button", { name: "Konfirmasi beli", exact: true }).click();
    await page.getByRole("button", { name: "Pakai", exact: true }).click();
    await page.getByRole("button", { name: "Set outfit", exact: true }).click();
    await page.getByRole("button", { name: "Coba Set Streetwear", exact: true }).click();
    await page.getByRole("button", { name: "Lepas", exact: true }).click();
    assert.equal(
      await page.evaluate(() => window.profile.getState().appearanceDraft.explorer.top),
      "tshirt",
    );
    const restored = await page.evaluate(() => window.profile.getState().appearanceDraft.explorer);
    assert.equal(restored.aura, trail.aura);
    assert.equal(restored.colors.glow, trail.colors.glow);
    await page.getByRole("button", { name: "Kembali ke profil", exact: true }).click();
    assert(
      (await page.evaluate(() => window.wardrobeFixture.owned)).includes("hoodie"),
      "purchase survives cancel",
    );
    await page.evaluate(() => {
      window.wardrobeFixture.balance = 0;
    });
    await page.getByRole("button", { name: "Penampilan", exact: true }).click();
    await page.getByRole("button", { name: "Toko", exact: true }).click();
    await page.getByRole("button", { name: "Topi & bando", exact: true }).click();
    await page.getByRole("button", { name: "Coba Mahkota mini", exact: true }).click();
    assert(await buy.isDisabled(), "insufficient balance disables the shop purchase button");
    assert.equal(
      await page.locator("#appearance-purchase-hint").innerText(),
      `${walletName} kurang Rp150.000.`,
    );
    await page.close();
  }
  const offline = await browser.newPage({ viewport: { width: 740, height: 360 }, hasTouch: true });
  await offline.addInitScript(() => {
    window.failCatalog = true;
  });
  await offline.goto("http://127.0.0.1:4221");
  await offline.getByRole("button", { name: "Buka profil dan progression" }).click();
  await offline.getByRole("button", { name: "Penampilan", exact: true }).click();
  await offline.getByRole("button", { name: "Toko", exact: true }).click();
  await offline.getByRole("button", { name: "Coba Kaus Cung", exact: true }).click();
  assert.equal(
    await offline
      .locator(".appearance-catalog-header [data-hud-resource]")
      .getAttribute("aria-label"),
    "Kas usaha belum tersedia",
    "a missing Kas balance must never fall back to Point",
  );
  assert(await offline.getByRole("button", { name: "Beli", exact: true }).isDisabled());
  await offline.getByRole("button", { name: "Sesuaikan", exact: true }).click();
  assert(await offline.getByRole("button", { name: "Simpan", exact: true }).isDisabled());
  await offline.getByRole("button", { name: "Toko", exact: true }).click();
  await offline.getByRole("button", { name: "Bawahan", exact: true }).click();
  await offline.screenshot({ path: `${output}/category-tabs-740x360.png` });
  await offline.evaluate(() => {
    window.failCatalog = false;
  });
  await offline.getByRole("button", { name: "Muat ulang" }).click();
  await offline.getByRole("button", { name: "Coba Cargo", exact: true }).click();
  assert(await offline.getByRole("button", { name: "Beli", exact: true }).isEnabled());
  await offline.getByRole("button", { name: "Sesuaikan", exact: true }).click();
  assert(await offline.getByRole("button", { name: "Simpan", exact: true }).isEnabled());
  await offline.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS first garment/accessory try-buy-equip-save; response loss retry, set restore, cancel/reset and 4 landscape sizes. Browser transport mocked.",
  );
} finally {
  await browser.close();
  await server.close();
}
