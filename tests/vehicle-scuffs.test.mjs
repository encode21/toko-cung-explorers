import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Group, Mesh, MeshStandardMaterial, Raycaster, ShaderLib, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, LITE_CAR_ASSETS, makeCar } from "../src/game/assets/cars/car.ts";
import { crumple } from "../src/game/vehicles/crumple.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

function damageUniforms(material) {
  const shader = { ...ShaderLib.standard, uniforms: {} };
  material.onBeforeCompile(shader);
  return shader.uniforms;
}

const model = "cung-supra";
const spec = VEHICLE_DEFINITIONS[model];

for (const path of [CAR_ASSETS[model], LITE_CAR_ASSETS[model]]) {
  test(path + " keeps wheel hits on the painted fender until repair", async () => {
    const bytes = await readFile(new URL("../public" + path, import.meta.url));
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));
    const { scene } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    );
    const car = makeCar(scene, model, "#c00022");
    car.root.updateMatrixWorld();
    const originals = new Map();
    car.root.traverse((part) => {
      if (part.isMesh) originals.set(part, part.material);
    });
    const body = car.root.getObjectByName("gt-body-paint");
    for (const [x, radius, z] of spec.wheels) {
      const side = Math.sign(x);
      const impact = { x: side, z: z / spec.collision.half[2], power: 0.12 };
      const repair = crumple(car.root, spec, impact);
      for (const [part, original] of originals) {
        assert.equal(part.material !== original, original.name === "paint", part.name);
      }
      const { compression, scuffHeight } = damageUniforms(body.material);
      assert.equal(compression.value, 0);
      assert.ok(scuffHeight.value > 2 * radius);
      const ray = new Raycaster(
        new Vector3(2 * side, scuffHeight.value, z),
        new Vector3(-side, 0, 0),
      );
      assert.equal(ray.intersectObject(car.root)[0].object.material, body.material);
      repair();
      for (const [part, original] of originals) assert.equal(part.material, original, part.name);
    }
    car.dispose();
  });
}

test("shared paint on upgraded wheels is immune even when trim folds in a crash", () => {
  const shell = new Group();
  const paint = new MeshStandardMaterial({ name: "autoPaint" });
  const body = new Mesh(undefined, paint);
  const trim = new Mesh(undefined, new MeshStandardMaterial({ name: "trim" }));
  const hubs = [
    "gt-wheel-3",
    "gt-caliper-3",
    "rim-pivot-1",
    "workshop-rim",
    "FrontWheel",
    "RearWheel",
  ];
  const rims = hubs.map((name) => {
    const pivot = new Group();
    pivot.name = name;
    const rim = new Mesh(undefined, paint);
    pivot.add(new Group().add(rim));
    shell.add(pivot);
    return rim;
  });
  shell.add(body, trim);
  const car = VEHICLE_DEFINITIONS["cung-velocity"];
  for (const power of [0.1, 0.4, 0.9]) {
    const repair = crumple(shell, car, { x: 1, z: 0, power });
    const { scuffHeight, rearWheel, frontWheel } = damageUniforms(body.material);
    assert.equal(scuffHeight.value, car.collision.half[1] * 0.96);
    assert.deepEqual(rearWheel.value.toArray(), car.wheels[0]);
    assert.deepEqual(frontWheel.value.toArray(), car.wheels.at(-1));
    for (const rim of rims) assert.equal(rim.material, paint);
    if (power > 0.2) {
      const uniforms = damageUniforms(trim.material);
      assert.equal(uniforms.scuffHeight.value, 0);
      assert.ok(uniforms.compression.value > 0);
    }
    repair();
    assert.equal(body.material, paint);
  }
});

test("a traffic car may leave the scene before its damage shaders finish compiling", async () => {
  const shell = new Group();
  const paint = new MeshStandardMaterial({ name: "paint" });
  const body = new Mesh(undefined, paint);
  const wheel = new Mesh();
  wheel.name = "gt-wheel-left";
  shell.add(body, wheel);
  let finish,
    disposed = false;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  const remove = crumple(shell, spec, { x: 0.9, z: 0.1, power: 0.4 }, (panels) => {
    assert.equal(panels.children.length, 1);
    const panel = panels.children[0];
    assert.equal(panel.geometry, body.geometry);
    assert.notEqual(panel.material, paint);
    panel.material.addEventListener("dispose", () => {
      disposed = true;
    });
    return pending;
  });
  assert.equal(body.material, paint);
  remove();
  assert.equal(disposed, false);
  finish();
  await pending;
  assert.equal(disposed, true);
  assert.equal(body.material, paint);
});
