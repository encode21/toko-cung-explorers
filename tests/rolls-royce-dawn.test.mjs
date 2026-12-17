import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, MeshStandardMaterial, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, carDoors, makeCar } from "../src/game/assets/cars/car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

import { showroomVehicles } from "../src/game/showroom/catalog.ts";
import { SHOWROOM_MODELS, SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";
const model = "cung-imperial";
const color = SHOWROOM_MODELS[model].color;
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

test("the Dawn sits on its tyres and both rows share rear-hinged doors", () => {
  const box = new Box3().setFromObject(scene, true);
  const size = box.getSize(new Vector3());
  assert(Math.abs(size.y - spec.size[1]) < 0.002 && Math.abs(size.z - spec.size[2]) < 0.002);
  assert.match(parser.json.asset.copyright, /geyges/);
  const car = makeCar(scene, model, color);
  assert.equal(car.wheels.length, 4);
  car.wheels.forEach((wheel, i) => {
    const tire = wheel.getObjectByName(wheel.name + "-rubber");
    assert.deepEqual(wheel.position.toArray(), spec.wheels[i]);
    assert(car.calipers[i].position.equals(wheel.position));
    assert(center(tire).distanceTo(wheel.position) < 0.003);
    assert(Math.abs(new Box3().setFromObject(tire, true).min.y) < 0.002);
  });
  assert.equal(spec.seats.length, 4);
  assert.equal(spec.roof, 0);
  assert.deepEqual(
    spec.seats.slice(2).map((s) => s.doorSeat),
    [0, 1],
  );
  assert.deepEqual(
    carDoors(model).map((j) => j.door),
    [0, 1],
  );
  for (const [i, door] of car.doors.entries()) {
    const seat = spec.seats[i];
    assert.deepEqual(door.position.toArray(), seat.hinge);
    const side = Math.sign(seat.cushion[0]);
    const parts = ["walnut", "paint", "chrome"].map((key) =>
      door.getObjectByName(door.name + "-" + key),
    );
    door.updateMatrixWorld(true);
    const closed = parts.map(center);
    assert(seat.hinge[2] < closed[1].z);
    door.setRotationFromAxisAngle(new Vector3(...seat.hingeAxis), -side * 1.05);
    door.updateMatrixWorld(true);
    parts.forEach((part, k) => assert((center(part).x - closed[k].x) * side > 0.12, part.name));
  }
  car.dispose();
});

test("legacy Imperial paint, custom body colour, wood, chrome and lamps stay independent", () => {
  const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
  const custom = makeCar(scene, model, "#1856cc", lamps);
  const stock = makeCar(scene, model, "#202126");
  assert.equal(color, "#4f5c66");
  for (const prefix of ["gt-body", "gt-door-0", "gt-door-1"]) {
    const name = prefix + "-paint";
    assert.equal(custom.root.getObjectByName(name).material.color.getHexString(), "1856cc");
    assert.equal(stock.root.getObjectByName(name).material.color.getHexString(), color.slice(1));
  }
  for (const name of ["gt-body-wood", "gt-body-chrome", "gt-body-badge", "gt-body-glass"]) {
    assert(
      custom.root
        .getObjectByName(name)
        .material.color.equals(stock.root.getObjectByName(name).material.color),
    );
  }
  assert.equal(custom.root.getObjectByName("gt-body-led").material, lamps.front);
  assert.equal(custom.root.getObjectByName("gt-body-stop").material, lamps.rear);
  custom.dispose();
  stock.dispose();
  lamps.front.dispose();
  lamps.rear.dispose();
});

test("one Dawn display honours the Imperial showroom ID, price and existing ownership", () => {
  const quote = { catalog: { showroom: [] }, garasi: { owned: [] } };
  const current = () => showroomVehicles(quote, null, null).filter((v) => v.model === model);
  assert.equal(current().length, 1);
  assert.equal(current()[0].item, undefined);
  const display = SHOWROOM_EXHIBITS.find((e) => e.model === model);
  assert.equal(display.kind, "showroom");
  assert.equal(display.name, "Rolls-Royce Dawn 2016");
  quote.catalog.showroom.push({ id: model, price: 4000000 });
  assert.equal(current()[0].item.price, 4000000);
  assert.equal(current()[0].owned, false);
  quote.garasi.owned.push({ kind: "showroom", itemId: model });
  assert.equal(current()[0].owned, true);
});
