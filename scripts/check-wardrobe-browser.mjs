// Isolated real HUD components, mocked transport; no live account required.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import catalog from "../src/identity/wardrobe-catalog.json" with { type: "json" };
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/hud";
const output = process.env.HUD_QA_OUTPUT || "/tmp/toko-wardrobe-qa";
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  cacheDir: output + "/.vite",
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
  server: { host: "127.0.0.1", port: 4221, fs: { allow: [root] }, watch: null },
});
await server.listen();
const browser = await chromium.launch({ headless: true, channel: "chrome" });

const errors = [];
async function expectEquipped(page) {
  const stage = page.locator(".appearance-stage-bottom");
  await stage.getByRole("button", { name: "Lepas", exact: true }).waitFor();
  assert(await stage.getByRole("button", { name: "Simpan", exact: true }).isEnabled());
  assert.equal(await page.getByRole("button", { name: /^(Coba|Pakai|Beli)\b/ }).count(), 0);
}

async function checkNavigation(page) {
  const nav = page.getByRole("navigation", { name: "Preset penampilan" });
  const slots = nav.getByRole("button");
  assert.deepEqual(await slots.allTextContents(), ["1", "2", "3"]);
  const stage = await page.locator(".appearance-stage").boundingBox();
  for (const slot of await slots.all()) {
    const box = await slot.boundingBox();
    assert(box.width >= 44 && box.height >= 44, "preset touch targets");
    assert(
      box.x >= stage.x &&
        box.x + box.width <= stage.x + stage.width / 2 &&
        box.y >= stage.y &&
        box.y + box.height <= stage.y + stage.height,
      "presets stay on the left",
    );
  }
  assert.equal(await page.locator(".appearance-catalog .appearance-footer").count(), 0);
  const tabs = page.locator(".wardrobe-category");
  const icons = await tabs.evaluateAll((nodes) =>
    nodes.map((node) => node.querySelector("svg").innerHTML),
  );
  assert.equal(icons.length, 11);
  assert.equal(new Set(icons).size, icons.length, "category icons must all differ");
  const visible = await tabs
    .first()
    .evaluate((tab) => tab.parentElement.clientWidth / tab.getBoundingClientRect().width);
  assert(Math.abs(visible - Math.round(visible)) < 0.01, "the strip shows whole category icons");
  const next = page.getByRole("button", { name: "Kategori berikutnya" });
  if (await next.isVisible()) {
    const previous = page.getByRole("button", { name: "Kategori sebelumnya" });
    assert(await previous.isDisabled());
    await next.click();
    await page.waitForFunction(
      () => document.querySelector(".wardrobe-category-strip").scrollLeft > 44,
    );
    await previous.click();
    await page.waitForFunction(
      () => document.querySelector(".wardrobe-category-strip").scrollLeft <= 1,
    );
  }
}

async function presets(page) {
  const { local, server, current } = await page.evaluate(() => {
    const profile = window.profile.getState().profile;
    return {
      local: localStorage.getItem("toko-cung:wardrobe-presets:v1:" + profile.id),
      server: JSON.parse(sessionStorage.getItem("qa-profile"))?.wardrobePresets,
      current: profile.wardrobePresets,
    };
  });
  assert.equal(local, null, "account slots do not depend on browser storage");
  assert.deepEqual(current, server ?? { active: 1, slots: {} });
  return current;
}

async function checkPresets() {
  const device = async () => {
    const page = await browser.newPage({ viewport: { width: 740, height: 360 }, hasTouch: true });
    page.on("pageerror", (e) => errors.push(e.message));
    return page;
  };
  let page = await device();
  const button = (name) => page.getByRole("button", { name, exact: true });
  const draft = () => page.evaluate(() => window.profile.getState().appearanceDraft.explorer);
  const open = async () => {
    await page.waitForFunction(() => !!window.hud);
    await page.evaluate(() => window.hud.getState().setSheet("shop"));
    await button("Pilih Jaket Explorer").waitFor();
  };
  const save = async () => {
    await button("Simpan").click();
    await page.locator(".appearance-studio").waitFor({ state: "detached" });
  };
  const aether = page.waitForResponse("**/assets/characters/aether-valeriy-v1.glb");
  await page.goto(server.resolvedUrls.local[0]);
  await open();
  assert.ok((await aether).ok(), "new players see Aether in the shop");
  assert.deepEqual(await presets(page), { active: 1, slots: {} });
  await button("Aksesori").click();
  for (const item of ["Headphone", "Syal pendek", "Kacamata bulat"])
    assert(await button("Pilih " + item).isVisible(), "merged accessories include " + item);
  await button("Pilih Kacamata bulat").click();
  await expectEquipped(page);
  await button("Lepas").click();
  assert.equal((await draft()).eyewear, "none");
  await button("Pilih Kacamata bulat").click();
  // Simulate one failed profile update. Slots must follow server acknowledgement.
  await page.evaluate(() => {
    const { save } = window.profile.getState();
    window.profile.setState({
      save: async () => {
        window.profile.setState({ save });
        return "Simpan ditolak.";
      },
    });
  });
  await button("Simpan").click();
  await page.getByText("Simpan ditolak.", { exact: true }).waitFor();
  assert.deepEqual(await presets(page), { active: 1, slots: {} }, "failed save leaves slots empty");
  await save();
  const first = await presets(page);
  assert.equal(first.slots[1].explorer.eyewear, "round-glasses");
  await open();
  await button("Preset 2").tap();
  assert.equal((await draft()).eyewear, "round-glasses", "empty preset copies saved outfit");
  await button("Aksesori").click();
  await button("Pilih Sunglasses").click();
  await button("Pilih Syal pendek").click();
  assert.equal((await draft()).neck, "neck-scarf");
  await button("Preset 3").tap();
  assert.equal((await draft()).neck, "none", "a preview is never copied into an empty preset");
  assert.equal((await draft()).eyewear, "sunglasses");
  await button("Preset 1").tap();
  assert.equal((await draft()).eyewear, "round-glasses");
  await button("Preset 2").tap();
  assert.equal((await draft()).eyewear, "sunglasses", "switching slots keeps edits until cancel");
  assert.deepEqual(await presets(page), first, "switching alone does not save");
  await save();
  await page.reload();
  await open();
  const second = await presets(page);
  assert.equal(second.active, 2);
  assert.deepEqual(second.slots[1], first.slots[1]);
  assert.equal(second.slots[2].explorer.eyewear, "sunglasses");
  assert.equal(second.slots[3], undefined);
  assert.equal(await button("Preset 2").getAttribute("aria-pressed"), "true");
  await button("Preset 1").tap();
  assert.equal((await draft()).eyewear, "round-glasses");
  await button("Reset penampilan").click();
  await button("Iya").click();
  assert.equal((await draft()).eyewear, "sunglasses");
  assert.equal(await button("Preset 2").getAttribute("aria-pressed"), "true");
  await button("Preset 1").tap();
  await button("Tutup toko").click();
  assert.deepEqual(await presets(page), second, "cancel leaves saved slots unchanged");
  assert.equal(
    await page.evaluate(() => window.profile.getState().profile.avatar.explorer.eyewear),
    "sunglasses",
  );
  await open();
  await button("Preset 3").tap();
  await button("Aksesori").click();
  await button("Pilih Headphone").click();
  await save();
  const third = await presets(page);
  assert.equal(third.active, 3);
  assert.deepEqual(third.slots[1], first.slots[1]);
  assert.deepEqual(third.slots[2], second.slots[2]);
  assert.equal(third.slots[3].explorer.audio, "headphones");
  assert.equal(await page.evaluate(() => window.wardrobeFixture.calls), 0);

  // Simulate signing in on another device with only the mock server's account response.
  const account = await page.evaluate(() => sessionStorage.getItem("qa-profile"));
  await page.close();
  page = await device();
  await page.addInitScript((value) => sessionStorage.setItem("qa-profile", value), account);
  await page.goto(server.resolvedUrls.local[0]);
  await open();
  assert.equal(await button("Preset 3").getAttribute("aria-pressed"), "true");
  for (const slot of [3, 2, 1]) {
    await button("Preset " + slot).tap();
    assert.deepEqual(await draft(), third.slots[slot].explorer, "account slot " + slot);
  }
  await save();
  assert.deepEqual(await presets(page), { active: 1, slots: third.slots });
  assert.equal(await page.evaluate(() => window.wardrobeFixture.calls), 0);
  await page.close();
}

async function checkOutfitOffers(width, height, forest = false) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(24000);
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => !!window.hud);
  await page.evaluate(() => window.hud.getState().setSheet("shop"));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const draft = () => page.evaluate(() => window.profile.getState().appearanceDraft);
  const shot = async (name) => {
    await page.waitForTimeout(490);
    await page.screenshot({ path: `${output}/outfit-${name}-${width}x${height}.png` });
  };
  const pieces = page.locator(".outfit-piece");
  await button("Set outfit").click();
  const before = await draft();
  await button("Pilih Paket Gloomy Teenager").waitFor();
  await page.waitForTimeout(1250);
  await shot("grid");
  await button("Pilih Set Anak Hutan").click();
  assert.equal(await pieces.count(), 6);
  assert.equal(await page.locator(".outfit-piece-title").innerText(), "Mahkota Bunga Anak Hutan");
  assert.equal((await draft()).hair, "salon-forest");
  assert.equal((await draft()).expression, "face-forest");
  assert.equal((await draft()).explorer.neck, "forest-lily");
  assert.equal((await draft()).explorer.bottom, "forest-skirt");
  assert.equal((await draft()).explorer.top, "forest-dress");
  assert.equal((await draft()).explorer.footwear, "forest-shoes");
  assert.match(await page.locator(".outfit-discount s").innerText(), /89\.000/);
  const forestBuy = await button("Beli").boundingBox();
  assert(forestBuy.y + forestBuy.height <= height && forestBuy.height >= 44);
  await shot("forest");
  await button("Gaun Anak Hutan").click();
  assert.equal(await page.locator(".outfit-piece-title").innerText(), "Gaun Anak Hutan");
  await button("Koleksi").click();
  assert.deepEqual(await draft(), before);
  if (forest) {
    await button("Pilih Set Anak Hutan").click();
    await button("Beli").click();
    await button("Konfirmasi beli").click();
    await expectEquipped(page);
    assert.equal(await page.evaluate(() => window.wardrobeFixture.balance), 1250000 - 69000);
    assert.equal(await pieces.locator('[aria-label="Dimiliki"]').count(), 6);
    await button("Simpan").click();
    await page.waitForFunction(
      () => window.profile.getState().profile.avatar.hair === "salon-forest",
    );
    await page.reload();
    await button("Buka profil dan progression").click();
    const saved = await page.evaluate(() => window.profile.getState().profile.avatar);
    assert.equal(saved.expression, "face-forest");
    assert.equal(saved.explorer.headwear, "forest-crown");
    assert.equal(saved.explorer.colors.hair, "#ffc3cf");
    assert.equal(saved.explorer.footwear, "forest-shoes");
    await page.close();
    return;
  }
  await button("Pilih Paket Gloomy Teenager").click();
  assert.equal(await pieces.count(), 7);
  assert.equal((await draft()).hair, "salon-gloomy");
  assert.equal((await draft()).expression, "face-gloomy");
  await shot("gloomy");
  await button("Rona Malu").click();
  assert.equal(await page.locator(".outfit-piece-title").innerText(), "Rona Malu");
  await button("Koleksi").click();
  assert.deepEqual(await draft(), before);
  await button("Pilih Set Oasis Fantasi").click();
  assert.equal(await pieces.count(), 7);
  await shot("oasis");
  const buy = await button("Beli").boundingBox();
  assert(buy.y + buy.height <= height && buy.height >= 44, JSON.stringify(buy));
  await button("Oasis Fantasi · Rambut & Ekspresi").click();
  assert.equal(await pieces.count(), 2);
  assert.equal((await draft()).explorer.top, before.explorer.top);
  assert.equal((await draft()).expression, "face-oasis");
  await shot("look");
  await button("Oasis Fantasi · Busana").click();
  assert.equal(await pieces.count(), 5);
  assert.equal((await draft()).hair, before.hair);
  assert.equal((await draft()).expression, before.expression);
  assert.equal((await draft()).explorer.bottom, "oasis-skirt");
  await shot("dress");
  await button("Set Oasis Fantasi").click();
  assert.equal(await page.evaluate(() => window.wardrobeFixture.calls), 0);
  await button("Beli").click();
  await shot("confirmation");
  await button("Konfirmasi beli").click();
  await expectEquipped(page);
  assert.equal(await page.evaluate(() => window.wardrobeFixture.balance), 1250000 - 79000);
  await shot("owned");
  await button("Lepas").click();
  assert.deepEqual(await draft(), before);
  await button("Pilih Set Oasis Fantasi").click();
  await expectEquipped(page);
  await button("Simpan").click();
  await page.waitForFunction(() => window.profile.getState().profile.avatar.hair === "salon-oasis");
  await page.reload();
  await button("Buka profil dan progression").click();
  const saved = await page.evaluate(() => window.profile.getState().profile.avatar);
  assert.equal(saved.expression, "face-oasis");
  assert.equal(saved.explorer.headwear, "oasis-veil");
  assert.equal(saved.explorer.footwear, "oasis-sandals");
  await page.close();
}

async function checkSharedBodies() {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const choice = () => page.evaluate(() => localStorage.getItem("toko-cung-local-avatar"));
  const draft = () => page.evaluate(() => window.profile.getState().appearanceDraft.explorer);
  const shot = async (name) => {
    await page.waitForTimeout(380);
    await page.screenshot({ path: `${output}/body-${name}.png` });
  };
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => !!window.hud);
  await page.evaluate(() => window.hud.getState().setSheet("settings"));
  const options = page.getByRole("group", { name: "Pilih karakter" });
  for (const [name, value] of [
    ["Oguri Cap", "oguri"],
    ["Explorer", "bawaan"],
    ["Aether", "aether"],
  ]) {
    await options.getByRole("button", { name }).click();
    assert.equal(await choice(), value);
  }
  await shot("settings");
  await page.reload();
  const aether = page.waitForResponse("**/assets/characters/aether-valeriy-v1.glb");
  await button("Buka profil dan progression").click();
  await button("Penampilan").click();
  await button("Penampilan").click();
  assert.ok((await aether).ok());
  await page.waitForTimeout(750);
  await shot("aether");
  await button("Rambut").click();
  await button("Valeriy").click();
  await button("Perbesar gaya rambut").click();
  await shot("valeriy");
  await button("Lihat seluruh tubuh").click();
  await button("Tubuh").click();
  const oguri = page.waitForResponse("**/assets/characters/oguri-v2.glb");
  await button("Perempuan").click();
  assert.ok((await oguri).ok());
  await page.waitForTimeout(950);
  assert.equal((await draft()).gender, "female");
  await shot("oguri");
  await button("Anak-anak").click();
  for (const [label, build] of [
    ["Sedang", "regular"],
    ["Kurus", "slim"],
    ["Berotot", "muscular"],
    ["Gemuk", "heavy"],
  ]) {
    await button(label).click();
    assert.equal((await draft()).build, build);
    assert.equal((await draft()).age, "child");
    await shot("oguri-child-" + build);
  }
  assert.equal(await choice(), "aether", "Preview must not change the saved character");
  await button("Reset penampilan").click();
  await button("Iya").click();
  assert.equal((await draft()).gender, "male");
  assert.equal((await draft()).age, "adult");
  await button("Perempuan").click();
  await button("Anak-anak").click();
  await button("Gemuk").click();
  await button("Simpan").click();
  await page.waitForFunction(() => localStorage.getItem("toko-cung-local-avatar") === "oguri");
  await page.reload();
  await button("Buka profil dan progression").click();
  await button("Penampilan").click();
  await button("Penampilan").click();
  const stored = await draft();
  assert.deepEqual([stored.gender, stored.age, stored.build], ["female", "child", "heavy"]);
  await button("Pria").click();
  await button("Dewasa").click();
  await button("Berotot").click();
  await shot("aether-muscular");
  await button("Simpan").click();
  await page.waitForFunction(() => localStorage.getItem("toko-cung-local-avatar") === "aether");
  await page.close();
}
async function checkSalon(width, height, id = "salon-sun", model = null) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    (value) => localStorage.setItem("toko-cung-local-avatar", value),
    model ?? "bawaan",
  );
  const fitted = id === "salon-illuga" || id === "salon-aether-short";
  const prefix = fitted ? id.slice(6) + "-" + (model ?? "explorer") : "salon";
  await page.goto(server.resolvedUrls.local[0]);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const draft = () => page.evaluate(() => window.profile.getState().appearanceDraft);
  const shot = async (name) => {
    await page.waitForTimeout(320);
    await page.screenshot({ path: `${output}/${prefix}-${name}-${width}x${height}.png` });
  };
  const hair = catalog.filter((item) => item.slot === "hair");
  const style = hair.find((item) => item.id === id);
  if (width === 844) {
    await page.waitForFunction(() => !!window.hud);
    await page.evaluate(() => window.hud.getState().setSheet("shop"));
  } else {
    await button("Buka profil dan progression").click();
    await button("Penampilan").click();
    await button("Penampilan").click();
    await button("Anak-anak").click();
    await button("Toko").click();
  }
  await button("Gaya rambut").click();
  const before = await draft();
  const grid = page.locator(".wardrobe-grid");
  const filter = page.getByRole("combobox", { name: "Filter tier" });
  const cards = grid.locator("button");
  await cards.first().waitFor();
  assert.equal(await cards.count(), hair.length);
  assert.equal(
    await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length),
    4,
  );
  for (const tier of ["common", "uncommon", "rare", "epic"]) {
    await filter.selectOption(tier);
    assert.equal(await cards.count(), hair.filter((item) => item.tier === tier).length);
    assert.equal(await grid.locator(`button[data-tier="${tier}"]`).count(), await cards.count());
  }
  const select = async (id) => {
    const item = hair.find((row) => row.id === id);
    await button("Pilih " + item.label).click();
    await page
      .locator(".appearance-stage header")
      .getByText(item.description, { exact: true })
      .waitFor();
    const trial = await draft();
    assert.equal(trial.hair, id);
    assert.equal(trial.explorer.colors.hair, item.colors.hair);
    assert.equal(trial.explorer.headwear, "none");
    assert.equal(await page.locator(".appearance-stage header p").innerText(), item.description);
  };
  // The full HUD often exceeds the browser's resource timing buffer.
  const asset =
    id === "salon-aether-short"
      ? model === "aether"
        ? "aether-short-v1.glb"
        : model === "oguri"
          ? "oguri-aether-short-v1.glb"
          : "aether-short-hair-v1.webp"
      : model === "aether"
        ? "aether-illuga-v1.glb"
        : model === "oguri"
          ? "oguri-illuga-v2.glb"
          : "illuga-hair-v1.webp";
  const loaded = fitted ? page.waitForResponse("**/assets/characters/" + asset) : null;
  await select(style.id);
  const tile = grid.locator("[aria-pressed=true] img");
  await tile.evaluate((img) => img.decode());
  assert.equal(
    await tile.evaluate((img) => getComputedStyle(img).backgroundColor),
    "rgb(232, 154, 222)",
  );
  assert.equal(await tile.evaluate((img) => getComputedStyle(img).outlineStyle), "solid");
  if (loaded) {
    const response = await loaded;
    assert(response.ok(), response.url());
    await response.finished();
    await page.waitForTimeout(900);
  }
  await shot(fitted ? "full" : "sun");
  await button("Perbesar gaya rambut").click();
  if (fitted) await shot("close");
  await select("salon-scarlet");
  await shot("scarlet");
  await filter.selectOption("");
  const reverted = await draft();
  assert.equal(reverted.hair, before.hair);
  assert.equal(reverted.explorer.colors.hair, before.explorer.colors.hair);
  assert.equal(reverted.explorer.headwear, before.explorer.headwear);
  await select("salon-waterfall");
  await grid.evaluate((el) => el.scrollTo({ top: 0 }));
  await page.waitForTimeout(180);
  await shot("waterfall");
  await select("salon-spiral");
  await grid.evaluate((el) => {
    const selected = el.querySelector('[aria-pressed="true"]');
    el.scrollTop += selected.getBoundingClientRect().top - el.getBoundingClientRect().top - 8;
  });
  await shot("spiral");
  await select("salon-antenna");
  await shot("antenna");
  await button("Lihat seluruh tubuh").click();
  await select("salon-waterfall");
  await grid.evaluate((el) => el.scrollTo({ top: 0 }));
  await shot("catalog");
  await button("Sesuaikan").click();
  assert.equal((await draft()).hair, before.hair);
  assert.equal(await page.evaluate(() => window.wardrobeFixture.calls), 0);
  await button("Toko").click();
  await select(style.id);
  assert(await grid.evaluate((el) => el.scrollWidth === el.clientWidth));
  const buy = await page
    .locator(".appearance-stage")
    .getByRole("button", { name: "Beli" })
    .boundingBox();
  assert(buy.y + buy.height <= height && buy.height >= 44, JSON.stringify(buy));
  await button("Beli").click();
  assert.equal(
    await page.locator(".appearance-purchase-modal .appearance-hair-tier").innerText(),
    "Epik",
  );
  await shot("confirm");
  await button("Konfirmasi beli").click();
  await expectEquipped(page);
  assert.equal(await page.evaluate(() => window.wardrobeFixture.balance), 1250000 - style.price);
  await button("Lemari").click();
  assert.equal(await cards.count(), 1);
  assert.equal((await draft()).hair, style.id);
  await button("Penampilan").click();
  await button("Rambut").click();
  if (model === "aether") {
    await button("Valeriy").click();
    assert.equal((await draft()).hair, "short");
    assert.equal(await button("Pendek").count(), 0);
  } else {
    assert.equal(await button("Valeriy").count(), 0);
    assert.equal(await button("Pendek").count(), 1);
  }
  await button("Kuncir").click();
  await button(style.label).click();
  assert.equal((await draft()).hair, style.id);
  if (fitted) await button("Perbesar gaya rambut").click();
  await shot("owned");
  await button("Warna").click();
  if (fitted) {
    await button("Warna rambut Biru malam").click();
    await shot("dye");
    await button("Warna rambut " + style.colors.hair).click();
    assert.equal((await draft()).explorer.colors.hair, style.colors.hair);
  }
  await button("Warna rambut Biru malam").click();
  await button("Toko").click();
  await button("Pilih " + style.label).click();
  assert.equal((await draft()).explorer.colors.hair, "#21233f", "keep custom tint on re-selection");
  await select("salon-ivy");
  await button("Sesuaikan").click();
  await button("Simpan").click();
  await page.waitForFunction(
    (id) => window.profile.getState().profile.avatar.hair === id,
    style.id,
  );
  await page.reload();
  await button("Buka profil dan progression").click();
  const saved = await page.evaluate(() => window.profile.getState().profile.avatar);
  assert.equal(saved.hair, style.id);
  assert.equal(saved.explorer.colors.hair, "#21233f");
  assert.equal(saved.explorer.headwear, "none");
  await page.close();
}
try {
  await checkPresets();
  await checkSharedBodies();
  await checkOutfitOffers(740, 360, true);
  await checkOutfitOffers(667, 375);
  await checkOutfitOffers(844, 390);
  await checkOutfitOffers(1024, 768);
  for (const model of ["aether", "oguri", null])
    await checkSalon(844, 390, "salon-aether-short", model);
  await checkSalon(844, 390, "salon-illuga", "aether");
  await checkSalon(844, 390, "salon-illuga", "oguri");
  await checkSalon(844, 390, "salon-illuga");
  await checkSalon(844, 390);
  await checkSalon(1024, 768);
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
    await page.goto(server.resolvedUrls.local[0]);
    const open = async () => {
      await page.getByRole("button", { name: "Buka profil dan progression" }).click();
      await page.getByRole("button", { name: "Penampilan", exact: true }).click();
      await page.getByRole("button", { name: "Toko", exact: true }).click();
    };
    await open();
    const topTabs = page.getByRole("navigation", { name: "Kustomisasi", exact: true });
    const buy = page.getByRole("button", { name: "Beli", exact: true });
    const save = page
      .locator(".appearance-stage-bottom")
      .getByRole("button", { name: "Simpan", exact: true });
    assert.equal(await buy.count(), 0, "buy requires an item selection");
    assert(await save.isEnabled(), "the shop opens with the Save action");
    await checkNavigation(page);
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
    const glow = page.getByLabel("Warna jejak bebas");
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
    const starter = page.getByRole("button", { name: "Pilih Jaket Explorer", exact: true });
    await starter.click();
    assert(await starter.locator(".wardrobe-mark").isVisible());
    assert.equal(await buy.count(), 0, "owned starter items cannot be purchased");
    assert(await save.isEnabled());
    const tshirt = page.getByRole("button", { name: "Pilih Kaus Cung", exact: true });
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
    assert.equal(await save.count(), 0, "unowned previews cannot be saved");
    assert.equal(await buy.locator(".appearance-buy-money").count(), 1);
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
    await tshirt.locator(".wardrobe-mark").waitFor();
    await expectEquipped(page);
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
    await page.getByRole("button", { name: "Topi & hiasan", exact: true }).click();
    assert(await page.getByRole("button", { name: "Pilih Pita rambut", exact: true }).isVisible());
    await page.getByRole("button", { name: "Pilih Bando kucing", exact: true }).click();
    await buy.click();
    await page.evaluate(() => {
      window.wardrobeFixture.loseResponse = true;
    });
    await page.getByRole("button", { name: "Konfirmasi beli", exact: true }).click();
    await page.getByRole("alert").waitFor();
    await page.getByRole("button", { name: "Konfirmasi beli", exact: true }).click();
    await expectEquipped(page);
    assert.equal(await page.evaluate(() => window.wardrobeFixture.balance), 1110000);
    assert.equal(
      await topTabs.getByRole("button", { name: "Toko" }).getAttribute("aria-pressed"),
      "true",
    );
    await save.click();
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
    const first = await presets(page);
    assert.equal(first.active, 1);
    const { explorer, hair, expression } = persisted;
    assert.deepEqual(first.slots, { 1: { explorer, hair, expression } });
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
    await page.getByRole("button", { name: "Pilih Hoodie", exact: true }).click();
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
    const action = await buy.boundingBox();
    assert(action.y + action.height <= height && action.height >= 44, "purchase action accessible");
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
    await page.getByRole("button", { name: "Pilih Sayap Serafim", exact: true }).click();
    await page.waitForTimeout(350);
    const wing = await page.evaluate(() => window.profile.getState().appearanceDraft.explorer);
    assert.equal(wing.back, "seraph");
    assert.equal(wing.colors.backpack, "#fbfcff");
    await page.screenshot({ path: `${output}/wings-${width}x${height}.png` });
    await page.getByRole("button", { name: "Jejak", exact: true }).click();
    await page.getByRole("button", { name: "Pilih Hujan Kelopak", exact: true }).click();
    await page.waitForTimeout(350);
    const trail = await page.evaluate(() => window.profile.getState().appearanceDraft.explorer);
    assert.equal(trail.aura, "sakura-rain");
    assert.notEqual(trail.back, "seraph");
    await page.screenshot({ path: `${output}/trail-${width}x${height}.png` });
    await page.getByRole("button", { name: "Set outfit", exact: true }).click();
    await page.getByRole("button", { name: "Pilih Set Festival Sakura", exact: true }).click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${output}/festival-${width}x${height}.png` });
    const preview = await page.evaluate(() => window.profile.getState().appearanceDraft.explorer);
    assert.equal(preview.aura, "none");
    assert.equal(preview.back, "monarch");
    await page.getByRole("button", { name: "Pilih Set Streetwear", exact: true }).click();
    await buy.click();
    await page.getByRole("button", { name: "Konfirmasi beli", exact: true }).click();
    await expectEquipped(page);
    assert.equal(
      await page.evaluate(() => window.profile.getState().appearanceDraft.explorer.top),
      "hoodie",
    );
    await page.getByRole("button", { name: "Jejak", exact: true }).click();
    await page.getByRole("button", { name: "Pilih Hujan Kelopak", exact: true }).click();
    await buy.click();
    await page.getByRole("button", { name: "Konfirmasi beli", exact: true }).click();
    await expectEquipped(page);
    await page.getByRole("button", { name: "Set outfit", exact: true }).click();
    await page.getByRole("button", { name: "Pilih Set Streetwear", exact: true }).click();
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
    await page.getByRole("button", { name: "Topi & hiasan", exact: true }).click();
    await page.getByRole("button", { name: "Pilih Mahkota mini", exact: true }).click();
    assert(await buy.isDisabled(), "insufficient balance disables the shop purchase button");
    assert.equal(
      await page.locator("#appearance-stage-hint").innerText(),
      `${walletName} kurang Rp150.000.`,
    );
    await page.close();
  }
  const offline = await browser.newPage({ viewport: { width: 740, height: 360 }, hasTouch: true });
  await offline.addInitScript(() => {
    window.failCatalog = true;
  });
  await offline.goto(server.resolvedUrls.local[0]);
  await offline.getByRole("button", { name: "Buka profil dan progression" }).click();
  await offline.getByRole("button", { name: "Penampilan", exact: true }).click();
  await offline.getByRole("button", { name: "Toko", exact: true }).click();
  await offline.getByRole("button", { name: "Pilih Kaus Cung", exact: true }).click();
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
  await offline.getByRole("button", { name: "Pilih Cargo", exact: true }).click();
  assert(await offline.getByRole("button", { name: "Beli", exact: true }).isEnabled());
  await offline.getByRole("button", { name: "Sesuaikan", exact: true }).click();
  assert(await offline.getByRole("button", { name: "Simpan", exact: true }).isEnabled());
  await offline.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS all three account presets on two devices, grouped categories, direct selection and save, hair tier filters, preview, buy, equip, dye, and save; garments, accessories, retry, set restore and cancel/reset across five landscape sizes. Browser transport mocked.",
  );
} finally {
  await browser.close();
  await server.close();
}
