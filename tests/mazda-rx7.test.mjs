import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, MeshStandardMaterial, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, LITE_CAR_ASSETS, carDoors, makeCar } from "../src/game/assets/cars/car.ts";
import { ownedVehicles } from "../src/game/garasi/collection.ts";
import { supportsTuning } from "../src/game/vehicles/tuning.ts";
import { showroomVehicles } from "../src/game/showroom/catalog.ts";
import { SHOWROOM_MODELS } from "../src/game/showroom/models.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

const model = "cung-rx7";
const spec = VEHICLE_DEFINITIONS[model];
const asset = (path) => readFile(new URL("../public" + path, import.meta.url));

test("RX-7 uses a single showroom offer and switches to owned after purchase", async () => {
  const quote = { catalog: { showroom: [], car: [], paint: [] }, garasi: { owned: [] } };
  const list = () => showroomVehicles(quote, null, null).filter((v) => v.model === model);
  const [entry] = list();
  assert.equal(list().length, 1);
  assert.equal(entry.name, "Mazda RX-7 Spirit R Type A 2002");
  assert.equal(entry.kind, "showroom");
  assert.equal(entry.item, undefined);
  assert.equal((await asset(entry.image)).toString("ascii", 8, 12), "WEBP");
  quote.catalog.showroom.push({ id: model, price: 3150000 });
  assert.equal(list()[0].item.price, 3150000);
  assert.equal(list()[0].owned, false);
  quote.garasi.owned.push({ kind: "showroom", itemId: model });
  assert.equal(list()[0].owned, true);
  const [car] = ownedVehicles(quote);
  assert.equal(car.model, model);
  assert.equal(car.image, entry.image);
  assert.equal(car.stockColor, "#ffc324");
  assert(supportsTuning(model));
});

for (const path of [CAR_ASSETS[model], LITE_CAR_ASSETS[model]]) {
  test(path + " matches the seats, doors, running gear and lamps", async () => {
    const bytes = await asset(path);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));
    const { scene, parser } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    );
    assert.match(parser.json.asset.copyright, /vecarz.*VTDAT23/);
    assert(scene.getObjectByName("gt-body-vs-gauge_cluster"));
    assert(scene.getObjectByName("gt-body-vs-momohorn"));
    assert(scene.getObjectByName("gt-body-vs-seat_leather"));
    const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
    const car = makeCar(scene, model, SHOWROOM_MODELS[model].color, lamps);
    const bounds = (part) => new Box3().setFromObject(part, true);
    const size = bounds(car.root).getSize(new Vector3());
    assert(Math.abs(size.y - spec.size[1]) < 0.005 && Math.abs(size.z - spec.size[2]) < 0.005);
    assert.equal(car.root.getObjectByName("gt-body-led").material, lamps.front);
    assert.equal(car.root.getObjectByName("gt-body-stop").material, lamps.rear);
    assert.equal(car.wheels.length, 4);
    for (const [i, wheel] of car.wheels.entries()) {
      const tire = bounds(wheel.getObjectByName(wheel.name + "-rubber"));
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
    assert(Math.abs(spec.seats[0].door[0] + 1.7375) < 1e-6);
    assert.equal(spec.seats[0].door[2], -0.055);
    assert(spec.seats[0].cushion[0] < 0, "driver sits at the VeilSide wheel");
    for (const [i, door] of car.doors.entries()) {
      assert.deepEqual(door.position.toArray(), spec.seats[i].hinge);
      const side = Math.sign(door.position.x);
      assert(door.getObjectByName(door.name + "-vs-trim"));
      const panel = door.getObjectByName(door.name + "-paint");
      const closed = bounds(panel).getCenter(new Vector3());
      door.rotation.y = -side * 1.05;
      door.updateMatrixWorld(true);
      assert((bounds(panel).getCenter(new Vector3()).x - closed.x) * side > 0.3);
    }
    car.dispose();
    lamps.front.dispose();
    lamps.rear.dispose();
  });
}
