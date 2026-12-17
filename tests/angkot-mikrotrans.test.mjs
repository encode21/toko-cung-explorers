import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, MeshStandardMaterial, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, carDoors, makeCar } from "../src/game/assets/cars/car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { AMBIENT_FLEET } from "../src/game/traffic/fleet.ts";
import { CITY_ROUTES } from "../src/game/traffic/city-routes.ts";

const model = "angkot";
const spec = VEHICLE_DEFINITIONS[model];
const bytes = await readFile(new URL("../public" + CAR_ASSETS[model], import.meta.url));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// Use the real compressed meshes. Only the browser fixture decodes the embedded bitmaps.
loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));
const { scene, parser } = await loader.parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
test("the regular and Jakarta circuits use the fixed Mikrotrans livery, even with old fleet colours", () => {
  assert.match(parser.json.asset.extras.author, /Cubic Studio 3D/);
  assert.match(parser.json.asset.extras.license, /CC-BY-4.0/);
  for (const fleet of [AMBIENT_FLEET, CITY_ROUTES.flatMap((route) => route.cars)]) {
    const minibuses = fleet.filter((entry) => entry.variant === model);
    assert.ok(minibuses.length > 0);
    assert.ok(minibuses.every((entry) => entry.color === "#ffffff"));
  }
  const original = scene.getObjectByName("gt-body-livery").material;
  assert.ok(original.map);
  for (const color of ["#399481", "#418f85", "#ffffff"]) {
    const car = makeCar(scene, model, color);
    const finish = car.root.getObjectByName("gt-body-livery").material;
    assert.equal(finish.map, original.map);
    assert.equal(finish.color.getHexString(), "ffffff");
    car.dispose();
  }
});

test("Mikrotrans wheel pivots and headlamps follow the actual minibus dimensions", () => {
  const car = makeCar(scene, model, "#ffffff");
  const size = new Box3().setFromObject(car.root, true).getSize(new Vector3());
  assert.ok(Math.abs(size.z - spec.size[2]) < 0.005);
  assert.ok(Math.abs(size.y - spec.size[1]) < 0.03);
  assert.equal(car.wheels.length, 4);
  for (const [i, wheel] of car.wheels.entries()) {
    assert.deepEqual(wheel.position.toArray(), spec.wheels[i]);
    assert.deepEqual(car.calipers[i].position.toArray(), spec.wheels[i]);
    const box = new Box3().setFromObject(wheel, true);
    assert.ok(Math.abs(box.min.y) < 0.002);
    assert.ok(Math.abs(box.max.y - 2 * spec.wheelRadius) < 0.002);
    assert.ok(Math.abs(box.getCenter(new Vector3()).z - wheel.position.z) < 0.002);
  }
  const { x, y, z } = spec.headlights;
  const beams = new Box3().setFromObject(car.root.getObjectByName("gt-body-led"), true);
  for (const side of [-1, 1]) assert.ok(beams.containsPoint(new Vector3(side * x, y, z)));
  car.dispose();
});

test("the angkot has its own passengers and lights per instance", () => {
  const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
  const road = makeCar(scene, model, "#ffffff", lamps);
  const preview = makeCar(scene, model, "#ffffff");
  assert.deepEqual(carDoors(model), []);
  assert.equal(road.root.getObjectByName("gt-body-led").material, lamps.front);
  assert.equal(road.root.getObjectByName("gt-body-stop").material, lamps.rear);
  assert.notEqual(preview.root.getObjectByName("gt-body-stop").material, lamps.rear);
  const riders = road.occupants;
  assert.ok(riders.getObjectByName("gt-occupants-riders").material.map);
  preview.occupants.visible = false;
  assert.ok(riders.visible);
  road.dispose();
  preview.dispose();
  lamps.front.dispose();
  lamps.rear.dispose();
});
