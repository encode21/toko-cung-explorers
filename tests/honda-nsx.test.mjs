import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, MeshStandardMaterial, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, LITE_CAR_ASSETS, carDoors, makeCar } from "../src/game/assets/cars/car.ts";
import { nsxGauges } from "../src/game/assets/cars/nsx-gauges.ts";
import { ownedVehicles } from "../src/game/garasi/collection.ts";
import { supportsTuning } from "../src/game/vehicles/tuning.ts";
import { showroomVehicles } from "../src/game/showroom/catalog.ts";
import { SHOWROOM_MODELS } from "../src/game/showroom/models.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

const model = "cung-nsx";
const spec = VEHICLE_DEFINITIONS[model];
const asset = (path) => readFile(new URL("../public" + path, import.meta.url));

test("NSX-R uses a single showroom offer and switches to owned after purchase", async () => {
  const quote = { catalog: { showroom: [], car: [], paint: [] }, garasi: { owned: [] } };
  const list = () => showroomVehicles(quote, null, null).filter((v) => v.model === model);
  const [entry] = list();
  assert.equal(list().length, 1);
  assert.equal(entry.name, "Honda NSX-R 1992");
  assert.equal(entry.kind, "showroom");
  assert.equal(entry.item, undefined);
  assert.equal((await asset(entry.image)).toString("ascii", 8, 12), "WEBP");
  quote.catalog.showroom.push({ id: model, price: 3250000 });
  assert.equal(list()[0].item.price, 3250000);
  assert.equal(list()[0].owned, false);
  quote.garasi.owned.push({ kind: "showroom", itemId: model });
  assert.equal(list()[0].owned, true);
  const [car] = ownedVehicles(quote);
  assert.equal(car.model, model);
  assert.equal(car.image, entry.image);
  assert.equal(car.stockColor, "#f2f2f2");
  assert(supportsTuning(model));
});

for (const path of [CAR_ASSETS[model], LITE_CAR_ASSETS[model]]) {
  test(path + " matches the cabin, doors and running gear", async (t) => {
    const bytes = await asset(path);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    for (const name of ["textureSlots", "EXT_texture_webp"])
      loader.register(() => ({ name, loadTexture: async () => new Texture() }));
    const { scene, parser } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    );
    assert.match(parser.json.asset.copyright, /OUTPISTON.*CC BY-NC-SA 4.0/);
    const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
    const car = makeCar(scene, model, SHOWROOM_MODELS[model].color, lamps);
    t.after(() => {
      car.dispose();
      lamps.front.dispose();
      lamps.rear.dispose();
    });
    const part = (name) => car.root.getObjectByName(name);
    // Simplifying the exterior must not decimate the dashboard or the seat upholstery.
    for (const [name, faces] of [
      ["gt-body-nsx-interior", 38070],
      ["gt-body-nsx-fabric", 744],
      ["gt-body-nsx-dials", 285],
    ]) {
      assert.equal(part(name).geometry.index.count, faces * 3);
      assert.ok(part(name).material.map, name);
    }
    assert.equal(part("gt-body-led").material, lamps.front);
    assert.equal(part("gt-body-stop").material, lamps.rear);
    const gauges = nsxGauges(car.root);
    const tach = part("nsx-tach");
    const speed = part("nsx-speed");
    gauges(0, 0.6);
    assert(tach.rotation.z > 0);
    assert.equal(speed.rotation.z, 0);
    gauges(25, 0.5);
    const halfway = speed.rotation.z;
    gauges(280 / 3.6, 1);
    assert(Math.abs(speed.rotation.z - (258 * Math.PI) / 180) < 1e-6);
    assert.equal(speed.rotation.z, 2 * halfway);
    assert.equal(scene.getObjectByName(tach.name).rotation.z, 0, "cached model stays at rest");
    gauges(0, 0);
    assert.equal(tach.rotation.z, 0);
    assert.equal(speed.rotation.z, 0);

    const bounds = (mesh) => new Box3().setFromObject(mesh, true);
    const size = bounds(car.root).getSize(new Vector3());
    assert(Math.abs(size.y - spec.size[1]) < 0.005 && Math.abs(size.z - spec.size[2]) < 0.005);
    assert.equal(car.wheels.length, 4);
    for (const [i, wheel] of car.wheels.entries()) {
      const tire = bounds(part(wheel.name + "-rubber"));
      assert.deepEqual(wheel.position.toArray(), spec.wheels[i]);
      assert(car.calipers[i].position.equals(wheel.position));
      assert(tire.getCenter(new Vector3()).distanceTo(wheel.position) < 0.004);
      assert(Math.abs(tire.min.y) < 0.003);
    }
    assert.deepEqual(
      carDoors(model).map((d) => d.door),
      [0, 1],
    );
    assert.equal(spec.seats.length, 2);
    assert(spec.seats[0].cushion[0] < 0, "right-hand drive");
    for (const [i, door] of car.doors.entries()) {
      assert.deepEqual(door.position.toArray(), spec.seats[i].hinge);
      for (const part of ["paint", "glass", "nsx-interior", "nsx-speaker"])
        assert(door.getObjectByName(door.name + "-" + part), part);
      const panel = part(door.name + "-paint");
      const side = Math.sign(door.position.x);
      const closed = bounds(panel).getCenter(new Vector3());
      door.rotation.y = -side * 1.05;
      door.updateMatrixWorld(true);
      assert((bounds(panel).getCenter(new Vector3()).x - closed.x) * side > 0.3);
    }
  });
}
