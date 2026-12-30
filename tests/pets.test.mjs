import "./pet-assets.mjs";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { Box3, Group, Vector3 } from "three";
import { catCoat, catCoats, isCat } from "../src/game/pets/catCoats.ts";
import { breeds, dogCoats, dogCoat } from "../src/game/pets/dogCoats.ts";
import { tricksFor, trickFrame, tricks, animatePet } from "../src/game/pets/tricks.ts";
import { worldPetRig as livePet } from "../src/game/pets/hybrid.ts";
import { companionRig, petScale, positionRider, worldPetRig } from "../src/game/pets/companion.ts";
import assert from "node:assert/strict";
import {
  appearance,
  decodePet,
  stageFor,
  isPetLook,
  kinds,
  levelFor,
  daysToAdult,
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
  assert.equal(appearance("naga", 0), 94);
  assert.equal(appearance("naga", 3, 3), 105);
  assert.equal(appearance("naga", 4, 3), 108);
  assert.equal(appearance("feniks", 4, 3), 138);
  assert.equal(appearance("naga_merah", 0), 139);
  assert.equal(appearance("raptor", 0), 154);
  assert.equal(appearance("raptor", 4, 3), 168);
  assert.equal(appearance("naga_mecha", 0), 169);
  assert.equal(appearance("naga_mecha", 4, 3), 183);
  assert.equal(appearance("kucing", 4, 3, 9), 1233);
  assert.equal(appearance("kirana", 0), 1234);
  assert.equal(appearance("kirana", 4, 3), 1248);
  assert.equal(appearance("nila", 0), 1249);
  assert.equal(appearance("nila", 4, 3), 1263);
  assert.equal(appearance("celestial", 0), 1264);
  assert.equal(appearance("celestial", 4, 3), 1278);
  for (const invalid of [NaN, 0, -1, 1.5, 1279, {}, "3"]) assert.equal(isPetLook(invalid), false);
  assert.deepEqual([0, 34, 35, 104, 105, 202, 203, 9999].map(stageFor), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.equal(levelFor(99999), 30);
  const fresh = {
    bond: 0,
    fedToday: false,
    strokedToday: false,
    playedToday: false,
    bathedToday: false,
    restedToday: false,
  };
  // Older servers have no walk: 30 a day, so 210 on the seventh day.
  assert.equal(daysToAdult(fresh), 6);
  assert.equal(daysToAdult({ ...fresh, walkedToday: false }), 5);
  assert.equal(daysToAdult({ ...fresh, bond: 173 }), 0);
  assert.equal(
    daysToAdult({
      ...fresh,
      bond: 202,
      fedToday: true,
      strokedToday: true,
      playedToday: true,
      bathedToday: true,
      restedToday: true,
    }),
    1,
  );
});

test("each companion can grow, walk, idle and roll with bounded geometry", async () => {
  for (const kind of kinds)
    for (const stage of [0, 1, 2, 3, 4]) {
      const rig = companionRig(kind, stage, stage === 3 ? 3 : 1);
      await rig.ready;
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

// See pet-dragon.test.mjs for the skinned wing membranes and weighted paw pads.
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
      assert.ok(left.visible && right.visible, kind);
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
  for (const kind of [
    "oyen",
    "persia",
    "kucing",
    "shiba",
    "husky",
    ...breeds,
    "panda",
    "gorila",
    "pegasus",
    "naga_mecha",
  ]) {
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

test("earning a scarf still sends the original appearance ID", () => {
  const pet = (n) => ({
    levels: ["trick", "collar", "scarf"].map((reward, i) => ({ reward, reached: i < n })),
  });
  assert.deepEqual(
    [0, 1, 2, 3].map((n) => petLook(pet(n))),
    [1, 1, 2, 3],
  );
});

test("every scarf look uses the plain mesh and keeps the other collar distinct", async () => {
  // Some pets bake the accessory into vertex colours on an existing mesh.
  async function appearanceOf(kind, accessory) {
    const rig = companionRig(kind, 3, accessory);
    try {
      await rig.ready;
      const paint = createHash("sha256");
      rig.root.traverse((part) => {
        if (!part.isMesh) return;
        const { position, color } = part.geometry.attributes;
        paint.update(position.array);
        if (color) paint.update(color.array);
      });
      return paint.digest("hex");
    } finally {
      rig.dispose();
    }
  }
  for (const kind of kinds) {
    const plain = await appearanceOf(kind, 1);
    assert.equal(await appearanceOf(kind, 3), plain, kind);
    assert.notEqual(await appearanceOf(kind, 2), plain, kind);
  }
});

test("only the adult phoenix gets the larger wingspan and keeps room for its beak", () => {
  for (const [stage, scale] of [1.554 / 5 / 1.355, 0.73, 0.88, 1.75, 0.84].entries()) {
    const rig = worldPetRig("feniks", stage, 3);
    try {
      assert.deepEqual(rig.root.scale.toArray(), [scale, scale, scale]);
      if (stage !== 3) {
        assert.equal(followStop("feniks", stage), 1.25);
        continue;
      }
      rig.animate(0, 1 / 60, { speed: 0, sit: 0, roll: 0, happy: Infinity });
      rig.root.updateMatrixWorld(true);
      const stop = followStop("feniks", stage);
      assert.ok(new Box3().setFromObject(rig.body, true).max.z + 0.3 < stop);
      assert.ok(stop < 2.6);
    } finally {
      rig.dispose();
    }
  }
});

test("larger adult dragons and phoenix keep their in-world scale through landing and LOD swaps", async () => {
  const seat = new Group();
  const growth = { naga: 1.65, naga_merah: 1.35, naga_mecha: 1.45, celestial: 1.35, feniks: 1.4 };
  for (const [kind, multiplier] of Object.entries(growth)) {
    for (const stage of [0, 1, 2, 4]) {
      const young = livePet(kind, stage, 1);
      assert.equal(young.root.scale.x, petScale(stage, kind));
      young.dispose();
    }
    const expected = petScale(3, kind) * multiplier;
    const follower = livePet(kind, 3, 1);
    const mount = livePet(kind, 3, 1, true);
    try {
      const pose = { speed: 0, roll: 0, sit: 0, happy: Infinity, distance: 3 };
      await Promise.all([follower.ready, mount.ready]);
      follower.animate(0, 1 / 60, pose);
      assert.deepEqual(follower.root.scale.toArray(), [expected, expected, expected], kind);
      let time = 0;
      for (const distance of [3, 14, 40, 3]) {
        const flying = distance !== 3;
        pose.distance = distance;
        pose.speed = flying ? 13 : 0;
        mount.animate(time, 0, pose, flying);
        await mount.ready;
        for (let i = 0; i < 60; i++) mount.animate((time += 1 / 60), 1 / 60, pose, flying);
        assert.equal(mount.root.userData.loadError, undefined, kind);
        assert.equal(
          mount.root.userData.lod,
          distance === 3 ? 0 : distance === 14 ? 1 : kind === "celestial" ? 3 : 2,
          kind,
        );
        assert.ok(mount.root.scale.equals(follower.root.scale), kind);
        positionRider(seat, mount);
        assert.deepEqual(seat.scale.toArray(), [1, 1, 1]);
        assert.ok(seat.position.y > 1.3 && seat.position.y < 3, kind);
      }
    } finally {
      follower.dispose();
      mount.dispose();
    }
  }
});

test("saddling an adult keeps the size it had while following", async () => {
  for (const kind of [
    "pegasus",
    "naga",
    "celestial",
    "naga_mecha",
    "naga_merah",
    "feniks",
    "raptor",
    "kirana",
  ]) {
    const companion = companionRig(kind, 3, 3);
    const mount = companionRig(kind, 3, 3, true);
    await Promise.all([companion.ready, mount.ready]);
    try {
      const seat = new Group();
      for (const flying of [false, true, false]) {
        mount.animate(
          1,
          1 / 60,
          { speed: 7, sit: 0, roll: 0, happy: Infinity },
          flying && kind !== "raptor" && kind !== "kirana",
        );
        positionRider(seat, mount);
        assert.deepEqual(mount.root.scale.toArray(), companion.root.scale.toArray(), kind);
        assert.deepEqual(seat.scale.toArray(), [1, 1, 1], kind);
        assert.ok(seat.position.y > 0.6, kind);
      }
    } finally {
      companion.dispose();
      mount.dispose();
    }
  }
});

test("the red dragon carries its rider between the horns while the back moves freely", () => {
  const rig = companionRig("naga_merah", 3, 1, true);
  const head = rig.root.getObjectByName("DragonHead");
  const seat = new Group();
  assert.equal(rig.mountPoint, head);
  const local = new Vector3();
  let waveMin = Infinity,
    waveMax = -Infinity;
  for (let i = 0; i < 300; i++) {
    const t = i / 60;
    const flying = i >= 60 && i < 240;
    rig.animate(
      t,
      1 / 60,
      {
        speed: flying ? 7 : 0,
        heading: Math.sin(t * 2),
        roll: 0,
        sit: 0,
        happy: Infinity,
      },
      flying,
    );
    positionRider(seat, rig);
    head.worldToLocal(local.copy(seat.position));
    assert.ok(local.distanceTo(new Vector3(0, 0.32, -0.072)) < 1e-6);
    assert.ok(seat.quaternion.angleTo(head.quaternion) < 1e-6);
    assert.ok(Math.hypot(seat.position.x, seat.position.z) < 0.1);
    if (flying) {
      const wave = rig.body.position.y - head.position.y;
      waveMin = Math.min(wave, waveMin);
      waveMax = Math.max(wave, waveMax);
    }
  }
  assert.ok(waveMax - waveMin > 0.8);
  rig.dispose();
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
  for (const kind of [
    "raptor",
    "naga",
    "naga_merah",
    "naga_mecha",
    "gorila",
    "kirana",
    "feniks",
    "celestial",
  ]) {
    const pet = createFollower([0, 0, 0], 0);
    for (let i = 0; i < 300; i++) follow(pet, [0, 0, 7], 0, 1 / 60, followStop(kind, 3));
    const distance = Math.hypot(pet.position[0], 7 - pet.position[2]);
    assert.equal(pet.speed, 0);
    assert.ok(distance >= followStop(kind, 3) - 0.01 && distance <= 2.6);
  }
});

test("all four ages have distinct geometry without growth scaling or accessories", async () => {
  for (const kind of kinds) {
    const shapes = new Set();
    for (let stage = 0; stage < 4; stage++) {
      const rig = companionRig(kind, stage, 1, false);
      await rig.ready;
      const parts = [];
      rig.root.traverseVisible((part) => {
        if (!part.isMesh) return;
        const g = part.geometry;
        g.computeBoundingBox();
        // Inspect the unscaled parts, independent of the pose, colours and root scale.
        parts.push(
          [...g.boundingBox.min.toArray(), ...g.boundingBox.max.toArray()].map((v) => v.toFixed(3)),
        );
      });
      shapes.add(JSON.stringify(parts));
      rig.dispose();
    }
    assert.equal(shapes.size, 4, kind);
  }
});

test("gorilla knuckles stay planted while body weight shifts between arms", () => {
  for (const stage of [0, 1, 2, 3]) {
    const rig = companionRig("gorila", stage);
    const hands = ["FrontLeftPaw", "FrontRightPaw"].map((name) => rig.root.getObjectByName(name));
    const pose = { speed: 1, sit: 0, roll: 0, happy: Infinity };
    const dt = 1 / 60,
      previous = [null, null],
      contacts = [0, 0];
    for (let frame = 0; frame < 180; frame++) {
      rig.animate(frame * dt, dt, pose);
      if (frame < 60) continue;
      hands.forEach((hand, i) => {
        // A lifted hand pitches forward. During stance its world Z must stay put.
        const z = hand.position.z * rig.root.scale.x + pose.speed * frame * dt;
        if (hand.rotation.x > 0) {
          previous[i] = null;
          return;
        }
        if (previous[i] !== null) {
          assert.ok(Math.abs(z - previous[i]) < 0.0001, `slipping hand at stage ${stage}`);
          contacts[i]++;
        }
        previous[i] = z;
      });
    }
    assert.ok(contacts.every((n) => n > 30));
    rig.dispose();
  }
});

test("cats stay smaller than dogs in the world while growing, with full-size eggs and previews", async () => {
  async function bounds(kind, stage) {
    const pet = worldPetRig(kind, stage, 1);
    await pet.ready;
    pet.animate(0, 1 / 60, { speed: 0, sit: 0, roll: 0, happy: Infinity });
    pet.root.updateMatrixWorld(true);
    const box = new Box3();
    pet.root.traverseVisible((part) => {
      if (part.isMesh) box.expandByObject(part, true);
    });
    pet.dispose();
    return box.getSize(new Vector3()).y;
  }
  const dogs = await Promise.all([0, 1, 2, 3].map((stage) => bounds("samoyed", stage)));
  for (const kind of kinds.filter(isCat)) {
    let last = 0;
    for (const stage of [0, 1, 2, 3]) {
      const height = await bounds(kind, stage);
      assert.ok(height > last && height < dogs[stage] * 0.8, kind + " stage " + stage);
      last = height;
    }
    const egg = worldPetRig(kind, 4, 1);
    const preview = companionRig(kind, 4);
    assert.deepEqual(egg.root.scale, preview.root.scale);
    egg.dispose();
    preview.dispose();
  }
});

test("each baby preview is about one fifth of the standard adult avatar, independent of hover height", async () => {
  const point = new Vector3(),
    box = new Box3();
  for (const kind of kinds) {
    const rig = companionRig(kind, 0);
    await rig.ready;
    let peak = 0;
    for (let frame = 0; frame < 48; frame++) {
      rig.animate(frame / 16, 1 / 16, { speed: 0, sit: 0, roll: 0, happy: Infinity });
      rig.root.updateMatrixWorld();
      box.makeEmpty();
      rig.root.traverseVisible((part) => {
        if (!part.isMesh) return;
        // Include skinned vertices (not the red dragon's neutral bind pose).
        for (let j = 0; j < part.geometry.attributes.position.count; j++) {
          part.getVertexPosition(j, point);
          box.expandByPoint(point.applyMatrix4(part.matrixWorld));
        }
      });
      peak = Math.max(peak, box.max.y - box.min.y);
    }
    assert.ok(Math.abs(peak - 1.554 / 5) < 0.012, kind + " " + peak);
    rig.dispose();
  }
});

test("adult phoenix lightning travels across the body and moving feathers on land and in flight", () => {
  const names = ["HeadLightning", "BodyLightning", "WingLightning", "TailLightning"];
  for (const stage of [0, 1, 2]) {
    const young = companionRig("feniks", stage);
    for (const name of names) assert.equal(young.root.getObjectByName(name), undefined);
    young.dispose();
  }
  for (const mounted of [false, true]) {
    const rig = companionRig("feniks", 3, 1, mounted);
    const wings = ["WingLeft", "WingRight"].map((name) =>
      rig.root.getObjectByName(name).getObjectByName("WingLightning"),
    );
    const head = rig.root.getObjectByName("HeadLightning");
    const body = rig.root.getObjectByName("BodyLightning");
    const tail = rig.root.getObjectByName("TailLightning");
    assert.equal(head.parent.name, "Head");
    assert.equal(body.parent, rig.body);
    assert.equal(tail.parent.name, "TailFeathers");
    assert.ok(wings.every((bolt) => bolt.parent.name === "Primaries"));
    const bolts = [head, body, ...wings, tail];
    for (const flying of [false, true]) {
      const pose = {
        speed: flying ? 2 : 0,
        sit: flying || mounted ? 0 : 1,
        roll: 0,
        happy: Infinity,
      };
      const active = new Set();
      let overlap = 0;
      for (let frame = 0; frame < 180; frame++) {
        rig.animate(frame / 60, 1 / 60, pose, flying);
        if (frame < 60) continue;
        const bright = bolts.filter((bolt) => {
          if (!bolt.visible) return false;
          const pulse = bolt.geometry.getAttribute("pulse");
          for (let i = 0; i < pulse.count; i += 2) {
            if (pulse.getX(i) > 0.44) return true;
          }
          return false;
        });
        for (const bolt of bright) active.add(bolt);
        if (bright.includes(body) && bright.length >= 3) overlap++;
      }
      assert.equal(active.size, 5);
      assert.ok(overlap > 30, "the torso should light up together with other zones");
      rig.animate(3, 1 / 60, { ...pose, roll: 0.5 }, flying);
      assert.ok(bolts.every((bolt) => !bolt.visible));
    }
    rig.dispose();
  }
});

test("mecha wings, armoured tail and crystals stay connected from takeoff to landing", () => {
  const rig = companionRig("naga_mecha", 3, 3, true);
  const tail = rig.body.getObjectByName("MechaTail");
  const bones = tail.skeleton.bones;
  const trail = tail.getObjectByName("TailTrail");
  assert.equal(trail.parent, bones.at(-1));
  const length = bones[1].position.distanceTo(bones[0].position);
  const left = rig.body.getObjectByName("WingLeft");
  const right = rig.body.getObjectByName("WingRight");
  const wrist = left.getObjectByName("WingHub");
  const rest = wrist.quaternion.clone();
  const previous = left.quaternion.clone();
  const box = new Box3();
  let span = 0,
    flex = 0;
  for (let frame = 0; frame < 260; frame++) {
    const flying = frame >= 24 && frame < 176;
    rig.animate(
      frame / 60,
      1 / 60,
      { speed: flying ? 4 : 0, sit: 0, roll: 0, happy: Infinity },
      flying,
    );
    rig.root.updateMatrixWorld();
    for (let i = 1; i < bones.length; i++) {
      const gap = bones[i].position.distanceTo(bones[i - 1].position);
      assert.ok(Math.abs(gap - length) < 1e-6);
    }
    assert.ok(previous.angleTo(left.quaternion) < 0.32);
    previous.copy(left.quaternion);
    assert.ok(Math.abs(left.rotation.z + right.rotation.z) < 1e-6);
    box.setFromObject(left, true);
    assert.ok(box.min.y > -0.005, "wing tip under the ground at frame " + frame);
    if (frame < 24 || frame >= 244) {
      assert.ok(box.max.x < 0.94);
      assert.equal(trail.visible, false);
    } else if (frame >= 84 && flying) {
      assert.equal(trail.visible, true);
      span = Math.max(span, 2 * box.max.x);
      flex = Math.max(flex, rest.angleTo(wrist.quaternion));
    }
  }
  assert.ok(span > 4.65 && flex > 0.3);
  rig.dispose();
});

test("each dog coat survives purchase, hatching, accessory and mount changes in a unique look", () => {
  const seen = new Set();
  assert.deepEqual(
    breeds.map((kind) => dogCoat(kind).name),
    ["Luna Gray", "Putih", "Blue Merle"],
  );
  for (const kind of breeds) {
    assert.equal(dogCoats[kind].length, 20);
    assert.equal(new Set(dogCoats[kind].map((c) => [c.base, c.mark, c.accent].join())).size, 20);
    for (let coat = 0; coat < 20; coat++) {
      for (let stage = 0; stage <= 4; stage++)
        for (let accessory = 1; accessory <= 3; accessory++) {
          const look = appearance(kind, stage, accessory, coat);
          assert.ok(isPetLook(look) && look >= 184 && look <= 1083 && !seen.has(look));
          seen.add(look);
          assert.deepEqual({ coat: 0, ...decodePet(look) }, { kind, stage, accessory, coat });
        }
      const pet = { kind, coat, levels: [{ reward: "scarf", reached: true }], bond: 203 };
      assert.equal(petLook({ ...pet, egg: true }), appearance(kind, 4, 3, coat));
      assert.equal(petLook({ ...pet, egg: false }), appearance(kind, 3, 3, coat));
    }
  }
  assert.equal(seen.size, 900);
});

test("dog commands animate the rig, finish on time and reset cleanly when interrupted", () => {
  const pose = { sit: 0, speed: 0, happy: Infinity, roll: 0 };
  for (const kind of ["shiba", "husky", ...breeds]) {
    const rig = companionRig(kind, 3, 1);
    assert.equal(tricksFor(kind).length, 10);
    for (const id of tricksFor(kind)) {
      const duration = 1000 * tricks[id][1],
        play = { id, started: 50 };
      assert.equal(trickFrame(play, 49), undefined);
      assert.equal(trickFrame(play, 50 + duration), undefined);
      const frame = trickFrame(play, 50 + duration * 0.5);
      rig.root.position.set(0, 0, 0);
      animatePet(rig, 1, 0.016, 0, pose, frame);
      rig.root.updateMatrixWorld();
      const box = new Box3().setFromObject(rig.body, true);
      assert.ok(
        !box.isEmpty() && [...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite),
      );
      if (id === "paw") {
        const paw = rig.root.getObjectByName("FrontLeftPaw");
        assert.ok(new Box3().setFromObject(paw, true).min.y > 0.085, kind);
      }
      if (id === "jump") assert.ok(box.min.y > 0.35);
      if (id === "spin") assert.ok(Math.abs(rig.root.rotation.y - Math.PI) < 0.23);
      if (id === "playDead") assert.ok(rig.root.rotation.z > 1.4);
      if (id === "stand") assert.ok(rig.root.rotation.x < -0.8);
      rig.root.position.set(0, 0, 0);
      animatePet(rig, 2, 0.016, 0.25, pose);
      assert.deepEqual(rig.root.rotation.toArray().slice(0, 3), [0, 0.25, 0]);
    }
    rig.dispose();
  }
  for (const kind of kinds) assert.ok(tricksFor(kind).includes("roll"));
  assert.ok(!tricksFor("oyen").includes("bark"));
});

test("ten cat coats retain their network IDs across hatching, growing and earning accessories", () => {
  assert.equal(appearance("samoyed", 4, 3, 19), 1083);
  assert.equal(catCoats.length, 10);
  assert.equal(new Set(catCoats.map((c) => c.name)).size, 10);
  assert.equal(catCoat("kucing").name, "Anggora Turki");
  assert.notEqual(catCoat("kucing").eye, catCoat("kucing").otherEye);
  assert.equal(catCoat("kucing", 6).name, "Tabby Oranye");
  for (const coat of catCoats.keys()) {
    for (let stage = 0; stage <= 4; stage++)
      for (let accessory = 1; accessory <= 3; accessory++) {
        const look = appearance("kucing", stage, accessory, coat);
        assert.equal(look, 1084 + coat * 15 + stage * 3 + accessory - 1);
        assert.ok(isPetLook(look));
        assert.deepEqual(
          { coat: 0, ...decodePet(look) },
          { kind: "kucing", stage, accessory, coat },
        );
      }
    const pet = { kind: "kucing", levels: [], bond: 0, catalog: { kucing: { coat } } };
    assert.equal(petLook({ ...pet, egg: true }), appearance("kucing", 4, 1, coat));
    assert.equal(petLook({ ...pet, egg: false, coat }), appearance("kucing", 0, 1, coat));
  }
  for (const invalid of [-1, 10, 1.5, NaN]) {
    assert.equal(catCoat("kucing", invalid), catCoat("kucing"));
    assert.equal(appearance("kucing", 0, 1, invalid), 1084);
  }
});

test("cats look up, sit, jump, play dead on their backs and return to standing", () => {
  const idle = { sit: 0, roll: 0, happy: Infinity, speed: 0 };
  for (const kind of kinds) {
    const commands = tricksFor(kind);
    assert.equal(commands.includes("look"), isCat(kind));
    if (!isCat(kind)) continue;
    assert.deepEqual(commands.slice(0, 5), ["come", "sit", "jump", "playDead", "look"]);
    assert.ok(!commands.includes("bark"));
    // The skinned kitten has its own bone hierarchy, exercised in pet-nila.test.mjs.
    if (kind === "nila") continue;
    for (const stage of [0, 1, 2, 3]) {
      const rig = companionRig(kind, stage, 1, false, 6);
      const head = rig.root.getObjectByName("Head");
      const paw = rig.root.getObjectByName("FrontLeftPaw");
      const pose = (id) => {
        rig.root.position.set(0, 0, 0);
        animatePet(rig, 0, 1 / 60, 0, idle, id ? { id, progress: 0.5 } : undefined);
        rig.root.updateMatrixWorld();
      };
      pose();
      const standing = rig.body.position.y;
      pose("look");
      assert.ok(head.rotation.x < -0.38);
      pose("sit");
      assert.ok(rig.body.position.y < standing - 0.02);
      pose("jump");
      assert.ok(paw.getWorldPosition(new Vector3()).y > 0.5 * rig.root.scale.x);
      pose("playDead");
      assert.ok(paw.getWorldPosition(new Vector3()).y > rig.body.getWorldPosition(new Vector3()).y);
      assert.ok(Math.abs(new Box3().setFromObject(rig.body, true).min.y) < 0.01);
      pose();
      assert.ok(Math.abs(head.rotation.x) < 0.05);
      assert.ok(Math.abs(new Box3().setFromObject(paw, true).min.y) < 0.01);
      rig.dispose();
    }
  }
});
