import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import { Box3, Group, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, LITE_CAR_ASSETS, makeCar } from "../src/game/assets/cars/car.ts";
import { makeCalipers, makeRims, tunedWheelParts } from "../src/game/assets/cars/rims.ts";
import { vehicleParts } from "../src/game/assets/vehicles.ts";
import { RIMS, rimPath, supportsTuning } from "../src/game/vehicles/tuning.ts";

const gold = "#efbd58";
const lime = "#a6df29";
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));
async function load(path) {
  const bytes = await readFile(new URL("../public" + path, import.meta.url));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  return scene;
}

function finish(group, name) {
  let result;
  group.traverse((node) => {
    if (node.material?.name === name) result = node.material;
  });
  return result;
}

const bounds = (node) => new Box3().setFromObject(node, true);
const options = RIMS.filter(({ id }) => id !== "stock");
const cars = Object.entries(CAR_ASSETS).filter(([model]) => supportsTuning(model));
cars.push(...Object.entries(LITE_CAR_ASSETS));
for (const [index, [model, path]] of cars.entries()) {
  test(path + " fits rims without moving tyres or contaminating cached models", async () => {
    const scene = await load(path);
    const source = await load(rimPath(options[index % options.length].id));
    const setup = { model, color: gold, caliper: lime, lift: 0.08, source };
    const custom = makeCar(scene, model, "#551115", undefined, undefined, setup);
    const stock = makeCar(scene, model, "#551115");
    const tinted = makeCar(scene, model, "#551115", undefined, undefined, {
      ...setup,
      source: undefined,
      lift: -0.01,
    });
    // Both the garage and the driving renderer translate the chassis by lift.
    custom.root.position.y += setup.lift;
    custom.root.updateMatrixWorld(true);
    stock.root.updateMatrixWorld(true);
    assert.equal(custom.wheels.length, 4);
    for (const [i, wheel] of custom.wheels.entries()) {
      const original = stock.wheels[i];
      const name = wheel.name + "-rim";
      assert(!wheel.getObjectByName(name));
      assert(scene.getObjectByName(name));
      assert(!original.getObjectByName("workshop-rim"));
      const kit = wheel.getObjectByName("workshop-rim");
      const factory = original.getObjectByName(name);
      assert.equal(Math.cos(kit.rotation.y), Math.sign(wheel.position.x));
      assert.equal(custom.calipers[i].position.y, wheel.position.y);
      for (const car of [custom, tinted]) {
        const brake = finish(car.calipers[i], "caliper");
        assert.equal("#" + brake.color.getHexString(), lime);
        assert.equal(brake.map, finish(stock.calipers[i], "caliper").map);
        assert.equal(brake.vertexColors, false);
        assert.notEqual(brake, finish(stock.calipers[i], "caliper"));
      }
      assert.notEqual("#" + finish(stock.calipers[i], "caliper").color.getHexString(), lime);
      const before = bounds(factory),
        after = bounds(kit);
      for (const corner of ["min", "max"]) {
        assert(before[corner].distanceTo(after[corner]) < 0.005);
      }
      const tyre = wheel.name + "-rubber";
      assert(
        Math.abs(
          bounds(wheel.getObjectByName(tyre)).min.y - bounds(original.getObjectByName(tyre)).min.y,
        ) < 1e-6,
      );
      const paint = finish(kit, "paint");
      assert.equal("#" + paint.color.getHexString(), gold);
      assert.equal(paint.side, finish(source, "paint").side);
      assert.notEqual(paint, finish(source, "paint"));
      assert(finish(kit, "chrome").color.equals(finish(source, "chrome").color));
      const recolored = tinted.wheels[i].getObjectByName(name).material;
      assert.equal("#" + recolored.color.getHexString(), gold);
      assert.equal(recolored.map, null);
      assert.equal(recolored.vertexColors, false);
      assert(!factory.material.color.equals(recolored.color));
    }
    custom.dispose();
    stock.dispose();
    tinted.dispose();
  });
}

test("the workshop tints a rim loaded by a separate copy of THREE", () => {
  const other = createRequire(import.meta.url)("three");
  const source = new other.Group();
  const material = new other.MeshStandardMaterial({ name: "paint" });
  source.add(new other.Mesh(new other.BoxGeometry(), material));
  const rims = makeRims(source, "#bc8749", new Texture());
  const wheel = rims.mount(new Group(), 0.6, 0.3);
  assert.equal(finish(wheel, "paint").color.getHexString(), "bc8749");
  assert.equal(material.color.getHexString(), "ffffff");
  rims.dispose();
});

test("generated calipers stay on the axle and behind the spokes when tyres spin", () => {
  const brakes = makeCalipers(lime, new Texture());
  for (const x of [-1, 1]) {
    const pivot = new Group();
    pivot.position.set(x, 0.4, 1.2);
    const caliper = brakes.mount(pivot, 0.55);
    assert.equal("#" + finish(caliper, "caliper").color.getHexString(), lime);
    assert(caliper.position.equals(pivot.position));
    const box = bounds(caliper);
    assert((x < 0 ? -box.min.x : box.max.x) < 1.04);
    pivot.rotation.x = Math.PI;
    assert.equal(caliper.rotation.x, 0);
  }
  brakes.dispose();
});

test("generated vehicles retain their tyre and tread parts with either finish", () => {
  for (const model of ["family-mpv", "luxury-van", "baja-ev", "cung-imperial", "pickup"]) {
    const items = vehicleParts(model, "#575f69", false, true);
    const rubber = items.filter((part) => part.wheel !== undefined && part.finish === "rubber");
    assert.equal(new Set(rubber.map((part) => part.wheel)).size, 4);
    const tinted = tunedWheelParts(items, { model, color: gold, lift: 0 });
    const shape = model === "cung-imperial" ? "ring" : "rim";
    assert.equal(tinted.filter((part) => part.shape === shape && part.color === gold).length, 4);
    assert(rubber.every((part) => tinted.includes(part)));
    const bbk = tunedWheelParts(items, { model, caliper: lime });
    assert.equal(
      bbk.filter((p) => p.shape === "cylinder" && p.s[1] === 0.015 && p.s[0] > 0.3).length,
      4,
    );
    assert.deepEqual(
      tunedWheelParts(items, { model, source: {}, color: gold, lift: 0.08 }),
      rubber,
    );
    assert(!items.some((part) => part.color === gold));
  }
});
