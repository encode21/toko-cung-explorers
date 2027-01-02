import { isSeparate, WARDROBE } from "../src/identity/wardrobe.ts";
import { canWear as supports, compatibleLook } from "../src/identity/garment-variants.ts";
import { availableStyles, modelGender } from "./fixtures/collections/queue.mjs";

import { hasTrialOutfit } from "../src/identity/shared-look.ts";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { AnimationMixer, MeshBasicMaterial, ShaderLib, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { createTrialOutfit } from "../src/game/avatar/trial-outfit.ts";
import { createTrialProportions, trialScale } from "../src/game/avatar/trial-proportions.ts";
import { trimPath } from "../src/game/avatar/collection-mesh.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import lensa from "../src/game/avatar/lensa-outfit.json" with { type: "json" };

// Each fitted accessory must contain one copy of its complete source panel.
// A Lensa record is three int16 coordinates, RGB and the skin flag.
function panelSize(panel) {
  const bytes = Buffer.from(panel.vertices, "base64").length;
  assert.ok(bytes > 0 && bytes % 10 === 0);
  return bytes / 10;
}
const neckSizes = { none: 0, "awan-scarf": 417, "lensa-necklace": panelSize(lensa.neck) };
const bagSizes = { none: 0, "awan-bag": 389, "lensa-bag": panelSize(lensa.bag) };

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
    id + " cuts the bundled suit and uses one animated mesh for neutral and selected outfits",
    async () => {
      const { scene: bind, animations } = await asset(base);
      const scene = clone(bind),
        body = scene.getObjectByName(id === "aether" ? "Object_7" : "Object_710");
      const original = body.geometry;
      const stock = { ...DEFAULT_EXPLORER, gender: modelGender(id) };
      assert.equal(hasTrialOutfit(stock), false);
      const proportions = createTrialProportions(scene, id);
      const mixer = new AnimationMixer(scene);
      mixer.clipAction(animations.find((c) => c.name === "Run")).play();
      // Include the combinations from the shop, then exercise every individual cut.
      let neutralSkin;
      const sets = [
        stock,
        ...availableStyles(stock.gender).values(),
        { ...stock, top: "basic-casual-top" },
        { ...stock, bottom: "mampang-65-bottom" },
        { ...stock, footwear: "toko-cung-starter-footwear" },
      ];
      for (const { top, bottom, footwear } of sets) {
        const look = { ...stock, top, bottom, footwear, age: "child", build: "heavy" };
        assert.ok(compatibleLook(look));
        const night = { value: 0.75 };
        const neutral = !hasTrialOutfit(look);
        const remove = createTrialOutfit(scene, id, neutral ? null : source, look, bind, night);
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
        if (neutral) {
          assert.deepEqual(new Set(g.attributes.garmentSlot.array), new Set([0, 1, 2, 3]));
          assert.ok(g.attributes.fabricUV.array.every((x) => x === 0));
        }
        const mask = g.attributes.outfitSkin;
        // With the same pants and shoes, both crew openings must expose the
        // same skin rings. A missing ring leaves a straight gap below the neck.
        if (
          neutral ||
          (top === "basic-casual-top" && bottom === stock.bottom && footwear === stock.footwear)
        ) {
          const skin = g.attributes.position.array.filter((_, i) => mask.getX(Math.floor(i / 3)));
          if (neutral) neutralSkin = skin;
          else assert.deepEqual(skin, neutralSkin);
        }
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
    if (g.attributes.garmentSlot && g.attributes.garmentSlot.getX(i) !== 1) break;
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

// Sample triangle edges, not just mesh rows. The knit, tucked tees and
// curved skirt rims all place their vertices at different heights.
function waistSection(mesh, slot, y) {
  const { garmentSlot } = mesh.geometry.attributes;
  const ids = mesh.geometry.index.array;
  const points = Array.from({ length: garmentSlot.count }, (_, i) =>
    garmentSlot.getX(i) === slot
      ? mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld)
      : null,
  );
  let left = Infinity,
    right = -Infinity,
    front = -Infinity,
    back = Infinity;
  for (let i = 0; i < ids.length; i++) {
    const a = points[ids[i]],
      b = points[ids[i % 3 === 2 ? i - 2 : i + 1]];
    if (!a || !b || a.y > y || b.y <= y) continue;
    const t = (y - a.y) / (b.y - a.y);
    const x = a.x + t * (b.x - a.x),
      z = a.z + t * (b.z - a.z);
    left = Math.min(left, x);
    right = Math.max(right, x);
    front = Math.max(front, z);
    back = Math.min(back, z);
  }
  return [right - left, front - back];
}

test("Wanita – tucked tops meet the waistband without pinching the abdomen", async () => {
  const { scene: bind, animations } = await asset("oguri-v3");
  const scene = clone(bind),
    mixer = new AnimationMixer(scene);
  const proportions = createTrialProportions(scene, "oguri");
  mixer.clipAction(animations.find((clip) => clip.name === "Idle")).play();
  mixer.setTime(0.2);
  scene.scale.setScalar(trialScale("oguri"));
  const bottoms = WARDROBE.filter(
    (item) => isSeparate(item) && item.slot === "bottom" && supports(item.id, "female"),
  );
  for (const top of [
    DEFAULT_EXPLORER.top,
    "basic-casual-top",
    "toko-cung-starter-top",
    "awan-top",
  ]) {
    for (const { id: bottom } of bottoms) {
      const look = { ...DEFAULT_EXPLORER, top, bottom, gender: "female" };
      assert.ok(compatibleLook(look));
      const remove = createTrialOutfit(scene, "oguri", source, look, bind);
      const mesh = scene.getObjectByName("SharedOutfit");
      for (const build of ["regular", "slim", "heavy", "muscular"]) {
        proportions.apply({ ...look, build }, "Idle");
        scene.updateMatrixWorld(true);
        // Sections just below and above the belt, then at the lower ribs.
        const band = waistSection(mesh, 2, 1.11);
        const waist = waistSection(mesh, 1, 1.14);
        const ribs = waistSection(mesh, 1, 1.25);
        for (const axis of [0, 1]) {
          const label = [top, bottom, build, axis, band[axis], waist[axis], ribs[axis]].join(" ");
          assert.ok(band[axis] > 0 && ribs[axis] > 0, label);
          assert.ok(waist[axis] > 0.76 * band[axis] && waist[axis] < band[axis], label);
          assert.ok(waist[axis] > 0.82 * ribs[axis] && waist[axis] < 1.1 * ribs[axis], label);
        }
        proportions.restore();
      }
      remove();
    }
  }
});
for (const [id, file] of [
  ["aether", "aether-valeriy-v1"],
  ["oguri", "oguri-v3"],
]) {
  const { scene: bind, animations } = await asset(file);
  const stock = { ...DEFAULT_EXPLORER, gender: modelGender(id) };
  const shopLooks = [...availableStyles(stock.gender).values()];
  const sex = id === "oguri" ? "Wanita" : "Pria";
  test(sex + " – the sleeve slopes away from the collar on both sides", () => {
    const scene = clone(bind),
      mixer = new AnimationMixer(scene),
      proportions = createTrialProportions(scene, id);
    const neck = scene.getObjectByName(id === "oguri" ? "Neck_0107" : "mixamorigNeck_05");
    mixer.clipAction(animations.find((clip) => clip.name === "Idle")).play();
    mixer.setTime(0.2);
    scene.scale.setScalar(trialScale(id));
    for (const look of shopLooks) {
      const style = look.top;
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
  test(
    sex +
      " – scarves, necklaces and bags follow the wearer independently on neutral, set and mixed prints",
    () => {
      const scene = clone(bind),
        mixer = new AnimationMixer(scene);
      mixer.clipAction(animations.find((c) => c.name === "Run")).play();
      const trim = new Texture(),
        top = new Texture(),
        bottom = new Texture();

      const mixed = {
        ...stock,
        top: "mampang-65-top",
        bottom: supports("senja-bottom", stock.gender) ? "senja-bottom" : "basic-casual-bottom",
      };
      for (const base of [stock, ...shopLooks, mixed]) {
        for (const neck of ["none", "awan-scarf", "lensa-necklace"])
          for (const bag of ["none", "awan-bag", "lensa-bag"]) {
            const look = { ...base, neck, bag };
            const printed = neck === "awan-scarf" || bag === "awan-bag";
            assert.deepEqual(trimPath(look), printed ? ["/assets/wardrobe/fabric/awan.webp"] : []);
            const maps = {
              ...(base === mixed ? { top, bottom } : {}),
              ...(printed ? { trim } : {}),
            };
            const remove = createTrialOutfit(
              scene,
              id,
              base === stock ? null : source,
              look,
              bind,
              undefined,
              maps,
            );
            const mesh = scene.getObjectByName("SharedOutfit");
            const { garmentSlot, fabricUV } = mesh.geometry.attributes;
            const shader = { ...ShaderLib.lambert, uniforms: {} };
            mesh.material.onBeforeCompile(shader);
            assert.equal(shader.uniforms.trimPanel?.value, maps.trim);
            if (base === mixed) {
              assert.equal(shader.uniforms.shirtPanel.value, top);
              assert.equal(shader.uniforms.trouserPanel.value, bottom);
            }
            mixer.update(0.09);
            scene.updateMatrixWorld(true);
            const v = new Vector3();
            const counts = [0, 0];
            for (let i = 0; i < (garmentSlot?.count ?? 0); i++) {
              const channel = garmentSlot.getX(i);
              if (channel < 4) continue;
              counts[channel - 4]++;
              const piece = channel === 4 ? neck : bag;
              assert.equal(fabricUV.getZ(i), piece.startsWith("lensa-") ? 0 : channel);
              assert.ok(Number.isFinite(mesh.getVertexPosition(i, v).lengthSq()));
            }
            assert.deepEqual(counts, [neckSizes[neck], bagSizes[bag]]);
            remove();
            assert.equal(scene.getObjectByName("SharedOutfit"), undefined);
          }
      }
    },
  );
  if (supports("awan-bottom", stock.gender))
    test(sex + " – Awan opens around the knees without fanning out behind the saddle", () => {
      const scene = clone(bind),
        mixer = new AnimationMixer(scene),
        shape = createTrialProportions(scene, id);
      const look = shopLooks.find((look) => look.bottom === "awan-bottom");
      const remove = createTrialOutfit(scene, id, source, look, bind);
      const { position, garmentSlot } = scene.getObjectByName("SharedOutfit").geometry.attributes;
      // Classify each panel in the rest pose, before the lap is lifted.
      const skirt = Array.from({ length: position.count }, (_, i) => i).filter(
        (i) => garmentSlot.getX(i) === 2,
      );
      const depth = skirt.map((i) => position.getZ(i));
      const middle = (Math.min(...depth) + Math.max(...depth)) / 2;
      const front = skirt.filter((i) => position.getZ(i) > middle);
      const back = skirt.filter((i) => position.getZ(i) <= middle);
      const width = (panel) => Math.max(...panel.map((i) => Math.abs(position.getX(i))));
      const frontRest = width(front),
        backRest = width(back);
      scene.scale.setScalar(trialScale(id));
      mixer.clipAction(animations.find((clip) => clip.name === "RideMount")).play();
      mixer.setTime(0.2);
      shape.apply(look, "RideMount");
      scene.updateMatrixWorld(true);
      const kneeSpace = width(front) / frontRest;
      assert.ok(kneeSpace > 1.5);
      assert.ok(width(back) / backRest < 0.95 * kneeSpace);
      shape.restore();
      remove();
    });
  test(sex + " – starter and shop bodies share the live skeleton across every clip", () => {
    const scene = clone(bind),
      mixer = new AnimationMixer(scene),
      shape = createTrialProportions(scene, id);
    const body = scene.getObjectByName(id === "oguri" ? "Object_710" : "Object_7"),
      original = body.geometry;
    for (const look of [stock, ...shopLooks]) {
      const remove = createTrialOutfit(scene, id, look === stock ? null : source, look, bind);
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
