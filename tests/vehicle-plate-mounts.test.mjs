import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, Euler, Matrix4, Texture, Triangle, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { blueprintBody } from "../src/game/assets/blueprint-bodies.ts";
import { carPath, makeCar } from "../src/game/assets/cars/car.ts";
import { RIDE_MODELS, VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { engkelStock } from "../src/game/vehicles/engkel.ts";
import { plateMounts } from "../src/game/vehicles/plate-mounts.ts";
import { R34_BUMPER_BIT, supportsTuning } from "../src/game/vehicles/tuning.ts";

test("only personal cars have mounts, and only the R34 bumper moves its rear plate", () => {
  for (const model of RIDE_MODELS) {
    const mounts = plateMounts(model);
    if (!supportsTuning(model) && model !== "truck") {
      assert.deepEqual(mounts, []);
      continue;
    }
    assert(mounts[0].position[2] > 0 && mounts[1].position[2] < 0);
  }
  const original = plateMounts("sport");
  const vspec = plateMounts("sport", R34_BUMPER_BIT);
  assert.deepEqual(vspec[0], original[0]);
  assert.notDeepEqual(vspec[1], original[1]);
  assert.deepEqual(plateMounts("sport", 31), vspec);
  assert.deepEqual(plateMounts("sport", 31 ^ R34_BUMPER_BIT), original);
});

// Check the whole face, including corners of sloped plates inside narrow pockets.
function checkFit(root, { position, rotation, width, height }) {
  const local = new Matrix4()
    .makeRotationFromEuler(new Euler(...rotation))
    .setPosition(...position)
    .invert();
  const clear = new Box3(
    new Vector3(-width / 2, -height / 2, -0.001),
    new Vector3(width / 2, height / 2, 1),
  );
  const bracket = clear.clone();
  bracket.min.z = -0.03;
  bracket.max.z = 0;
  let attached = false;
  const tri = new Triangle();
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const matrix = new Matrix4().multiplyMatrices(local, mesh.matrixWorld);
    const {
      index,
      attributes: { position: points },
    } = mesh.geometry;
    const point = (out, i) =>
      out.fromBufferAttribute(points, index ? index.getX(i) : i).applyMatrix4(matrix);
    for (let i = 0; i < (index?.count ?? points.count); i += 3) {
      point(tri.a, i);
      point(tri.b, i + 1);
      point(tri.c, i + 2);
      if (Math.max(tri.a.z, tri.b.z, tri.c.z) < bracket.min.z) continue;
      assert(
        !clear.intersectsTriangle(tri),
        `${mesh.name} obscures the plate at Z = ${position[2]}`,
      );
      attached ||= bracket.intersectsTriangle(tri);
    }
  });
  assert(attached, `floating plate at Z = ${position[2]}`);
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for (const name of ["textureSlots", "EXT_texture_webp"])
  loader.register(() => ({ name, loadTexture: async () => new Texture() }));

const cars = RIDE_MODELS.filter((model) => supportsTuning(model) && model !== "pickup");
for (const [model, bodyKit = 0, stockColor = ""] of [
  ...cars.map((model) => [model]),
  ["truck"],
  ["truck", 0, engkelStock("engkel_bak")],
  ["sport", 31],
  ["cung-rx7", 1],
  ["cung-eclipse-gsx", 1],
]) {
  const paths = new Set([false, true].map((lite) => carPath(model, lite, bodyKit, stockColor)));
  for (const path of paths) {
    test(`${path} kit ${bodyKit} fits both plates`, async (t) => {
      const bytes = await readFile(new URL("../public" + path, import.meta.url));
      const { scene } = await loader.parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        "",
      );
      const car = makeCar(scene, model, "#eeeeee", undefined, stockColor, { bodyKit });
      t.after(() => car.dispose());
      car.root.updateMatrixWorld(true);
      const mounts = plateMounts(model, bodyKit);
      assert.equal(mounts.length, 2);
      for (const mount of mounts) checkFit(car.root, mount);
    });
  }
}

test("pickup plates cover the two existing plastic brackets", () => {
  const parts = blueprintBody("pickup", VEHICLE_DEFINITIONS.pickup, "#eee", true);
  const mounts = plateMounts("pickup");
  assert.equal(mounts.length, 2);
  for (const {
    position: [, y, z],
    width,
    height,
  } of mounts) {
    const part = parts.find((p) => p.finish === "plastic" && p.p[1] === y && p.p[2] * z > 0);
    assert(part && width >= part.s[0] && height >= part.s[1]);
    const gap = Math.abs(z - part.p[2]) - part.s[2] / 2;
    assert(gap > 0 && gap < 0.03);
  }
});
