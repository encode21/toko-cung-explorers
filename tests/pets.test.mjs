import { test } from "node:test";
import { Box3 } from "three";
import { companionRig } from "../src/game/pets/companion.ts";
import assert from "node:assert/strict";
import {
  appearance,
  decodePet,
  stageFor,
  isPetLook,
  kinds,
  levelFor,
  createFollower,
  follow,
  followStop,
  petLook,
  strayPosition,
  strayTarget,
} from "../src/game/pets/model.ts";

test("pet looks round-trip across the network at every growth stage", () => {
  for (const kind of kinds)
    for (let stage = 0; stage <= 4; stage++)
      for (const accessory of [1, 2, 3]) {
        const look = appearance(kind, stage, accessory);
        assert.ok(isPetLook(look));
        assert.deepEqual(decodePet(look), { kind, stage, accessory });
      }
  assert.equal(appearance("feniks", 4, 3), 138);
  assert.equal(appearance("naga_merah", 0), 139);
  assert.equal(appearance("raptor", 0), 154);
  for (const invalid of [NaN, 0, -1, 1.5, 169, {}, "3"]) assert.equal(isPetLook(invalid), false);
  assert.deepEqual([0, 74, 75, 224, 225, 434, 435, 9999].map(stageFor), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.equal(levelFor(99999), 30);
});

test("each companion can grow, walk, idle and roll with bounded geometry", () => {
  for (const kind of kinds)
    for (const stage of [0, 1, 2, 3, 4]) {
      const rig = companionRig(kind, stage, stage === 3 ? 3 : 1);
      for (const speed of [0, 3]) {
        rig.animate(1, 0.016, { speed, sit: speed ? 0 : 1, roll: speed ? 0.46 : 0, happy: 1 });
        const box = new Box3().setFromObject(rig.root);
        assert.ok(
          !box.isEmpty() &&
            [...box.min.toArray(), ...box.max.toArray()].every(
              (v) => Number.isFinite(v) && Math.abs(v) < (kind === "naga_merah" ? 3.8 : 3),
            ),
          kind,
        );
      }
      rig.dispose();
    }
});

test("a running dragon stays grounded and only unfolds its wings while flying", () => {
  const pose = { speed: 7, sit: 0, roll: 0, happy: Infinity };
  for (const mounted of [false, true]) {
    const rig = companionRig("naga", 3, 1, mounted);
    const wings = ["WingLeft", "WingRight"].map((name) => rig.root.getObjectByName(name));
    for (const flying of [false, true, false]) {
      for (let j = 0; j < 60; j++) rig.animate(j / 60, 1 / 60, pose, flying);
      for (const wing of wings) assert.equal(Boolean(wing?.visible), mounted && flying);
      if (!mounted || !flying) assert.ok(rig.body.position.y < 0.7);
    }
    rig.dispose();
  }
});

test("a flying mount unfolds both wings smoothly and folds them again on landing", () => {
  for (const kind of ["feniks", "pegasus"]) {
    const rig = companionRig(kind, 3, 3, true);
    const left = rig.root.getObjectByName("WingLeft");
    const right = rig.root.getObjectByName("WingRight");
    const pose = { speed: 6, sit: 0, roll: 0, happy: Infinity };
    const widths = [];
    let last;
    for (let i = 0; i < 210; i++) {
      rig.animate(i / 60, 1 / 60, pose, i >= 30 && i < 135);
      rig.root.updateMatrixWorld();
      if (last) assert.ok(left.quaternion.angleTo(last) < 0.36, kind);
      last = left.quaternion.clone();
      assert.ok(Math.abs(left.rotation.z + right.rotation.z) < 0.001, kind);
      const box = new Box3().setFromObject(rig.body, true);
      widths.push(box.max.x - box.min.x);
    }
    assert.ok(widths[29] < 1.75 && Math.max(...widths) > 3.1 && widths.at(-1) < 1.75, kind);
    rig.dispose();
  }
});

test("a phoenix grows longer tail feathers and a broader, articulated wingspan", () => {
  const lengths = [],
    spans = [];
  for (const stage of [0, 1, 2, 3]) {
    const rig = companionRig("feniks", stage);
    const pose = { speed: 0, sit: 0, roll: 0, happy: Infinity };
    const wing = rig.root.getObjectByName("WingRight");
    const tips = wing.getObjectByName("Primaries");
    const tails = rig.body.children.filter((p) => p.name === "TailFeathers");
    const width = [],
      lag = [];
    for (let i = 0; i < 60; i++) {
      rig.animate(i / 30, 1 / 30, pose);
      rig.root.updateMatrixWorld();
      const box = new Box3().setFromObject(rig.body, true);
      width.push(box.max.x - box.min.x);
      lag.push(tips.rotation.z - wing.rotation.z);
    }
    assert.equal(tails.length, 3);
    assert.ok(Math.max(...lag) - Math.min(...lag) > 0.4);
    assert.notEqual(tails[1].rotation.x, tails[2].rotation.x);
    // Compare the actual proportions before the growth scale is applied.
    lengths.push(-new Box3().setFromObject(tails[0], true).min.z / rig.root.scale.x);
    spans.push(Math.max(...width) / rig.root.scale.x);
    rig.dispose();
  }
  for (let i = 1; i < 4; i++) {
    assert.ok(lengths[i] > lengths[i - 1]);
    assert.ok(spans[i] > spans[i - 1]);
  }
});

test("four-pawed companions plant their feet, lift each paw in turn and keep their happy reaction", () => {
  for (const kind of ["oyen", "persia", "shiba", "husky", "naga", "panda", "gorila", "pegasus"]) {
    const rig = companionRig(kind, 3, 2);
    const paws = ["FrontLeft", "FrontRight", "RearLeft", "RearRight"].map((name) =>
      rig.root.getObjectByName(name + (kind === "pegasus" ? "Hoof" : "Paw")),
    );
    const lifted = new Set();
    const pose = { sit: 0, speed: 0, roll: 0, happy: Infinity };
    for (let frame = 0; frame < 100; frame++) {
      rig.animate(frame / 60, 1 / 60, {
        ...pose,
        speed: frame < 2 ? 0 : 1.5,
        sit: frame === 1 ? 1 : 0,
      });
      rig.root.updateMatrixWorld();
      const heights = paws.map((p) => new Box3().setFromObject(p, true).min.y);
      assert.ok(Math.min(...heights) > -0.01 && Math.min(...heights) < 0.015, kind);
      if (frame < 2) assert.ok(Math.max(...heights) < 0.01, kind);
      heights.forEach((h, j) => {
        if (h > 0.045) lifted.add(j);
      });
    }
    assert.equal(lifted.size, 4, kind);
    const heart = rig.root.getObjectByName("PetHeart");
    assert.equal(heart.visible, false);
    rig.animate(2, 1 / 60, { ...pose, happy: 0.3 });
    assert.equal(heart.visible, true);
    rig.animate(4, 1 / 60, { ...pose, happy: 2.3 });
    assert.equal(heart.visible, false);
    rig.dispose();
  }
});

const layout = { origin: [6000, 0, 3000], house_spacing: 24, house_offset: 18 };

test("the stray waits where WorldPets checks the player's position", () => {
  const at = (number) => strayPosition({ layout, home: { gang: 1, number } }, [10.4, 3.4]);
  assert.deepEqual(at(1), [5992.4, 0, 3013.4]);
  assert.deepEqual(at(2), [6007.6, 0, 3013.4]);
  assert.deepEqual(at(3), [5992.4, 0, 3037.4]);
});

test("the stray warms up with trust and never leaves the feeding reach", () => {
  const spot = [0, 0, 0];
  assert.ok(strayTarget(0, spot, [1, 0, 0])[0] < 0, "shy: backs away");
  assert.ok(strayTarget(1, spot, [5, 0, 0])[0] > 1, "curious: comes closer");
  assert.ok(strayTarget(2, spot, [5, 0, 0])[0] > strayTarget(1, spot, [5, 0, 0])[0]);
  assert.deepEqual(strayTarget(2, spot, [20, 0, 0]), spot);
  for (const trust of [0, 1, 2])
    for (let d = 0; d < 9; d += 0.25)
      // Server reach is 4 m around the spot; the button shows within 2.6 m of the cat.
      if (Math.abs(strayTarget(trust, spot, [d, 0, 0])[0] - d) < 0.9)
        assert.ok(d <= 4, `trust ${trust} at ${d} m`);
});

test("the cat follows the owner's footsteps around a corner and stops beside them", () => {
  const f = createFollower([0, 0, 0], 0);
  const walk = (x, z, seconds) => {
    for (let i = 0; i < seconds * 60; i++) follow(f, [x(i / 60), 0, z(i / 60)], 0, 1 / 60);
  };
  walk(
    () => 0,
    (t) => t * 4,
    2.5,
  );
  walk(
    (t) => t * 4,
    () => 10,
    1,
  );
  assert.ok(Math.abs(f.position[0]) < 0.4 || f.position[2] > 9.6, "no cut through the corner");
  walk(
    () => 4,
    () => 10,
    3,
  );
  // Creeping up to the stopping distance must end, or the cat walks on the spot forever.
  const g = createFollower([0, 0, 0], 0);
  for (let i = 0; i < 300; i++) follow(g, [0.1, 0, 3.3], 0, 1 / 47);
  assert.ok(g.speed === 0 && g.idle > 1);
  const gap = Math.hypot(4 - f.position[0], 10 - f.position[2]);
  assert.ok(gap > 0.8 && gap < 1.6, `rests at ${gap}`);
  assert.ok(f.speed === 0 && f.idle > 1);
  follow(f, [500, 0, 500], 0, 1 / 60);
  assert.ok(Math.hypot(500 - f.position[0], 500 - f.position[2]) < 1, "teleports along");
});

test("rewards change the look other players see", () => {
  const pet = (n) => ({
    levels: ["trick", "collar", "scarf"].map((reward, i) => ({ reward, reached: i < n })),
  });
  assert.deepEqual(
    [0, 1, 2, 3].map((n) => petLook(pet(n))),
    [1, 1, 2, 3],
  );
});

test("the red dragon uncoils in flight and curls back without stretching or snapping", () => {
  for (const mounted of [false, true]) {
    const rig = companionRig("naga_merah", 3, 1, mounted);
    const bones = rig.root.getObjectByName("DragonSpine").skeleton.bones;
    const head = rig.root.getObjectByName("DragonHead");
    const tail = bones.at(-1);
    const lastHead = head.position.clone(),
      lastTail = tail.position.clone();
    let length;
    for (let i = 0; i < 300; i++) {
      const go = i >= 60 && i < 195;
      rig.animate(
        i / 60,
        1 / 60,
        {
          speed: go && !mounted ? 4 : 0,
          roll: 0,
          sit: 0,
          happy: Infinity,
        },
        go && mounted,
      );
      let arc = 0;
      for (let j = 1; j < bones.length; j++)
        arc += bones[j].position.distanceTo(bones[j - 1].position);
      length ??= arc;
      assert.ok(Math.abs(arc - length) < 0.025);
      assert.ok(lastHead.distanceTo(head.position) < 0.11);
      assert.ok(lastTail.distanceTo(tail.position) < 0.11);
      lastHead.copy(head.position);
      lastTail.copy(tail.position);
      // The wave changes the forward reach even at a constant flight speed.
      const reach = (head.position.z - tail.position.z) / arc;
      if (i === 59 || i === 299) assert.ok(reach < 0.75, "curl at rest");
      if (i >= 145 && i < 195) assert.ok(reach > 0.75, "extended in motion");
      assert.ok(rig.body.position.distanceTo(bones[Math.floor(bones.length / 2)].position) < 0.001);
    }
    rig.dispose();
  }
});

test("Velociraptor breathes at rest, takes alternating steps and keeps planted feet still", () => {
  for (const fps of [30, 60, 120]) {
    const rig = companionRig("raptor", 3);
    const feet = ["FootLeft", "FootRight"].map((name) => rig.root.getObjectByName(name));
    const head = rig.root.getObjectByName("Head");
    const lifted = new Set();
    const start = head.quaternion.clone();
    const previous = feet.map((foot) => foot.position.clone());
    let contacts = 0;
    for (let i = 0; i < fps * 3; i++) {
      const speed = i < fps ? 0 : 1.6;
      rig.animate(i / fps, 1 / fps, { speed, roll: 0, happy: Infinity, sit: 0 });
      if (i === fps - 1) assert.ok(start.angleTo(head.quaternion) > 0.02);
      for (const [j, foot] of feet.entries()) {
        const p = foot.position,
          last = previous[j];
        assert.ok(p.y >= 0);
        if (!speed) assert.equal(p.y, 0);
        if (p.y > 0.07) lifted.add(j);
        if (i > fps * 2 && p.y === 0 && last.y === 0) {
          assert.ok(Math.abs(p.z - last.z + speed / fps) < 0.0001);
          contacts++;
        }
        last.copy(p);
      }
    }
    assert.equal(lifted.size, 2);
    assert.ok(contacts > fps / 2);
    rig.dispose();
  }
});

test("new companions stop clear of the owner while still within pet care reach", () => {
  for (const kind of ["raptor", "naga_merah"]) {
    const pet = createFollower([0, 0, 0], 0);
    for (let i = 0; i < 300; i++) follow(pet, [0, 0, 7], 0, 1 / 60, followStop(kind, 3));
    const distance = Math.hypot(pet.position[0], 7 - pet.position[2]);
    assert.equal(pet.speed, 0);
    assert.ok(distance >= followStop(kind, 3) - 0.01 && distance <= 2.6);
  }
});
