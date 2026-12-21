import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, Group, MeshStandardMaterial, Raycaster, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { carPath, makeCar } from "../src/game/assets/cars/car.ts";
import { attachSteeringWheel, COLUMNS } from "../src/game/assets/cars/steering-wheel.ts";
import { rx7Gauges } from "../src/game/assets/cars/rx7-gauges.ts";
import { SHOWROOM_MODELS } from "../src/game/showroom/models.ts";
import { visualDefinition, VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { exhaustTipsFor } from "../src/game/vehicles/exhaust-tips.ts";
import { bodyPartsFor, rimPath, RX7_FORTUNE, STOCK_TUNING } from "../src/game/vehicles/tuning.ts";
import { thumbnailKey } from "../src/game/vehicles/thumbnails.ts";

const model = "cung-rx7";
const stock = SHOWROOM_MODELS[model].color;
const bodyKit = RX7_FORTUNE.bit;
const bounds = (object) => new Box3().setFromObject(object, true);
async function load(path) {
  const bytes = await readFile(new URL("../public" + path, import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));
  return (
    await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    )
  ).scene;
}

test("Fortune is a single reversible option on the existing RX-7", () => {
  assert.deepEqual(bodyPartsFor(model), [RX7_FORTUNE]);
  assert.equal(bodyKit, 1);
  assert.equal(bodyPartsFor("sedan").length, 0);
  assert.equal(carPath("sport", false, bodyKit), carPath("sport", false));
  assert.equal(carPath(model, false, 0), carPath(model, false));
  assert.equal(carPath(model, false, 2), carPath(model, false));
  const appearance = { model, color: stock };
  assert.notEqual(
    thumbnailKey(appearance),
    thumbnailKey({ ...appearance, tuning: { ...STOCK_TUNING, bodyKit } }),
  );
  assert.equal(visualDefinition(model, 0), VEHICLE_DEFINITIONS[model]);
  assert.equal(visualDefinition(model, 1).seats, VEHICLE_DEFINITIONS[model].seats);
});

for (const lite of [false, true]) {
  const path = carPath(model, lite, bodyKit);
  test(path + " fits the complete cabin, hinged doors, rims, lamps and exhaust", async (t) => {
    assert.match(path, lite ? /fortune-lite[.]glb/ : /fortune[.]glb/);
    const spec = visualDefinition(model, bodyKit);
    const scene = await load(path);
    const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
    const car = makeCar(scene, model, stock, lamps, stock, { model, bodyKit });
    t.after(() => {
      car.dispose();
      lamps.front.dispose();
      lamps.rear.dispose();
    });
    car.root.updateMatrixWorld(true);
    const get = (name) => car.root.getObjectByName("gt-body-" + name);
    assert(
      bounds(car.root)
        .getSize(new Vector3())
        .distanceTo(new Vector3(...spec.size)) < 0.004,
    );
    assert.equal("#" + get("paint").material.color.getHexString(), RX7_FORTUNE.color);
    assert.equal(get("led").material, lamps.front);
    assert.equal(get("stop").material, lamps.rear);
    const [tip] = exhaustTipsFor(model, bodyKit);
    const pipe = bounds(get("exhaust"));
    const center = pipe.getCenter(new Vector3());
    assert(Math.hypot(tip.x - center.x, tip.y - center.y, tip.z - pipe.min.z) < 0.005);
    for (const key of ["vs-dash", "vs-seat_leather", "vs-carbonblack"])
      assert(get(key).material.normalMap, key);
    const wheel = new Group();
    const detach = attachSteeringWheel(car.root, wheel, COLUMNS[model]);
    assert(wheel.children.some((m) => m.material.name === "vs-carbonblack"));
    detach();
    rx7Gauges(car.root)(25, 0.75);
    for (const gauge of ["vs-tach-pivot", "vs-speed-pivot"])
      assert(car.root.getObjectByName(gauge).rotation.z > 0);

    for (const [i, door] of car.doors.entries()) {
      const side = Math.sign(door.position.x);
      assert.deepEqual(door.position.toArray(), spec.seats[i].hinge);
      for (const piece of ["paint", "fortune-black", "glass", "mirror", "vs-trim", "door-return"])
        assert(door.getObjectByName(door.name + "-" + piece), piece);
      // A closed panel covers the aperture. No stationary blocker or second door behind it.
      const probe = new Raycaster(
        new Vector3(side * 1.4, 0.72, -0.175),
        new Vector3(-side, 0, 0),
        0,
        0.71,
      );
      assert(probe.intersectObject(car.root).length > 0);
      door.rotation.y = -side * 1.05;
      door.updateMatrixWorld(true);
      assert.equal(probe.intersectObject(car.root).length, 0);
      const windshield = new Raycaster(
        new Vector3(0, 1.09, -0.43),
        new Vector3(side * 0.601, 0.363, 0.712).normalize(),
      );
      assert(windshield.intersectObject(get("glass")).length);
    }

    const source = await load(rimPath("work-meister"));
    const mod = makeCar(scene, model, "#1276bf", undefined, stock, { model, bodyKit, source });
    t.after(() => mod.dispose());
    assert.equal(mod.root.getObjectByName("gt-body-paint").material.color.getHexString(), "1276bf");
    assert(
      mod.root
        .getObjectByName("gt-body-fortune-black")
        .material.color.equals(get("fortune-black").material.color),
    );
    assert.equal(mod.wheels.length, 4);
    for (const [i, w] of mod.wheels.entries()) {
      assert.deepEqual(w.position.toArray(), spec.wheels[i]);
      assert(w.position.equals(mod.calipers[i].position));
      assert(!w.getObjectByName(w.name + "-rim"));
      assert(w.getObjectByName("workshop-rim"));
      const tire = bounds(w.getObjectByName(w.name + "-rubber"));
      assert(Math.abs(tire.min.y) < 0.002);
      assert(tire.getCenter(new Vector3()).distanceTo(w.position) < 0.004);
      assert(car.wheels[i].getObjectByName(w.name + "-rim"));
    }
  });
}
