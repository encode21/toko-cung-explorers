// Isolated real HUD components, mocked transport; no live account required.
import { canWear } from "../src/identity/garment-variants.ts";
import { modelGender } from "../tests/fixtures/collections/queue.mjs";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { maleHairUrl } from "../src/game/avatar/male-hair.ts";
import {
  fittedCuts,
  isFittedCut,
  isPlayerItemFor,
  maleCuts,
} from "../src/identity/player-wardrobe.ts";
import catalog from "../src/identity/wardrobe-catalog.json" with { type: "json" };
// Keep the original command as an alias. A full avatar screenshot
// would put the player's face and costume back on product cards.
if (process.argv.includes("--thumbs")) {
  await import("./render-collections.mjs");
  process.exit(0);
}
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
async function checkPreviewLayout(page) {
  const { width, height } = page.viewportSize();
  assert.equal(
    await page.locator(".appearance-studio :is(.studio-stars, .lucide-star)").count(),
    0,
  );
  assert.equal(await page.locator('.appearance-stage [aria-label="Reset kamera"]').count(), 0);
  const canvas = await page.locator(".appearance-model canvas").boundingBox();
  assert(canvas && canvas.width > 0 && canvas.height > 0, "3D preview is visible");
  assert(canvas.x + canvas.width / 2 < width / 2, "character stays on the left");
  const actions = page.locator(".appearance-detail .appearance-stage-bottom").getByRole("button");
  assert((await actions.count()) > 0, "the detail area contains an action");
  for (const action of await actions.all()) {
    const box = await action.boundingBox();
    assert(
      box &&
        box.x >= canvas.x + canvas.width - 1 &&
        box.x + box.width <= width + 1 &&
        box.y >= 0 &&
        box.y + box.height <= height + 1 &&
        box.height >= 44,
      "actions stay reachable to the right of the model " +
        JSON.stringify({ canvas, box, width, height }),
    );
  }
}

async function checkSetTiers(cards) {
  const tiers = await cards.evaluateAll((buttons) =>
    buttons.map((button) => {
      const art = button.querySelector(".appearance-item-art");
      const rect = art.getBoundingClientRect();
      const grid = button.closest(".wardrobe-grid").getBoundingClientRect();
      return {
        tier: button.dataset.tier,
        gradient: getComputedStyle(art).backgroundImage,
        visible:
          rect.width > 0 &&
          rect.height > 0 &&
          rect.left >= grid.left - 1 &&
          rect.right <= grid.right + 1 &&
          rect.top >= grid.top - 1 &&
          rect.bottom <= grid.bottom + 1,
      };
    }),
  );
  assert.deepEqual(tiers.map((t) => t.tier).sort(), ["epic", "epic", "epic", "epic", "rare"]);
  assert(
    tiers.slice(0, 3).every((t) => t.visible),
    "the first row fits the catalog",
  );
  for (const tier of tiers) assert.match(tier.gradient, /gradient\(/);
  assert.equal(
    new Set(tiers.map(({ gradient }) => gradient)).size,
    2,
    "each tier has one gradient",
  );
}

async function expectEquipped(page) {
  const stage = page.locator(".appearance-detail .appearance-stage-bottom");
  await stage.getByRole("button", { name: "Lepas", exact: true }).waitFor();
  assert(await stage.getByRole("button", { name: "Simpan", exact: true }).isEnabled());
  assert.equal(await page.getByRole("button", { name: /^(Coba|Pakai|Beli)\b/ }).count(), 0);
  await checkPreviewLayout(page);
}

async function checkCategoryIcons(tabs, count) {
  const icons = await tabs.evaluateAll((nodes) =>
    nodes.map((node) => node.querySelector("svg").innerHTML),
  );
  assert.equal(icons.length, count);
  assert.equal(new Set(icons).size, icons.length, "category icons must all differ");
  const palette = await tabs.evaluateAll((nodes) =>
    nodes.flatMap((node) =>
      Array.from(node.querySelectorAll("svg *")).flatMap((shape) => {
        const { fill, stroke } = getComputedStyle(shape);
        return [fill, stroke].filter((color) => color !== "none");
      }),
    ),
  );
  assert.equal(new Set(palette).size, 1, "all category icons share a single color");
  return palette[0];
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
  assert.equal(await page.locator(".wardrobe-scroll .appearance-stage-bottom").count(), 0);
  const tabs = page.locator(".wardrobe-category");
  const iconColor = await checkCategoryIcons(tabs, 12);
  const visible = await tabs
    .first()
    .evaluate((tab) => tab.parentElement.clientWidth / tab.getBoundingClientRect().width);
  assert(Math.abs(visible - Math.round(visible)) < 0.01, "the strip shows whole category icons");
  const next = page.getByRole("button", { name: "Kategori berikutnya" });
  const previous = page.getByRole("button", { name: "Kategori sebelumnya" });
  const strip = page.locator(".wardrobe-category-strip");
  const overflow = await strip.evaluate((row) => row.scrollWidth > row.clientWidth + 1);
  assert.equal(await previous.isVisible(), false);
  assert.equal(await next.isVisible(), overflow);
  if (!overflow) return iconColor;
  const pages = Math.ceil((await tabs.count()) / Math.round(visible));
  for (let i = 1; i < pages; i++) {
    assert.equal(await previous.isVisible(), false, "return arrow only appears at the end");
    await next.click();
    await page.waitForFunction((i) => {
      const row = document.querySelector(".wardrobe-category-strip");
      return row.scrollLeft >= Math.min(i * row.clientWidth, row.scrollWidth - row.clientWidth) - 2;
    }, i);
  }
  await previous.waitFor();
  assert.equal(await next.isVisible(), false);
  await previous.click();
  await page.waitForFunction(
    () => document.querySelector(".wardrobe-category-strip").scrollLeft <= 1,
  );
  assert(await next.isVisible());
  return iconColor;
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
    await page.addInitScript(() => {
      window.wardrobeFixture = {
        balance: 1250000,
        owned: ["small-wings", "seraph", "orbit"],
        calls: 0,
        receipts: {},
      };
    });
    return page;
  };
  let page = await device();
  const button = (name) => page.getByRole("button", { name, exact: true });
  const draft = () => page.evaluate(() => window.profile.getState().appearanceDraft.explorer);
  const open = async () => {
    await page.waitForFunction(() => !!window.hud);
    await page.evaluate(() => window.hud.getState().setSheet("shop"));
    await button("Pilih Illuga").waitFor();
  };
  const save = async () => {
    await button("Simpan").click();
    await page.locator(".appearance-studio").waitFor({ state: "detached" });
  };
  const aether = page.waitForResponse("**/assets/characters/aether-valeriy-v1.glb");
  await page.goto(server.resolvedUrls.local[0]);
  await open();
  assert.ok((await aether).ok(), "new players see the default male model in the shop");
  assert.deepEqual(await presets(page), { active: 1, slots: {} });
  await button("Sayap").click();
  await button("Pilih Sayap Merpati Mawar").click();
  await expectEquipped(page);
  await button("Lepas").click();
  assert.equal((await draft()).back, "none");
  await button("Pilih Sayap Merpati Mawar").click();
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
  assert.equal(first.slots[1].explorer.back, "small-wings");
  await open();
  await button("Preset 2").tap();
  assert.equal((await draft()).back, "small-wings", "empty preset copies saved outfit");
  await button("Sayap").click();
  await button("Pilih Sayap Serafim").click();
  await button("Set outfit").click();
  await button("Pilih Paket Gloomy Teenager").click();
  assert.equal((await draft()).top, "gloomy-hoodie");
  await button("Preset 3").tap();
  assert.equal(
    (await draft()).top,
    "explorer-jacket",
    "a preview is never copied into an empty preset",
  );
  assert.equal((await draft()).back, "seraph");
  await button("Preset 1").tap();
  assert.equal((await draft()).back, "small-wings");
  await button("Preset 2").tap();
  assert.equal((await draft()).back, "seraph", "switching slots keeps edits until cancel");
  assert.deepEqual(await presets(page), first, "switching alone does not save");
  await save();
  await page.reload();
  await open();
  const second = await presets(page);
  assert.equal(second.active, 2);
  assert.deepEqual(second.slots[1], first.slots[1]);
  assert.equal(second.slots[2].explorer.back, "seraph");
  assert.equal(second.slots[3], undefined);
  assert.equal(await button("Preset 2").getAttribute("aria-pressed"), "true");
  await button("Preset 1").tap();
  assert.equal((await draft()).back, "small-wings");
  await button("Reset penampilan").click();
  await button("Iya").click();
  assert.equal((await draft()).back, "seraph");
  assert.equal(await button("Preset 2").getAttribute("aria-pressed"), "true");
  await button("Preset 1").tap();
  await button("Tutup toko").click();
  assert.deepEqual(await presets(page), second, "cancel leaves saved slots unchanged");
  assert.equal(
    await page.evaluate(() => window.profile.getState().profile.avatar.explorer.back),
    "seraph",
  );
  await open();
  await button("Preset 3").tap();
  await button("Jejak").click();
  await button("Pilih Orbit").click();
  await save();
  const third = await presets(page);
  assert.equal(third.active, 3);
  assert.deepEqual(third.slots[1], first.slots[1]);
  assert.deepEqual(third.slots[2], second.slots[2]);
  assert.equal(third.slots[3].explorer.aura, "orbit");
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

async function checkCatalog(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: width <= 1024 });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.text().includes("Shader Error")) errors.push(m.text());
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const draft = () => page.evaluate(() => window.profile.getState().appearanceDraft);
  const shot = async (name) => {
    await page.waitForTimeout(560);
    await checkPreviewLayout(page);
    await page.screenshot({ path: output + "/" + name + "-" + width + ".png" });
  };
  const model = page.waitForResponse("**/assets/characters/aether-valeriy-v1.glb", {
    timeout: 90000,
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => !!window.hud);
  await page.evaluate(() => {
    const { profile } = window.profile.getState();
    profile.avatar.hair = "ponytail";
    profile.avatar.explorer = {
      gender: "male",
      headwear: "baseball-cap",
      back: "urban-pack",
      top: "hoodie",
      bottom: "cargo",
      footwear: "sneakers",
      build: "regular",
      age: "adult",
      aura: "none",
      colors: { skin: "#eac09a" },
    };
    window.wardrobeFixture = {
      balance: 1250000,
      receipts: {},
      calls: 0,
      owned: ["baseball-cap", "urban-pack", "salon-ivy", "hoodie", "sneakers", "cargo"],
    };
    window.hud.getState().setSheet("shop");
  });
  await button("Pilih Illuga").waitFor();
  const response = await model;
  assert(response.ok(), response.url());
  await response.finished();
  await page.locator(".appearance-model canvas").waitFor();
  const shopIconColor = await checkNavigation(page);
  await shot("all");
  const cards = page.locator(".wardrobe-card");
  assert.equal(await cards.count(), 37 + maleCuts.length);
  const boxes = await cards.evaluateAll((nodes) =>
    nodes.map((card) => {
      const bounds = card.getBoundingClientRect();
      const strip = card.querySelector(".studio-item-label").getBoundingClientRect();
      return { x: bounds.x, top: bounds.top, bottom: bounds.bottom, price: strip.bottom };
    }),
  );
  for (let i = 0; i < boxes.length; i++) {
    const { x, top, bottom, price } = boxes[i];
    assert(price <= bottom + 1, "price stays inside card");
    const above = boxes.slice(0, i).findLast((box) => box.x === x);
    if (above)
      assert(above.bottom < top, "item rows must not overlap " + JSON.stringify({ above, top }));
  }
  assert.equal((await draft()).hair, "short");
  assert.equal((await draft()).explorer.back, "none");
  assert.equal((await draft()).explorer.headwear, "none");
  assert.equal((await draft()).explorer.top, "explorer-jacket");
  await click("Set outfit");
  assert.equal(await cards.count(), 4);
  assert.ok(canWear("set-arsa", (await draft()).explorer.gender));
  await click("Pilih Set Arsa");
  const suit = (await draft()).explorer;
  assert.equal(suit.top, "arsa-top");
  assert.equal(suit.bottom, "arsa-bottom");
  assert.equal(suit.footwear, "arsa-footwear");
  assert.equal(await button("Simpan").count(), 0);
  await shot("arsa");
  for (const category of ["Atasan", "Bawahan", "Alas kaki"]) {
    await click(category);
    assert.equal(await cards.count(), 3, category);
    await shot(category);
  }
  await click("Sayap");
  await shot("wings");
  await click("Aksesori");
  assert.deepEqual(
    (await cards.evaluateAll((list) => list.map((c) => c.getAttribute("aria-label")))).sort(),
    ["Pilih Kacamata Awan", "Pilih Kalung Cincin Lensa", "Pilih Syal Awan"],
  );
  await button("Pilih Kalung Cincin Lensa")
    .locator("img")
    .evaluate((img) => img.decode());
  await click("Pilih Kalung Cincin Lensa");
  assert.equal((await draft()).explorer.neck, "lensa-necklace");
  await click("Pilih Syal Awan");
  assert.equal((await draft()).explorer.neck, "awan-scarf");
  await shot("accessories");
  await page.locator(".wardrobe-category").filter({ hasText: /^Tas$/ }).click();
  assert.equal(await cards.count(), 2);
  assert.equal((await draft()).explorer.neck, "none", "unowned preview is cleared");
  await button("Pilih Tas Bahu Lensa")
    .locator("img")
    .evaluate((img) => img.decode());
  await click("Pilih Tas Bahu Lensa");
  assert.equal((await draft()).explorer.bag, "lensa-bag");
  await click("Pilih Tas Selempang Awan");
  assert.equal((await draft()).explorer.bag, "awan-bag");
  await shot("bag");
  for (const category of ["Topi & hiasan", "Ekspresi"]) {
    await click(category);
    assert.equal(await cards.count(), 0, category);
    assert.ok(await page.locator(".wardrobe-empty").isVisible());
  }
  await shot("empty");
  await click("Penampilan");
  const lookTabs = page.locator(".explorer-look-tabs button");
  assert.equal(await checkCategoryIcons(lookTabs, 3), shopIconColor);
  await shot("body");
  await click("Warna");
  assert.equal(await page.locator(".wardrobe-colors fieldset").count(), 1);
  const colors = page.locator(".wardrobe-colors button");
  assert.equal(await colors.count(), 8);
  const swatches = await colors.evaluateAll((nodes) =>
    nodes.map((n) => n.getBoundingClientRect().toJSON()),
  );
  assert(swatches.every((s) => s.width >= 44 && Math.abs(s.width - s.height) < 1));
  assert.equal(new Set(swatches.map((s) => s.y)).size, 2, "skin colors in two full rows");
  const before = await draft();
  await click("Warna kulit #603b2b");
  assert.deepEqual(await draft(), {
    ...before,
    skin: "#603b2b",
    explorer: { ...before.explorer, colors: { ...before.explorer.colors, skin: "#603b2b" } },
  });
  await shot("skin-aether");
  await click("Tubuh");
  await click("Wanita");
  await click("Warna");
  await shot("skin-oguri");
  await click("Warna kulit #b97f57");
  await click("Toko");
  await click("Set outfit");
  assert.deepEqual(
    (await cards.evaluateAll((list) => list.map((c) => c.getAttribute("aria-label")))).sort(),
    [
      "Pilih Paket Gloomy Teenager",
      "Pilih Set Oasis Fantasi",
      "Pilih Set Anak Hutan",
      "Pilih Set Midnight Comet",
      "Pilih Set Bromo Sunrise",
    ].sort(),
  );
  await shot("catalog");
  await checkSetTiers(cards);
  for (const name of ["Set Anak Hutan", "Paket Gloomy Teenager", "Set Oasis Fantasi"]) {
    await click("Pilih " + name);
    const next = await draft();
    assert.equal(next.hair, "short");
    assert.equal(next.explorer.colors.skin, "#b97f57");
    assert.equal(next.explorer.headwear, "none");
    assert.equal(await page.locator(".game-avatar-preview").getAttribute("data-model"), "oguri");
    assert.equal(await button("Simpan").count(), 0);
    await shot(next.explorer.top);
  }
  await click("Beli");
  const order = page.getByRole("dialog", { name: "Konfirmasi Pembelian" });
  await order.waitFor();
  assert(await order.locator('.purchase-pay data[value="79000"]').isVisible());
  assert(await order.locator('img[src$="/set-oasis.png"]').isVisible());
  assert.match(await order.innerText(), /Set Oasis Fantasi/);
  assert.match(await order.innerText(), /Sisa Rp1\.171\.000/);
  const payment = await order.locator(".purchase-pay").boundingBox();
  assert(payment.height >= 44 && payment.y + payment.height <= height, "payment button fits");
  await page.screenshot({ path: output + "/order-" + width + ".png" });
  await order.getByRole("button", { name: "Tutup Konfirmasi Pembelian" }).click();
  assert.equal(await page.evaluate(() => window.wardrobeFixture.calls), 0);
  await click("Beli");
  await page.evaluate(() => {
    window.wardrobeFixture.loseResponse = true;
  });
  await click("Konfirmasi beli");
  await page.locator(".appearance-purchase-modal [role=alert]").waitFor();
  await click("Konfirmasi beli");
  await expectEquipped(page);
  assert.equal(await page.evaluate(() => window.wardrobeFixture.balance), 1250000 - 79000);
  await click("Sayap");
  assert.equal(await cards.count(), 8);
  await click("Pilih Sayap Serafim");
  await shot("wings");
  await click("Beli");
  await click("Konfirmasi beli");
  await expectEquipped(page);
  await click("Lemari");
  assert.equal(await cards.count(), 1);
  await click("Set outfit");
  assert.equal(await cards.count(), 1);
  await click("Pilih Set Oasis Fantasi");
  await click("Lepas");
  assert.equal((await draft()).explorer.back, "seraph");
  assert.equal((await draft()).explorer.top, "explorer-jacket");
  await click("Pilih Set Oasis Fantasi");
  await click("Simpan");
  await page.locator(".appearance-studio").waitFor({ state: "detached" });
  await page.reload();
  await page.waitForFunction(() => !!window.hud);
  const saved = await page.evaluate(() => window.profile.getState().profile.avatar);
  assert.equal(saved.explorer.top, "oasis-bodice");
  assert.equal(saved.explorer.back, "seraph");
  assert.equal(saved.skin, "#b97f57");
  assert.equal(saved.explorer.colors.skin, saved.skin);
  await page.close();
}

// Buy all collection SKUs once, then wear the alternate cuts from the same inventory.
// Extra render pass for art QA: node scripts/check-wardrobe-browser.mjs --collections
async function checkCollections() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.text().includes("Shader Error")) errors.push(m.text());
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const draft = () => page.evaluate(() => window.profile.getState().appearanceDraft);
  const open = async () => {
    await page.waitForFunction(() => !!window.hud);
    await page.evaluate(() => window.hud.getState().setSheet("shop"));
    await page.locator(".appearance-stage-save:enabled").waitFor();
    await page.locator(".appearance-model canvas").waitFor();
  };
  const turn = async (angle) => {
    const box = await page.locator(".appearance-model canvas").boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + (angle * box.height) / (Math.PI * 2), y, { steps: 8 });
    await page.mouse.up();
    // Wait for the actual damped orbit, including on machines with software WebGL.
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          let n = 80;
          const step = () => (--n > 0 ? requestAnimationFrame(step) : resolve());
          requestAnimationFrame(step);
        }),
    );
  };
  const slots = {
    top: "Atasan",
    bottom: "Bawahan",
    footwear: "Alas kaki",
    eyewear: "Aksesori",
    neck: "Aksesori",
    hair: "Gaya rambut",
    bag: "Tas",
    set: "Set outfit",
  };
  const codes = ["basic-casual", "toko-cung-starter", "senja", "awan", "lensa", "mampang-65"];
  const sets = ["midnight-comet", "bromo-sunrise", "arsa"];
  const pieces = (top, bottom = top, shoes = top) => ({
    top: top + "-top",
    bottom: bottom + "-bottom",
    footwear: shoes + "-footwear",
  });
  const assertPieces = async (expected) => {
    const { explorer, hair } = await draft();
    assert.equal(hair, "short");
    assert.equal(explorer.headwear, "none");
    for (const [slot, id] of Object.entries(expected)) assert.equal(explorer[slot], id, slot);
  };
  const purchased = new Set();
  let balance = 1250000;
  let model = "aether";
  const pick = async (id) => {
    const item = catalog.find((row) => row.id === id);
    assert(item, id);
    if (["top", "bottom", "footwear", "set"].includes(item.slot))
      assert.ok(canWear(id, modelGender(model)), id);
    await page
      .locator(".wardrobe-categories")
      .getByRole("button", { name: slots[item.slot], exact: true })
      .click();
    const card = button("Pilih " + item.label);
    await card.click();
    const img = card.locator("img");
    const suffix = ["top", "bottom", "footwear", "set"].includes(item.slot) ? "-" + model : "";
    const path = `/assets/wardrobe/${id}${suffix}.png`;
    assert.equal(await img.getAttribute("src"), path);
    await img.evaluate((el) => el.decode());
    if (!purchased.has(id)) {
      await click("Beli");
      const dialog = page.getByRole("dialog", { name: "Konfirmasi Pembelian" });
      await dialog.waitFor();
      assert.equal(await dialog.locator("img").getAttribute("src"), path);
      assert.equal(await dialog.locator("data").getAttribute("value"), String(item.price));
      if (item.slot === "set" || id === "mampang-65-top")
        await page.screenshot({ path: `${output}/order-${id}.png` });
      await click("Konfirmasi beli");
      purchased.add(id);
      balance -= item.price;
    }
    await expectEquipped(page);
    assert.equal(await page.evaluate(() => window.wardrobeFixture.balance), balance);
  };
  await page.goto(server.resolvedUrls.local[0]);
  await open();
  await turn(Math.atan(1 / 2.9));
  const accessories = { eyewear: "awan-eyewear", neck: "awan-scarf", bag: "awan-bag" };
  for (const id of Object.values(accessories)) await pick(id);
  await assertPieces({ ...accessories, top: "explorer-jacket" });
  await click("Lepas");
  await assertPieces({ ...accessories, bag: "none" });
  await pick(accessories.bag);
  await pick(accessories.neck);
  await click("Lepas");
  await assertPieces({ ...accessories, neck: "none" });
  await pick(accessories.neck);
  for (const [slot, id] of [
    ["bag", "lensa-bag"],
    ["neck", "lensa-necklace"],
  ]) {
    await pick(id);
    accessories[slot] = id;
    await assertPieces(accessories);
  }
  const mixed = pieces("toko-cung-starter", "basic-casual", "mampang-65");
  for (model of ["aether", "oguri"]) {
    if (model === "oguri") {
      await click("Penampilan");
      await click("Wanita");
      // Senja, Awan and Lensa garments first become available here, so they are not yet owned.
      await click("Toko");
      await assertPieces(mixed);
    }
    await page.locator(`.game-avatar-preview[data-model="${model}"]`).waitFor();
    for (const view of ["front", "back"]) {
      if (view === "back") await click("Lemari");
      if (view === "back" || model === "oguri") await turn(Math.PI);
      const shot = async (name) => {
        await page.waitForTimeout(700);
        await checkPreviewLayout(page);
        await page.screenshot({ path: `${output}/${model}-${name}-${view}.png` });
      };
      for (const code of codes.filter((c) =>
        ["top", "bottom", "footwear"].every((slot) => canWear(c + "-" + slot, modelGender(model))),
      )) {
        const look = pieces(code);
        await pick(look.footwear);
        await pick(look.bottom);
        await pick(look.top);
        await assertPieces(look);
        await shot(code);
        if (code === "lensa") {
          await pick("salon-lensa");
          assert.equal((await draft()).hair, "salon-lensa");
          await shot("lensa-full");
          await click("Lepas");
          await assertPieces({ ...look, ...accessories });
        }
      }
      for (const code of sets.filter((c) => canWear("set-" + c, modelGender(model)))) {
        await pick("set-" + code);
        await assertPieces(pieces(code));
        await shot(code);
        await click("Lepas");
        await assertPieces(pieces("mampang-65"));
      }
      await pick("set-midnight-comet");
      await pick(mixed.top);
      await assertPieces({ top: mixed.top, bottom: "jeans", footwear: "boots" });
      await pick(mixed.bottom);
      await pick(mixed.footwear);
      await assertPieces(mixed);
      await click("Semua");
      await shot("mixed");
      await pick(mixed.bottom);
      await click("Lepas");
      await assertPieces({ ...mixed, bottom: "jeans" });
      await pick(mixed.bottom);
      await assertPieces(mixed);
      assert.equal(
        await page.evaluate(() => window.wardrobeFixture.calls),
        model === "oguri" ? 27 : 17,
      );
      await assertPieces(accessories);
    }
  }
  assert.deepEqual(
    (await page.evaluate(() => window.wardrobeFixture.owned)).sort(),
    [...purchased].sort(),
    "sets grant one SKU",
  );
  await click("Preset 2");
  await click("Simpan");
  await page.locator(".appearance-studio").waitFor({ state: "detached" });
  await page.reload();
  await open();
  await assertPieces({ ...mixed, ...accessories });
  assert.equal((await presets(page)).active, 2);
  await click("Lemari");
  await click("Semua");
  // The male suit stays owned after switching to the female rig.
  assert.ok(purchased.has("set-arsa"));
  assert.equal(await button("Pilih Set Arsa").count(), 0);
  assert.equal(await page.locator(".wardrobe-card").count(), 26);
  assert.equal(await page.locator('.wardrobe-card[data-worn="true"]').count(), 6);
  for (const [slot, id] of Object.entries(accessories)) {
    await pick(id);
    await click("Lepas");
    accessories[slot] = "none";
    await assertPieces({ ...mixed, ...accessories });
  }
  // Equipping the saved purchase on its own rig must not bill it again.
  await click("Penampilan");
  await click("Pria");
  model = "aether";
  await page.locator('.game-avatar-preview[data-model="aether"]').waitFor();
  await click("Lemari");
  await pick("set-arsa");
  await assertPieces({ ...pieces("arsa"), ...accessories, gender: "male" });
  await click("Simpan");
  await page.locator(".appearance-studio").waitFor({ state: "detached" });
  await page.reload();
  await open();
  await assertPieces({ ...pieces("arsa"), ...accessories, gender: "male" });
  assert.equal(await page.evaluate(() => window.wardrobeFixture.calls), purchased.size);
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
    ["Wanita", "oguri"],
    ["Pria", "aether"],
  ]) {
    await options.getByRole("button", { name }).click();
    assert.equal(await choice(), value);
  }
  assert.equal(await options.getByRole("button", { name: "Explorer" }).count(), 0);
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
  await button("Bawaan").click();
  await button("Perbesar gaya rambut").click();
  await shot("valeriy");
  await button("Lihat seluruh tubuh").click();
  await button("Tubuh").click();
  const oguri = page.waitForResponse("**/assets/characters/oguri-v3.glb");
  await button("Wanita").click();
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
  await button("Wanita").click();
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
async function checkSalon(width, height, id, model) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    (value) => localStorage.setItem("toko-cung-local-avatar", value),
    model ?? "bawaan",
  );
  const overlay = maleHairUrl(model, id);
  const fitted = isFittedCut(id) || !!overlay;
  const prefix = fitted ? id.slice(6) + "-" + (model ?? "explorer") : "salon";
  await page.goto(server.resolvedUrls.local[0]);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const draft = () => page.evaluate(() => window.profile.getState().appearanceDraft);
  const shot = async (name) => {
    await page.waitForTimeout(320);
    await page.screenshot({ path: `${output}/${prefix}-${name}-${width}x${height}.png` });
  };
  const hair = catalog
    .filter((item) => item.slot === "hair" && isPlayerItemFor(item, modelGender(model)))
    .map((item) => (item.id === "salon-aether-short" ? { ...item, label: "Pirang Pendek" } : item));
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
  const cards = grid.locator("button");
  await cards.first().waitFor();
  assert.equal(await cards.count(), hair.length);
  const columns = await grid.evaluate(
    (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
  );
  assert([3, 4].includes(columns), "responsive hair grid");
  const select = async (id) => {
    const item = hair.find((row) => row.id === id);
    await button("Pilih " + item.label).click();
    const description = page
      .locator(".appearance-detail header p")
      .filter({ hasText: item.description });
    await description.waitFor();
    const trial = await draft();
    assert.equal(trial.hair, id);
    assert.equal(trial.explorer.colors.hair, item.colors.hair);
    assert.equal(trial.explorer.headwear, "none");
    assert.equal(await description.innerText(), item.description);
  };
  // The full HUD often exceeds the browser's resource timing buffer.
  const loaded = fitted
    ? page.waitForResponse("**" + (overlay ?? sharedAssetUrl(model, id)))
    : null;
  await select(style.id);
  const tile = grid.locator(".wardrobe-card[aria-pressed=true]");
  const thumbnail = "/assets/wardrobe/" + style.id + ".png";
  assert.equal(await tile.locator("img").getAttribute("src"), thumbnail);
  await tile.locator("img").evaluate((img) => img.decode());
  assert.equal(await tile.getAttribute("data-tier"), style.tier);
  assert.match(
    await tile
      .locator(".appearance-item-art")
      .evaluate((art) => getComputedStyle(art).backgroundImage),
    /gradient\(/,
  );
  assert.equal(await tile.evaluate((button) => getComputedStyle(button).outlineStyle), "solid");
  if (loaded) {
    const response = await loaded;
    assert(response.ok(), response.url());
    await response.finished();
    await page.waitForTimeout(900);
  }
  await shot(fitted ? "full" : "sun");
  await button("Perbesar gaya rambut").click();
  if (fitted) await shot("close");
  await button("Lihat seluruh tubuh").click();
  await button("Sesuaikan").click();
  assert.equal((await draft()).hair, before.hair);
  assert.equal(await page.evaluate(() => window.wardrobeFixture.calls), 0);
  await button("Toko").click();
  await select(style.id);
  assert(await grid.evaluate((el) => el.scrollWidth === el.clientWidth));
  await page.locator(".appearance-detail").getByRole("button", { name: "Beli" }).waitFor();
  await checkPreviewLayout(page);
  await button("Beli").click();
  assert.equal(await page.locator(".appearance-order-item figcaption span").innerText(), "Epik");
  assert.equal(await page.locator(".appearance-order-item img").getAttribute("src"), thumbnail);
  await shot("confirm");
  await button("Konfirmasi beli").click();
  await expectEquipped(page);
  assert.equal(await page.evaluate(() => window.wardrobeFixture.balance), 1250000 - style.price);
  await button("Lemari").click();
  assert.equal(await cards.count(), 1);
  assert.equal((await draft()).hair, style.id);
  assert.equal(await cards.first().locator("img").getAttribute("src"), thumbnail);
  await button("Penampilan").click();
  await button("Rambut").click();
  await button("Bawaan").click();
  assert.equal((await draft()).hair, "short");
  assert.equal(await button("Kuncir").count(), 0);
  await button(style.label).click();
  assert.equal((await draft()).hair, style.id);
  await button("Perbesar gaya rambut").click();
  await shot("owned");
  await button("Warna").click();
  assert.equal(await page.getByRole("button", { name: /Warna rambut/ }).count(), 0);
  await button("Warna kulit #8d5a3b").click();
  assert.equal((await draft()).explorer.colors.hair, style.colors.hair);
  await shot("skin");
  await button("Simpan").click();
  await page.waitForFunction(
    (id) => window.profile.getState().profile.avatar.hair === id,
    style.id,
  );
  await page.reload();
  await button("Buka profil dan progression").click();
  const saved = await page.evaluate(() => window.profile.getState().profile.avatar);
  assert.equal(saved.hair, style.id);
  assert.equal(saved.explorer.colors.hair, style.colors.hair);
  assert.equal(saved.skin, "#8d5a3b");
  assert.equal(saved.explorer.headwear, "none");
  await page.close();
}
async function checkOffline() {
  const offline = await browser.newPage({
    viewport: { width: 740, height: 360 },
    hasTouch: true,
  });
  await offline.addInitScript(() => {
    window.failCatalog = true;
  });
  await offline.goto(server.resolvedUrls.local[0]);
  await offline.getByRole("button", { name: "Buka profil dan progression" }).click();
  await offline.getByRole("button", { name: "Penampilan", exact: true }).click();
  await offline.getByRole("button", { name: "Toko", exact: true }).click();
  await offline.getByRole("button", { name: "Pilih Illuga", exact: true }).click();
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
  await offline.getByRole("button", { name: "Set outfit", exact: true }).click();
  const retry = offline.getByRole("button", { name: "Muat ulang" });
  assert(await retry.isVisible(), "catalog errors must remain visible on a short landscape screen");
  await checkPreviewLayout(offline);
  await offline.screenshot({ path: `${output}/category-tabs-740x360.png` });
  await offline.evaluate(() => {
    window.failCatalog = false;
  });
  await retry.click();
  await offline.getByRole("button", { name: "Pilih Paket Gloomy Teenager", exact: true }).click();
  assert(await offline.getByRole("button", { name: "Beli", exact: true }).isEnabled());
  await offline.getByRole("button", { name: "Sesuaikan", exact: true }).click();
  assert(await offline.getByRole("button", { name: "Simpan", exact: true }).isEnabled());
  await offline.close();
}
try {
  if (process.argv.includes("--male-hair")) {
    for (const id of maleCuts) await checkSalon(844, 390, id, "aether");
  } else if (process.argv.includes("--collections")) await checkCollections();
  else {
    await checkOffline();
    for (const [width, height] of [
      [844, 390],
      [667, 375],
      [1024, 768],
      [1280, 720],
    ])
      await checkCatalog(width, height);
    await checkSharedBodies();
    await checkPresets();
    for (const model of ["aether", "oguri"])
      for (const id of fittedCuts) await checkSalon(844, 390, id, model);
    for (const id of maleCuts) await checkSalon(844, 390, id, "aether");
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS wardrobe, skin, fitted hair, sets, wings, presets and mocked payments in landscape.",
  );
} finally {
  await browser.close();
  await server.close();
}
