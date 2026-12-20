import test from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh, PerspectiveCamera, Vector3 } from "three";
import {
  bindCabin,
  cabinBody,
  CabinCamera,
  clearCabinGlass,
} from "../src/game/player/cabin-camera.ts";
import { VEHICLE_DEFINITIONS, RIDE_MODELS } from "../src/game/vehicles/definitions.ts";
import { vehicleParts } from "../src/game/assets/vehicles.ts";
import { bikeModel, hasCabin, hasDriverCamera } from "../src/game/vehicles/model.ts";

test("driver eyes stay over seat zero and follow the rendered slope, bank and suspension", () => {
  const rig = new CabinCamera();
  const camera = new PerspectiveCamera(58, 844 / 390);
  const chassis = new Group();
  const shell = new Group();
  chassis.add(shell);
  for (const model of RIDE_MODELS.filter(hasCabin)) {
    const { seats, roof } = VEHICLE_DEFINITIONS[model];
    const [x, y, z] = seats[0].cushion;
    for (const slope of [0, -0.29, 0.35]) {
      chassis.position.set(120.24, 56.2, 639.75);
      chassis.rotation.set(slope, -1.6, 0.07, "YXZ");
      shell.position.y = 0.17;
      shell.rotation.z = -0.06;
      rig.apply(camera, shell, model, 0, 0, 0, 1 / 60);
      const eye = shell.worldToLocal(camera.position.clone());
      assert(Math.abs(eye.x - x) < 1e-6 && Math.abs(eye.z - z) < 0.25, model);
      assert(eye.y > y + 0.6 && (!roof || eye.y < roof - 0.1), model);
      const forward = new Vector3(0, 0, 1).transformDirection(shell.matrixWorld);
      assert(camera.getWorldDirection(new Vector3()).dot(forward) > 0.97, model);
    }
  }
});

test("motorcycle rider view follows the bank with both grips in the landscape frame", () => {
  const shell = new Group();
  const shot = new CabinCamera();
  for (const model of RIDE_MODELS.filter(bikeModel)) {
    assert(hasDriverCamera(model) && !hasCabin(model));
    const { grips } = VEHICLE_DEFINITIONS[model].seats[0];
    for (const aspect of [4 / 3, 16 / 9, 844 / 390]) {
      const camera = new PerspectiveCamera(58, aspect, 0.05, 400);
      for (const roll of [-0.16, 0, 0.16]) {
        shell.rotation.set(0.08, -1.26, roll, "YXZ");
        shot.apply(camera, shell, model, 0, 0, 0, 1 / 60);
        camera.updateMatrixWorld();
        const forward = new Vector3(0, 0, 1).transformDirection(shell.matrixWorld);
        assert(camera.getWorldDirection(new Vector3()).dot(forward) > 0.95);
        for (const grip of grips) {
          const p = shell.localToWorld(new Vector3(...grip)).project(camera);
          assert(Math.abs(p.x) < 1 && p.y < 0 && p.y > -1, model);
        }
      }
    }
  }
});

test("legacy cabins replace just one steering ring and leave all road wheels intact", () => {
  for (const model of [
    "car",
    "mpv",
    "pickup",
    "angkot",
    "convertible",
    "double-cabin",
    "jeepney",
  ]) {
    const parts = vehicleParts(model, "#ce3220").filter((p) => p.simpleCockpit);
    assert.equal(parts.filter((p) => p.shape === "ring").length, 1, model);
    assert(
      parts.every((p) => p.wheel === undefined && p.door === undefined),
      model,
    );
  }
});

test("head look is bounded, recentres and never leaks into the next car", () => {
  const shot = new CabinCamera();
  const camera = new PerspectiveCamera(58, 2.16);
  const body = new Group();
  const apply = (time, turn = 0, tilt = 0) =>
    shot.apply(camera, body, "sedan", turn, tilt, time, 0.05);
  apply(0);
  const front = camera.quaternion.clone();
  const eye = camera.position.clone();
  const landscape = camera.fov;
  apply(20, 100, -100);
  const looking = camera.quaternion.clone();
  assert(looking.angleTo(front) > 1);
  assert(camera.getWorldDirection(new Vector3()).z > 0);
  assert.deepEqual(camera.position, eye);
  apply(1000);
  assert(camera.quaternion.equals(looking));
  for (let t = 1500; t <= 4000; t += 50) apply(t);
  assert(camera.quaternion.angleTo(front) < 0.001);
  camera.aspect = 390 / 844;
  apply(4010, -1);
  assert(camera.fov > landscape);
  shot.reset();
  apply(4020);
  assert(camera.quaternion.equals(front));
});

test("handoff and glass cleanup affect only the local car instance", () => {
  const first = new Group();
  for (const name of ["glass", "privacy", "head-glass", "mirror", "trim"]) {
    const part = new Mesh();
    part.material.name = name;
    first.add(part);
  }
  const next = first.clone();
  const releaseFirst = bindCabin("car", first);
  const restore = clearCabinGlass(first);
  assert.deepEqual(
    first.children.map((m) => m.visible),
    [false, false, true, true, true],
  );
  assert(next.children.every((m) => m.visible && m.material.visible));
  const releaseNext = bindCabin("car", next);
  releaseFirst();
  assert.equal(cabinBody("car"), next);
  restore();
  assert(first.children.every((m) => m.visible));
  releaseNext();
  assert.equal(cabinBody("car"), undefined);
});
