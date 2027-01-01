import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  AnimationMixer,
  Color,
  Group,
  MeshBasicMaterial,
  ShaderLib,
  Texture,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { createTrialOutfit } from "../src/game/avatar/trial-outfit.ts";
import { collections } from "../src/game/avatar/collection-pattern.ts";
import { drawCollection, fabricPath } from "../src/game/avatar/collection-mesh.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { WARDROBE, SEPARATE_GARMENTS } from "../src/identity/wardrobe.ts";

const slots = ["top", "bottom", "footwear"];
const sets = WARDROBE.filter((item) => item.setOnly);
const combinations = [
  ...sets.map((item) => item.preset),
  ...SEPARATE_GARMENTS.map((item) => ({ [item.slot]: item.id })),
  ...["basic-casual", "mampang-65", "toko-cung-starter", "senja"].map((name) =>
    Object.fromEntries(slots.map((slot) => [slot, name + "-" + slot])),
  ),
  { top: "mampang-65-top", bottom: "toko-cung-starter-bottom", footwear: "basic-casual-footwear" },
];
for (const [model, base] of [
  ["aether", "aether-valeriy-v1"],
  ["oguri", "oguri-v3"],
]) {
  test(
    model +
      " collection uses the active skeleton, keeps skin clear and maps each purchased slot independently",
    async () => {
      const bytes = await readFile(
        new URL("../public/assets/characters/" + base + ".glb", import.meta.url),
      );
      const loader = new GLTFLoader().register(() => ({
        name: "NoImages",
        loadMaterial: async () => new MeshBasicMaterial(),
      }));
      const { scene: bind, animations } = await loader.parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        "",
      );
      const scene = clone(bind);
      const body = scene.getObjectByName(model === "aether" ? "Object_7" : "Object_710");
      const original = body.geometry;
      const mixer = new AnimationMixer(scene);
      mixer.clipAction(animations.find((c) => c.name === "Run")).play();
      const point = new Vector3();
      const cache = new Map();
      for (const pieces of combinations) {
        const look = { ...DEFAULT_EXPLORER, ...pieces };
        const maps = {};
        for (const slot of ["top", "bottom"]) {
          const [url] = fabricPath(model, look, slot);
          if (!pieces[slot]) {
            assert.equal(url, undefined);
            continue;
          }
          const name = pieces[slot].slice(0, -slot.length - 1);
          assert.equal(
            url,
            name === "senja"
              ? "/assets/wardrobe/fabric/senja.webp"
              : "/assets/wardrobe/fabric/" + name + "-" + model + ".webp",
          );
          if (!cache.has(url)) {
            const image = await readFile(new URL("../public" + url, import.meta.url));
            assert.equal(image.toString("ascii", 8, 12), "WEBP");
            cache.set(url, new Texture());
          }
          maps[slot] = cache.get(url);
        }
        // No mesh from the legacy wardrobe is required, including in a partial look.
        const night = { value: 0.6 };
        const clear = createTrialOutfit(scene, model, new Group(), look, bind, night, maps);
        const outfit = scene.getObjectByName("SharedOutfit");
        assert.equal(outfit.skeleton, body.skeleton);
        const shader = { ...ShaderLib.lambert, uniforms: {} };
        outfit.material.onBeforeCompile(shader);
        assert.equal(shader.uniforms.characterNight, night);
        assert.equal(shader.uniforms.shirtPanel?.value, maps.top ?? maps.bottom);
        assert.equal(shader.uniforms.trouserPanel?.value, maps.bottom ?? maps.top);
        const { position, fabricUV, garmentSlot, outfitSkin, skinWeight } =
          outfit.geometry.attributes;
        assert.deepEqual(new Set(garmentSlot.array), new Set([0, 1, 2, 3]));
        assert.equal(fabricUV.count, position.count);
        const channels = new Set();
        for (let i = 0; i < position.count; i++) {
          const channel = fabricUV.getZ(i);
          channels.add(channel);
          if (outfitSkin.getX(i)) assert.equal(channel, 0);
          if (channel) assert.equal(channel, garmentSlot.getX(i));
          assert.ok(
            fabricUV.getX(i) >= 0 &&
              fabricUV.getX(i) <= 1 &&
              fabricUV.getY(i) >= 0 &&
              fabricUV.getY(i) <= 1,
          );
          assert.ok(Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) < 1e-6);
        }
        assert.deepEqual(channels, new Set([0, maps.top ? 1 : 0, maps.bottom ? 2 : 0]));
        for (let frame = 0; frame < 4; frame++) {
          mixer.update(0.11);
          scene.updateMatrixWorld(true);
          assert.ok(position.array.every(Number.isFinite));
          for (let i = 0; i < position.count; i += 59) {
            outfit.getVertexPosition(i, point).applyMatrix4(outfit.matrixWorld);
            assert.ok(Number.isFinite(point.lengthSq()));
          }
        }
        clear();
        assert.equal(body.geometry, original);
        assert.equal(scene.getObjectByName("SharedOutfit"), undefined);
      }
      assert.equal(cache.size, 6);
    },
  );
}

// Measure the finished panels in garment space, before the rig fits the
// wearer. A uniform scale of a slim sleeve would also enlarge the cuff.
for (const female of [false, true]) {
  test(
    (female ? "Oguri" : "Aether") + " keeps sleeve and trouser ease after the Blender bake",
    () => {
      for (const style of collections) {
        const fabric = [];
        const uv = [];
        const look = Object.fromEntries(slots.map((slot) => [slot, style + "-" + slot]));
        drawCollection(
          look,
          female,
          new Color(),
          (x, y, z, color, slot, sleeve, side) => {
            fabric.push({ x, y, z, slot, sleeve, side });
          },
          [],
          uv,
          [],
        );
        const section = (slot, sleeve, height) => {
          const cut = fabric.filter(
            (p, i) =>
              uv[3 * i + 2] &&
              p.slot === slot &&
              p.sleeve === sleeve &&
              (p.side === undefined || p.side > 0) &&
              Math.abs(p.y - height) < 0.022,
          );
          const size = (axis) =>
            Math.max(...cut.map((p) => p[axis])) - Math.min(...cut.map((p) => p[axis]));
          return Math.min(size("x"), size("z"));
        };
        assert.ok(section("top", true, 1.365) > 0.22, style + " upper arm");
        if (style === "midnight-comet" || style === "mampang-65") {
          const wrist = section("top", true, 1.03);
          assert.ok(
            wrist > 0.13 && section("top", true, 1.15) > 1.35 * wrist,
            style + " gathered sleeve",
          );
        }
        const skirt = female && (style === "mampang-65" || style === "toko-cung-starter");
        if (!skirt) assert.ok(section("bottom", false, 0.747) > 0.24, style + " thigh");
        if (style === "midnight-comet")
          assert.ok(
            section("bottom", false, 0.404) > 1.5 * section("bottom", false, 0.153),
            "cargo taper",
          );
        if (style === "basic-casual")
          assert.ok(section("bottom", false, 0.404) > (female ? 0.27 : 0.225), "relaxed denim");
      }
    },
  );
}
