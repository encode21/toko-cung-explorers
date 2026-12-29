import assert from "node:assert/strict";
import { test } from "node:test";
import { AnimationMixer, Box3, Vector3 } from "three";
import { petLoader } from "./pet-assets.mjs";
import { worldPetRig } from "../src/game/pets/companion.ts";
import { animatePet, tricks, tricksFor } from "../src/game/pets/tricks.ts";
import { kinds } from "../src/game/pets/model.ts";

const idle = { speed: 0, sit: 0, happy: Infinity, roll: 0 };
const distances = [3, 14, 40];
const counts = [20532, 11990, 4794];
const parts = (rig) => rig.root.getObjectsByProperty("isSkinnedMesh", true);
const point = (rig, bone) => rig.root.getObjectByName(bone).getWorldPosition(new Vector3());

function tick(rig, distance, pose = {}, trick) {
  rig.root.position.set(0, 0, 0);
  animatePet(rig, 0, 1 / 60, 0, { ...idle, distance, ...pose }, trick);
  rig.root.updateMatrixWorld(true);
}

async function spawn(stage, distance, accessory = 1) {
  const rig = worldPetRig("nila", stage, accessory);
  tick(rig, distance);
  await rig.ready;
  return rig;
}

test("Nila loads only the requested LOD and never shares its skeleton or cache with Kirana", async () => {
  // Start both before the download resolves to compare the same frame.
  const [far, control] = await Promise.all([spawn(3, 40), spawn(3, 40)]);
  const kirana = worldPetRig("kirana", 3, 1);
  await kirana.ready;
  assert.deepEqual(
    petLoader.mock.calls.map((c) => c.arguments[0]),
    ["/assets/pets/nila/LOD2.glb", "/assets/pets/kirana/LOD0.glb?v=2"],
  );
  assert.equal(parts(far)[0].skeleton.bones.length, 29);
  assert.equal(parts(kirana)[0].skeleton.bones.length, 30);
  const paw = far.root.getObjectByName("ForePawL");
  assert.notEqual(paw, control.root.getObjectByName("ForePawL"));
  for (const [distance, level] of [
    [21, 2],
    [14, 1],
    [9, 1],
    [3, 0],
    [9, 0],
    [12, 1],
    [40, 2],
  ]) {
    for (let i = 0; i < 13; i++) {
      tick(far, distance, { speed: 2 });
      tick(control, 40, { speed: 2 });
    }
    await far.ready;
    assert.equal(far.root.userData.lod, level);
    assert.equal(
      parts(far).reduce((n, m) => n + m.geometry.index.count / 3, 0),
      counts[level],
    );
    assert.equal(far.root.getObjectByName("ForePawL"), paw);
    for (const name of ["Head", "Charm", "ForePawL", "Tail3"])
      assert.ok(point(far, name).distanceTo(point(control, name)) < 1e-6, name);
  }
  assert.equal(petLoader.mock.calls.length, 4);
  for (const rig of [far, kirana, control]) rig.dispose();
});

test("all eight Nila actions move the shipped skin at every LOD and return to idle", async (t) => {
  const spy = t.mock.method(AnimationMixer.prototype, "clipAction");
  let reference;
  for (const distance of distances) {
    const rig = await spawn(3, distance, 3);
    const actions = spy.mock.calls.map((call) => call.result);
    spy.mock.resetCalls();
    const skin = parts(rig);
    const signature = {
      parts: skin.map((m) => [
        m.material.name,
        m.skeleton.bones.map((b) => b.name),
        m.skeleton.boneInverses.map((m) => m.toArray()),
      ]),
      actions: actions.map((a) => [
        a.getClip().name,
        a.getClip().duration,
        a.getClip().tracks.map((t) => t.name),
      ]),
    };
    reference ??= signature;
    assert.deepEqual(signature, reference);
    assert.equal(actions.length, 8);
    const scale = rig.root.scale.x;
    for (const [name, pose, id] of [
      ["Idle", {}],
      ["Walk", { speed: 0.52 }],
      ["Run", { speed: 1.9 }],
      ["Jump", {}, "jump"],
      ["Happy", { happy: 1.3 }],
      ["Sleep", { sit: 1, idleSeconds: 8 }],
      ["Fly Idle", {}, "hover"],
      ["Fly Forward", {}, "glide"],
      ["Idle", {}],
    ]) {
      const samples = [];
      for (let i = 0; i < 90; i++) {
        tick(rig, distance, pose, id && { id, progress: i / 180 });
        if (i >= 45) samples.push(point(rig, "ForePawL").y / scale);
      }
      const active = actions.filter((a) => a.getEffectiveWeight() > 0.98);
      assert.deepEqual(
        active.map((a) => a.getClip().name),
        [name],
      );
      assert.equal(rig.root.getObjectByName("PetHeart").visible, name === "Happy");
      if (name === "Walk" || name === "Run") {
        assert.ok(Math.min(...samples) < 0.095 && Math.max(...samples) > 0.126, name);
      }
      if (name === "Jump" || name.startsWith("Fly")) assert.ok(samples.at(-1) > 0.19, name);
      if (name === "Sleep") assert.ok(point(rig, "Head").y < 0.55 * scale);
      if (name === "Idle") assert.ok(Math.abs(samples.at(-1) - 0.091) < 0.002);
    }
    rig.dispose();
  }
});

test("Nila matches cat heights, keeps contact during rolls and responds to both pages of tricks", async () => {
  for (const kind of kinds) {
    for (const id of ["hover", "glide"])
      assert.equal(tricksFor(kind).includes(id), kind === "nila");
  }
  assert.equal(tricksFor("nila").length, 10);
  for (const stage of [0, 1, 2, 3]) {
    const rig = await spawn(stage, 3);
    const coat = parts(rig)[0];
    let peak = 0;
    const bounds = () => new Box3().setFromObject(coat, true);
    for (let i = 0; i < 240; i++) {
      tick(rig, 3);
      if (i % 8 === 0) peak = Math.max(peak, bounds().max.y);
    }
    const target = [0.211, 0.52, 0.65, 0.73][stage];
    assert.ok(Math.abs(peak - target) < 0.012, "peak " + peak);
    const scale = rig.root.scale.x;
    for (const id of tricksFor("nila")) {
      const frames = Math.round(60 * tricks[id][1]);
      for (let i = 0; i <= frames / 2; i++) {
        tick(rig, 3, {}, { id, progress: i / frames });
        if ((id === "roll" || id === "playDead") && i % 6 === 0)
          assert.ok(Math.abs(bounds().min.y) < 0.008, id);
      }
      if (id === "look") assert.ok(rig.root.getObjectByName("Head").rotation.x < -1.2);
      if (id === "sit") assert.ok(point(rig, "Lift").y < 0.24 * scale);
      if (id === "playDead") assert.ok(point(rig, "ForePawL").y > point(rig, "Head").y);
      if (id === "glide") assert.ok(rig.root.position.z > 0.3 * scale);
      for (let i = 0; i < 45; i++) tick(rig, 3);
      assert.ok(Math.abs(point(rig, "ForePawL").y / scale - 0.091) < 0.004, id);
      assert.deepEqual(rig.root.position.toArray(), [0, 0, 0]);
    }
    rig.dispose();
  }
});
