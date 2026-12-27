import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PerspectiveCamera, Vector3 } from "three";
import { CHASE_PITCH, chaseCarSize, setChaseView } from "../src/game/player/chase-camera.ts";
import { SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";
import { bikeModel } from "../src/game/vehicles/model.ts";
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

function chase(
  model,
  { aspect = 855 / 401, zoom = 1, yaw = 0, pitch = CHASE_PITCH, slope = 0, viewportHeight } = {},
) {
  const camera = new PerspectiveCamera(58, aspect, 0.1, 400);
  const target = new Vector3();
  setChaseView(
    camera.position,
    target,
    chaseCarSize(model),
    Math.PI + yaw,
    pitch,
    zoom,
    aspect,
    Math.PI,
    slope,
    viewportHeight,
  );
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return camera;
}

test("short viewports lift the bumper off the controls without moving the camera into traffic", () => {
  for (const model of ["family-mpv", "cung-rx7", "motorcycle"]) {
    const aspect = 568 / 320;
    const large = chase(model, { aspect });
    const small = chase(model, { aspect, viewportHeight: 320 });
    assert(small.position.equals(large.position));
    const rear = new Vector3(0, 0.24, -0.47 * chaseCarSize(model)[2]);
    const bottom = (view) => (rear.clone().project(view).y + 1) * 160;
    assert(bottom(small) > bottom(large) + 10 && bottom(small) > 44, model);
  }
});

test("the RX-7 fills the lower centre of a landscape phone and keeps the road visible", () => {
  const view = chase("cung-rx7");
  const [width, height, length] = chaseCarSize("cung-rx7");
  const gap = -view.position.z - length / 2;
  assert(gap > 3 && gap < 3.5);
  assert(view.position.y > height + 0.5 && view.position.y < 2.5);
  const roof = new Vector3(0, height, 0).project(view);
  const bumper = new Vector3(width * 0.42, 0.3, -length * 0.48).project(view);
  assert(Math.abs(roof.y) < 0.05 && bumper.y < -0.65 && bumper.y > -0.93);
  assert(Math.abs(bumper.x) > 0.18 && Math.abs(bumper.x) < 0.26);
  assert(new Vector3(0, 0, 25).project(view).y > roof.y);
});

test("showroom cars fit while cornering and zooming on landscape phones and tablets", () => {
  for (const { model } of SHOWROOM_EXHIBITS) {
    if (bikeModel(model)) continue;
    const [width, , length] = chaseCarSize(model);
    const normal = chase(model);
    const close = chase(model, { zoom: 0.5 });
    const wide = chase(model, { zoom: 1.6 });
    assert(-normal.position.z < 8.5 && -normal.position.z > length / 2, model);
    assert(close.position.z > normal.position.z && wide.position.z < normal.position.z, model);
    const rear = new Vector3(width * 0.42, 0.21, -length * 0.49);
    assert(rear.clone().project(close).y > -0.96, model);
    for (const aspect of [844 / 390, 1024 / 768]) {
      for (const yaw of [0, -0.45, 0.45, Math.PI / 2]) {
        const corner = rear.clone().project(chase(model, { aspect, yaw }));
        assert(Math.abs(corner.x) < 0.95 && corner.y > -0.97, model);
        // Keep the rear bumper between the speedometer and pedal controls.
        if (yaw === 0) assert(Math.abs(corner.x) < 0.3, model);
      }
    }
  }
});

test("the close view follows slopes and leaves three-wheelers and trucks on the wide orbit", () => {
  const level = chase("cung-rx7");
  assert(chase("cung-rx7", { slope: -0.22 }).position.y < level.position.y);
  assert(chase("cung-rx7", { slope: 0.22 }).position.y > level.position.y);
  for (const model of ["motorcycle", "scooter", "sport-bike", "cung-eclipse"]) {
    const camera = chase(model);
    assert(camera.position.z < -3.8 && camera.position.z > -5, model);
    const tire = new Vector3(0, 0, -0.87).project(camera);
    const helmet = new Vector3(0, 2.1, 0).project(camera);
    assert(tire.y > -0.97 && helmet.y < 0.65 && helmet.y - tire.y > 0.8, model);
  }
  for (const model of ["bajaj", "viar", "truck"]) {
    const view = chase(model, { zoom: 0.8 });
    assert(Math.abs(view.position.z + 8.8 * Math.cos(CHASE_PITCH)) < 1e-6, model);
    assert(Math.abs(view.position.y - 2.8 - 8.8 * Math.sin(CHASE_PITCH)) < 1e-6, model);
  }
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
  const wide = frame(850);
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
