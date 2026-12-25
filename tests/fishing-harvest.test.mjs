import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { timingZone } from "../src/game/timing-ring.ts";
import { harvestRound, nearTree, FRUIT_TREES } from "../src/game/easyjobs/model.ts";
import { profile, rays, skin } from "../art/world/fish-art.ts";
import { FISH_LOOKS, MORPH_FISH } from "../src/game/fishing/fish-look.ts";

test("only the marked interval counts, even at the last millisecond", () => {
  const target = { greenAt: 1700, tolerance: 76, expiresAt: 2100 };
  for (const sign of [1, -1]) {
    assert.equal(timingZone(target, 1700 + sign * 76), "green");
    assert.equal(timingZone(target, 1700 + sign * 77), "yellow");
    assert.equal(timingZone(target, 1700 + sign * 237), "red");
  }
  assert.equal(timingZone(target, 2101), "red");
});

test("mango and rambutan require a second timed press in reach", () => {
  for (const tree of FRUIT_TREES) {
    assert(nearTree([tree.x, 0.83, tree.z], tree));
    assert(!nearTree([tree.x, 0.83, tree.z + 2.81], tree));
    assert(!nearTree([tree.x, 4, tree.z], tree));
    const round = harvestRound(tree, 100);
    assert.equal(timingZone(round, 100), "red");
    assert.equal(timingZone(round, round.greenAt), "green");
    assert.equal(timingZone(round, round.expiresAt), "red");
  }
});

test("every species ships with a Blender tail joint and a rendered inventory icon", () => {
  for (const id of [...Object.keys(FISH_LOOKS), ...MORPH_FISH]) {
    const asset = (ext) =>
      readFileSync(new URL(`../public/assets/fish/${id}.${ext}`, import.meta.url));
    const model = asset("glb");
    const gltf = JSON.parse(model.toString("utf8", 20, 20 + model.readUInt32LE(12)));
    if (MORPH_FISH.includes(id)) {
      for (const mesh of gltf.meshes)
        assert.ok(mesh.primitives.every((p) => p.targets.length === 1));
    } else assert.ok(gltf.nodes.some((part) => part.name === "Caudal_" + id));
    assert.equal(asset("webp").toString("ascii", 8, 12), "WEBP");
  }
});

test("all six species have distinct skins, finite fin rays and a closed jaw", () => {
  const looks = Object.values(FISH_LOOKS);
  assert.equal(new Set(looks.map(skin)).size, 6);
  for (const look of looks) {
    assert(profile(look, 1) < 0.001);
    assert(profile(look, 0.5) > profile(look, 0));
    for (const fin of ["dorsal", "anal", "tail", "pectoral"]) {
      assert(rays(look, fin).flat(2).every(Number.isFinite));
    }
  }
});
