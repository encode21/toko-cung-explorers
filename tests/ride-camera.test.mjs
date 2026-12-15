import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PerspectiveCamera, Vector3 } from "three";
import { CrashCamera } from "../src/game/player/crash-camera.ts";
import { CRASH_CAMERA_MS } from "../src/game/vehicles/collision.ts";

test("vehicle camera orbits from touch look and desktop right-drag", () => {
  const src = readFileSync(new URL("../src/game/player/Player.tsx", import.meta.url), "utf8");
  const ride = src.slice(src.indexOf("if (drivingTruck || ridingVehicle) {"));
  const branch = ride.slice(0, ride.indexOf("return;\n    }"));
  assert.match(branch, /consumeTouchLook\(\)/);
  assert.match(branch, /drive\.current\.active/, "right-drag must reach the ride camera");
  assert.match(branch, /mouse\.turn \* delta/);
  assert.match(
    branch,
    /now - rideLookAt\.current > 2000/,
    "camera still eases back behind the vehicle",
  );
});

const impact = { id: "car", at: 100, side: 1, depth: 2.5, strength: 1 };
const car = { x: 0, y: 0, z: 0, yaw: 0 };
const focus = new Vector3(0, 1.95, 0);
const clear = (_, __, range) => range;

function rig() {
  const shot = new CrashCamera();
  const camera = new PerspectiveCamera(58, 16 / 9, 0.1, 400);
  camera.zoom = 1.1;
  function frame(age, sweep = clear) {
    shot.reset();
    camera.position.set(0, 3.25, -6.8);
    camera.lookAt(focus);
    shot.apply(camera, focus, car, impact, impact.at + age, sweep);
    return camera.position.clone();
  }
  return { shot, camera, frame };
}

test("impact cuts from the damaged corner to a high reverse angle and restores the original lens", () => {
  const { shot, camera, frame } = rig();
  const normal = frame(-1);
  const close = frame(250);
  assert.ok(close.y < 1.6 && close.x > 2);
  assert.ok(camera.zoom > 1.1 && shot.matte.visible && camera.userData.crashShot);
  const wide = frame(1250);
  assert.ok(wide.y > 4 && wide.x < -3 && camera.zoom < 1.1);
  assert.ok(frame(CRASH_CAMERA_MS - 1).distanceTo(normal) < 0.001);
  assert.deepEqual(frame(CRASH_CAMERA_MS), normal);
  assert.equal(camera.zoom, 1.1);
  assert.equal(shot.matte.visible, false);
  assert.equal(camera.userData.crashShot, false);
  assert.deepEqual(focus.toArray(), [0, 1.95, 0]);
  frame(350);
  shot.reset();
  assert.equal(camera.zoom, 1.1, "leaving the vehicle early also releases the lens");
});

test("camera uses the free side, tracks parallel to a wall and respects tight alleys", () => {
  const blockedRight = (_, dir, range) => (dir.x > 0 ? 0.7 : range);
  const { frame } = rig();
  assert.ok(frame(100, blockedRight).x < 0);
  assert.ok(frame(500).x < 0, "do not swap shoulders in the middle of a cut");
  const wall = (from, dir, range) => (dir.z > 0 ? Math.min(range, (2.3 - from.z) / dir.z) : range);
  const parallel = rig().frame(10, wall);
  assert.ok(parallel.x > 2 && parallel.z < 2.3);
  const alley = rig();
  assert.deepEqual(
    alley.frame(250, () => 0.3),
    alley.frame(-1),
  );
  assert.equal(alley.shot.matte.visible, false);
});
