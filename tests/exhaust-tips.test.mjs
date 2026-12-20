import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Raycaster, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { blueprintBody } from "../src/game/assets/blueprint-bodies.ts";
import { CAR_ASSETS, LITE_CAR_ASSETS } from "../src/game/assets/cars/car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { EXHAUST_TIPS } from "../src/game/vehicles/exhaust-tips.ts";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));

for (const [model, count, material] of [
  ["sedan", 3, "alloy"],
  ["sport", 2, "alloy"],
  ["cung-m4-csl", 4, "trim"],
  ["cung-supra", 1, "chrome"],
  ["cung-rx7", 2, "chrome"],
  ["cung-mini", 2, "chrome"],
  ["cung-velocity", 4, "trim"],
]) {
  for (const path of [CAR_ASSETS[model], LITE_CAR_ASSETS[model]].filter(Boolean)) {
    test(path + " has a clear exhaust path through each tip", async () => {
      const tips = EXHAUST_TIPS[model];
      assert.equal(tips.length, count);
      assert.equal(new Set(tips.map((t) => t.x)).size, count);
      const file = await readFile(new URL("../public" + path, import.meta.url));
      const { scene } = await loader.parseAsync(
        file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
        "",
      );
      scene.updateMatrixWorld(true);
      const mesh = scene.getObjectByName("gt-body-" + material);
      const vertices = mesh.geometry.attributes.position;
      const p = new Vector3();
      for (const { x, y, z, radius, up = 0 } of tips) {
        const origin = new Vector3(x, y, z);
        const direction = new Vector3(0, Math.sin(up), -Math.cos(up));
        const ray = new Raycaster(origin, direction);
        assert.equal(ray.intersectObject(scene).length, 0, "flame hits the body");
        // The end of the pipe must surround the emitter on all sides, even
        // where the M4 has a slash-cut lip or the Spider points upwards.
        const sectors = new Set();
        for (let i = 0; i < vertices.count; i++) {
          p.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld).sub(origin);
          if (Math.abs(p.dot(direction)) > 0.026) continue;
          const v = p.y * Math.cos(up) + p.z * Math.sin(up);
          const r = Math.hypot(p.x, v);
          if (Math.abs(r - radius) < 0.009)
            sectors.add(Math.floor(Math.atan2(v, p.x) / (Math.PI / 4)));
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
