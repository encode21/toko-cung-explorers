import { hasTrialOutfit } from "../src/identity/shared-look.ts";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { AnimationMixer, MeshBasicMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { createTrialOutfit } from "../src/game/avatar/trial-outfit.ts";
import { createTrialProportions } from "../src/game/avatar/trial-proportions.ts";
import { DEFAULT_EXPLORER, EXPLORER_ITEMS } from "../src/identity/explorer.ts";

async function asset(file) {
  const bytes = await readFile(
    new URL("../public/assets/characters/" + file + ".glb", import.meta.url),
  );
  const doc = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register(() => ({
      name: "SkipTextures",
      loadMaterial: async (i) => new MeshBasicMaterial({ name: doc.materials[i].name }),
    }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
}

const { scene: source } = await asset("chibi-v4");
for (const [id, base] of [
  ["aether", "aether-valeriy-v1"],
  ["oguri", "oguri-v2"],
]) {
  test(
    id + " keeps the stock suit until dressing, with one animated mesh per complete outfit",
    async () => {
      const { scene: bind, animations } = await asset(base);
      const scene = clone(bind),
        body = scene.getObjectByName(id === "aether" ? "Object_7" : "Object_710");
      const original = body.geometry;
      const stock = DEFAULT_EXPLORER;
      assert.equal(hasTrialOutfit(stock), false);
      assert.equal(createTrialOutfit(scene, id, source, stock, bind), undefined);
      const proportions = createTrialProportions(scene, id);
      const mixer = new AnimationMixer(scene);
      mixer.clipAction(animations.find((c) => c.name === "Run")).play();
      // Include the combinations from the shop, then exercise every individual cut.
      const sets = [
        [stock.top, "shorts", stock.footwear],
        ["hoodie", stock.bottom, stock.footwear],
        [stock.top, stock.bottom, "sneakers"],
        ["gloomy-hoodie", "shorts", "gloomy-shoes"],
        ["oasis-bodice", "oasis-skirt", "oasis-sandals"],
        ["forest-dress", "forest-skirt", "forest-shoes"],
        ["gloomy-hoodie", "gloomy-jeans", "gloomy-shoes"],
        ...EXPLORER_ITEMS.top.map(({ id: top }, i) => [
          top,
          EXPLORER_ITEMS.bottom[(i + 1) % EXPLORER_ITEMS.bottom.length].id,
          EXPLORER_ITEMS.footwear[(i + 1) % EXPLORER_ITEMS.footwear.length].id,
        ]),
      ];
      for (const [top, bottom, footwear] of sets) {
        const look = { ...stock, top, bottom, footwear, age: "child", build: "heavy" };
        const remove = createTrialOutfit(scene, id, source, look, bind);
        const outfit = scene.getObjectByName("SharedOutfit");
        assert.equal(outfit.skeleton, body.skeleton);
        assert.notEqual(body.geometry, original);
        assert.equal(bind.getObjectByName(body.name).geometry, original);
        assert.ok(body.geometry.index.count < original.index.count / 2);
        assert.ok(body.geometry.index.count > 0);
        mixer.update(0.05);
        proportions.apply(look, "Run");
        scene.updateMatrixWorld(true);
        const g = outfit.geometry;
        assert.ok(g.index.count > 2000);
        assert.ok(g.attributes.position.array.every(Number.isFinite));
        const joints = new Set();
        const point = new Vector3();
        for (let i = 0; i < g.attributes.position.count; i += 13) {
          outfit.getVertexPosition(i, point).applyMatrix4(outfit.matrixWorld);
          assert.ok(Number.isFinite(point.x + point.y + point.z));
          const weights = g.attributes.skinWeight;
          assert.ok(Math.abs(weights.getX(i) + weights.getY(i) - 1) < 1e-6);
          joints.add(g.attributes.skinIndex.getX(i));
        }
        assert.ok(joints.size >= 12, top + " / " + bottom + " / " + footwear);
        remove();
        assert.equal(scene.getObjectByName("SharedOutfit"), undefined);
        assert.equal(body.geometry, original);
      }
    },
  );
}
