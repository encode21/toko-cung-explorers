import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, MeshStandardMaterial, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { carDoors, carPath, makeCar } from "../src/game/assets/cars/car.ts";
import { CITY_ROUTES, isPatrol } from "../src/game/traffic/city-routes.ts";
import { JAKARTA_SIDEWALKS } from "../src/game/world/jakarta.ts";
import { LRT_STATIONS } from "../src/game/world/lrt-layout.ts";
import { lrtWorld } from "../src/game/world/lrt.ts";
import {
  CHECKPOINT_WAGON,
  PATROL_WAGON,
  patrolAsset,
  patrolBeacons,
} from "../src/game/traffic/patrol-car.ts";

test("patrol cars keep the sedan traffic ID without replacing the civilian Civic", () => {
  const patrols = CITY_ROUTES.flatMap((r) => r.cars).filter((c) => isPatrol(c.id));
  assert.deepEqual(patrols.map((c) => c.id).sort(), ["jakarta-scbd-0", "jakarta-senayan-0"]);
  assert.ok(patrols.every((c) => c.variant === "sedan"));
  assert.match(carPath("sedan", false), /civic-type-r\.glb/);
  assert.match(carPath("sedan", true), /civic-type-r-lite\.glb/);
  assert.ok(carDoors("sedan").length > 0);
  assert.deepEqual(carDoors("sedan", PATROL_WAGON), []);
});

test("the parked wagon fits on the Semanggi pavement and clears both LRT columns", () => {
  const { x, z } = CHECKPOINT_WAGON;
  const [width, , length] = PATROL_WAGON.size;
  const halfW = width / 2;
  const halfL = length / 2;
  assert.ok(
    JAKARTA_SIDEWALKS.some(
      (b) =>
        b.minX + 1.2 <= x - halfW &&
        x + halfW <= b.maxX &&
        b.minZ <= z - halfL &&
        z + halfL <= b.maxZ,
    ),
  );
  const { stop, columns } = LRT_STATIONS.find((s) => s.stop.id === "lrt-semanggi");
  for (const column of columns) {
    const post = lrtWorld(stop, column.x[1], column.z);
    assert.ok(Math.abs(post.z - z) > halfL + 0.5 || Math.abs(post.x - x) > halfW + 0.4);
  }
});

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// Keep the compressed geometry and texture bindings. The browser decodes the bitmap.
loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));
const bounds = (object) => new Box3().setFromObject(object, true);

for (const lite of [false, true]) {
  const path = patrolAsset(lite);
  const bytes = await readFile(new URL("../public" + path, import.meta.url));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  const wagon = (lamps) =>
    makeCar(scene, "sedan", "#f5f7fc", lamps, undefined, undefined, PATROL_WAGON);
  test(path + " fits both roof rails, lights and the Mazda wheel hubs", () => {
    const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
    const car = wagon(lamps);
    const node = (name) => car.root.getObjectByName(name);
    assert.ok(node("chassis-livery").material.map);
    assert.equal(node("chassis-led").material, lamps.front);
    assert.equal(node("chassis-stop").material, lamps.rear);
    const { x, y, z } = PATROL_WAGON.headlights;
    const headlights = bounds(node("chassis-led"));
    for (const side of [-1, 1]) assert.ok(headlights.containsPoint(new Vector3(x * side, y, z)));
    const size = bounds(car.root).getSize(new Vector3());
    for (const [i, v] of size.toArray().entries())
      assert.ok(Math.abs(v - PATROL_WAGON.size[i]) < 0.005);
    assert.equal(car.root.getObjectsByProperty("name", "lightbar").length, 1);
    const bar = bounds(node("lightbar"));
    assert.ok(Math.abs(bar.getCenter(new Vector3()).x) < 0.002);
    assert.ok(Math.abs(bar.getSize(new Vector3()).x - 1.39) < 0.01);
    assert.ok(Math.abs(bar.min.y - PATROL_WAGON.roof) < 0.005);
    const rails = bounds(node("chassis-chrome"));
    assert.ok(bar.min.y < rails.max.y && bounds(node("lightbar-beacon-left")).min.y > rails.max.y);
    assert.equal(car.wheels.length, 4);
    for (const [i, wheel] of car.wheels.entries()) {
      assert.deepEqual(wheel.position.toArray(), PATROL_WAGON.wheels[i]);
      assert.deepEqual(car.calipers[i].position.toArray(), PATROL_WAGON.wheels[i]);
      assert.ok(Math.abs(bounds(wheel).min.y) < 0.002);
    }
    car.dispose();
    lamps.front.dispose();
    lamps.rear.dispose();
  });
  test(path + " alternates lenses faster in pursuit without flashing the parked unit", () => {
    const road = wagon(),
      parked = wagon();
    const pulse = patrolBeacons(road.root);
    const steady = patrolBeacons(parked.root);
    const levels = (car) =>
      ["left", "right"].map(
        (side) => car.root.getObjectByName("lightbar-beacon-" + side).material.emissiveIntensity,
      );
    steady(0, false, true);
    const initial = levels(parked);
    assert.equal(initial[0], initial[1]);
    assert.ok(initial[0] > 0);
    pulse(0, false, false);
    const [bright, dim] = levels(road);
    assert.ok(bright > dim);
    pulse(Math.PI / 5, false, false);
    assert.deepEqual(levels(road), [dim, bright]);
    pulse(Math.PI / 10, true, false);
    const [left, right] = levels(road);
    assert.ok(left === dim && right > bright);
    assert.deepEqual(levels(parked), initial);
    pulse(0, true, true);
    const reduced = levels(road);
    assert.equal(reduced[0], reduced[1]);
    pulse(Math.PI / 10, true, true);
    assert.deepEqual(levels(road), reduced);
    road.dispose();
    parked.dispose();
  });
}
