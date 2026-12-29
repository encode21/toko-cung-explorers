import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { AnimationMixer, Euler, Group, MathUtils, Quaternion, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  dungeonStride,
  dungeonStroke,
  dungeonSword,
  guardianRise,
} from "../src/game/arena/dungeon-motion.ts";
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
          ["Right", right, 0.075],
          ["Left", left, dual ? 0.075 : 0],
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
        assert.ok(readParachuteGrip(scene, "Right", body, grip));
        assert.ok(readParachuteGrip(scene, "Left", body, free));
        const hilt = body.worldToLocal(blade.localToWorld(new Vector3(0, 0.075, 0)));
        assert.ok(hilt.distanceTo(grip) < 1e-6);
        frames.push({ grip, free });
      }
      const start = frames[Math.round(count * 0.15)];
      const end = frames[Math.round(count * 0.5)];
      assert.ok(start.free.distanceTo(end.free) > 0.16, pose);
      if (pose === "cut") assert.ok(start.grip.x - end.grip.x > 0.35);
      if (pose === "cut2") assert.ok(end.grip.x - start.grip.x > 0.28);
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
