import { hasTrialOutfit } from "../src/identity/shared-look.ts";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { AnimationMixer, MeshBasicMaterial, ShaderLib, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { attachStarterBody, createTrialOutfit } from "../src/game/avatar/trial-outfit.ts";
import { createTrialProportions, trialScale } from "../src/game/avatar/trial-proportions.ts";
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
  ["oguri", "oguri-v3"],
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
        const night = { value: 0.75 };
        const remove = createTrialOutfit(scene, id, source, look, bind, night);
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
        const mask = g.attributes.outfitSkin;
        assert.equal(mask.count, g.attributes.position.count);
        assert.deepEqual(new Set(mask.array), new Set([0, 1]));
        const shader = { ...ShaderLib.lambert, uniforms: {} };
        outfit.material.onBeforeCompile(shader);
        assert.equal(shader.uniforms.characterNight, night);
        assert.match(shader.vertexShader, /vOutfitSkin = outfitSkin/);
        assert.match(shader.fragmentShader, /mix\(outgoingLight, lit, .*vOutfitSkin/);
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

function shoulderProfile(mesh, neck, side) {
  // Sample the outer top surface in the camera plane, not a particular
  // vertex order. A separate sleeve dome rises again outside the collar.
  const g = mesh.geometry,
    points = [],
    p = new Vector3();
  const origin = neck.getWorldPosition(new Vector3());
  for (let i = 0; i < g.attributes.position.count; i++) {
    if (g.attributes.garmentSlot.getX(i) !== 1) break;
    mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld).sub(origin);
    points.push([p.x * side, p.y]);
  }
  const heights = Array(10).fill(-Infinity);
  const ids = g.index.array;
  for (let i = 0; i < ids.length; i++) {
    const a = points[ids[i]],
      b = points[ids[i % 3 === 2 ? i - 2 : i + 1]];
    if (!a || !b || b[0] <= a[0]) continue;
    for (let j = 0; j < heights.length; j++) {
      const x = 0.085 + j * 0.01;
      if (x < a[0] || x > b[0]) continue;
      const f = (x - a[0]) / (b[0] - a[0]);
      heights[j] = Math.max(heights[j], a[1] + (b[1] - a[1]) * f);
    }
  }
  return heights;
}

for (const [id, file] of [
  ["aether", "aether-valeriy-v1"],
  ["oguri", "oguri-v3"],
]) {
  const { scene: bind, animations } = await asset(file);
  const sex = id === "oguri" ? "Wanita" : "Pria";
  test(sex + " – the sleeve slopes away from the collar on both sides", () => {
    const scene = clone(bind),
      mixer = new AnimationMixer(scene),
      proportions = createTrialProportions(scene, id);
    const neck = scene.getObjectByName(id === "oguri" ? "Neck_0107" : "mixamorigNeck_05");
    mixer.clipAction(animations.find((clip) => clip.name === "Idle")).play();
    mixer.setTime(0.2);
    scene.scale.setScalar(trialScale(id));
    for (const style of [
      "basic-casual",
      "toko-cung-starter",
      "mampang-65",
      "midnight-comet",
      "bromo-sunrise",
      "senja",
    ]) {
      const look = {
        ...DEFAULT_EXPLORER,
        top: style + "-top",
        bottom: style + "-bottom",
        footwear: style + "-footwear",
      };
      const remove = createTrialOutfit(scene, id, source, look, bind);
      const mesh = scene.getObjectByName("SharedOutfit");
      for (const build of ["regular", "slim", "heavy", "muscular"]) {
        proportions.apply({ ...look, build }, "Idle");
        scene.updateMatrixWorld(true);
        for (const side of [-1, 1]) {
          const h = shoulderProfile(mesh, neck, side),
            label = [style, build, side, h.map((v) => Math.round(1000 * v))].join(" ");
          assert.ok(h.every(Number.isFinite), label);
          assert.ok(h.at(-1) < h[0] - 0.009, label);
          let floor = Infinity;
          for (const y of h) {
            floor = Math.min(floor, y);
            assert.ok(y - floor < 0.007, label);
          }
        }
        proportions.restore();
      }
      remove();
    }
  });
  test(sex + " – starter and shop bodies share the live skeleton across every clip", () => {
    const scene = clone(bind),
      mixer = new AnimationMixer(scene),
      shape = createTrialProportions(scene, id);
    const body = scene.getObjectByName(id === "oguri" ? "Object_710" : "Object_7"),
      original = body.geometry;
    for (const look of [
      DEFAULT_EXPLORER,
      {
        ...DEFAULT_EXPLORER,
        top: "forest-dress",
        bottom: "forest-skirt",
        footwear: "forest-shoes",
      },
      {
        ...DEFAULT_EXPLORER,
        top: "toko-cung-starter-top",
        bottom: "toko-cung-starter-bottom",
        footwear: "toko-cung-starter-footwear",
      },
    ]) {
      const remove =
        look === DEFAULT_EXPLORER
          ? attachStarterBody(scene, id, look, bind)
          : createTrialOutfit(scene, id, source, look, bind);
      const mesh = scene.getObjectByName("SharedOutfit"),
        g = mesh.geometry,
        attr = g.attributes;
      assert.equal(mesh.skeleton, body.skeleton);
      assert.equal(bind.getObjectByName(body.name).geometry, original);
      const digits = new Set();
      for (let i = 0; i < attr.position.count; i++) {
        if (!attr.outfitSkin.getX(i)) continue;
        for (let k = 0; k < 2; k++)
          if (attr.skinWeight.getComponent(i, k) > 0.01) {
            const name = mesh.skeleton.bones[attr.skinIndex.getComponent(i, k)].name;
            if (/Thumb|Pinky|Index|Middle|Ring/.test(name)) digits.add(name);
          }
      }
      assert.equal(digits.size, 30);
      const p = new Vector3();
      for (const clip of animations) {
        mixer.stopAllAction();
        mixer.clipAction(clip).play();
        mixer.setTime(clip.duration * 0.43);
        shape.apply(look, clip.name);
        scene.updateMatrixWorld(true);
        for (let i = 0; i < attr.position.count; i += 31) {
          mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
          assert.ok(Number.isFinite(p.lengthSq()) && p.length() < 10, clip.name);
        }
        shape.restore();
      }
      remove();
      assert.equal(body.geometry, original);
      assert.equal(scene.getObjectByName("SharedOutfit"), undefined);
    }
  });
}
