import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Group, Vector3 } from "three";
import { companionRig, positionRider, worldPetRig } from "../src/game/pets/companion.ts";

const limbs = ["FrontLeft", "FrontRight", "RearLeft", "RearRight"];

test("each gorilla limb has one blended coat with the adult markings in its vertex colours", (t) => {
  for (const stage of [0, 1, 2, 3]) {
    const rig = companionRig("gorila", stage);
    t.after(() => rig.dispose());
    for (const name of limbs) {
      const [coat, ...duplicates] = rig.root.getObjectsByProperty("name", name + "Coat");
      assert.ok(coat?.isSkinnedMesh && !duplicates.length, name);
      const { bones } = coat.skeleton;
      const { position, color, skinIndex, skinWeight } = coat.geometry.attributes;
      const upper = bones.findIndex((b) => b.name === name + "Upper");
      const lower = bones.findIndex((b) => b.name === name + "Lower");
      assert.ok(upper >= 0 && lower >= 0);
      let blended = false,
        darkest = Infinity,
        lightest = 0;
      for (let i = 0; i < position.count; i++) {
        let sum = 0,
          a = 0,
          b = 0;
        for (let j = 0; j < skinWeight.itemSize; j++) {
          const index = skinIndex.getComponent(i, j);
          const weight = skinWeight.getComponent(i, j);
          sum += weight;
          if (index === upper) a += weight;
          if (index === lower) b += weight;
        }
        assert.ok(Math.abs(sum - 1) < 1e-5, "normalised joint weights");
        if (a > 0 && b > 0) blended = true;
        const light = (color.getX(i) + color.getY(i) + color.getZ(i)) / 3;
        darkest = Math.min(darkest, light);
        lightest = Math.max(lightest, light);
      }
      assert.ok(blended, name + " must bend across the joint");
      if (stage === 3) assert.ok(darkest < 0.18 && lightest > 0.35, name + " dark and silver fur");
    }
  }
});

// Sample the actual support surfaces in world space. Pivot heights differ
// between feet and fists and do not account for fingers rolling onto the floor.
function gait(t, speed, sit = 0) {
  const rig = companionRig("gorila", 3);
  t.after(() => rig.dispose());
  const paws = limbs.map((name) => rig.root.getObjectByName(name + "Paw"));
  const coats = limbs.map((name) => rig.root.getObjectByName(name + "Coat")).filter(Boolean);
  const box = new Box3();
  const samples = [];
  for (let frame = 0; frame < 150; frame++) {
    rig.animate(frame / 60, 1 / 60, { speed, sit, roll: 0, happy: Infinity });
    if (frame < 60) continue;
    rig.root.updateMatrixWorld(true);
    const heights = paws.map((p) => box.setFromObject(p, true).min.y);
    const floor = Math.min(...heights);
    assert.ok(floor > -0.015, "knuckles or toes clipped through the floor");
    if (frame % 6 === 0) {
      for (const coat of coats) {
        assert.ok(
          box.setFromObject(coat, true).min.y > -0.015,
          coat.name + " clipped through the floor",
        );
      }
    }
    samples.push({
      floor,
      hands: heights.slice(0, 2),
      shift: rig.body.position.x,
      spread: Math.abs(paws[0].position.x - paws[1].position.x),
    });
  }
  return samples;
}

test("walking loads alternate arms, while sitting brings both planted hands inward", (t) => {
  const steps = gait(t, 1);
  assert.ok(
    steps.every((s) => s.floor < 0.015),
    "a walk keeps at least one contact",
  );
  for (const [index, sign] of [
    [0, 1],
    [1, -1],
  ]) {
    assert.ok(
      steps.some(
        ({ hands, shift }) =>
          hands[index] < 0.01 && hands[1 - index] > 0.04 && shift * sign > 0.005,
      ),
      "weight moves over the supporting hand",
    );
  }
  const spread = Math.min(...steps.map((s) => s.spread));
  for (const rest of gait(t, 0, 1)) {
    assert.ok(rest.spread < spread - 0.01);
    assert.ok(rest.hands.every((y) => Math.abs(y) < 0.015));
  }
});

test("a gorilla bound briefly clears the floor between landings", (t) => {
  const run = gait(t, 4.8);
  const airborne = run.filter((s) => s.floor > 0.01);
  assert.ok(airborne.length > 1 && airborne.length < run.length / 2);
  assert.ok(run.some((s, i) => i > 0 && s.floor < 0.01 && run[i - 1].floor > 0.01));
});

test("an adult gorilla carries the player at its usual size and keeps the other hand free", (t) => {
  const rig = worldPetRig("gorila", 3, 1, true);
  const follower = worldPetRig("gorila", 3, 1);
  const teen = worldPetRig("gorila", 2, 1, true);
  for (const model of [rig, follower, teen]) t.after(() => model.dispose());
  assert.ok(rig.grip);
  assert.equal(follower.grip, undefined);
  assert.equal(teen.grip, undefined);
  assert.deepEqual(rig.root.scale, follower.root.scale);

  const seat = new Group(),
    box = new Box3(),
    waist = new Vector3();
  const paws = limbs.map((name) => rig.root.getObjectByName(name + "Paw"));
  let time = 0;
  function sample(speed, jumping = false, frames = 105) {
    const motion = [];
    for (let i = 0; i < frames; i++) {
      time += 1 / 60;
      rig.animate(time, 1 / 60, { speed, jumping, sit: 0, roll: 0, happy: Infinity });
      rig.root.updateMatrixWorld(true);
      positionRider(seat, rig);
      waist.set(0, 0.61, 0).applyQuaternion(seat.quaternion).add(seat.position);
      assert.ok(box.setFromObject(paws[0], true).containsPoint(waist));
      assert.ok(rig.grip.getWorldPosition(new Vector3()).distanceTo(waist) < 1e-6);
      assert.ok(seat.position.y > 0.5);
      const [free, left, right] = paws.slice(1).map((paw) => box.setFromObject(paw, true).min.y);
      motion.push({ free, left, right, height: waist.y, floor: Math.min(free, left, right) });
    }
    return motion;
  }
  const rest = sample(0, false, 5).at(-1);
  const walk = sample(1.2);
  assert.ok(walk.every((s) => Math.abs(s.floor) < 0.02));
  for (const step of [walk, sample(8)]) {
    for (const limb of ["free", "left", "right"]) {
      assert.ok(
        step.some((s) => Math.abs(s[limb]) < 0.02),
        limb + " plants",
      );
      assert.ok(
        step.some((s) => s[limb] > 0.26),
        limb + " recovers",
      );
    }
  }
  const jump = sample(8, true, 18).at(-1);
  assert.ok(jump.height > rest.height + 0.55 && jump.free > 1.5);
  const landed = sample(0, false, 45).at(-1);
  assert.ok(Math.abs(landed.height - rest.height) < 0.09 && Math.abs(landed.free) < 0.02);
});
