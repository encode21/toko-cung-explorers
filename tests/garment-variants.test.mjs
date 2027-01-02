import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { z } from "zod";
import { normalizeAvatar } from "../src/identity/avatar.ts";
import { DEFAULT_EXPLORER, equipExplorer } from "../src/identity/explorer.ts";
import { garmentVariant, canWear, compatibleLook } from "../src/identity/garment-variants.ts";
import {
  changeSet,
  changePiece,
  playerLook,
  playerOutfit,
  isPlayerItemFor,
  isPlayerItem,
  isMaleCut,
  maleCuts,
  fittedCuts,
} from "../src/identity/player-wardrobe.ts";
import { itemOwned, WARDROBE, isSeparate } from "../src/identity/wardrobe.ts";
import {
  readPresets,
  canWear as ownsCompatibleLook,
  writePreset,
} from "../src/identity/wardrobe-presets.ts";

// Metadata and requests only. No 3D fixtures, asset URLs or rendering calls.
const product = (id) => WARDROBE.find((item) => item.id === id);
const slots = ["top", "bottom", "footwear"];
const paired = ["basic-casual", "toko-cung-starter", "mampang-65"];
const sets = ["set-bromo-sunrise", "set-midnight-comet"];
const old245 = {
  ...DEFAULT_EXPLORER,
  top: "toko-cung-starter-top",
  bottom: "senja-bottom",
  footwear: "awan-footwear",
  age: "child",
  build: "slim",
  bag: "awan-bag",
  back: "seraph",
};

test("shared purchases resolve to exactly ten cuts and reject the opposite variant in both directions", () => {
  const pairs = new Set();
  for (const [gender, cut, other] of [
    ["male", "MALE", "FEMALE"],
    ["female", "FEMALE", "MALE"],
  ]) {
    for (const theme of [...paired, ...sets]) {
      const items = sets.includes(theme) ? [theme] : slots.map((slot) => theme + "-" + slot);
      for (const id of items) {
        const item = product(id);
        assert(isPlayerItemFor(item, gender));
        assert(itemOwned(item, [id]));
        assert.equal(garmentVariant(id, gender), cut);
        assert(canWear(id, gender, cut));
        assert(!canWear(id, gender, other));
        assert(!canWear(id, gender, "UNISEX"));
        if (item.setOnly) {
          assert(compatibleLook({ ...item.preset, gender }));
          for (const slot of slots) {
            assert.equal(garmentVariant(item.preset[slot], gender), cut);
            assert(!compatibleLook({ ...item.preset, gender, [slot]: DEFAULT_EXPLORER[slot] }));
          }
        }
      }
      pairs.add(theme + ":" + cut);
    }
  }
  assert.equal(pairs.size, 10);
});

test("Arsa is a single male-only purchase and survives a switch through its saved preset", () => {
  const set = product("set-arsa");
  assert(set.setOnly);
  assert.equal(set.price, 89000);
  assert.deepEqual(set.preset, {
    top: "arsa-top",
    bottom: "arsa-bottom",
    footwear: "arsa-footwear",
  });
  for (const id of [set.id, ...Object.values(set.preset)]) {
    assert.equal(garmentVariant(id, "male"), "MALE");
    assert(!canWear(id, "female"));
  }
  assert(isPlayerItemFor(set, "male"));
  assert(!isPlayerItemFor(set, "female"));
  const base = playerLook();
  const active = changeSet(base, set);
  const outfit = playerOutfit({ explorer: active, hair: "salon-lensa" });
  const owned = [set.id, "salon-lensa"];
  assert(ownsCompatibleLook(outfit, WARDROBE, owned));
  assert(!ownsCompatibleLook(outfit, WARDROBE, ["salon-lensa"]));
  const incompatible = { ...active, gender: "female" };
  assert(!compatibleLook(incompatible));
  assert(!ownsCompatibleLook({ ...outfit, explorer: incompatible }, WARDROBE, owned));
  const neutral = { ...base, gender: "female" };
  assert.deepEqual(playerLook(active, undefined, "female"), neutral);
  assert.deepEqual(normalizeAvatar({ explorer: incompatible }).explorer, neutral);
  const saved = readPresets("arsa", { active: 2, slots: { 2: outfit } });
  assert.deepEqual(saved.slots[2], outfit);
  assert(ownsCompatibleLook(saved.slots[2], WARDROBE, owned));
});

test("male hair keeps its color and receipt through reload and falls back on a model switch", (t) => {
  const saved = new Map();
  const before = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (key) => saved.get(key),
      setItem: (key, value) => saved.set(key, value),
    },
  };
  t.after(() => {
    if (before === undefined) delete globalThis.window;
    else globalThis.window = before;
  });
  assert.equal(maleCuts.length, 6);
  const male = playerLook();
  const female = playerOutfit(undefined, "female");
  for (const hair of maleCuts) {
    const item = product(hair);
    assert.equal(item.slot, "hair");
    assert.equal(item.price, 320000);
    assert.equal(item.tier, "epic");
    assert(!fittedCuts.includes(hair));
    assert.equal(garmentVariant(hair, "male"), "MALE");
    assert(isPlayerItemFor(item, "male"));
    assert(!isPlayerItemFor(item, "female"));
    assert(!isPlayerItemFor(item, undefined));
    assert(!isPlayerItemFor({ ...item, slot: "top" }, "male"));
    const explorer = { ...male, colors: { ...male.colors, ...item.colors } };
    const look = playerOutfit({ hair, explorer });
    assert.equal(look.hair, hair);
    assert(!ownsCompatibleLook(look, WARDROBE, []));
    assert(ownsCompatibleLook(look, WARDROBE, [hair]));
    assert(writePreset("fixture", 2, look));
    const stale = { ...look, explorer: { ...explorer, gender: "female" } };
    assert(!ownsCompatibleLook(stale, WARDROBE, [hair]));
    assert(!writePreset("fixture", 2, stale));
    assert.equal(normalizeAvatar(stale).hair, female.hair);
    const restored = readPresets("fixture");
    assert.equal(restored.active, 2);
    assert.deepEqual(restored.slots[2], look);
    assert.deepEqual(playerOutfit(restored.slots[2], "female"), female);
    assert.deepEqual(playerOutfit(readPresets("fixture", restored).slots[2]), look);
  }
  for (const id of fittedCuts) {
    assert(isPlayerItemFor(product(id), "male"));
    assert(isPlayerItemFor(product(id), "female"));
  }
});

test("unknown items, invalid slots and nonexact genders fail closed, unisex is explicit", () => {
  for (const gender of ["not-female", "feMale", "male ", "FEMALE", "female/male", undefined, null])
    assert(!canWear("set-gloomy", gender));
  for (const gender of ["male", "female"]) {
    assert.equal(garmentVariant("set-gloomy", gender), "UNISEX");
    assert(!canWear("new-missing-item", gender));
    assert(!isPlayerItemFor({ ...product("basic-casual-top"), id: "new-missing-item" }, gender));
    assert(!isPlayerItemFor({ ...product("basic-casual-top"), slot: "bottom" }, gender));
    assert(!compatibleLook({ ...DEFAULT_EXPLORER, gender, footwear: "basic-casual-top" }));
    for (const item of WARDROBE.filter(isPlayerItem).filter(
      (i) => isSeparate(i) || i.slot === "set",
    )) {
      assert(canWear(item.id, "male") || canWear(item.id, "female"), item.id);
      assert.equal(isPlayerItemFor(item, gender), canWear(item.id, gender));
    }
    const allowed = WARDROBE.filter((i) => isPlayerItemFor(i, gender));
    const mixes = slots.reduce(
      (total, slot) => total * (1 + allowed.filter((i) => i.slot === slot).length),
      1,
    );
    assert.equal(
      mixes + allowed.filter((i) => i.slot === "set").length,
      gender === "male" ? 68 : 348,
    );
  }
});

test("245 keeps the polo and independent accessories, replaces only invalid IDs, leaves receipts intact", () => {
  const original = structuredClone(old245);
  const stale = { explorer: old245, hair: "salon-awan", expression: "happy" };
  const owned = [
    "toko-cung-starter-top",
    "senja-bottom",
    "awan-footwear",
    "salon-awan",
    "awan-bag",
    "seraph",
  ];
  const restored = normalizeAvatar(stale).explorer;
  assert.deepEqual(restored, { ...old245, bottom: "jeans", footwear: "boots" });
  assert(!compatibleLook(old245));
  assert(!ownsCompatibleLook(stale, WARDROBE, owned));
  assert(!writePreset("fixture", 1, stale));
  assert(ownsCompatibleLook(playerOutfit(stale), WARDROBE, owned));
  const saved = readPresets("fixture", { active: 1, slots: { 1: stale } });
  assert.deepEqual(saved.slots[1].explorer, restored);
  const female = { ...old245, gender: "female" };
  assert(compatibleLook(female));
  assert.deepEqual(playerLook(female, undefined, "male"), playerLook(restored));
  assert(ownsCompatibleLook(playerOutfit({ ...stale, explorer: female }), WARDROBE, owned));
  for (const id of owned) assert(itemOwned(product(id), owned));
  assert.deepEqual(old245, original);
});

test("catalog, individual controls and full sets agree before a model switch", () => {
  const base = playerLook();
  for (const id of ["awan", "senja", "lensa"].flatMap((c) => slots.map((s) => c + "-" + s))) {
    const item = product(id);
    assert(!isPlayerItemFor(item, "male"));
    assert(isPlayerItemFor(item, "female"));
    assert.equal(changePiece(base, item), base);
    assert.equal(equipExplorer(base, item.slot, item.id), base);
  }
  for (const id of ["set-forest", "set-oasis"]) {
    const item = product(id);
    assert.equal(changeSet(base, item), base);
    const active = changeSet({ ...base, gender: "female" }, item);
    assert(compatibleLook(active));
    assert.deepEqual(playerLook(active, undefined, "male"), base);
  }
  for (const id of sets) {
    const suit = changeSet(base, product(id));
    assert.deepEqual(playerLook(suit, undefined, "female"), { ...suit, gender: "female" });
  }
  // Always use trusted local components even when a remote preset is stale.
  const forged = { ...product("set-bromo-sunrise"), preset: product("set-oasis").preset };
  assert.deepEqual(changeSet(base, forged), changeSet(base, product("set-bromo-sunrise")));
});

test("game gateway validates writes before forwarding and keeps the upstream purchase payload unchanged", async () => {
  const src = readFileSync(
    new URL("../src/services/world/api.functions.ts", import.meta.url),
    "utf8",
  );
  const calls = [];
  let handle;
  const api = ts.transpileModule(src.replace(/^import .*;$/gm, ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  vm.runInNewContext(api, {
    exports: {},
    z,
    WARDROBE,
    isPlayerItemFor,
    compatibleLook,
    isMaleCut,
    require: (path) => {
      assert.equal(path, "./gateway.server");
      return {
        assertOrigin() {},
        accountToken: () => "test-account",
        backend(...args) {
          calls.push(args);
          return { ok: true };
        },
      };
    },
    createServerFn: () => ({
      inputValidator: () => ({
        handler(fn) {
          handle = fn;
        },
      }),
    }),
  });
  const request = (operation, data) => handle({ data: { operation, data } });
  const payload = { itemId: "senja-bottom", requestId: "x", expectedPrice: 24000, wallet: "cash" };
  for (const wardrobeGender of ["male", "female-old", undefined])
    assert.equal((await request("buy-cosmetic", { ...payload, wardrobeGender })).status, 422);
  assert.equal((await request("profile", { avatar: { explorer: old245 } })).status, 422);
  const arsa = { ...payload, itemId: "set-arsa", expectedPrice: 89000 };
  assert.equal((await request("buy-cosmetic", { ...arsa, wardrobeGender: "female" })).status, 422);
  for (const hair of maleCuts) {
    const purchase = { ...payload, itemId: hair, expectedPrice: product(hair).price };
    assert.equal(
      (await request("buy-cosmetic", { ...purchase, wardrobeGender: "female" })).status,
      422,
    );
    for (const explorer of [undefined, { ...DEFAULT_EXPLORER, gender: "female" }]) {
      assert.equal((await request("profile", { avatar: { hair, explorer } })).status, 422);
    }
  }
  const wrong = { ...DEFAULT_EXPLORER, ...product("set-arsa").preset, gender: "female" };
  assert.equal((await request("profile", { avatar: { explorer: wrong } })).status, 422);
  assert.equal(calls.length, 0);
  assert((await request("buy-cosmetic", { ...payload, wardrobeGender: "female" })).ok);
  assert.deepEqual(calls[0].slice(0, 2), ["cosmetics/buy", "POST"]);
  assert.deepEqual({ ...calls[0][2] }, payload);
  const valid = { avatar: { explorer: playerLook(old245) } };
  assert((await request("profile", valid)).ok);
  assert.deepEqual(calls[1], ["profile", "PATCH", valid]);
  const empty = { ...valid.avatar.explorer, bag: "none" };
  const save = { avatar: { explorer: empty, hair: "short" }, revision: 7, wardrobePreset: 3 };
  assert((await request("profile", save)).ok);
  const [, method, body] = calls[2];
  assert.equal(method, "PATCH");
  assert.equal(body.revision, 7);
  assert.equal(body.wardrobePreset, 3);
  assert.equal(body.avatar.hair, "short");
  assert(!Object.hasOwn(body.avatar.explorer, "bag"));
  assert.deepEqual(normalizeAvatar(body.avatar).explorer, empty);
  assert.equal(empty.bag, "none");
  assert((await request("buy-cosmetic", { ...arsa, wardrobeGender: "male" })).ok);
  assert.deepEqual({ ...calls[3][2] }, arsa);
});

test("remote roster sanitizes stale saved slots and a device override cannot reuse the previous cut", async () => {
  const src = readFileSync(new URL("../src/net/profile-sync.ts", import.meta.url), "utf8");
  const state = { room: "test", roster: [{ id: "friend" }] };
  const remote = {};
  let gender = "male";
  vm.runInNewContext(
    ts.transpileModule(src.replace(/^import .*;$/gm, ""), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText,
    {
      exports: remote,
      normalizeAvatar,
      useNet: { getState: () => state, setState: (patch) => Object.assign(state, patch) },
      worldRequest: async () => ({ id: "user", avatar: { explorer: { ...old245, gender } } }),
    },
  );
  await remote.refreshRemoteProfile("friend");
  const sanitized = state.roster[0].avatar.explorer;
  assert.deepEqual(sanitized, { ...old245, bottom: "jeans", footwear: "boots" });
  gender = "female";
  await remote.refreshRemoteProfile("friend");
  const updated = state.roster[0].avatar.explorer;
  assert.deepEqual(updated, { ...old245, gender });
  assert.deepEqual(playerLook(updated, undefined, "male"), playerLook(sanitized));
  assert.equal(updated.bottom, "senja-bottom");
});
