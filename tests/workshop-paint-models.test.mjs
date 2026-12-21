import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, LITE_CAR_ASSETS, ENGKEL_BAK, makeCar } from "../src/game/assets/cars/car.ts";
import { vehicleParts } from "../src/game/assets/vehicles.ts";
import { SHOWROOM_MODELS } from "../src/game/showroom/models.ts";
import { ENGKEL_YELLOW } from "../src/game/vehicles/engkel.ts";

const blue = "#3b7dd8";

test("the workshop recolors the Imperial fallback body and both doors without changing traffic", () => {
  const model = "cung-imperial";
  for (const rider of [false, true]) {
    const parts = vehicleParts(model, blue, rider, true);
    for (const name of ["body", "door-left", "door-right"]) {
      const panel = parts.find((part) => part.shape === model + "-" + name);
      assert.equal(panel.color, rider ? SHOWROOM_MODELS[model].color : blue);
    }
    assert(!parts.some((part) => part.wheel !== undefined && part.color === blue));
  }
});

test("only body panels are eligible for a matte finish on the pickup and fallback models", () => {
  for (const model of ["pickup", "bajaj", "jeepney", "van", "cung-supra", "cung-velocity"]) {
    const parts = vehicleParts(model, blue, false, true);
    const dark = vehicleParts(model, "#101d29", false, true);
    assert(
      parts.some((part) => part.finish === "autoPaint"),
      model,
    );
    if (parts.some((part) => part.door !== undefined))
      assert(
        parts.some((part) => part.finish === "autoPaint" && part.door !== undefined),
        model,
      );
    for (const [i, part] of parts.entries()) {
      assert.equal(dark[i].finish, part.finish, "matching trim RGB must not change the finish");
      if (part.finish !== "autoPaint") continue;
      assert.equal(part.color, blue);
      assert.equal(part.wheel, undefined);
    }
  }
});

for (const [model, path, stockColor] of [
  ...Object.entries(CAR_ASSETS).filter(([model]) => model !== "angkot" && model !== "truck"),
  ...Object.entries(LITE_CAR_ASSETS),
  ["truck", CAR_ASSETS.truck, "#c4c7bf"],
  ["truck", ENGKEL_BAK, "#d6c471"],
]) {
  test(path + " accepts workshop paint without tinting trim or the cached model", async () => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    for (const name of ["textureSlots", "EXT_texture_webp"]) {
      loader.register(() => ({ name, loadTexture: async () => new Texture() }));
    }
    const bytes = await readFile(new URL("../public" + path, import.meta.url));
    const { scene } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    );
    const painted = makeCar(scene, model, blue, undefined, stockColor);
    const matte = makeCar(scene, model, blue, undefined, stockColor, { paintFinish: "doff" });
    let panels = 0;
    painted.root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const source = scene.getObjectByName(mesh.name).material;
      const dull = matte.root.getObjectByName(mesh.name).material;
      assert(dull.color.equals(mesh.material.color));
      assert.equal(dull.map, mesh.material.map);
      assert.equal(dull.normalMap, mesh.material.normalMap);
      assert.equal(dull.aoMap, mesh.material.aoMap);
      if (source.name === "paint") {
        assert.equal(dull.name, "paint");
        assert(dull.roughness > mesh.material.roughness);
        assert.equal(dull.roughnessMap, null);
        assert.equal(dull.clearcoat ?? 0, 0);
        assert(dull.envMapIntensity < mesh.material.envMapIntensity);
        assert.equal(mesh.material.roughness, source.roughness);
        assert.equal(mesh.material.clearcoat, source.clearcoat);
        assert.equal("#" + mesh.material.color.getHexString(), blue);
        assert.equal(mesh.material.map, null);
        assert.notEqual("#" + source.color.getHexString(), blue);
        panels++;
      } else {
        for (const key of ["roughness", "metalness", "clearcoat", "envMapIntensity"])
          assert.equal(dull[key], mesh.material[key], mesh.name);
        assert(mesh.material.color.equals(source.color));
        assert.equal(mesh.material.map, source.map);
      }
    });
    assert(panels >= 1 + painted.doors.length);
    matte.dispose();
    if (model === "city-car") {
      const yellow = "#ddab30";
      for (const paintFinish of ["doff", "glossy"]) {
        const stock = makeCar(scene, model, yellow, undefined, yellow, { paintFinish });
        const original = scene.getObjectByName("gt-body-paint").material;
        const panel = stock.root.getObjectByName("gt-body-paint").material;
        assert.equal(panel.map, original.map);
        assert.equal(panel.aoMap, original.aoMap);
        assert.equal(panel.roughnessMap, paintFinish === "doff" ? null : original.roughnessMap);
        assert.equal(panel.clearcoat, paintFinish === "doff" ? 0 : original.clearcoat);
        stock.dispose();
      }
    }
    if (model === "truck") {
      const stock = makeCar(scene, model, stockColor.toUpperCase(), undefined, stockColor);
      const delivery = makeCar(scene, model, blue);
      for (const truck of [stock, delivery]) {
        const body = truck.root.getObjectByName("gt-body-paint");
        assert.equal("#" + body.material.color.getHexString(), ENGKEL_YELLOW);
        assert.equal(truck.cargoDoors.length, painted.cargoDoors.length);
        truck.dispose();
      }
    }
    painted.dispose();
  });
}
