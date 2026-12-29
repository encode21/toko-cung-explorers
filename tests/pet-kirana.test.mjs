import assert from "node:assert/strict";
import { test } from "node:test";
import { Group, Vector3 } from "three";
import { petLoader, readPet } from "./pet-assets.mjs";
import { positionRider, worldPetRig } from "../src/game/pets/companion.ts";
import { animatePet, tricksFor } from "../src/game/pets/tricks.ts";

const base = { speed: 0, sit: 0, happy: Infinity, roll: 0, distance: 3 };
const counts = [22300, 10266, 4328];
const levels = [3, 14, 40];
const dt = 1 / 60;
const skins = (root) => root.getObjectsByProperty("isSkinnedMesh", true);
const triangles = (root) => skins(root).reduce((n, mesh) => n + mesh.geometry.index.count / 3, 0);
const advance = (rig, frames, pose = {}) => {
  for (let i = 0; i < frames; i++) rig.animate(i * dt, dt, { ...base, ...pose });
  rig.root.updateMatrixWorld(true);
};
const point = (rig, name) => rig.root.getObjectByName(name).getWorldPosition(new Vector3());

test("Kirana exports have identical skin bindings and six ground clips at all three resolutions", async () => {
  let reference;
  for (const level of levels.keys()) {
    const { scene, animations } = await readPet(`/assets/pets/kirana/LOD${level}.glb`);
    assert.deepEqual(animations.map((a) => a.name).sort(), [
      "Happy",
      "Idle",
      "Jump",
      "Run",
      "Sleep",
      "Walk",
    ]);
    assert.equal(triangles(scene), counts[level]);
    const signature = {
      skin: skins(scene).map((m) => [
        m.material.name,
        m.skeleton.bones.map((b) => b.name),
        m.skeleton.boneInverses.map((mat) => mat.toArray()),
      ]),
      clips: animations.map((a) => [a.name, a.duration, a.tracks.map((t) => t.name)]),
    };
    assert.equal(signature.skin.length, 3);
    assert.equal(signature.skin[0][1].length, 30);
    reference ??= signature;
    assert.deepEqual(signature, reference);
  }
});

test("first sight loads only the requested detail, shares in-flight work and ignores stale results", async () => {
  const far = worldPetRig("kirana", 3, 3);
  const leaving = worldPetRig("kirana", 3, 3);
  const approaching = worldPetRig("kirana", 3, 3);
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  petLoader.mock.mockImplementationOnce(async (url) => {
    await gate;
    return readPet(url);
  });
  for (const rig of [far, leaving, approaching]) advance(rig, 1, { distance: 40 });
  assert.deepEqual(
    petLoader.mock.calls.map((call) => call.arguments[0]),
    ["/assets/pets/kirana/LOD2.glb?v=2"],
  );
  const old = [far.ready, leaving.ready, approaching.ready];
  leaving.dispose();
  advance(approaching, 1);
  await approaching.ready;
  assert.equal(triangles(approaching.root), counts[0]);
  release();
  await Promise.all(old);
  assert.equal(triangles(leaving.root), 0);
  assert.equal(triangles(far.root), counts[2]);
  assert.equal(triangles(approaching.root), counts[0]);
  assert.notEqual(
    skins(far.root)[0].skeleton.bones[1],
    skins(approaching.root)[0].skeleton.bones[1],
  );
  far.dispose();
  approaching.dispose();
});

test("a running rider retains its bones, stride and seat across LOD changes and camera jitter", async () => {
  const rig = worldPetRig("kirana", 3, 3, true);
  const control = worldPetRig("kirana", 3, 3, true);
  await Promise.all([rig.ready, control.ready]);
  const seat = new Group(),
    reference = new Group();
  const paw = rig.root.getObjectByName("ForePawL");
  for (const [distance, level] of [
    [3, 0],
    [9, 0],
    [14, 1],
    [9, 1],
    [40, 2],
    [21, 2],
    [14, 1],
    [3, 0],
  ]) {
    advance(rig, 17, { distance, speed: 8 });
    advance(control, 17, { speed: 8 });
    await rig.ready;
    assert.equal(triangles(rig.root), counts[level]);
    assert.equal(rig.root.getObjectByName("ForePawL"), paw);
    positionRider(seat, rig);
    positionRider(reference, control);
    assert.ok(seat.position.distanceTo(reference.position) < 1e-6);
    assert.ok(point(rig, "ForePawL").distanceTo(point(control, "ForePawL")) < 1e-6);
    assert.ok(seat.position.y > 0.94 && seat.position.y < 1.11);
    assert.deepEqual(seat.scale.toArray(), [1, 1, 1]);
  }
  control.dispose();
  advance(rig, 3, { speed: 8 });
  assert.equal(triangles(rig.root), counts[0]);
  rig.dispose();
});

test("Kirana walks and gallops with planted paws, then jumps without adding a second physics arc", async () => {
  for (const distance of levels) {
    const rig = worldPetRig("kirana", 3, 3, true);
    advance(rig, 1, { distance });
    await rig.ready;
    for (const speed of [1.2, 6.4, 8]) {
      advance(rig, 48, { distance, speed });
      let contacts = 0,
        lifts = 0,
        previous;
      for (let i = 0; i < 90; i++) {
        advance(rig, 1, { distance, speed });
        const foot = point(rig, "ForePawL");
        const z = foot.z + speed * dt * i;
        if (foot.y < 0.136) {
          if (previous !== undefined) {
            assert.ok(Math.abs(z - previous) < 0.012, `slip at ${speed} m/s: ${z - previous}`);
            contacts++;
          }
          previous = z;
        } else {
          previous = undefined;
          if (foot.y > 0.19) lifts++;
        }
      }
      assert.ok(contacts > 5 && lifts > 5);
    }
    const seat = new Group();
    advance(rig, 60, { distance, jumping: true });
    const tail = point(rig, "Tail3");
    advance(rig, 20, { distance, jumping: true });
    assert.ok(tail.distanceTo(point(rig, "Tail3")) < 1e-5);
    positionRider(seat, rig);
    assert.ok(seat.position.y < 1.1);
    for (const name of ["ForePawL", "ForePawR", "HindPawL", "HindPawR"])
      assert.ok(point(rig, name).y > 0.16, name);
    advance(rig, 50, { distance });
    assert.ok(Math.abs(point(rig, "ForePawL").y - 0.13468) < 0.001);
    rig.dispose();
  }
});

test("Kirana idles, sleeps, wakes and celebrates, with a single lift for the jump trick", async () => {
  for (const distance of levels) {
    const rig = worldPetRig("kirana", 3, 3);
    advance(rig, 1, { distance });
    await rig.ready;
    advance(rig, 30, { distance });
    const head = point(rig, "Head");
    advance(rig, 20, { distance });
    assert.ok(head.distanceTo(point(rig, "Head")) > 0.001);
    advance(rig, 110, { distance, sit: 1, idleSeconds: 8 });
    assert.ok(point(rig, "Head").y < head.y - 0.1);
    advance(rig, 40, { distance, happy: 1.3 });
    assert.ok(point(rig, "Head").y > head.y + 0.1);
    assert.equal(rig.root.getObjectByName("PetHeart").visible, true);
    advance(rig, 50, { distance });
    assert.equal(rig.root.getObjectByName("PetHeart").visible, false);
    for (const id of tricksFor("kirana")) {
      for (let i = 0; i <= 30; i++) {
        rig.root.position.set(0, 0, 0);
        animatePet(rig, i * dt, dt, 0, { ...base, distance }, { id, progress: i / 60 });
      }
      const p = point(rig, "Lift");
      if (id === "jump") assert.ok(p.y > 0.8 && p.y < 0.93);
      if (id === "sit") assert.ok(p.y < 0.41);
      if (id === "roll") assert.ok(p.y > 1);
      if (id === "spin") assert.ok(rig.root.rotation.y > 3);
      if (id === "come") assert.ok(rig.root.position.z > 0.3);
      rig.root.position.set(0, 0, 0);
      animatePet(rig, 1, dt, 0, { ...base, distance });
      advance(rig, 45, { distance });
      assert.ok(point(rig, "Lift").y < 0.48);
    }
    rig.dispose();
  }
});
