import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, LITE_CAR_ASSETS, makeCar } from "../src/game/assets/cars/car.ts";
import { chassisLift } from "../src/game/assets/cars/wheel-sizing.ts";
import {
  brakePath,
  rimPath,
  supportsTuning,
  editWheels,
  getWheelSizes,
  sameTuning,
  STOCK_SIZE,
  STOCK_TUNING,
} from "../src/game/vehicles/tuning.ts";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: "EXT_texture_webp", loadTexture: async () => new Texture() }));
async function load(path) {
  const bytes = await readFile(new URL("../public" + path, import.meta.url));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  return scene;
}

const larger = { wheelSize: 6, rimSize: 8, width: 18 };
const smaller = { wheelSize: -6, rimSize: -10, width: -12 };
const split = { front: larger, rear: smaller };

test("changing both widths preserves axle-specific diameters and does not edit the saved values", () => {
  const sizes = editWheels(split, "all", { width: 4 });
  assert.deepEqual(sizes, { front: { ...larger, width: 4 }, rear: { ...smaller, width: 4 } });
  assert.equal(split.front.width, 18);
  assert.equal(split.rear.width, -12);
});

test("resetting each axle restores equivalence with older vehicles without wheel sizes", () => {
  const sizes = editWheels(split, "front", STOCK_SIZE);
  assert.deepEqual(sizes, { front: STOCK_SIZE, rear: smaller });
  assert.ok(!sameTuning(STOCK_TUNING, { ...STOCK_TUNING, wheelSizes: sizes }));
  const wheelSizes = editWheels(sizes, "rear", STOCK_SIZE);
  assert.deepEqual(wheelSizes, getWheelSizes());
  assert.ok(sameTuning(STOCK_TUNING, { ...STOCK_TUNING, wheelSizes }));
});

test("invalid sizes stay within the visual limits, missing axes use factory dimensions", () => {
  assert.deepEqual(
    getWheelSizes({ wheelSizes: { front: { wheelSize: 50, rimSize: -16, width: NaN } } }),
    {
      front: { wheelSize: 6, rimSize: -10, width: 0 },
      rear: STOCK_SIZE,
    },
  );
  assert.deepEqual(editWheels(split, "rear", { width: -40, wheelSize: -50, rimSize: -100 }), split);
});

const close = (a, b, tolerance = 1e-5) =>
  assert(Math.abs(a - b) < tolerance, `${a} should be close to ${b}`);
const sizeOf = (mesh) => new Box3().setFromObject(mesh, true).getSize(new Vector3());
const tireOf = (wheel) => wheel.getObjectByName(wheel.name + "-rubber");

test("rim size moves only the inner tire bead and leaves the tread and other cars alone", async () => {
  const scene = await load(CAR_ASSETS.sedan);
  const car = makeCar(scene, "sedan", "#101010");
  const tire = tireOf(car.wheels[0]);
  const original = tire.geometry;
  const radii = () => {
    const point = new Vector3();
    const distances = Array.from({ length: tire.geometry.attributes.position.count }, (_, i) => {
      tire.getVertexPosition(i, point);
      return Math.hypot(point.y, point.z);
    });
    return [Math.min(...distances), Math.max(...distances)];
  };
  const [inner, outer] = radii();
  for (const rimSize of [8, -10, 0]) {
    car.resizeWheels(0, { rear: { wheelSize: 0, rimSize, width: 0 } });
    const [bead, tread] = radii();
    close(bead, inner * (1 + rimSize / 100));
    close(tread, outer);
    assert.equal(scene.getObjectByName(tire.name).geometry, original);
    assert(!original.morphAttributes.position);
  }
  car.dispose();
});

const models = [...Object.entries(CAR_ASSETS), ...Object.entries(LITE_CAR_ASSETS)];
const source = await load(rimPath("advan-gt"));
const brakes = await load(brakePath("brembo"));
for (const [model, path] of models.filter(([model]) => supportsTuning(model))) {
  test(path + " sizes each axle, matches the brake and rolls back without drift", async () => {
    const scene = await load(path);
    for (const rim of [undefined, source]) {
      const lift = chassisLift(model, 3, split);
      const car = makeCar(scene, model, "#223399", undefined, undefined, {
        model,
        source: rim,
        brakes,
        lift,
        wheelSizes: split,
      });
      const baseline = makeCar(scene, model, "#223399", undefined, undefined, {
        model,
        source: rim,
        brakes,
        lift: 0,
      });
      car.root.position.y = lift;
      car.root.updateMatrixWorld(true);
      baseline.root.updateMatrixWorld(true);
      const point = new Vector3();
      for (const [i, wheel] of car.wheels.entries()) {
        const factory = baseline.wheels[i];
        const { wheelSize, rimSize, width } = wheel.position.z > 0 ? larger : smaller;
        const factor = 1 + wheelSize / 100;
        const metal = factor * (1 + rimSize / 100);
        const name = rim ? "workshop-rim" : wheel.name + "-rim";
        const tire = tireOf(wheel),
          base = tireOf(factory);
        close(sizeOf(tire).y / sizeOf(base).y, factor, 0.003);
        close(sizeOf(tire).x / sizeOf(base).x, 1 + width / 100);
        close(
          sizeOf(wheel.getObjectByName(name)).y / sizeOf(factory.getObjectByName(name)).y,
          metal,
        );
        close(
          sizeOf(wheel.getObjectByName("rotor")).y / sizeOf(factory.getObjectByName("rotor")).y,
          metal,
        );
        close(sizeOf(car.calipers[i]).y / sizeOf(baseline.calipers[i]).y, metal);
        close(wheel.getWorldPosition(point).y, factory.position.y * factor);
        close(car.calipers[i].position.y, wheel.position.y);
        close(
          new Box3().setFromObject(tire, true).min.y,
          new Box3().setFromObject(base, true).min.y,
          0.002,
        );
      }
      const geometry = tireOf(car.wheels[0]).geometry;
      car.resizeWheels(0, { front: smaller, rear: larger });
      car.resizeWheels();
      car.root.position.y = 0;
      car.root.updateMatrixWorld(true);
      assert.equal(tireOf(car.wheels[0]).geometry, geometry);
      for (const [i, wheel] of car.wheels.entries()) {
        close(sizeOf(wheel).distanceTo(sizeOf(baseline.wheels[i])), 0);
        close(wheel.position.distanceTo(baseline.wheels[i].position), 0);
      }
      car.dispose();
      baseline.dispose();
    }
  });
}
