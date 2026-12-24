import { test } from "node:test";
import assert from "node:assert/strict";
import { selectNear, lodCap } from "../src/game/npc/lod.ts";
import { NPC_AVATARS, npcExplorerLook } from "../src/identity/characters.ts";

const P = { x: 0, z: 0 };
const at = (id, x) => ({ id, x, z: 0 });

test("hysteresis: enter at 12, leave at 15", () => {
  assert.equal(selectNear(P, [at("a", 13)], new Set(), 10).size, 0);
  assert.equal(selectNear(P, [at("a", 11)], new Set(), 10).size, 1);
  assert.equal(selectNear(P, [at("a", 14)], new Set(["a"]), 10).size, 1);
  assert.equal(selectNear(P, [at("a", 16)], new Set(["a"]), 10).size, 0);
});

test("cap keeps the nearest", () => {
  const c = [at("far", 10), at("mid", 5), at("near", 1)];
  assert.deepEqual([...selectNear(P, c, new Set(), 2)].sort(), ["mid", "near"]);
  assert.equal(selectNear(P, c, new Set(), 0).size, 0);
});

test("caps per tier", () => {
  assert.deepEqual([lodCap("LOW"), lodCap("MEDIUM"), lodCap("HIGH")], [4, 6, 10]);
});

test("explorer twin keeps colours and skips mascots", () => {
  const look = npcExplorerLook("npc-shopper-2");
  assert.equal(look.explorer.colors.skin, "#d9a47a");
  assert.equal(look.explorer.colors.jacket, "#4fb39a");
  assert.equal(npcExplorerLook("npc-shopper-1").explorer.gender, "female");
  assert.equal(npcExplorerLook("npc_daily_cung"), null);
  assert.equal(npcExplorerLook("npc-wali-kota"), null);
  assert.equal(npcExplorerLook("npc-courier").explorer.headwear, "baseball-cap");
});

test("only the officer wears the police uniform, and players cannot save it", async () => {
  const { normalizeAvatar } = await import("../src/identity/avatar.ts");
  const uniformed = Object.keys(NPC_AVATARS).filter((id) => NPC_AVATARS[id].uniform);
  assert.deepEqual(uniformed, ["npc-polisi"]);
  assert.equal(normalizeAvatar(NPC_AVATARS["npc-polisi"]).uniform, undefined);
});

test("each Explorer NPC has one low-poly skinned draw with the same animation skeleton", async () => {
  const { readFile } = await import("node:fs/promises");
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const { MeshoptDecoder } = await import("three/addons/libs/meshopt_decoder.module.js");
  const { AnimationMixer, Box3 } = await import("three");
  const bytes = await readFile(new URL("../public/assets/characters/crowd.glb", import.meta.url));
  const { scene, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), "");
  const mixer = new AnimationMixer(scene);
  for (const name of ["Idle", "Walk", "Run", "Talk", "Sit", "CarryWalk"]) {
    const clip = animations.find((c) => c.name === name);
    assert(clip, name);
    for (const track of clip.tracks)
      assert(scene.getObjectByName(track.name.split(".")[0])?.isBone, track.name);
  }
  mixer.clipAction(animations.find((c) => c.name === "Walk")).play();
  mixer.update(0.2);
  scene.updateMatrixWorld(true);
  const ids = Object.keys(NPC_AVATARS).filter(
    (id) => (npcExplorerLook(id) ?? NPC_AVATARS[id]).explorer,
  );
  assert.equal(scene.getObjectsByProperty("isMesh", true).length, ids.length);
  for (const id of ids) {
    const mesh = scene.getObjectByName(id);
    assert(mesh.isSkinnedMesh && !Array.isArray(mesh.material), id);
    assert(mesh.geometry.index.count / 3 <= 8000, id);
    const { min, max } = new Box3().setFromObject(mesh, true);
    assert(Math.abs(min.y) < 0.15 && max.y > 2 && max.y < 3, id);
  }
});
