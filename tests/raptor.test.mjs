import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, MeshStandardMaterial, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, carDoors, makeCar } from "../src/game/assets/cars/car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

import { showroomVehicles } from "../src/game/showroom/catalog.ts";
import { SHOWROOM_MODELS } from "../src/game/showroom/models.ts";
const model = "cung-raptor";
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

test("Raptor keeps its source proportions, four wheel pivots and fixed spares", () => {
  const bounds = new Box3().setFromObject(scene, true);
  const { y, z } = bounds.getSize(new Vector3());
  assert(Math.abs(y - spec.size[1]) < 0.003);
  assert(Math.abs(z - spec.size[2]) < 0.003);
  assert.match(parser.json.asset.copyright, /Vehsource/);
  const car = makeCar(scene, model, color);
  assert.equal(car.wheels.length, 4);
  assert(car.root.getObjectByName("gt-body-rubber"));
  for (const [i, wheel] of car.wheels.entries()) {
    assert.deepEqual(wheel.position.toArray(), spec.wheels[i]);
    assert.deepEqual(car.calipers[i].position.toArray(), spec.wheels[i]);
    const tire = wheel.getObjectByName("gt-wheel-" + i + "-rubber");
    assert(Math.abs(new Box3().setFromObject(tire, true).min.y) < 0.002);
    assert(center(tire).distanceTo(wheel.position) < 0.011);
  }
  car.dispose();
});

test("each Raptor seat operates its own door, window and handle", () => {
  const car = makeCar(scene, model, color);
  assert.equal(spec.seats.length, 4);
  assert.deepEqual(
    carDoors(model).map((j) => j.door),
    [0, 1, 2, 3],
  );
  for (const [i, door] of car.doors.entries()) {
    const seat = spec.seats[i];
    assert.deepEqual(door.position.toArray(), seat.hinge);
    const side = Math.sign(seat.cushion[0]);
    const parts = ["glass", "chrome", "paint"].map((name) =>
      door.getObjectByName(door.name + "-" + name),
    );
    door.updateMatrixWorld(true);
    const before = parts.map(center);
    door.rotation.y = -side * 1.05;
    door.updateMatrixWorld(true);
    for (const [j, mesh] of parts.entries()) {
      assert((center(mesh).x - before[j].x) * side > 0.1);
    }
    door.rotation.y = 0;
  }
  car.dispose();
});

test("the Raptor can be painted and lit without changing other instances", () => {
  const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
  const painted = makeCar(scene, model, "#c23d32", lamps);
  const stock = makeCar(scene, model, color);
  for (const name of ["gt-body-paint", ...painted.doors.map((d) => d.name + "-paint")]) {
    assert.equal(painted.root.getObjectByName(name).material.color.getHexString(), "c23d32");
    assert.equal(stock.root.getObjectByName(name).material.color.getHexString(), color.slice(1));
  }
  assert.equal(painted.root.getObjectByName("gt-body-led").material, lamps.front);
  assert.equal(painted.root.getObjectByName("gt-body-stop").material, lamps.rear);
  assert.notEqual(stock.root.getObjectByName("gt-body-stop").material, lamps.rear);
  painted.dispose();
  stock.dispose();
  lamps.front.dispose();
  lamps.rear.dispose();
});

test("one Raptor listing follows server pricing and ownership, including older catalogs", () => {
  const quote = { catalog: { showroom: [] }, garasi: { owned: [] } };
  const offer = () => {
    const matches = showroomVehicles(quote, null, null).filter((v) => v.model === model);
    assert.equal(matches.length, 1);
    return matches[0];
  };
  assert.equal(offer().item, undefined);
  quote.catalog.showroom.push({ id: model, price: 3250000 });
  assert.equal(offer().item.price, 3250000);
  assert.equal(offer().owned, false);
  quote.garasi.owned.push({ kind: "showroom", itemId: model });
  assert.equal(offer().owned, true);
});
