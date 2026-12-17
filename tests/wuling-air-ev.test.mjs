import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, MeshStandardMaterial, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, carDoors, makeCar } from "../src/game/assets/cars/car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

const model = "city-car";
const spec = VEHICLE_DEFINITIONS[model];
const bytes = await readFile(new URL("../public" + CAR_ASSETS[model], import.meta.url));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// Use the real compressed meshes. Only the browser fixture decodes the embedded bitmaps.
loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));
const { scene, parser } = await loader.parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
const center = (mesh) => new Box3().setFromObject(mesh, true).getCenter(new Vector3());

test("the Air ev keeps the source dimensions, eight textures and rolling radius", () => {
  const { x, y, z } = new Box3().setFromObject(scene, true).getSize(new Vector3());
  assert(Math.abs(x / z - 8.513119 / 15.710493) < 0.001);
  assert(Math.abs(y / z - 8.394661 / 15.710493) < 0.001);
  assert(Math.abs(z - spec.size[2]) < 0.001);
  assert.equal(parser.json.images.length, 8);
  const car = makeCar(scene, model, "#ddab30");
  for (const [i, wheel] of car.wheels.entries()) {
    assert.deepEqual(wheel.position.toArray(), spec.wheels[i]);
    assert.deepEqual(car.calipers[i].position.toArray(), spec.wheels[i]);
    const tire = new Box3().setFromObject(wheel.getObjectByName("gt-wheel-" + i + "-rubber"), true);
    assert(Math.abs(tire.min.y) < 0.001);
    assert(tire.getCenter(new Vector3()).distanceTo(wheel.position) < 0.001);
  }
  car.dispose();
});

test("all four seats use the correct physical door, including window and handle", () => {
  const car = makeCar(scene, model, "#ddab30");
  assert.equal(car.doors.length, 2);
  assert.deepEqual(
    carDoors(model).map((j) => j.door),
    [0, 1],
  );
  assert.deepEqual(
    spec.seats.map((seat, i) => seat.doorSeat ?? i),
    [0, 1, 0, 1],
  );
  for (const [i, door] of car.doors.entries()) {
    assert.deepEqual(door.position.toArray(), spec.seats[i].hinge);
    const parts = ["paint", "glass", "chrome", "cab"].map((name) =>
      door.getObjectByName(door.name + "-" + name),
    );
    car.root.updateMatrixWorld(true);
    const before = parts.map(center);
    door.rotation.y = -Math.sign(door.position.x) * 1.05;
    car.root.updateMatrixWorld(true);
    for (const [j, p] of parts.entries()) assert(center(p).distanceTo(before[j]) > 0.4);
    assert.equal(car.doors[1 - i].rotation.y, 0);
    door.rotation.y = 0;
  }
  car.dispose();
});

test("old Kancil saves use the embedded yellow paint and independent driving lights", () => {
  const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
  const stock = makeCar(scene, model, "#ddab30");
  const legacy = makeCar(scene, model, "#d2483a", lamps);
  const custom = makeCar(scene, model, "#0084bc");
  const material = (car, name) => car.root.getObjectByName("gt-body-" + name).material;
  const paint = material(legacy, "paint");
  assert.ok(paint.map);
  assert.equal(paint.map, material(stock, "paint").map);
  assert.equal(paint.color.getHexString(), "ffffff");
  assert.equal(paint.userData.bakedColor, "#ddab30");
  assert.equal(material(custom, "paint").color.getHexString(), "0084bc");
  assert.equal(material(custom, "roof").map, material(stock, "roof").map);
  assert.equal(material(legacy, "stop"), lamps.rear);
  assert.equal(material(legacy, "led"), lamps.front);
  assert.notEqual(material(stock, "stop"), lamps.rear);
  for (const car of [legacy, stock, custom]) car.dispose();
  lamps.front.dispose();
  lamps.rear.dispose();
});
