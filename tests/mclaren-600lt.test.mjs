import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { COUPE_ASSETS, makeCoupe } from "../src/game/assets/coupes/coupe.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { SHOWROOM_MODELS } from "../src/game/showroom/models.ts";

const model = "cung-velocity";
const spec = VEHICLE_DEFINITIONS[model];
const glb = await readFile(new URL("../public" + COUPE_ASSETS[model], import.meta.url));
const { scene } = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), "");
const create = () => makeCoupe(scene, model, SHOWROOM_MODELS[model].color);
const bounds = (object) => new Box3().setFromObject(object, true);

test("McLaren 600LT keeps its long profile and shallow windshield with room for both seats", () => {
  const car = create();
  car.root.updateMatrixWorld(true);
  const body = bounds(car.root);
  const size = body.getSize(new Vector3());
  assert(Math.abs(size.z - spec.size[2]) < 0.01 && size.z > 3.2 * size.y);
  assert(Math.abs(body.min.y) < 0.002);
  const glass = bounds(car.root.getObjectByName("gt-body-glass")).getSize(new Vector3());
  assert(glass.y > 0.38 && glass.y < 0.47 && glass.z > 2.5 * glass.y);
  assert.equal(spec.seats.length, 2);
  for (const { cushion } of spec.seats) {
    const ray = new Raycaster(new Vector3(...cushion), new Vector3(0, 1, 0));
    const roof = ray.intersectObject(car.root.getObjectByName("gt-body-paint"))[0];
    assert(roof?.distance > 1.1);
  }
  car.dispose();
});

test("the McLaren doors lift outward on their own side without moving the showroom model", () => {
  const car = create();
  car.root.updateMatrixWorld(true);
  for (const [i, door] of car.doors.entries()) {
    const seat = spec.seats[i];
    assert.deepEqual(door.position.toArray(), seat.hinge);
    const side = Math.sign(seat.hinge[0]);
    const glass = door.getObjectByName("gt-door-" + i + "-glass");
    const center = () => bounds(glass).getCenter(new Vector3());
    const before = center();
    door.setRotationFromAxisAngle(new Vector3(...seat.hingeAxis).normalize(), -side * 1.05);
    door.updateMatrixWorld(true);
    const after = center();
    assert(after.y - before.y > 0.35 && side * (after.x - before.x) > 0.15);
    assert.equal(scene.getObjectByName(door.name).quaternion.w, 1);
  }
  car.dispose();
});

test("McLaren wheels track the road and the compressed car stays within its rendering budget", () => {
  const car = create();
  let meshes = 0,
    triangles = 0;
  car.root.traverse((node) => {
    if (!node.isMesh) return;
    meshes++;
    triangles += node.geometry.index.count / 3;
  });
  assert(meshes <= 32 && triangles < 170000 && glb.length < 900000);
  assert.equal(car.wheels.length, 4);
  for (const [i, wheel] of car.wheels.entries()) {
    assert.deepEqual(wheel.position.toArray(), spec.wheels[i]);
    assert.deepEqual(car.calipers[i].position.toArray(), spec.wheels[i]);
    assert(Math.abs(bounds(wheel).min.y) < 0.002);
  }
  for (const part of ["gt-body-led", "gt-body-stop"])
    assert(car.root.getObjectByName(part)?.isMesh);
  car.dispose();
});
