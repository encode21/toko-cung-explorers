import { canWear as supports, compatibleLook } from "../src/identity/garment-variants.ts";
import { availableStyles, mixLook, mixCodes, references } from "./fixtures/collections/queue.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh, MeshBasicMaterial, ShaderLib, Texture } from "three";
import { DEFAULT_EXPLORER, equipExplorer, normalizeExplorer } from "../src/identity/explorer.ts";
import { hasTrialOutfit } from "../src/identity/shared-look.ts";
import { WARDROBE, itemOwned } from "../src/identity/wardrobe.ts";
import {
  changePiece,
  changeSet,
  isSeparate,
  hasSet,
  isPlayerItem,
  isPlayerItemFor,
  playerOutfit,
  playerLook,
} from "../src/identity/player-wardrobe.ts";
import { canWear, readPresets } from "../src/identity/wardrobe-presets.ts";
import { applyTrialSkin } from "../src/game/avatar/trial-skin.ts";
import { categories, categoryMatches } from "../src/ui/profile/wardrobe-category.ts";

const items = WARDROBE.filter(isPlayerItem);

test("QA schedules only the matching cuts, including all three imported collections", () => {
  for (const gender of ["male", "female"]) {
    const styles = availableStyles(gender);
    assert.ok(references.every((ref) => styles.has(ref)));
    assert.equal(styles.size, gender === "male" ? 7 : 11);
    assert.equal(styles.has("arsa"), gender === "male");
    for (const look of styles.values()) assert.ok(compatibleLook(look, gender));
    const codes = mixCodes(gender);
    assert.equal(codes.length, gender === "male" ? 64 : 343);
    assert.equal(codes.includes("245"), gender === "female");
    assert.equal(codes.includes("666"), gender === "female");
    const base = { ...DEFAULT_EXPLORER, gender };
    for (const code of codes) assert.ok(compatibleLook(mixLook(base, code), gender));
    assert.throws(() => mixLook(base, "1000"), /Invalid mix/);
    if (gender === "male") assert.throws(() => mixLook(base, "245"), /Invalid mix/);
  }
});
const ids = (category) =>
  items
    .filter((i) => categoryMatches(category, i.slot))
    .map((i) => i.id)
    .sort();

test("the shop groups scarves with accessories and keeps bags separate from wings", () => {
  assert.equal(categories.length, 12);
  assert.deepEqual(ids("hair"), [
    "salon-aether-short",
    "salon-awan",
    "salon-bara-pendek",
    "salon-champagne-quiff",
    "salon-chestnut-curtains",
    "salon-copper-wolf-cut",
    "salon-illuga",
    "salon-lensa",
    "salon-midnight-shag",
    "salon-senja",
    "salon-silver-crop",
    "salon-surya",
    "salon-teal-top-knot",
  ]);
  assert.deepEqual(ids("set"), [
    "set-arsa",
    "set-bromo-sunrise",
    "set-forest",
    "set-gloomy",
    "set-midnight-comet",
    "set-oasis",
  ]);
  assert.equal(ids("back").length, 8);
  assert.deepEqual(
    ids("back"),
    WARDROBE.filter((i) => i.wing)
      .map((i) => i.id)
      .sort(),
  );
  const garmentSlots = ["top", "bottom", "footwear"];
  for (const slot of garmentSlots) {
    assert.deepEqual(
      ids(slot),
      ["awan", "basic-casual", "lensa", "mampang-65", "senja", "toko-cung-starter"].map(
        (name) => name + "-" + slot,
      ),
    );
  }
  assert.deepEqual(ids("accessories"), ["awan-eyewear", "awan-scarf", "lensa-necklace"]);
  assert.deepEqual(ids("bag"), ["awan-bag", "lensa-bag"]);
  for (const category of ["headwear", "expression"]) assert.deepEqual(ids(category), []);
  assert.deepEqual(
    ids("all"),
    ["hair", "set", ...garmentSlots, "accessories", "bag", "back", "aura"].flatMap(ids).sort(),
  );
});

test("Awan accessories, cut and clothing slots are independent through changes and presets", () => {
  const collection = items.filter((item) => item.collection === "awan");
  assert.deepEqual(
    Object.fromEntries(collection.map((item) => [item.id, [item.slot, item.price]])),
    {
      "awan-top": ["top", 18000],
      "awan-scarf": ["neck", 4000],
      "awan-bag": ["bag", 7000],
      "awan-bottom": ["bottom", 24000],
      "awan-footwear": ["footwear", 22000],
      "awan-eyewear": ["eyewear", 14000],
      "salon-awan": ["hair", 320000],
    },
  );
  for (const gender of ["male", "female"]) {
    const base = normalizeExplorer({
      ...DEFAULT_EXPLORER,
      gender,
      eyewear: "awan-eyewear",
      neck: "awan-scarf",
      bag: "awan-bag",
    });
    const suit = changeSet(
      base,
      items.find((item) => item.id === (gender === "female" ? "set-forest" : "set-gloomy")),
    );
    assert.equal(suit.eyewear, "awan-eyewear");
    assert.equal(suit.neck, "awan-scarf");
    assert.equal(suit.bag, "awan-bag");
    assert.equal(hasTrialOutfit(playerLook(base)), false);
    if (!supports("awan-top", gender)) {
      assert(
        canWear(playerOutfit({ explorer: base }), WARDROBE, [
          "awan-eyewear",
          "awan-scarf",
          "awan-bag",
        ]),
      );
      continue;
    }
    const explorer = collection
      .filter(isSeparate)
      .reduce((look, item) => changePiece(look, item), suit);
    explorer.colors.hair = "#f3efef";
    const outfit = playerOutfit({ explorer, hair: "salon-awan" });
    assert.equal(outfit.explorer.eyewear, "awan-eyewear");
    assert.equal(outfit.explorer.neck, "awan-scarf");
    assert.equal(outfit.explorer.bag, "awan-bag");
    const ids = collection.map(({ id }) => id);
    assert(canWear(outfit, WARDROBE, ids));
    for (const id of ids)
      assert(
        !canWear(
          outfit,
          WARDROBE,
          ids.filter((i) => i !== id),
        ),
      );
    const saved = readPresets("test", { active: 1, slots: { 1: outfit } });
    assert.deepEqual(playerOutfit(saved.slots[1]), outfit);
  }
});

test("a crossbody bag does not replace wings or require its matching knit and scarf", () => {
  const legacy = normalizeExplorer({ version: 2, back: "seraph" });
  assert.equal(legacy.bag, "none");
  const bag = equipExplorer(legacy, "bag", "awan-bag");
  assert.deepEqual(bag, { ...legacy, bag: "awan-bag" });
  assert(canWear(playerOutfit({ explorer: bag }), WARDROBE, ["awan-bag", "seraph"]));
  const both = equipExplorer(bag, "neck", "awan-scarf");
  assert.deepEqual(equipExplorer(both, "neck", "none"), bag);
  assert.deepEqual(equipExplorer(both, "bag", "none"), { ...legacy, neck: "awan-scarf" });
  assert.equal(normalizeExplorer({ ...legacy, bag: "awan-scarf" }).bag, "none");
  const top = items.find((i) => i.id === "awan-top");
  const plain = changePiece(playerLook({ ...DEFAULT_EXPLORER, gender: "female" }), top);
  assert.equal(plain.bag, "none");
  assert.equal(plain.neck, "none");
  assert(canWear(playerOutfit({ explorer: plain }), WARDROBE, ["awan-top"]));
});

test("Lensa sells six independent slots and keeps the hair, necklace and bag on both rigs", () => {
  const parts = items.filter((item) => item.collection === "lensa");
  assert.deepEqual(
    Object.fromEntries(parts.map(({ id, slot, tier, price }) => [id, [slot, tier, price]])),
    {
      "lensa-top": ["top", "rare", 29000],
      "lensa-bottom": ["bottom", "rare", 24000],
      "lensa-footwear": ["footwear", "rare", 22000],
      "lensa-necklace": ["neck", "rare", 15000],
      "lensa-bag": ["bag", "rare", 19000],
      "salon-lensa": ["hair", "epic", 320000],
    },
  );
  const cut = parts.find((item) => item.slot === "hair");
  assert.equal(cut.colors.hair, "#634746");
  for (const gender of ["male", "female"]) {
    const base = playerLook(undefined, undefined, gender);
    for (const item of parts) {
      assert.equal(isPlayerItemFor(item, gender), !isSeparate(item) || gender === "female");
      if (!isPlayerItemFor(item, gender)) continue;
      const explorer = isSeparate(item)
        ? changePiece(base, item)
        : item === cut
          ? { ...base, colors: { ...base.colors, ...cut.colors } }
          : equipExplorer(base, item.slot, item.id);
      const look = playerOutfit({ hair: item === cut ? cut.id : "short", explorer });
      assert.equal(item === cut ? look.hair : look.explorer[item.slot], item.id);
      assert(!canWear(look, WARDROBE, []));
      assert(canWear(look, WARDROBE, [item.id]));
      for (const other of parts) assert.equal(itemOwned(other, [item.id]), item === other);
      const saved = readPresets("test", { active: 1, slots: { 1: look } });
      assert.deepEqual(playerOutfit(saved.slots[1]), look);
    }
    const equipped = playerLook({
      ...base,
      neck: "lensa-necklace",
      bag: "lensa-bag",
      back: "seraph",
    });
    assert.deepEqual(equipExplorer(equipped, "neck", "awan-scarf"), {
      ...equipped,
      neck: "awan-scarf",
    });
    assert.deepEqual(equipExplorer(equipped, "bag", "none"), { ...equipped, bag: "none" });
    assert(
      canWear(playerOutfit({ explorer: equipped }), WARDROBE, [
        "lensa-necklace",
        "lensa-bag",
        "seraph",
      ]),
    );
  }
});

test("Senja separates and hair are sold independently on compatible models", () => {
  const senja = items.filter((item) => item.collection === "senja");
  assert.deepEqual(
    senja.map(({ id, slot, tier, price }) => [id, slot, tier, price]),
    [
      ["senja-top", "top", "rare", 29000],
      ["senja-bottom", "bottom", "rare", 24000],
      ["senja-footwear", "footwear", "rare", 22000],
      ["salon-senja", "hair", "epic", 320000],
    ],
  );
  const cut = senja.find((item) => item.slot === "hair");
  assert.equal(cut.colors.hair, "#985952");
  for (const gender of ["male", "female"]) {
    const base = playerLook({ ...DEFAULT_EXPLORER, gender });
    for (const item of senja.filter((i) => !isSeparate(i) || supports(i.id, gender))) {
      const explorer = isSeparate(item)
        ? changePiece(base, item)
        : { ...base, colors: { ...base.colors, ...cut.colors } };
      const look = playerOutfit({ hair: item === cut ? cut.id : "short", explorer });
      assert.equal(look.hair, item === cut ? cut.id : "short");
      assert.equal(look.explorer.gender, gender);
      assert(!canWear(look, WARDROBE, []));
      assert(canWear(look, WARDROBE, [item.id]));
      for (const other of senja) assert.equal(itemOwned(other, [item.id]), item === other);
      const saved = readPresets("test", { active: 1, slots: { 1: look } });
      assert.deepEqual(playerOutfit(saved.slots[1]), look);
    }
  }
});

test("legacy profiles and incomplete outfits restore neutral slots without mutating saved data", () => {
  const old = {
    ...DEFAULT_EXPLORER,
    top: "gloomy-hoodie",
    bottom: "cargo",
    footwear: "sneakers",
    headwear: "baseball-cap",
    back: "urban-pack",
    neck: "neck-scarf",
    colors: { ...DEFAULT_EXPLORER.colors, jacket: "#ffffff", skin: "#603b2b" },
  };
  const look = playerOutfit({ hair: "salon-ivy", explorer: old });
  assert.equal(look.hair, "short");
  assert.deepEqual(look.explorer, {
    ...DEFAULT_EXPLORER,
    headwear: "none",
    back: "none",
    colors: { ...DEFAULT_EXPLORER.colors, skin: "#603b2b" },
  });
  assert.equal(old.back, "urban-pack");
  assert.ok(canWear(look, WARDROBE, []));
  assert.equal(playerLook(undefined, "#b97f57").colors.skin, "#b97f57");
});

test("fitted hair, wing dye, trail and skin survive set changes and preset migration", () => {
  const before = {
    ...DEFAULT_EXPLORER,
    back: "seraph",
    aura: "orbit",
    gender: "female",
    colors: { ...DEFAULT_EXPLORER.colors, backpack: "#112233", skin: "#8d5a3b" },
  };
  for (const item of items.filter((i) => i.slot === "set" && supports(i.id, before.gender))) {
    const explorer = changeSet(before, item);
    assert.ok(hasSet(explorer, item));
    assert.deepEqual(playerLook(explorer), explorer);
    const outfit = playerOutfit({ hair: "salon-illuga", explorer });
    assert.equal(outfit.hair, "salon-illuga");
    assert.equal(outfit.explorer.headwear, "none");
    assert.equal(outfit.explorer.back, "seraph");
    assert.equal(outfit.explorer.aura, "orbit");
    assert.equal(outfit.explorer.colors.skin, "#8d5a3b");
    assert.equal(outfit.explorer.colors.backpack, "#112233");
    assert.equal(canWear(outfit, WARDROBE, []), false);
    assert.ok(
      canWear(outfit, WARDROBE, [
        "seraph",
        "salon-illuga",
        "orbit",
        ...(item.setOnly ? [item.id] : Object.values(item.preset)),
      ]),
    );
    assert.deepEqual(changeSet(outfit.explorer), playerLook(before));
  }
});

test("set-only IDs require a complete look and a receipt for the set, never grants for loose parts", () => {
  for (const item of items.filter((i) => i.setOnly)) {
    const explorer = changeSet(DEFAULT_EXPLORER, item);
    const parts = Object.values(item.preset);
    assert.equal(parts.length, 3);
    assert(!itemOwned(item, parts));
    assert.deepEqual(normalizeExplorer(explorer), explorer);
    const outfit = playerOutfit({ explorer });
    assert(canWear(outfit, WARDROBE, [item.id]));
    assert(!canWear(outfit, WARDROBE, parts));
    assert(
      !canWear(
        outfit,
        WARDROBE.filter((entry) => entry.id !== item.id),
        [item.id],
      ),
    );
    for (const slot of Object.keys(item.preset)) {
      const broken = { ...explorer, [slot]: DEFAULT_EXPLORER[slot] };
      assert(!canWear({ ...outfit, explorer: broken }, WARDROBE, [item.id]));
      assert.deepEqual(normalizeExplorer(broken), changeSet(explorer));
      assert.deepEqual(playerLook(broken), changeSet(explorer));
    }
  }
});

test("each single piece replaces any suit and clears independently across both models", () => {
  for (const gender of ["male", "female"]) {
    const start = playerLook({ ...DEFAULT_EXPLORER, gender, back: "seraph", aura: "orbit" });
    for (const piece of items.filter((i) => isSeparate(i) && supports(i.id, gender))) {
      for (const set of items.filter((item) => item.slot === "set" && supports(item.id, gender))) {
        const next = changePiece(changeSet(start, set), piece);
        assert.deepEqual(next, { ...start, [piece.slot]: piece.id });
        assert(hasTrialOutfit(next));
        assert.deepEqual(normalizeExplorer(next), next);
        assert.deepEqual(playerLook(next), next);
        assert.deepEqual(changePiece(next, piece, true), start);
        assert.deepEqual(changeSet(next, set), changeSet(start, set));
      }
    }
  }
});

test("all compatible mixed looks survive account presets with skin, fitted hair, wing and trail", () => {
  for (const gender of ["male", "female"]) {
    const eligible = items.filter((i) => isSeparate(i) && supports(i.id, gender));
    const base = playerLook({
      ...DEFAULT_EXPLORER,
      gender,
      back: "seraph",
      bag: "awan-bag",
      neck: "awan-scarf",
      aura: "orbit",
      colors: { ...DEFAULT_EXPLORER.colors, skin: "#8d5a3b" },
    });
    for (const top of eligible.filter((i) => i.slot === "top")) {
      for (const bottom of eligible.filter((i) => i.slot === "bottom")) {
        for (const shoes of eligible.filter((i) => i.slot === "footwear")) {
          const explorer = [top, bottom, shoes].reduce(
            (look, item) => changePiece(look, item),
            base,
          );
          const outfit = playerOutfit({ hair: "salon-illuga", explorer });
          const saved = readPresets("test", { active: 2, slots: { 2: outfit } });
          assert.deepEqual(saved.slots[2], outfit);
          const ownership = [
            "salon-illuga",
            "seraph",
            "awan-bag",
            "awan-scarf",
            "orbit",
            top.id,
            bottom.id,
            shoes.id,
          ];
          assert(canWear(outfit, WARDROBE, ownership));
          assert(!canWear(outfit, WARDROBE, ownership.slice(0, -1)));
          assert.deepEqual(changePiece(explorer, bottom, true), {
            ...base,
            top: top.id,
            footwear: shoes.id,
          });
        }
      }
    }
  }
});

for (const [model, names] of [
  ["aether", ["Object_7", "Object_9"]],
  ["oguri", ["Object_710", "Object_711", "Object_713"]],
]) {
  test(
    model + " skin uniforms are per player and never replace hair, eyes or shared GLB materials",
    () => {
      const source = new MeshBasicMaterial({ map: new Texture() });
      const scene = new Group();
      for (const name of [...names, "Object_8", "Object_714", "Valeriy_Hair", "Object_715"]) {
        const mesh = new Mesh(undefined, source);
        mesh.name = name;
        scene.add(mesh);
      }
      const other = scene.clone();
      const cleanup = applyTrialSkin(scene, model, "#8d5a3b");
      let disposed = 0;
      for (const mesh of scene.children) {
        assert.equal(other.getObjectByName(mesh.name).material, source);
        if (!names.includes(mesh.name)) {
          assert.equal(mesh.material, source);
          continue;
        }
        assert.notEqual(mesh.material, source);
        assert.equal(mesh.material.map, source.map);
        const shader = { ...ShaderLib.basic, uniforms: {} };
        mesh.material.onBeforeCompile(shader);
        assert.ok(shader.uniforms.skinTint.value.r < 0.5);
        if (model === "aether" && mesh.name === "Object_7") {
          assert.equal(shader.uniforms.handSkin.value.getHexString(), "8d5a3b");
          assert.match(shader.vertexShader, /vBareHand =/);
          assert.match(shader.fragmentShader, /diffuseColor.rgb = handSkin/);
        } else assert.ok(!shader.uniforms.handSkin);
        mesh.material.addEventListener("dispose", () => disposed++);
      }
      cleanup();
      assert.equal(disposed, names.length);
      for (const mesh of scene.children) assert.equal(mesh.material, source);
    },
  );
}
