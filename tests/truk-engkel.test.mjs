import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, MeshStandardMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, ENGKEL_BAK, makeCar } from "../src/game/assets/cars/car.ts";
import { showroomVehicles } from "../src/game/showroom/catalog.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { engkelStock, isWoodenTruck } from "../src/game/vehicles/engkel.ts";
const spec = VEHICLE_DEFINITIONS.truck;
const bounds = (o) => new Box3().setFromObject(o, true);
const close = (a, b, e = 0.002) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for (const [variant, path] of [
  ["engkel_box", CAR_ASSETS.truck],
  ["engkel_bak", ENGKEL_BAK],
]) {
  const bytes = await readFile(new URL("../public" + path, import.meta.url));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  const wooden = variant === "engkel_bak";
  const color = engkelStock(variant);
  test(variant + " cab, tyres and steering pivots fit the game anchors", () => {
    const car = makeCar(scene, "truck", color);
    const b = bounds(car.root);
    close(b.min.y, 0);
    close(b.max.y, wooden ? 2.545 : spec.size[1], 0.012);
    close(b.max.z, spec.size[2] / 2, 0.02);
    close(b.min.z, -spec.size[2] / 2, 0.04);
    assert(b.max.x < 1.4 && b.min.x > -1.4);
    assert.equal(car.doors.length, 2);
    for (const [i, d] of car.doors.entries()) {
      assert(d.position.distanceTo(new Vector3(...spec.seats[i].hinge)) < 0.001);
      assert(d.getObjectByName("gt-door-" + i + "-glass").material.transparent);
      d.rotation.y = -Math.sign(d.position.x) * 1.05;
      assert(Math.abs(bounds(d).getCenter(new Vector3()).x) > 1.45);
    }
    assert.equal(car.wheels.length, 4);
    for (const [i, w] of car.wheels.entries()) {
      const p = new Vector3(...spec.wheels[i]);
      assert(w.position.distanceTo(p) < 0.001 && car.calipers[i].position.distanceTo(p) < 0.001);
      const bb = bounds(w);
      close(bb.min.y, 0);
      close(bb.max.y, 2 * spec.wheelRadius);
      const width = bb.max.x - bb.min.x;
      if (!wooden && p.z < 0) assert(width > 0.44);
      else assert(width < 0.3);
    }
    assert.equal(car.cargoDoors.length, wooden ? 0 : 2);
    car.dispose();
  });
  if (!wooden)
    test("rear leaves fold clear of parcels, without changing another truck", () => {
      const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
      const parked = makeCar(scene, "truck", color),
        loading = makeCar(scene, "truck", "#e4a448", lamps);
      assert.equal(loading.root.getObjectByName("gt-body-led").material, lamps.front);
      assert.equal(loading.root.getObjectByName("gt-body-stop").material, lamps.rear);
      for (const [i, door] of loading.cargoDoors.entries()) {
        const s = Math.sign(door.position.x);
        assert(bounds(door).max.z < -2.8);
        door.rotation.y = -s * 4.66;
        const b = bounds(door);
        assert((s > 0 ? b.min.x : -b.max.x) > 1.08);
        assert.equal(parked.cargoDoors[i].rotation.y, 0);
      }
      loading.dispose();
      parked.dispose();
      lamps.front.dispose();
      lamps.rear.dispose();
    });
}
test("dealership truck variants use distinct models and thumbnails and retain server offers", () => {
  const dealerCatalog = ["engkel_bak", "engkel_box"].map((id, i) => ({
    id,
    category: "engkel",
    slotType: "truk",
    price: 1000 + i,
    capacity: 15 + i * 5,
    minLevel: 5,
  }));
  const quote = { garasi: { owned: [] }, catalog: { car: [] } };
  const warung = {
    warung: { level: 6 },
    delivery: { dealerCatalog, vehicles: [{ type: "truk", ownership: "rented", id: 12 }] },
  };
  const trucks = showroomVehicles(quote, null, warung).filter((v) => v.model === "truck");
  assert.deepEqual(
    trucks.map((v) => v.id),
    ["niaga:engkel_bak", "niaga:engkel_box"],
  );
  assert.deepEqual(
    trucks.map((v) => v.item.price),
    [1000, 1001],
  );
  assert.deepEqual(
    trucks.map((v) => v.slot),
    [12, 12],
  );
  assert.deepEqual(
    trucks.map((v) => isWoodenTruck(v.model, v.color)),
    [true, false],
  );
  assert.equal(engkelStock("niaga:engkel_bak"), engkelStock("engkel_bak"));
  assert(isWoodenTruck("truck", "#d6c471"));
  assert(!isWoodenTruck("truck", "#c4c7bf"));
  assert.notEqual(trucks[0].image, trucks[1].image);
});
