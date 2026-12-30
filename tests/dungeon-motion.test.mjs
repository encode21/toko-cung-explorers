import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { AnimationMixer, Euler, Group, MathUtils, Quaternion, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  dungeonFacing,
  dungeonStride,
  dungeonStroke,
  dungeonSword,
  fighterFlip,
  fighterStep,
  guardianRise,
  swordStep,
  turnHero,
} from "../src/game/arena/dungeon-motion.ts";
import { roleMotion } from "../src/game/arena/role-motion.ts";
import { heroPose, heroX } from "../src/game/arena/hero-preview.ts";
import { braceArm, shieldHand, swordHand } from "../src/game/arena/two-hands.ts";
import { readParachuteGrip } from "../src/game/avatar/hand-grip.ts";
import { riseTicks } from "../relay/arena-world.mjs";

test("dormant guardians stay buried and interpolate only one relay packet when surfacing", () => {
  for (const boss of [false, true]) {
    const total = riseTicks(boss);
    const b = { boss, rise: total };
    assert.equal(guardianRise(b, 1), 0);
    b.rise--;
    assert.ok(guardianRise(b, 1 / 60) > guardianRise(b, 0));
    assert.equal(guardianRise(b, 2), 3 / total);
    b.rise = 0;
    assert.equal(guardianRise(b, 0), 1);
  }
});

test("a dungeon overhead stroke winds up and settles at the same angle across frame rates", () => {
  const peaks = [30, 60, 120].map((fps) => {
    let lean = 0,
      peak = 0;
    for (let i = 0; i <= fps; i++) {
      const { pitch } = dungeonStroke(Math.min(1, i / (fps * 0.86)));
      lean = MathUtils.damp(lean, pitch, 24, 1 / fps);
      peak = Math.max(peak, lean);
    }
    assert.ok(Math.abs(lean) < 0.002);
    return peak;
  });
  assert.ok(peaks[0] > 0.24 && Math.max(...peaks) < 0.29);
  assert.ok(Math.max(...peaks) - Math.min(...peaks) < 0.01);
});

async function chibi() {
  const glb = await readFile(new URL("../public/assets/characters/chibi-v4.glb", import.meta.url));
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), "");
}

test("the Gun rig bends both elbows outward without stretching or losing the grips", async () => {
  const { scene } = await chibi();
  const body = new Group();
  body.add(scene);
  body.rotation.y = 1.8;
  scene.scale.setScalar(1.74 / 2.45);
  const local = (name) =>
    body.worldToLocal(scene.getObjectByName(name).getWorldPosition(new Vector3()));
  for (const side of [swordHand, shieldHand]) {
    const sign = side === swordHand ? -1 : 1;
    const shoulder = local(side + "Arm");
    const upper = local(side + "Elbow").distanceTo(shoulder);
    const grip = shoulder.clone().add(new Vector3(-sign * 0.095, -0.145, 0.205));
    for (let i = 0; i < 4; i++) {
      braceArm(scene, side, body, grip);
      const palm = new Vector3();
      assert.ok(readParachuteGrip(scene, side, body, palm));
      assert.ok(palm.distanceTo(grip) < 1e-6);
      const elbow = local(side + "Elbow");
      assert.ok(Math.abs(upper - elbow.distanceTo(shoulder)) < 1e-6);
      assert.ok(elbow.y < shoulder.y && sign * elbow.x > sign * palm.x);
    }
  }
});

test("free orbit leaves the hero facing forward until movement, guard, lock or attack", () => {
  const p = { yaw: Math.PI, swing: 0, charge: 0, parry: 0, vx: 0, vz: 0 };
  const orbit = { yaw: Math.PI, x: 0, z: 0, target: "" };
  assert.equal(dungeonFacing(0, p, orbit), 0);
  assert.equal(dungeonFacing(0, p, { ...orbit, z: 1 }), Math.PI);
  assert.equal(dungeonFacing(0, p, { ...orbit, target: "boss" }), Math.PI);
  assert.equal(dungeonFacing(0, { ...p, parry: 0.2 }, orbit), Math.PI);
  assert.equal(dungeonFacing(0, { ...p, swing: 0.2, face: 0.6 }, orbit), 0.6);
  assert.equal(dungeonFacing(0, { ...p, vx: 4 }), Math.PI / 2);
});

test("walking after a back-facing cast turns through 180 degrees smoothly at every frame rate", () => {
  for (const fps of [30, 60, 120]) {
    const turn = { yaw: 0, speed: 0 };
    for (let i = 1; i <= fps / 2; i++) {
      const start = turn.yaw;
      turnHero(turn, Math.PI, 1 / fps);
      assert.ok(turn.yaw > start && turn.yaw - start < 17 / fps);
      if (i === fps / 10) assert.ok(turn.yaw > 1.2 && turn.yaw < 1.4);
    }
    assert.ok(Math.PI - turn.yaw < 0.03 && turn.yaw <= Math.PI);
  }
  const seam = { yaw: Math.PI - 0.01, speed: 0 };
  turnHero(seam, -Math.PI + 0.01, 1 / 30);
  assert.ok(seam.speed > 0 && seam.speed < 0.11);
  const stalled = { yaw: 0, speed: 0 };
  turnHero(stalled, Math.PI, 0.5);
  assert.ok(stalled.yaw > 0 && stalled.yaw < 0.5);
});

test("the Kaldera party is centred with space between adjacent heroes", () => {
  for (let size = 1; size <= 5; size++) {
    const seats = Array.from({ length: size }, (_, rank) => heroX(rank, size)).sort(
      (a, b) => a - b,
    );
    assert.ok(Math.abs(seats[0] + seats.at(-1)) < 1e-6);
    assert.ok(seats.at(-1) <= 0.38);
    for (let i = 1; i < size; i++) assert.ok(seats[i] - seats[i - 1] >= 0.18);
  }
});

function checkTankerGrip(scene, blade) {
  const elbow = scene.getObjectByName(swordHand + "Elbow").getWorldPosition(new Vector3());
  const wrist = scene.getObjectByName(swordHand + "Wrist").getWorldPosition(new Vector3());
  const axis = new Vector3(0, 1, 0).applyQuaternion(blade.getWorldQuaternion(new Quaternion()));
  assert.ok(wrist.y < elbow.y, "Tanker wrist below elbow");
  assert.ok(wrist.sub(elbow).angleTo(axis) > 0.75, "Tanker pommel clear of cuff");
}

test("Fighter draws from the sheath and both long blades idle low without clipping the floor", async () => {
  const { scene } = await chibi();
  const body = new Group(),
    blade = new Group(),
    shield = new Group(),
    sheath = new Group();
  body.add(scene, blade, shield, sheath);
  const glove = new Group();
  glove.name = "SwordHand";
  blade.add(glove);
  blade.scale.setScalar(0.71);
  const palm = new Vector3();
  for (const height of [1.48, 1.74, 1.9]) {
    scene.scale.setScalar(height / 2.45);
    for (const role of ["Fighter", "Tanker"]) {
      const tank = role === "Tanker";
      for (let i = 0; i <= 90; i++) {
        heroPose(scene, blade, tank ? shield : null, tank ? null : sheath, role, i / 30);
        assert.ok(readParachuteGrip(scene, "Left", body, palm));
        assert.ok(palm.distanceTo(blade.position) < 1e-6);
        assert.equal(scene.getObjectByName("LeftWrist_skin").visible, false);
        assert.equal(scene.getObjectByName("RightWrist_skin").visible, true);
        assert.ok(glove.getWorldPosition(new Vector3()).distanceTo(palm) < 1e-6);
        assert.ok(Math.abs(glove.scale.y * blade.scale.y - 1) < 1e-6);
        if (i >= 50) {
          const elbow = scene.getObjectByName("LeftElbow").getWorldPosition(new Vector3());
          const shoulder = scene.getObjectByName("LeftArm").getWorldPosition(new Vector3());
          assert.ok(elbow.x < shoulder.x && elbow.y < shoulder.y);
          assert.ok(palm.z > elbow.z && palm.y < shoulder.y);
          assert.ok(Math.abs(palm.z - shoulder.z) < 0.05, "idle beside the thigh");
          assert.ok(palm.y < elbow.y - 0.1, "grip below the elbow");
          if (!tank) assert.ok(palm.x < elbow.x);
        }
        // With the camera behind the +Z-facing rig, local -X is screen right.
        if (i > 45) assert.ok(palm.x < 0 && (!tank || shield.position.x > 0));
        const tip = blade.localToWorld(new Vector3(0, 1.56, 0));
        assert.ok(tip.y >= 0 && tip.y < palm.y);
        if (tank) {
          checkTankerGrip(scene, blade);
          assert.ok(readParachuteGrip(scene, "Right", body, palm));
          assert.ok(palm.distanceTo(shield.position) < 1e-6);
          if (i >= 30) assert.ok(Math.abs(tip.y - 0.035) < 1e-5);
        } else if (!i) {
          assert.ok(sheath.visible && tip.x > 0);
          assert.ok(sheath.worldToLocal(tip).length() < 1);
        } else if (i > 45) assert.ok(!sheath.visible && tip.x < 0);
      }
    }
  }
});

test("Fighter clears the wrist through the draw and both gloves follow the hands", async () => {
  const { scene, animations } = await chibi();
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(animations.find((clip) => clip.name === "Idle")).play();
  const body = new Group(),
    blade = new Group(),
    grip = new Group(),
    free = new Group();
  grip.name = "SwordHand";
  free.name = "FreeGlove";
  free.matrixAutoUpdate = false;
  blade.add(grip, free);
  body.add(scene, blade);
  blade.scale.setScalar(0.71);
  for (const height of [1.48, 1.74, 1.9]) {
    scene.scale.setScalar(height / 2.45);
    for (let i = 0; i <= 120; i++) {
      mixer.setTime(i / 60);
      heroPose(scene, blade, null, null, "Fighter", i / 60);
      const position = (name) => scene.getObjectByName(name).getWorldPosition(new Vector3());
      const arm = position("LeftWrist").sub(position("LeftElbow"));
      const axis = new Vector3(0, 1, 0).applyQuaternion(blade.quaternion);
      assert.ok(arm.angleTo(axis) > 0.65, "pommel clear of forearm");
      assert.ok(free.getWorldPosition(new Vector3()).distanceTo(position("RightWrist")) < 1e-6);
      for (const side of [swordHand, shieldHand])
        assert.equal(scene.getObjectByName(side + "Wrist_skin").visible, false);
    }
  }
});

test("both gloved hands reach the staff throughout the Mage and Support entrances", async () => {
  const { scene, animations } = await chibi();
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(animations.find((clip) => clip.name === "Idle")).play();
  const body = new Group(),
    staff = new Group();
  body.add(scene, staff);
  staff.scale.setScalar(0.71);
  const gloves = [new Group(), new Group()];
  gloves[0].name = "SwordHand";
  gloves[1].name = "StaffHand";
  staff.add(...gloves);
  for (const role of ["Mage", "Support"])
    for (const height of [1.48, 1.74]) {
      scene.scale.setScalar(height / 2.45);
      for (let i = 0; i <= 90; i++) {
        mixer.setTime(i / 30);
        heroPose(scene, staff, null, null, role, i / 30);
        for (const [j, side] of [swordHand, shieldHand].entries()) {
          const palm = new Vector3();
          assert.ok(readParachuteGrip(scene, side, body, palm));
          assert.equal(scene.getObjectByName(side + "Wrist_skin").visible, false);
          const distance = gloves[j].getWorldPosition(new Vector3()).distanceTo(palm);
          assert.ok(distance < 0.003, role + " " + height + " " + side + " " + i + " " + distance);
        }
      }
    }
});

test("Fighter pushes off, twists and absorbs the landing before returning to idle", () => {
  assert.equal(fighterStep("idle", 0.5), undefined);
  assert.deepEqual(fighterStep("skill1", 0.3), swordStep("cut", 0.3));
  assert.ok(fighterStep("rush", 0.5).shift > 0.15);
  for (const pose of ["skill2", "whirl", "launch", "skycut", "plunge"]) {
    assert.ok(Math.abs(fighterStep(pose, 0.5).turn) > 0.3);
    assert.ok(Math.abs(fighterStep(pose, 1).turn) < 1e-6);
  }
  const impact = fighterStep("skill3", 0.2);
  assert.ok(impact.bend > 0.2 && impact.lean > 0.5 && impact.plant < 0);
  assert.ok(fighterStep("skill3", 0.6).bend < impact.bend);
  assert.equal(fighterStep("skill3", 1).bend, 0);
});

test("Caldera Nova makes one forward flip between takeoff and landing", () => {
  let previous = 0;
  for (const [pose, frames] of [
    ["launch", 11],
    ["skycut", 7],
    ["plunge", 6],
  ]) {
    for (let i = 0; i <= frames; i++) {
      const angle = fighterFlip(pose, i / frames);
      if (!i) assert.equal(angle, previous);
      assert.ok(angle >= previous && angle - previous < 0.7);
      previous = angle;
    }
  }
  assert.equal(previous, 2 * Math.PI);
  assert.equal(fighterFlip("skill3", 0), 0);
  assert.equal(fighterFlip("cut3", 0.5), 0);
});

test("melee steps plant the lead boot at impact and keep the sword above ground", async () => {
  const { scene, animations } = await chibi();
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(animations.find((clip) => clip.name === "Idle")).play();
  const body = new Group(),
    blade = new Group();
  body.add(scene, blade);
  const glove = new Group();
  glove.name = "SwordHand";
  blade.add(glove);
  const rig = dungeonStride(scene);
  const still = new Vector3();
  for (const height of [1.48, 1.74]) {
    scene.scale.setScalar(height / 2.45);
    for (const [pose, duration, hit] of [
      ["cut", 0.42, 0.1],
      ["cut2", 0.44, 0.1],
      ["cut3", 0.72, 0.2],
      ["heavy1", 0.74, 0.17],
      ["heavy2", 0.86, 0.2],
    ]) {
      const foot = scene.getObjectByName(pose === "cut2" ? "RightFoot" : "LeftFoot");
      let lift = 0;
      for (let i = 0; i <= Math.ceil(duration * 60); i++) {
        rig.restore();
        mixer.update(1 / 60);
        const t = i / (duration * 60),
          step = swordStep(pose, t);
        body.rotation.set(
          MathUtils.damp(body.rotation.x, step.lean, 24, 1 / 60),
          MathUtils.damp(body.rotation.y, step.turn, 30, 1 / 60),
          MathUtils.damp(body.rotation.z, step.roll, 22, 1 / 60),
        );
        const floor = foot
          .getWorldPosition(new Vector3())
          .applyQuaternion(body.quaternion.clone().invert()).y;
        rig.apply(body.quaternion, still, step.bend, step.plant, 0, step);
        rig.wield(body, blade, pose, t, duration > 0.5, 0, 0, 0, 1 / 60, null, false, true);
        const grip = new Vector3();
        assert.ok(readParachuteGrip(scene, "Left", body, grip));
        const fist = body.worldToLocal(glove.getWorldPosition(new Vector3()));
        assert.ok(fist.distanceTo(grip) < 1e-6, pose + " glove left the palm");
        const tip = blade.localToWorld(new Vector3(0, 1.56, 0));
        assert.ok(tip.y > 0, pose + " blade clipped the ground");
        const raised = foot.getWorldPosition(new Vector3()).y - floor;
        lift = Math.max(lift, raised);
        if (i === Math.round(hit * 60)) {
          assert.ok(tip.z > 1.45, pose + " must reach forward on contact");
          assert.ok(lift > 0.05 && Math.abs(raised) < 0.035, pose + " plant");
        }
      }
    }
  }
});

const skillPhases = {
  Mage: [["rush"], ["chant"], ["chant"]],
  Tanker: [["brace"], ["brace"], ["vault", "plunge"]],
  Assassin: [["cut", "cut2"], ["vanish"], ["chant", "whirl", "whirl", "whirl"]],
  Support: [["chant"], ["chant"], ["chant"]],
};

test("all twelve skills carry their wind-up into contact and recover to each role's idle", () => {
  const idles = new Set();
  for (const [role, skills] of Object.entries(skillPhases)) {
    const sample = (action, t) => roleMotion(role, action, t, 0, 0, 0, 0, 5 / 30);
    const idle = sample("", 1);
    idles.add(JSON.stringify(idle.right));
    const impacts = new Set();
    for (const [i, phases] of skills.entries()) {
      let previous = idle;
      const skill = "skill" + (i + 1);
      for (const action of [...phases, skill]) {
        assert.deepEqual(sample(action, 0), previous, role + " " + action);
        previous = sample(action, 1);
      }
      const impact = sample(skill, 0.3);
      assert.notEqual(impact.lean, idle.lean);
      assert.notEqual(impact.bend, idle.bend);
      impacts.add(JSON.stringify([impact.right, impact.left]));
      assert.deepEqual(previous, idle);
    }
    assert.equal(impacts.size, 3);
  }
  assert.equal(idles.size, 4);
});

test("role rigs keep both grips and clear the floor through spells, strikes and dodges", async () => {
  const { scene, animations } = await chibi();
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(animations.find((clip) => clip.name === "Idle")).play();
  scene.scale.setScalar(1.48 / 2.45);
  const body = new Group(),
    main = new Group(),
    left = new Group();
  body.add(scene, main, left);
  const palm = new Vector3();
  for (const [role, skills] of Object.entries(skillPhases)) {
    const rig = dungeonStride(scene);
    const dual = role === "Assassin",
      tank = role === "Tanker";
    const offhand = dual || tank ? left : null;
    for (const action of [
      "",
      "cut",
      "cut2",
      "cut3",
      "heavy1",
      "heavy2",
      "dodge",
      ...skills.flatMap((steps, i) => [...steps, "skill" + (i + 1)]),
    ]) {
      for (let i = 0; i <= 12; i++) {
        const t = i / 12,
          moving = action === "dodge";
        const motion = roleMotion(role, action, t, t, moving ? 0.65 : 0, 0, 0, 0.5);
        rig.restore();
        mixer.update(1 / 60);
        body.rotation.set(motion.lean + (moving ? 0.24 : 0), motion.turn, motion.roll);
        rig.apply(
          body.quaternion,
          new Vector3(0, 0, moving ? 10 : 0),
          motion.bend + (moving ? 0.17 : 0),
          motion.plant,
          0,
          motion,
        );
        rig.wield(body, main, action, t, false, 0, 0, 0, 1 / 60, offhand, dual, tank, motion);
        for (const [side, held] of [
          [swordHand, main],
          [shieldHand, offhand],
        ]) {
          if (!held) continue;
          assert.ok(readParachuteGrip(scene, side, body, palm));
          const grip = held.localToWorld(new Vector3(0, tank && held === left ? 0 : 0.075, 0));
          assert.ok(body.worldToLocal(grip).distanceTo(palm) < 1e-6);
        }
        const end = main.localToWorld(new Vector3(0, tank ? 1.56 : dual ? 0.823 : -0.62, 0));
        assert.ok(end.y > 0, role + " " + action + " " + end.y);
        if (tank && !action) checkTankerGrip(scene, main);
      }
    }
    rig.restore();
  }
});

test("the shield and both daggers follow the palms through blocks and alternating cuts", async () => {
  for (const dual of [false, true]) {
    const { scene } = await chibi();
    const body = new Group(),
      right = new Group(),
      left = new Group();
    body.add(scene, right, left);
    scene.scale.setScalar(1.74 / 2.45);
    body.rotation.set(0.12, 0.51, -0.03);
    const wield = dungeonSword(scene);
    for (const pose of ["guard", "cut", "cut2", "cut3"]) {
      for (let i = 0; i <= 24; i++) {
        wield(
          body,
          right,
          pose,
          i / 24,
          pose === "cut3",
          Number(pose === "guard"),
          0,
          0,
          1 / 60,
          left,
          dual,
        );
        for (const [side, item, y] of [
          ["Left", right, 0.075],
          ["Right", left, dual ? 0.075 : 0],
        ]) {
          const palm = new Vector3();
          assert.ok(readParachuteGrip(scene, side, body, palm));
          const hilt = body.worldToLocal(item.localToWorld(new Vector3(0, y, 0)));
          assert.ok(hilt.distanceTo(palm) < 1e-6, side + " " + pose);
        }
      }
    }
  }
});

test("the sword stays in the animated palm through alternating cuts and an overhead finish", async () => {
  const { scene } = await chibi();
  const body = new Group(),
    blade = new Group();
  body.add(scene, blade);
  body.rotation.set(0.12, 0.51, -0.03);
  for (const fps of [30, 60, 120]) {
    scene.scale.setScalar(1.74 / 2.45);
    const wield = dungeonSword(scene);
    for (const [pose, duration] of [
      ["cut", 0.42],
      ["cut2", 0.44],
      ["cut3", 0.72],
    ]) {
      const count = Math.round(duration * fps);
      const frames = [];
      for (let i = 0; i <= count; i++) {
        wield(body, blade, pose, i / count, pose === "cut3", 0, 0, 0, 1 / fps);
        const grip = new Vector3(),
          free = new Vector3();
        assert.ok(readParachuteGrip(scene, "Left", body, grip));
        assert.ok(readParachuteGrip(scene, "Right", body, free));
        const hilt = body.worldToLocal(blade.localToWorld(new Vector3(0, 0.075, 0)));
        assert.ok(hilt.distanceTo(grip) < 1e-6);
        frames.push({ grip, free });
      }
      const start = frames[Math.round(count * 0.15)];
      const end = frames[Math.round(count * 0.5)];
      assert.ok(start.free.distanceTo(end.free) > 0.16, pose);
      if (pose === "cut") assert.ok(end.grip.x - start.grip.x > 0.35);
      if (pose === "cut2") assert.ok(start.grip.x - end.grip.x > 0.28);
      if (pose === "cut3") assert.ok(start.grip.y - end.grip.y > 0.24);
    }
  }
});

test("the dungeon stride redirects both boots and preserves the mixed pose between frames", async () => {
  const { scene, animations } = await chibi();
  const mixer = new AnimationMixer(scene);
  const run = animations.find((clip) => clip.name === "Run");
  mixer.clipAction(run).play();
  const rig = dungeonStride(scene);
  const turn = new Quaternion().setFromEuler(new Euler(0.1, -0.46, 0.12));
  const feet = ["LeftFoot", "RightFoot"].map((name) => scene.getObjectByName(name));
  const point = (foot) => foot.getWorldPosition(new Vector3());
  for (let i = 0; i < 24; i++) {
    mixer.setTime((i * run.duration) / 24);
    const rest = feet.map(point);
    for (const direction of [new Vector3(0, 0, -7), new Vector3(7, 0, 0), new Vector3(-7, 0, 0)]) {
      rig.apply(turn, direction, 0.12, 0);
      for (const [index, foot] of feet.entries()) {
        const moved = point(foot).applyQuaternion(turn);
        const start = rest[index];
        assert.ok(Math.abs(moved.y - start.y) < 0.04, "foot lift follows the run clip");
        if (direction.z) assert.ok(Math.abs(moved.z + start.z) < 0.12, "backstep");
        else assert.ok(Math.abs(moved.z) < 0.08, "sidestep");
      }
      rig.restore();
      feet.forEach((foot, index) => assert.ok(point(foot).distanceTo(rest[index]) < 1e-6));
    }
  }
});
