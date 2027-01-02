import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  aetherAssetUrl,
  sharedAssetUrl,
  usesFittedHair,
  usesValeriyStarter,
} from "../src/game/avatar/aether-hair.ts";

test("the shared game offers only Aether and Oguri and keeps the choice on this device", async () => {
  const key = "toko-cung-local-avatar";
  const saved = new Map([[key, "oguri"]]);
  const location = new URL("https://example.invalid/world?karakter=valeriy&oguri=1&world=1");
  globalThis.window = {
    location,
    localStorage: {
      getItem: (k) => saved.get(k) ?? null,
      setItem: (k, v) => saved.set(k, v),
      removeItem: (k) => saved.delete(k),
    },
    history: {
      replaceState: (_, __, url) => (location.href = url.href),
    },
  };
  try {
    const { localAvatarOptions, useLocalAvatar, selectLocalAvatar, modelForGender } =
      await import("../src/state/local-avatar.ts");
    assert.deepEqual(localAvatarOptions, [
      ["aether", "Aether"],
      ["oguri", "Oguri Cap"],
    ]);
    assert.equal(useLocalAvatar.getState(), "oguri");
    selectLocalAvatar("valeriy");
    assert.equal(useLocalAvatar.getState(), "oguri");
    assert.equal(modelForGender(null, "female"), null);
    assert.equal(modelForGender("aether", "female"), "oguri");
    assert.equal(modelForGender("oguri", "male"), "aether");
    selectLocalAvatar("aether");
    assert.equal(useLocalAvatar.getState(), "aether");
    assert.equal(saved.get(key), "aether");
    assert.equal(location.search, "?world=1");
    selectLocalAvatar("oguri");
    assert.equal(saved.get(key), "oguri");
    selectLocalAvatar(null);
    assert.equal(useLocalAvatar.getState(), "aether");
    assert.equal(saved.has(key), false);
  } finally {
    delete globalThis.window;
  }
});

test("only fitted cuts select alternate rigs on both shared models", () => {
  assert.equal(usesFittedHair("aether", "salon-illuga"), true);
  assert.equal(usesFittedHair("oguri", "salon-illuga"), true);
  assert.equal(sharedAssetUrl("oguri", "salon-illuga"), "/assets/characters/oguri-illuga-v3.glb");
  for (const model of [null, "valeriy"]) assert.equal(usesFittedHair(model, "salon-illuga"), false);
  for (const model of ["aether", "oguri", null, "valeriy"]) {
    for (const hair of ["salon-aether-short", "salon-senja", "salon-awan", "salon-lensa"]) {
      assert.equal(usesFittedHair(model, hair), model === "oguri" || model === "aether");
    }
  }
  assert.equal(
    sharedAssetUrl("aether", "salon-aether-short"),
    "/assets/characters/aether-short-v1.glb",
  );
  assert.equal(
    sharedAssetUrl("oguri", "salon-aether-short"),
    "/assets/characters/oguri-aether-short-v2.glb",
  );
  for (const model of ["aether", "oguri"]) {
    assert.equal(sharedAssetUrl(model, "salon-senja"), `/assets/characters/${model}-senja-v1.glb`);
    assert.equal(sharedAssetUrl(model, "salon-awan"), `/assets/characters/${model}-awan-v1.glb`);
    assert.equal(sharedAssetUrl(model, "salon-lensa"), `/assets/characters/${model}-lensa-v1.glb`);
  }
  for (const hair of [
    "salon-senja.glb",
    "salon-awan.glb",
    "salon-lensa.glb",
    "lensa-necklace",
    "awan-eyewear",
    "salon-aether-short.glb",
    "__proto__",
    "constructor",
    undefined,
    "short",
    "salon-ivy",
    "salon-illuga.glb",
    "https://example.invalid",
  ]) {
    assert.equal(usesFittedHair("aether", hair), false);
    assert.equal(sharedAssetUrl("oguri", hair), "/assets/characters/oguri-v3.glb");
    assert.equal(aetherAssetUrl(hair), "/assets/characters/aether-valeriy-v1.glb");
  }
  for (const model of [null, "oguri", "valeriy", "aether"]) {
    assert.equal(usesValeriyStarter(model, "short"), model === "aether");
    assert.equal(usesValeriyStarter(model, "cap"), model === "aether");
    assert.equal(usesValeriyStarter(model, "salon-illuga"), false);
    assert.equal(usesValeriyStarter(model, "salon-senja"), false);
    assert.equal(usesValeriyStarter(model, "salon-awan"), false);
    assert.equal(usesValeriyStarter(model, "salon-lensa"), false);
    assert.equal(usesValeriyStarter(model, "salon-ivy"), false);
  }
  assert.equal(aetherAssetUrl("salon-illuga"), "/assets/characters/aether-illuga-v1.glb");
});

async function readAether(hair) {
  const path = new URL("../public" + aetherAssetUrl(hair), import.meta.url);
  const bytes = await readFile(path);
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const doc = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  assert.ok(doc.images.length && doc.images.every((image) => image.bufferView != null));
  const nodes = new Set(doc.nodes.map((node) => node.name));
  for (const name of ["AetherGripL", "AetherGripR", "AetherMouth"])
    assert.ok(nodes.has(name), name);
  const actions = new Set(doc.animations.filter((clip) => clip.channels.length).map((c) => c.name));
  assert.ok(actions.size >= 52);
  for (const action of [
    "Idle",
    "Walk",
    "Run",
    "Jump",
    "RideDrive",
    "RidePassenger",
    "RideBike",
    "RideMount",
  ]) {
    assert.ok(actions.has(action), action);
  }
  return doc;
}

test("all Aether variants keep embedded textures, all actions and ride sockets", async () => {
  const base = await readAether();
  const variant = await readAether("salon-illuga");
  const cropped = await readAether("salon-aether-short");
  const senja = await readAether("salon-senja");
  const awan = await readAether("salon-awan");
  const lensa = await readAether("salon-lensa");
  assert.equal(
    cropped.nodes.some((n) => n.name === "Illuga_Hair" || n.name === "Valeriy_Hair"),
    false,
  );
  assert.ok(base.nodes.some((node) => node.name === "Valeriy_Hair"));
  assert.ok(!base.nodes.some((node) => node.name === "Illuga_Hair"));
  assert.ok(!variant.nodes.some((node) => node.name === "Valeriy_Hair"));
  for (const [doc, name, jointCount] of [
    [base, "Valeriy_Hair", 14],
    [variant, "Illuga_Hair", 15],
    [cropped, "AetherShort_Hair", 11],
    [senja, "Senja_Hair", 17],
    [awan, "Awan_Hair", 21],
    [lensa, "Lensa_Hair", 21],
  ]) {
    assert.deepEqual(
      doc.animations.map((c) => c.name),
      base.animations.map((c) => c.name),
    );
    const hair = doc.nodes.find((node) => node.name === name);
    assert.ok(!doc.meshes.some((mesh) => mesh.name.startsWith("Aether_Hair")));
    const [primitive] = doc.meshes[hair.mesh].primitives;
    const material = doc.materials[primitive.material];
    assert.ok(material.extensions.KHR_materials_unlit);
    assert.ok(material.pbrMetallicRoughness.baseColorTexture);
    const joints = doc.skins[hair.skin].joints.filter((i) => doc.nodes[i].name.startsWith(name));
    assert.equal(joints.length, jointCount);
    for (const clip of doc.animations) {
      const animated = new Set(clip.channels.map((channel) => channel.target.node));
      assert.ok(
        joints.every((i) => animated.has(i)),
        name + " " + clip.name,
      );
    }
  }
});

test("a new device follows the profile until the player chooses a model explicitly", async () => {
  const saved = new Map();
  globalThis.window = {
    location: new URL("https://example.invalid/world"),
    localStorage: {
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => saved.set(key, value),
    },
  };
  try {
    const { useLocalAvatar, syncDefaultAvatar, selectLocalAvatar } =
      await import("../src/state/local-avatar.ts?default-device");
    assert.equal(useLocalAvatar.getState(), "aether");
    syncDefaultAvatar("female");
    assert.equal(useLocalAvatar.getState(), "oguri");
    assert.equal(saved.size, 0);
    selectLocalAvatar("oguri");
    syncDefaultAvatar("male");
    assert.equal(useLocalAvatar.getState(), "oguri");
    saved.set("toko-cung-local-avatar", "bawaan");
    const reloaded = await import("../src/state/local-avatar.ts?restore-explorer");
    reloaded.syncDefaultAvatar("female");
    assert.equal(reloaded.useLocalAvatar.getState(), "oguri");
  } finally {
    delete globalThis.window;
  }
});
