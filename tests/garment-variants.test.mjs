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
      gender === "male" ? 67 : 221,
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
  for (const id of ["awan", "senja"].flatMap((c) => slots.map((s) => c + "-" + s))) {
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
