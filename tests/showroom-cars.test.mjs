import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, MeshStandardMaterial, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { carPath, makeCar } from "../src/game/assets/cars/car.ts";
import { ownedVehicles } from "../src/game/garasi/collection.ts";
import { showroomVehicles } from "../src/game/showroom/catalog.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { supportsTuning } from "../src/game/vehicles/tuning.ts";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));

for (const [model, name, price, doors] of [
  ["cung-taycan", "Poros Tekan", 3250000, [0, 1, 2, 3]],
  ["cung-mini", "Minim Kuper S", 1850000, [0, 1, 0, 1]],
]) {
  test(name + " needs a server offer and enters the garage only when owned", () => {
    const quote = { catalog: { showroom: [], car: [], paint: [] }, garasi: { owned: [] } };
    const list = () => showroomVehicles(quote, null, null).filter((v) => v.id === model);
    assert.equal(list().length, 1);
    assert.equal(list()[0].item, undefined);
    quote.catalog.showroom.push({ id: model, price });
    const [offer] = list();
    assert.equal(offer.kind, "showroom");
    assert.equal(offer.name, name);
    assert.equal(offer.item.price, price);
    assert.equal(offer.owned, false);
    assert.deepEqual(ownedVehicles(quote), []);
    quote.garasi.owned.push({ kind: "showroom", itemId: model });
    assert(list()[0].owned);
    const [car] = ownedVehicles(quote);
    assert.equal(car.model, model);
    assert.equal(car.image, offer.image);
    assert.equal(car.stockColor, offer.color);
    assert(supportsTuning(model));
  });

  const spec = VEHICLE_DEFINITIONS[model];
  for (const lite of [false, true]) {
    const path = carPath(model, lite);
    test(path + " matches the seats, hinges, wheels, paint and lights", async () => {
      const file = await readFile(new URL("../public" + path, import.meta.url));
      const { scene } = await loader.parseAsync(
        file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
        "",
      );
      const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
      const car = makeCar(scene, model, "#ee1144", lamps);
      car.root.updateMatrixWorld(true);
      const bounds = (part) => new Box3().setFromObject(part, true);
      const size = bounds(car.root).getSize(new Vector3());
      assert(Math.abs(size.y - spec.size[1]) < 0.005 && Math.abs(size.z - spec.size[2]) < 0.005);
      assert.equal(car.root.getObjectByName("gt-body-led").material, lamps.front);
      assert.equal(car.root.getObjectByName("gt-body-stop").material, lamps.rear);
      assert.deepEqual(
        spec.seats.map((seat, i) => seat.doorSeat ?? i),
        doors,
      );
      assert.equal(car.doors.length, new Set(doors).size);
      for (const [i, door] of car.doors.entries()) {
        assert.deepEqual(door.position.toArray(), spec.seats[i].hinge);
        const panel = door.getObjectByName(door.name + "-paint");
        assert.equal(panel.material.color.getHexString(), "ee1144");
        const x = bounds(panel).getCenter(new Vector3()).x;
        door.rotation.y = -Math.sign(x) * 1.05;
        door.updateMatrixWorld(true);
        assert(Math.abs(bounds(panel).getCenter(new Vector3()).x) > Math.abs(x) + 0.25);
      }
      for (const [i, wheel] of car.wheels.entries()) {
        assert.deepEqual(wheel.position.toArray(), spec.wheels[i]);
        const tire = bounds(wheel.getObjectByName(wheel.name + "-rubber"));
        assert(Math.abs(tire.min.y) < 0.002);
        assert(tire.getCenter(new Vector3()).distanceTo(wheel.position) < 0.002);
      }
      car.dispose();
      lamps.front.dispose();
      lamps.rear.dispose();
    });
  }
}
