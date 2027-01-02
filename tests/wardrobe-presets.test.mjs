import test from "node:test";
import assert from "node:assert/strict";
import { canWear, readPresets, writePreset } from "../src/identity/wardrobe-presets.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import {
  sharedLook,
  hasTrialOutfit,
  dressStarter,
  restoreCostume,
} from "../src/identity/shared-look.ts";
import { WARDROBE } from "../src/identity/wardrobe.ts";

const starter = { explorer: sharedLook(), hair: "short", expression: "smile" };

test("the three slots are per account, sanitized and independent of currency and inventory", () => {
  const storage = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    },
  };
  try {
    assert.deepEqual(readPresets("B"), { active: 1, slots: {} });
    assert.equal(writePreset("A", 1, { ...starter, balance: 500, owned: ["hoodie"] }), true);
    const second = {
      ...starter,
      explorer: { ...starter.explorer, gender: "female", age: "child", build: "slim" },
      hair: "salon-illuga",
    };
    assert.equal(writePreset("A", 2, second), true);
    assert.equal(writePreset("B", 3, starter), true);
    assert.deepEqual(readPresets("A"), { active: 2, slots: { 1: starter, 2: second } });
    assert.deepEqual(readPresets("B"), { active: 3, slots: { 3: starter } });
    const key = [...storage.keys()][0];
    storage.set(
      key,
      JSON.stringify({ active: 4, slots: { 1: { ...starter, hair: "unknown" }, 4: starter } }),
    );
    assert.deepEqual(readPresets("A"), { active: 1, slots: { 1: starter } });
    storage.set(key, "{");
    assert.deepEqual(readPresets("A"), { active: 1, slots: {} });
    globalThis.window.localStorage.setItem = () => {
      throw Error("storage disabled");
    };
    assert.equal(writePreset("A", 2, starter), false);
  } finally {
    delete globalThis.window;
  }
});

test("account slots take precedence while unsynced device slots remain available", () => {
  const local = { ...starter, hair: "ponytail" };
  const device = JSON.stringify({ active: 3, slots: { 1: local, 3: local } });
  const cloud = { active: 2, slots: { 1: starter, 2: { ...starter, expression: "grin" } } };
  globalThis.window = {
    localStorage: { getItem: (key) => (key.endsWith(":A") ? device : null) },
  };
  try {
    assert.deepEqual(readPresets("A", { active: 1, slots: {} }), {
      active: 3,
      slots: { 1: local, 3: local },
    });
    assert.deepEqual(readPresets("A", cloud), { active: 2, slots: { ...cloud.slots, 3: local } });
    assert.deepEqual(readPresets("B", cloud), cloud);
    globalThis.window.localStorage.getItem = () => {
      throw Error("storage disabled");
    };
    assert.deepEqual(readPresets("A", cloud), cloud);
  } finally {
    delete globalThis.window;
  }
});

test("presets require current ownership of paid clothing, hair and expressions", () => {
  const look = {
    ...starter,
    explorer: { ...starter.explorer, top: "basic-casual-top" },
    hair: "salon-illuga",
    expression: "face-oasis",
  };
  assert(canWear(starter, WARDROBE, []));
  const ids = ["basic-casual-top", "salon-illuga", "face-oasis"];
  for (const id of ids)
    assert(
      !canWear(
        look,
        WARDROBE,
        ids.filter((x) => x !== id),
      ),
    );
  assert(canWear(look, WARDROBE, ids));
  assert(
    !canWear(
      look,
      WARDROBE.filter((x) => x.id !== "basic-casual-top"),
      ids,
    ),
  );
});

test("the built-in costume and starter jacket are distinct, with explicit hat and bag preserved", () => {
  assert.equal(starter.explorer.headwear, "none");
  assert.equal(starter.explorer.back, "none");
  assert.deepEqual(sharedLook(DEFAULT_EXPLORER), DEFAULT_EXPLORER);
  assert.equal(hasTrialOutfit(starter.explorer), false);
  for (const id of ["explorer-jacket", "boots", "jeans", "set-explorer"]) {
    const worn = dressStarter(
      DEFAULT_EXPLORER,
      WARDROBE.find((w) => w.id === id),
    );
    assert(hasTrialOutfit(worn));
    assert.deepEqual(restoreCostume(worn), DEFAULT_EXPLORER);
  }
  assert.equal(
    dressStarter(
      starter.explorer,
      WARDROBE.find((w) => w.id === "headphones"),
    ),
    starter.explorer,
  );
});
