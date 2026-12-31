import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, Frustum, Group, PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { weapons } from "../relay/arena-world.mjs";
import { gunPoses, knifePose } from "../src/game/arena/gun-motion.ts";

async function model(name) {
  const file = await readFile(new URL(`../public/assets/arena/${name}.glb`, import.meta.url));
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), "");
  scene.updateMatrixWorld();
  return scene;
}

const hands = await model("hands");
const piece = (name) => hands.getObjectByName(name).clone();

test("each gun has a supporting glove and leaves the centre of the hip view clear", async () => {
  assert.equal(gunPoses.length, weapons.length);
  assert.equal(new Set(gunPoses.map((p) => p.support)).size, weapons.length);
  for (const [kit, pose] of gunPoses.entries()) {
    const glove = piece(pose.support);
    const rig = new Group().add(await model("gun-" + kit), glove, piece("RightGrip"));
    rig.position.set(pose.x, pose.y, pose.z);
    rig.rotation.set(pose.pitch, pose.yaw, pose.roll, "YXZ");
    rig.updateMatrixWorld();
    for (const aspect of [844 / 390, 4 / 3]) {
      const camera = new PerspectiveCamera(76, aspect, 0.035, 150);
      const crosshair = new Raycaster();
      crosshair.setFromCamera(new Vector2(), camera);
      assert.equal(crosshair.intersectObject(rig).length, 0, weapons[kit].name);
      const view = new Frustum().setFromProjectionMatrix(camera.projectionMatrix);
      assert.ok(view.intersectsBox(new Box3().setFromObject(glove, true)), weapons[kit].name);
    }
  }
});

test("rifle palms meet the fore-end and SMG fingers wrap the magazine well", async () => {
  // Probe the contact patch at two points, upwards under the rifles and back towards the SMG.
  for (const [kit, samples] of [
    [0, [-0.35, -0.38]],
    [1, [-0.05, -0.075]],
    [3, [-0.41, -0.44]],
  ]) {
    const gun = await model("gun-" + kit);
    const glove = hands.getObjectByName(gunPoses[kit].support);
    for (const at of samples) {
      const origin = kit === 1 ? new Vector3(-0.015, at, -0.32) : new Vector3(0, -0.1, at);
      const dir = kit === 1 ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0);
      const ray = new Raycaster(origin, dir);
      const [surface] = ray.intersectObject(gun);
      const [outer] = ray.intersectObject(glove);
      assert.ok(outer?.distance < surface?.distance, glove.name);
      // Probe back out from inside the weapon to measure the inner surface of the glove.
      const back = new Raycaster(surface.point.addScaledVector(dir, 0.03), dir.negate());
      const [inner] = back.intersectObject(glove);
      assert.ok(Math.abs(inner?.distance - 0.03) < 0.006, glove.name);
    }
  }
});

test("the knife rests diagonally across the view, clears the guard and returns after a slash", () => {
  const parts = {
    fist: piece("RightKnife"),
    sleeve: piece("Forearm"),
    guard: piece("LeftGuard"),
    other: piece("Forearm"),
  };
  const knife = piece("Knife");
  const right = new Group().add(parts.fist, parts.sleeve, knife);
  const left = new Group().add(parts.guard, parts.other);
  for (const stride of [-1, 0, 1]) {
    for (let i = 0; i <= 60; i++) {
      knifePose(right, left, parts, 1, i / 60, stride, stride * 0.004);
      right.updateMatrixWorld();
      left.updateMatrixWorld();
      for (const [glove, arm] of [
        [parts.fist, parts.sleeve],
        [parts.guard, parts.other],
      ]) {
        const wrist = glove.getWorldPosition(new Vector3());
        assert.ok(arm.getWorldPosition(new Vector3()).distanceTo(wrist) < 1e-6);
      }
      const blade = new Box3().setFromObject(knife, true);
      assert.ok(!blade.intersectsBox(new Box3().setFromObject(parts.guard, true)));
      if (i === 0 || i === 60) {
        assert.ok(blade.min.x < 0 && blade.max.x > 0 && blade.max.y < 0);
        assert.ok(parts.fist.getWorldPosition(new Vector3()).x > 0);
        assert.ok(parts.guard.getWorldPosition(new Vector3()).x < 0);
      }
      if (i === 40) assert.ok(parts.fist.getWorldPosition(new Vector3()).x < 0);
    }
  }
});
