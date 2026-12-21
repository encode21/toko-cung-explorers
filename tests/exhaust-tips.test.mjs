import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Raycaster, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { blueprintBody } from "../src/game/assets/blueprint-bodies.ts";
import { carPath, makeCar } from "../src/game/assets/cars/car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { EXHAUST_TIPS, exhaustTipsFor } from "../src/game/vehicles/exhaust-tips.ts";
import { R34_BUMPER_BIT } from "../src/game/vehicles/tuning.ts";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for (const name of ["textureSlots", "EXT_texture_webp"])
  loader.register(() => ({ name, loadTexture: async () => new Texture() }));

for (const [model, count, meshName, bodyKit = 0] of [
  ["sedan", 3, "gt-body-alloy"],
  ["sport", 2, "r34-stock-bumper-alloy"],
  ["sport", 1, "r34-kit-bumper-exhaust", R34_BUMPER_BIT],
  ["cung-m4-csl", 4, "gt-body-trim"],
  ["cung-supra", 1, "gt-body-chrome"],
  ["cung-nsx", 2, "gt-body-chrome"],
  ["cung-eclipse-gsx", 2, "gt-body-exhaust"],
  ["cung-eclipse-gsx", 1, "gt-body-exhaust", 1],
  ["cung-rx7", 2, "gt-body-chrome"],
  ["cung-mini", 2, "gt-body-chrome"],
  ["cung-velocity", 4, "gt-body-trim"],
]) {
  for (const path of new Set([carPath(model, false, bodyKit), carPath(model, true, bodyKit)])) {
    test(path + " has a clear exhaust path through " + meshName, async (t) => {
      const tips = exhaustTipsFor(model, bodyKit);
      assert.equal(tips.length, count);
      assert.equal(new Set(tips.map((t) => t.x)).size, count);
      const file = await readFile(new URL("../public" + path, import.meta.url));
      const { scene } = await loader.parseAsync(
        file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
        "",
      );
      const car =
        model === "sport"
          ? makeCar(scene, model, "#1847b8", undefined, undefined, { bodyKit })
          : null;
      if (car) t.after(() => car.dispose());
      const root = car?.root ?? scene;
      root.updateMatrixWorld(true);
      const mesh = root.getObjectByName(meshName);
      assert(mesh, meshName);
      const vertices = mesh.geometry.attributes.position;
      const p = new Vector3();
      for (const { x, y, z, radius, up = 0, yaw = 0 } of tips) {
        const origin = new Vector3(x, y, z);
        const direction = new Vector3(
          Math.sin(yaw) * Math.cos(up),
          Math.sin(up),
          -Math.cos(yaw) * Math.cos(up),
        );
        const across = new Vector3(Math.cos(yaw), 0, Math.sin(yaw));
        const vertical = new Vector3().crossVectors(across, direction);
        const ray = new Raycaster(origin, direction);
        assert.equal(ray.intersectObject(root).length, 0, "flame hits the body");
        // The end of the pipe must surround the emitter on all sides, even
        // where the M4 has a slash-cut lip or the Spider points upwards.
        const sectors = new Set();
        for (let i = 0; i < vertices.count; i++) {
          p.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld).sub(origin);
          if (Math.abs(p.dot(direction)) > 0.026) continue;
          const u = p.dot(across),
            v = p.dot(vertical);
          const r = Math.hypot(u, v);
          if (Math.abs(r - radius) < 0.009)
            sectors.add(Math.floor(Math.atan2(v, u) / (Math.PI / 4)));
        }
        assert.equal(sectors.size, 8, "emitter must be centered on the pipe opening");
      }
    });
  }
}

test("the Roadster fires from both rectangular outlets", () => {
  const parts = blueprintBody("convertible", VEHICLE_DEFINITIONS.convertible, "#eee", true);
  const tips = EXHAUST_TIPS.convertible;
  assert.equal(tips.length, 2);
  for (const { x, y, z, radius } of tips) {
    const opening = parts.find(
      (part) => part.finish === "rubber" && part.p[0] === x && part.p[1] === y,
    );
    assert.ok(opening);
    assert.equal(opening.s[1] / 2, radius);
    assert(Math.abs(opening.p[2] - opening.s[2] / 2 - z) < 0.001);
  }
});
