import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { TRAFFIC_MODELS, carPath, makeCar } from "../src/game/assets/cars/car.ts";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: "EXT_texture_webp", loadTexture: async () => new Texture() }));
const budgets = {
  sedan: 26,
  "family-mpv": 33,
  "baja-ev": 35,
  sport: 61,
  "cung-rx7": 75,
  "cung-supra": 36,
};

async function load(model, url) {
  const bytes = await readFile("public" + url.split("?")[0]);
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  return makeCar(scene, model, "#457291");
}

for (const model of TRAFFIC_MODELS) {
  test(
    model + " batches closed panels while preserving the player rig and running gear",
    async () => {
      const player = await load(model, carPath(model, true));
      const npc = await load(model, "/assets/vehicles/fleet/traffic-" + model + ".glb");
      const pivots = (car) =>
        [...car.doors, ...car.wheels, ...car.calipers].map((part) => part.position.toArray());
      assert.deepEqual(pivots(npc), pivots(player));
      for (const part of [...npc.wheels, ...npc.calipers, ...player.doors])
        assert.ok(part.getObjectByProperty("isMesh", true));
      for (const name of ["gt-body-paint", "gt-body-led", "gt-body-stop"])
        assert.ok(npc.root.getObjectByName(name)?.isMesh, name);
      const original = new Box3().setFromObject(player.root, true);
      const compact = new Box3().setFromObject(npc.root, true);
      for (const side of ["min", "max"]) assert(original[side].distanceTo(compact[side]) < 0.01);
      let meshes = 0;
      npc.root.traverse((part) => {
        if (part.isMesh) meshes++;
      });
      assert(meshes <= budgets[model], model + " mesh count: " + meshes);
      npc.dispose();
      player.dispose();
    },
  );
}
