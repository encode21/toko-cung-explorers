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

test("two neighbours at a similar distance do not keep swapping rigs", () => {
  const c = [at("a", 5), at("b", 4)];
  assert.deepEqual([...selectNear(P, c, new Set(["a"]), 1)], ["a"]);
  assert.deepEqual([...selectNear(P, [at("a", 7), at("b", 4)], new Set(["a"]), 1)], ["b"]);
});

test("caps per tier", () => {
  assert.deepEqual([lodCap("LOW"), lodCap("MEDIUM"), lodCap("HIGH")], [1, 3, 3]);
});

test("tablets keep the speaker and nearest neighbours within the detail budget", () => {
  const cap = lodCap("MEDIUM", true);
  assert.equal(cap, 3);
  assert.equal(lodCap("LOW", true), 1);
  assert.equal(lodCap("HIGH", true, false), 1);
  assert.equal(lodCap("HIGH", false, false), 3);
  const crowd = [at("a", 1), at("b", 2), at("c", 3), { ...at("speaker", 4), speaking: true }];
  assert.deepEqual([...selectNear(P, crowd, new Set(), lodCap("LOW", true))], ["speaker"]);
  assert.deepEqual([...selectNear(P, crowd, new Set(), cap)], ["speaker", "a", "b"]);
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
  const { AnimationMixer, Box3, Vector3 } = await import("three");
  const bytes = await readFile(new URL("../public/assets/characters/crowd.glb", import.meta.url));
  const { scene, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), "");
  // Test the baked colours in bind pose. A flat material tint erases both irises.
  scene.updateMatrixWorld(true);
  const actor = scene.getObjectByName("npc-hijab-a");
  const { color } = actor.geometry.attributes;
  const sides = new Set();
  const point = new Vector3();
  for (let i = 0; i < color.count; i++) {
    actor.getVertexPosition(i, point).applyMatrix4(actor.matrixWorld);
    if (point.y < 1.8 || point.y > 2 || point.z < 0.27 || Math.abs(point.x) > 0.2) continue;
    if (color.getX(i) + color.getY(i) + color.getZ(i) < 0.1) sides.add(Math.sign(point.x));
  }
  assert(sides.has(-1) && sides.has(1));
  const mixer = new AnimationMixer(scene);
  for (const name of [
    "Idle",
    "Walk",
    "Run",
    "Talk",
    "Sit",
    "CarryWalk",
    "CarryIdle",
    "Drink",
    "Wave",
    "UsePhone",
    "PickItem",
    "Checkout",
  ]) {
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

test("shopkeepers keep the player's face and hands and remove private accessories on reuse", async () => {
  const { readFile } = await import("node:fs/promises");
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const { MeshoptDecoder } = await import("three/addons/libs/meshopt_decoder.module.js");
  const { createExplorerRig, EXPLORER_URL } = await import("../src/game/avatar/explorer-rig.ts");
  const { DEFAULT_EXPLORER } = await import("../src/identity/explorer.ts");
  const bytes = await readFile(new URL("../public" + EXPLORER_URL, import.meta.url));
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), "");
  const rig = createExplorerRig(scene, []);
  const parts = ["Head_skin", "RightWrist_skin"].map((name) => rig.scene.getObjectByName(name));
  const placket = rig.scene.getObjectByName("Wardrobe_top_overshirt_Body_trim");
  for (const id of ["npc_daily_cung", "npc-ko-asu"]) {
    const avatar = NPC_AVATARS[id];
    assert(avatar.explorer);
    rig.apply(avatar.explorer, false, avatar);
    for (const part of parts) {
      assert(part.visible);
      assert.equal(part.geometry, scene.getObjectByName(part.name).geometry);
    }
    for (const joint of ["Head", "Body"]) {
      const details = rig.scene.getObjectsByProperty("name", "Shopkeeper_" + joint);
      assert.equal(details.length, 1);
      assert.equal(details[0].parent.name, joint);
    }
    assert.equal(placket.visible, false);
  }
  rig.apply({ ...DEFAULT_EXPLORER, top: "overshirt" });
  assert(placket.visible);
  assert(!rig.scene.getObjectByName("Shopkeeper_Head"));
  assert(!rig.scene.getObjectByName("Shopkeeper_Body"));
  rig.dispose();
});
