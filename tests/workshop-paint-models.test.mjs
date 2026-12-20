import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  CAR_ASSETS,
  LITE_CAR_ASSETS,
  CIVIC_LITE,
  ENGKEL_BAK,
  makeCar,
} from "../src/game/assets/cars/car.ts";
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

for (const [model, path, stockColor] of [
  ["baja-ev", CAR_ASSETS["baja-ev"]],
  ["baja-ev", LITE_CAR_ASSETS["baja-ev"]],
  ["sedan", CAR_ASSETS.sedan],
  ["sedan", CIVIC_LITE],
  ["city-car", CAR_ASSETS["city-car"]],
  ["city-car", LITE_CAR_ASSETS["city-car"]],
  ["family-mpv", CAR_ASSETS["family-mpv"]],
  ["family-mpv", LITE_CAR_ASSETS["family-mpv"]],
  ["sport", CAR_ASSETS.sport],
  ["sport", LITE_CAR_ASSETS.sport],
  ["cung-imperial", CAR_ASSETS["cung-imperial"]],
  ["cung-velocity", CAR_ASSETS["cung-velocity"]],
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
    let panels = 0;
    painted.root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const source = scene.getObjectByName(mesh.name).material;
      if (source.name === "paint") {
        assert.equal("#" + mesh.material.color.getHexString(), blue);
        assert.equal(mesh.material.map, null);
        assert.notEqual("#" + source.color.getHexString(), blue);
        panels++;
      } else {
        assert(mesh.material.color.equals(source.color));
        assert.equal(mesh.material.map, source.map);
      }
    });
    assert(panels >= 1 + painted.doors.length);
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
