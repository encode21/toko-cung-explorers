import assert from "node:assert/strict";
import { test } from "node:test";
import { AnimationMixer, Box3, Group, Vector3 } from "three";
import { petLoader, readPet, weightedBounds } from "./pet-assets.mjs";
import { positionRider, worldPetRig } from "../src/game/pets/companion.ts";
import { animatePet, tricksFor } from "../src/game/pets/tricks.ts";

const dt = 1 / 60;
const idle = { speed: 0, sit: 0, roll: 0, happy: Infinity };
const stages = [0, 1, 2, 3];
const point = (rig, name) => rig.root.getObjectByName(name).getWorldPosition(new Vector3());
function tick(rig, pose = {}, flight = false) {
  rig.animate(1, dt, { ...idle, ...pose }, flight);
  rig.root.updateMatrixWorld(true);
}
async function spawn(t, stage, mounted = false, accessory = 1, distance = 3) {
  const rig = worldPetRig("naga", stage, accessory, mounted);
  t.after(() => rig.dispose());
  tick(rig, { distance });
  await rig.ready;
  return rig;
}

test("each blue dragon age ships the same skeleton, motion tracks and weighted tail at every LOD", async () => {
  const clips = [
    "Idle",
    "Breathing",
    "Blink",
    "Walk",
    "Run",
    "Fly",
    "Hover",
    "Takeoff",
    "Landing",
    "WingFlap",
    "TailSway",
    "Happy",
    "Sleep",
  ].sort();
  for (const stage of stages) {
    let previous = Infinity,
      reference;
    for (const level of [0, 1, 2]) {
      const { scene, animations } = await readPet(`/assets/pets/naga/${stage}/LOD${level}.glb`);
      assert.deepEqual(animations.map((c) => c.name).sort(), clips);
      const meshes = scene.getObjectsByProperty("isSkinnedMesh", true);
      const count = meshes.reduce((n, mesh) => n + mesh.geometry.index.count / 3, 0);
      assert.ok(count > 0 && count < previous);
      previous = count;
      const signature = {
        bindings: meshes.map((m) => [
          m.material.name,
          m.skeleton.bones.map((b) => b.name),
          m.skeleton.boneInverses.map((b) => b.toArray()),
        ]),
        clips: animations.map((c) => [c.name, c.duration, c.tracks.map((t) => t.name)]),
      };
      reference ??= signature;
      assert.deepEqual(signature, reference);
      for (const name of ["Seat", "Jaw", "WingTipL", "WingTipR", "Tail6"])
        assert.ok(scene.getObjectByName(name)?.isBone, name);
      const seams = new Set();
      for (const mesh of meshes) {
        const { skinWeight, skinIndex } = mesh.geometry.attributes;
        for (let i = 0; i < skinWeight.count; i++) {
          let mask = 0,
            sum = 0;
          for (let j = 0; j < 4; j++) {
            const weight = skinWeight.getComponent(i, j);
            assert.ok(weight >= 0);
            sum += weight;
            const joint = mesh.skeleton.bones[skinIndex.getComponent(i, j)].name;
            if (weight > 0 && joint.startsWith("Tail")) mask |= 1 << Number(joint.slice(4));
          }
          assert.ok(Math.abs(sum - 1) < 1e-5);
          for (let k = 0; k < 6; k++) if (((mask >> k) & 3) === 3) seams.add(k);
        }
      }
      assert.equal(seams.size, 6, "each pair of adjacent tail joints shares vertices");
    }
  }
});

test("a cold mount keeps its lightweight saddle when the full-detail download fails", async (t) => {
  t.mock.method(console, "warn", () => {});
  petLoader.mock.mockImplementationOnce(async () => {
    throw new Error("offline");
  }, 1);
  const rig = await spawn(t, 3, true, 3);
  assert.deepEqual(
    petLoader.mock.calls.map((call) => call.arguments[0]),
    ["/assets/pets/naga/3/LOD2.glb", "/assets/pets/naga/3/LOD0.glb"],
  );
  const anchor = rig.root.getObjectByName("Seat");
  assert.ok(anchor);
  for (let i = 0; i < 60; i++) tick(rig, { speed: 6 }, true);
  assert.equal(rig.root.userData.lod, 2);
  assert.equal(petLoader.mock.calls.length, 2, "no frame-by-frame retries");
  assert.ok(point(rig, "DragonSaddle").distanceTo(point(rig, "Seat")) < 1e-5);
  tick(rig, { distance: 14 }, true);
  await rig.ready;
  assert.equal(rig.root.userData.lod, 1);
  assert.equal(rig.root.getObjectByName("Seat"), anchor);
});

test("distant riders share only the requested asset and retain their seat through takeoff, LOD changes and landing", async (t) => {
  const [rig, control, baby] = await Promise.all([
    spawn(t, 3, true, 3, 40),
    spawn(t, 3, true, 3, 40),
    spawn(t, 0, false, 1, 40),
  ]);
  for (const stage of [0, 3]) {
    const name = `/assets/pets/naga/${stage}/LOD2.glb`;
    assert.equal(petLoader.mock.calls.filter((call) => call.arguments[0] === name).length, 1);
  }
  const wing = rig.root.getObjectByName("WingL");
  assert.notEqual(wing, control.root.getObjectByName("WingL"));
  assert.equal(baby.root.getObjectByName("DragonSaddle"), undefined);
  const seat = new Group(),
    last = wing.quaternion.clone();
  const span = [];
  const scale = rig.root.scale.x;
  let previous;
  for (let i = 0; i < 210; i++) {
    const flying = i >= 30 && i < 135;
    const distance = i < 35 ? 40 : i < 60 ? 14 : i < 126 ? 3 : i < 152 ? 14 : 40;
    tick(rig, { speed: 6, distance }, flying);
    tick(control, { speed: 6, distance: 40 }, flying);
    await rig.ready;
    assert.equal(rig.root.userData.lod, distance === 40 ? 2 : distance === 14 ? 1 : 0);
    assert.equal(rig.root.getObjectByName("WingL"), wing);
    assert.ok(last.angleTo(wing.quaternion) < 0.31);
    last.copy(wing.quaternion);
    positionRider(seat, rig);
    for (const name of ["WingTipL", "Seat", "Tail4", "ForePawR"])
      assert.ok(point(rig, name).distanceTo(point(control, name)) < 1e-5, name);
    assert.ok(point(rig, "Seat").distanceTo(seat.position) < 1e-5);
    assert.ok(point(rig, "DragonSaddle").distanceTo(seat.position) < 1e-5);
    assert.ok(seat.position.y / scale > 0.84 && seat.position.y / scale < 1.06);
    if (previous) assert.ok(previous.distanceTo(seat.position) < 0.035, "rider jumped");
    previous = seat.position.clone();
    if (i === 29 || i === 209 || (i >= 78 && i < 134 && i % 6 === 0)) {
      const box = weightedBounds(rig, (name) => name.startsWith("Wing"))();
      span.push((box.max.x - box.min.x) / scale);
    }
  }
  assert.ok(
    span[0] < 1.8 && span.at(-1) < 1.8 && Math.max(...span) > 3.1,
    "wings must open only in flight",
  );
});

test("blue dragon hatchlings balance on their hind legs, then walk on all fours with folded wings", async (t) => {
  for (const stage of stages) {
    const rig = await spawn(t, stage);
    const scale = rig.root.scale.x;
    for (const speed of [0, 1.2, 3.9, 7]) {
      for (let i = 0; i < 48; i++) tick(rig, { speed }, true);
      for (const side of ["L", "R"]) {
        const wing = weightedBounds(rig, (n) => n.startsWith("Wing") && n.endsWith(side))();
        const width = (wing.max.x - wing.min.x) / scale;
        assert.ok(
          width > 0.14 && width < 1 && wing.min.y > 0,
          "grounded wings stay visible and folded",
        );
        const front = weightedBounds(rig, (n) => n === "ForePaw" + side),
          rear = weightedBounds(rig, (n) => n === "HindPaw" + side);
        let highest = -Infinity,
          lowest = Infinity,
          foreLift = -Infinity,
          foreLow = Infinity;
        for (let i = 0; i < 56; i++) {
          tick(rig, { speed }, true);
          const a = front(),
            b = rear();
          assert.ok(!a.intersectsBox(b), `age ${stage} ${side} paws collide at ${speed}`);
          const elbow = point(rig, "HindShin" + side),
            hip = point(rig, "HindArm" + side),
            ankle = point(rig, "HindPaw" + side);
          const bend = (hip.sub(elbow).angleTo(ankle.sub(elbow)) * 180) / Math.PI;
          assert.ok(
            bend > (stage < 2 ? 72 : 88) && bend < 150 && hip.z + ankle.z < 0,
            "reversed hock",
          );
          highest = Math.max(highest, b.min.y / scale);
          lowest = Math.min(lowest, b.min.y / scale);
          foreLift = Math.max(foreLift, a.min.y / scale);
          foreLow = Math.min(foreLow, a.min.y / scale);
        }
        assert.ok(
          lowest > -0.008 && lowest < 0.01 && (!speed || highest > 0.035),
          "back foot must plant and lift",
        );
        if (stage < 2) assert.ok(foreLow > 0.16, "hands above floor");
        else
          assert.ok(
            foreLow > -0.008 && foreLow < 0.01 && (!speed || foreLift > 0.04),
            "front paw must plant and lift",
          );
      }
    }
  }
});

test("weighted adult feet hold their contact on the ground while walking, running and carrying a rider", async (t) => {
  for (const [speed, mounted] of [
    [1.2, false],
    [3.9, false],
    [7, true],
    [8, true],
  ]) {
    const rig = await spawn(t, 3, mounted);
    const paws = ["ForePawL", "ForePawR", "HindPawL", "HindPawR"].map((name) => ({
      name,
      box: weightedBounds(rig, (n) => n === name),
      hits: 0,
    }));
    let supported = 0;
    for (let i = 0; i < 150; i++) {
      rig.root.position.z = speed * i * dt;
      tick(rig, { speed });
      if (i < 20) continue;
      let planted = false;
      for (const paw of paws) {
        const z = point(rig, paw.name).z;
        const floor = paw.box().min.y;
        if (floor <= 0.005) planted = true;
        if (floor > 0.002) {
          paw.last = undefined;
          continue;
        }
        if (paw.last !== undefined) {
          assert.ok(Math.abs(z - paw.last) < 0.012, `${paw.name} slipped at ${speed} m/s`);
          paw.hits++;
        }
        paw.last = z;
      }
      if (planted) supported++;
    }
    assert.ok(supported > 130 * (speed <= 7 ? 0.6 : 0.5), "gallop lost too much ground contact");
    for (const paw of paws) assert.ok(paw.hits > 5, paw.name + " missing stance");
  }
});

test("blue dragon softens all four legs in flight and reaches forward when gliding", async (t) => {
  const rig = await spawn(t, 3, true);
  const legs = ["Fore", "Hind"].flatMap((end) =>
    ["L", "R"].map((side) => {
      const joint = (name) => point(rig, end + name + side);
      return () => {
        const knee = joint("Shin");
        return (joint("Arm").sub(knee).angleTo(joint("Paw").sub(knee)) * 180) / Math.PI;
      };
    }),
  );
  function sample(glide) {
    const flight = { glide, climb: 0, beat: false };
    const head = new Vector3(),
      angles = legs.map(() => 0);
    // Measure from the saddle over a full second to exclude the wing beat.
    for (let i = 0; i < 150; i++) {
      tick(rig, { speed: glide ? 13 : 7, flight }, true);
      if (i < 90) continue;
      head.addScaledVector(point(rig, "Head").sub(point(rig, "Seat")), 1 / 60);
      legs.forEach((bend, index) => (angles[index] += bend() / 60));
    }
    return { head, angles };
  }
  const cruise = sample(0),
    boost = sample(1),
    relaxed = sample(0);
  assert.ok(boost.head.z > cruise.head.z + 0.22 && boost.head.y < cruise.head.y - 0.18);
  assert.ok(relaxed.head.distanceTo(cruise.head) < 0.04);
  for (const [i, angle] of cruise.angles.entries()) {
    assert.ok(angle > 75 && angle < (i < 2 ? 125 : 100), "legs should bend slightly in cruise");
    assert.ok(
      boost.angles[i] > 48 && boost.angles[i] < angle - 15,
      "tuck at speed without folding flat",
    );
    assert.ok(Math.abs(relaxed.angles[i] - angle) < 6);
  }
});

test("rest, reaction and movement exercise all 13 authored clips without replacing the mount", async (t) => {
  const spy = t.mock.method(AnimationMixer.prototype, "clipAction");
  const used = new Set();
  for (const mounted of [false, true]) {
    const rig = await spawn(t, 3, mounted);
    const actions = spy.mock.calls.map((call) => call.result);
    spy.mock.resetCalls();
    function play(frames, pose = {}, air = false) {
      for (let i = 0; i < frames; i++) {
        tick(rig, pose, air);
        for (const action of actions) if (action.weight > 0.25) used.add(action.getClip().name);
      }
    }
    if (mounted) {
      play(120, {}, true);
      play(120, { speed: 12, flight: { glide: 1, climb: 0, beat: false } }, true);
      play(100);
    } else {
      for (const idleSeconds of [0, 4.5, 6.25, 7]) play(30, { idleSeconds });
      play(60, { sit: 1, idleSeconds: 9 });
      play(40, { happy: 0.5 });
      play(30, { trick: { id: "jump", progress: 0.5 } });
      for (const speed of [1.2, 4]) play(30, { speed });
    }
  }
  assert.equal(used.size, 13, [...used].join(", "));
});

test("play dead hides both irises and sitting restores their positions at every age", async (t) => {
  for (const stage of stages) {
    const rig = await spawn(t, stage);
    const eyes = ["EyeL", "EyeR"].map((name) => rig.root.getObjectByName(name));
    const open = eyes.map((eye) => eye.position.clone());
    for (let i = 0; i < 45; i++) tick(rig, { trick: { id: "playDead", progress: 0.5 } });
    for (const [i, eye] of eyes.entries()) {
      const inset = [0.055, 0.055, Math.hypot(0.037, 0.022), Math.hypot(0.026, 0.014)][stage];
      assert.ok(Math.abs(eye.position.distanceTo(open[i]) - inset) < 1e-5);
      assert.ok(eye.scale.z < 0.025);
    }
    const closed = eyes.map((eye) => eye.position.clone());
    for (let i = 0; i < 150; i++) tick(rig, { sit: 1, idleSeconds: 10 });
    for (const [i, eye] of eyes.entries()) {
      assert.ok(eye.scale.z < 0.04);
      assert.ok(eye.position.distanceTo(closed[i]) < 1e-5);
    }
    tick(rig, { sit: 1, trick: { id: "sit", progress: 0.5 } });
    for (const [i, eye] of eyes.entries()) {
      assert.ok(eye.position.distanceTo(open[i]) < 1e-5);
      assert.equal(eye.scale.z, 1);
    }
  }
});

test("all nine dragon tricks and the heart work with a collar and with the red scarf removed", async (t) => {
  for (const stage of [0, 3]) {
    const rig = await spawn(t, stage, false, stage ? 3 : 2);
    const scale = rig.root.scale.x;
    const collar = rig.root.getObjectByName("DragonCollar");
    if (stage === 0) assert.equal(collar.parent.name, "Throat");
    else assert.equal(collar, undefined);
    assert.equal(rig.root.getObjectByName("DragonSaddle"), undefined);
    tick(rig);
    const heart = rig.root.getObjectByName("PetHeart");
    assert.equal(heart.visible, false);
    const paw = point(rig, "ForePawL").y;
    const head = point(rig, "Head").y;
    assert.equal(tricksFor("naga").length, 9);
    for (const id of tricksFor("naga")) {
      for (let i = 0; i <= 24; i++) {
        rig.root.position.set(0, 0, 0);
        animatePet(rig, i / 30, 1 / 30, 0, idle, { id, progress: i / 24 });
        rig.root.updateMatrixWorld(true);
        if (id === "roll" || id === "playDead") {
          const floor = new Box3().setFromObject(rig.root, true).min.y / scale;
          assert.ok(Math.abs(floor) < 0.018, id + " off floor");
        }
        if (i !== 12) continue;
        if (id === "jump") assert.ok(rig.root.position.y > 0.55 * scale);
        if (id === "stand" || id === "paw")
          assert.ok(point(rig, "ForePawL").y > paw + 0.08 * scale);
        if (id === "sit") assert.ok(point(rig, "Head").y < head - 0.03 * scale);
        if (id === "playDead") assert.ok(rig.root.getObjectByName("EyeL").scale.z < 0.08);
      }
      rig.root.position.set(0, 0, 0);
      animatePet(rig, 0, dt, 0, idle);
      assert.equal(rig.root.rotation.x, 0);
      assert.equal(rig.root.rotation.z, 0);
    }
    tick(rig, { happy: 0.3 });
    assert.equal(heart.visible, true);
    tick(rig, { happy: 2.3 });
    assert.equal(heart.visible, false);
  }
});

test("sprinting hatchlings plant alternate feet without sliding or snapping during recovery", async (t) => {
  const rig = await spawn(t, 0);
  const scale = rig.root.scale.x;
  const paws = ["HindPawL", "HindPawR"].map((name) => ({
    name,
    bounds: weightedBounds(rig, (n) => n === name),
  }));
  // At sprint speed each contact may last less than one display frame.
  // Oversample to measure the sole throughout support, including lift-off.
  const fps = 480;
  for (const speed of [3.6, 7.4, 9]) {
    const contacts = [];
    for (const paw of paws) paw.start = paw.height = undefined;
    for (let i = 0; i < fps * 1.5; i++) {
      rig.root.position.z = (i * speed) / fps;
      rig.animate(i / fps, 1 / fps, { ...idle, speed });
      rig.root.updateMatrixWorld(true);
      if (i < fps / 2) continue;
      for (const paw of paws) {
        const z = point(rig, paw.name).z;
        const height = paw.bounds().min.y / scale;
        if (height < 0.005) {
          if (paw.start === undefined) {
            paw.start = z;
            contacts.push(paw.name);
          }
          assert.ok(Math.abs(z - paw.start) < 0.001, paw.name + " slid under load");
        } else {
          paw.start = undefined;
        }
        const local = (z - rig.root.position.z) / scale;
        if (height > 0.025 && paw.height > 0.025) {
          assert.ok(Math.abs(local - paw.previous) * fps < 12, "recovery snapped");
        }
        paw.previous = local;
        paw.height = height;
      }
    }
    assert.ok(contacts.length >= 6, "both feet must still touch down during the chase");
    for (let i = 1; i < contacts.length; i++) assert.notEqual(contacts[i], contacts[i - 1]);
  }
});

test("teen and adult dragons stagger the four gallop beats without crossing paws", async (t) => {
  for (const stage of [2, 3]) {
    const rig = await spawn(t, stage, stage === 3);
    const paws = ["ForePawL", "ForePawR", "HindPawL", "HindPawR"].map((name) => ({
      name,
      bounds: weightedBounds(rig, (n) => n === name),
    }));
    for (const speed of [3.6, 7.4, 9]) {
      const contacts = [];
      for (let i = 0; i < 180; i++) {
        rig.animate(i / 120, 1 / 120, { ...idle, speed });
        rig.root.updateMatrixWorld(true);
        if (i < 60) continue;
        for (const paw of paws) {
          paw.box = paw.bounds();
          const down = paw.box.min.y < 0.002 * rig.root.scale.x;
          if (down && !paw.down && i > 60) contacts.push({ name: paw.name, frame: i });
          paw.down = down;
        }
        for (const side of [0, 1]) assert.ok(!paws[side].box.intersectsBox(paws[side + 2].box));
      }
      assert.ok(contacts.length >= 9);
      for (let i = 1; i < contacts.length; i++) {
        const earlier = contacts[i - 1],
          now = contacts[i];
        // The rear pair can take over soon after front contact, but
        // left and right of the same pair need a visibly longer lead.
        const samePair = earlier.name[0] === now.name[0];
        assert.ok(
          now.frame - earlier.frame >= (samePair ? 6 : 3),
          "two feet struck together at " + speed,
        );
        if (i >= 3) assert.equal(new Set(contacts.slice(i - 3, i + 1).map((c) => c.name)).size, 4);
      }
    }
  }
});
