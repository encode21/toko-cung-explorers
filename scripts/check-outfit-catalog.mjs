// Offline check of every player-visible wardrobe triplet, without a server or WebGL.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { AnimationMixer, DataTexture, MeshBasicMaterial, ShaderLib, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { createTrialOutfit } from "../src/game/avatar/trial-outfit.ts";
import { createTrialAccessories } from "../src/game/avatar/trial-accessories.ts";
import {
  designFor,
  fabricPath,
  trimPath,
  usesCollection,
} from "../src/game/avatar/collection-mesh.ts";
import { createTrialProportions, trialScale } from "../src/game/avatar/trial-proportions.ts";
import { trialStride, trialJump } from "../src/game/avatar/trial-stride.ts";
import { WARDROBE } from "../src/identity/wardrobe.ts";
import {
  changeSet,
  changePiece,
  fittedCuts,
  isPlayerItem,
  playerLook,
} from "../src/identity/player-wardrobe.ts";
import {
  DEFAULT_EXPLORER,
  EXPLORER_BUILDS,
  EXPLORER_AGES,
  normalizeExplorer,
} from "../src/identity/explorer.ts";
import { DEFAULT_AVATAR } from "../src/identity/avatar.ts";
import { canWear } from "../src/identity/wardrobe-presets.ts";
import { applyOutfitPose } from "../tests/fixtures/collections/pose.mjs";

import {
  canWear as allowed,
  compatibleLook,
  garmentVariant,
} from "../src/identity/garment-variants.ts";
import { codes, slots, modelGender, mixCodes } from "../tests/fixtures/collections/queue.mjs";

const phases = [
  "Idle",
  "Walk",
  "Jump",
  "JumpFall",
  "JumpLand",
  "Sit",
  "RideDrive",
  "RideBike",
  "RideMount",
  "CarryWalk",
  "CarryRun",
  "Run",
];
const products = WARDROBE.filter(isPlayerItem);
const index = new Map(products.map((i) => [i.id, i]));
assert.equal(index.size, products.length);
const sets = products.filter((i) => i.slot === "set");
const ids = (slot) => products.filter((i) => i.slot === slot).map((i) => i.id);
const wing = ids("back"),
  trail = ids("aura");
for (const slot of slots)
  assert.deepEqual(
    ids(slot).sort(),
    codes
      .slice(1)
      .map((c) => c + "-" + slot)
      .sort(),
    slot,
  );
const triplet = (look) => slots.map((slot) => look[slot]);
function eligible(look, hair = DEFAULT_AVATAR.hair) {
  const set = sets.find(
    (s) => s.setOnly && triplet(s.preset).join("/") === triplet(look).join("/"),
  );
  const owned = [
    ...(set ? [set.id] : triplet(look)),
    hair,
    look.neck,
    look.eyewear,
    look.bag,
    look.back,
    look.aura,
  ].filter((id) => id !== "none");
  return canWear({ ...DEFAULT_AVATAR, hair, explorer: look }, WARDROBE, owned);
}
export function inventory(gender) {
  const seed = changeSet({ ...DEFAULT_EXPLORER, gender });
  const rows = [];
  const seen = new Set();
  function add(code, look) {
    assert.ok(compatibleLook(look), gender + " " + code);
    const normalized = playerLook(normalizeExplorer(look));
    assert.deepEqual(normalized, look, code);
    assert.ok(eligible(look), code);
    const key = triplet(look).join("/");
    assert.ok(!seen.has(key), key);
    seen.add(key);
    if (code === "000") assert.deepEqual(look, seed);
    rows.push({ code, look });
  }
  function choose(look, code) {
    const slot = slots[code.length];
    if (!slot) return add(code, look);
    for (const [i, style] of codes.entries()) {
      if (style && !allowed(style + "-" + slot, gender)) continue;
      const next = style ? changePiece(look, index.get(style + "-" + slot)) : look;
      if (style) assert.deepEqual(changePiece(next, index.get(style + "-" + slot), true), look);
      choose(next, code + i);
    }
  }
  choose(seed, "");
  assert.deepEqual(
    rows.map((r) => r.code),
    mixCodes(gender),
  );
  assert.equal(seen.size, rows.length);
  for (const set of sets.filter((set) => allowed(set.id, gender))) {
    const look = changeSet(seed, set);
    assert.deepEqual(triplet(look), triplet(set.preset));
    assert.deepEqual(changeSet(look), seed);
    for (const slot of slots) {
      const id = look[slot];
      if (set.setOnly) assert.ok(designFor(look, slot), id);
      else {
        assert.ok(
          WARDROBE.some((p) => p.slot === slot && p.id === id),
          id,
        );
        let count = 0;
        source.traverse((node) => {
          const { wardrobeSlot, wardrobeId, wardrobeVariants } = node.userData;
          if (wardrobeSlot !== slot || node.parent?.userData.wardrobeSlot) return;
          if (wardrobeId !== id && !wardrobeVariants?.includes(id)) return;
          node.traverse((m) => {
            if (m.isMesh) count += m.geometry.attributes.position.count;
          });
        });
        assert.ok(count > 0, "missing source mesh " + id);
      }
    }
    add(set.id, look);
  }
  for (const old of WARDROBE.filter((i) => i.slot === "set" && !index.has(i.id))) {
    const normalized = playerLook({ ...seed, ...old.preset });
    const target =
      old.id === "set-oasis-dress" && allowed("set-oasis", gender) ? "set-oasis" : "000";
    assert.deepEqual(
      triplet(normalized),
      triplet(rows.find((r) => r.code === target).look),
      old.id,
    );
  }
  return rows;
}

async function asset(file) {
  const bytes = await readFile(new URL("../public" + file, import.meta.url));
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register((parser) => ({
      name: "GeometryOnly",
      async loadMaterial(i) {
        const src = parser.json.materials[i];
        return new MeshBasicMaterial({
          name: src.name,
          userData: src.extras ?? {},
        });
      },
    }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
}
const { scene: source } = await asset("/assets/characters/chibi-v4.glb");
const maps = new Map();
export async function fabrics(model, look) {
  assert.ok(look.gender === modelGender(model) && compatibleLook(look), "Incompatible fabric");
  const out = {};
  for (const slot of ["top", "bottom", "trim"]) {
    const [path] = slot === "trim" ? trimPath(look) : fabricPath(model, look, slot);
    if (!path) continue;
    if (!maps.has(path)) {
      const { data, info } = await sharp(
        await readFile(new URL("../public" + path, import.meta.url)),
      )
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      maps.set(path, new DataTexture(data, info.width, info.height));
    }
    out[slot] = maps.get(path);
  }
  return out;
}
export const world = (joint) => joint.getWorldPosition(new Vector3());
export const vertex = (mesh, i) =>
  mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld);
function bindCheck(scene, body, look, textures) {
  const found = scene.getObjectsByProperty("name", "SharedOutfit");
  assert.equal(found.length, 1);
  const mesh = found[0],
    g = mesh.geometry;
  assert.equal(mesh.skeleton, body.skeleton);
  const { skinWeight, skinIndex, position, garmentSlot, fabricUV } = g.attributes;
  assert.ok(position.count > 0 && g.index.count > 0 && g.index.count % 3 === 0);
  assert.equal(skinWeight.count, position.count);
  assert.equal(skinIndex.count, position.count);
  const present = new Set();
  for (let i = 0; i < position.count; i++) {
    let sum = 0;
    for (let j = 0; j < 4; j++) {
      const w = skinWeight.getComponent(i, j);
      assert.ok(w >= 0 && w <= 1 && body.skeleton.bones[skinIndex.getComponent(i, j)]?.isBone);
      sum += w;
    }
    assert.ok(Math.abs(sum - 1) < 1e-5);
    present.add(garmentSlot?.getX(i) ?? 0);
  }
  for (const attr of [position, fabricUV, g.attributes.normal])
    if (attr) assert.ok(attr.array.every(Number.isFinite));
  assert.ok(g.index.array.every((i) => i < position.count));
  if (usesCollection(look))
    for (const n of [1, 2, 3]) assert.ok(present.has(n), "missing panel " + n);
  assert.equal(present.has(4), ["awan-scarf", "lensa-necklace"].includes(look.neck), "neck");
  assert.equal(present.has(5), ["awan-bag", "lensa-bag"].includes(look.bag), "bag");
  const { top, bottom, trim } = textures;
  if (top || bottom || trim) {
    const shader = { ...ShaderLib.lambert, uniforms: {} };
    mesh.material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.shirtPanel.value, top ?? bottom ?? trim);
    assert.equal(shader.uniforms.trouserPanel.value, bottom ?? top ?? trim);
    assert.equal(shader.uniforms.trimPanel?.value, trim);
  }
  return mesh;
}
export const sample = (mesh) =>
  Array.from({ length: 36 }, (_, i) =>
    vertex(mesh, Math.floor((mesh.geometry.attributes.position.count * i) / 36)),
  );
export function present(scene, name, n = 1) {
  assert.equal(scene.getObjectsByProperty("name", name).length, n, name);
}
export const outfitModels = [
  ["aether", "male", "Cowok", "Object_7"],
  ["oguri", "female", "Cewek", "Object_710"],
];
export function loadRig(model, cut) {
  return asset(sharedAssetUrl(model, cut));
}

export function equipOutfit(scene, model, bind, look, textures) {
  assert.ok(look.gender === modelGender(model) && compatibleLook(look), "Incompatible outfit");
  // Procedural garments, including 000, must work while the legacy wardrobe is offline.
  const legacy = usesCollection(look) ? null : source;
  return createTrialOutfit(scene, model, legacy, look, bind, undefined, textures);
}

export function disposeFabrics() {
  for (const t of maps.values()) t.dispose();
  maps.clear();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rows = [],
    variants = [];
  for (const [model, gender, name, node] of outfitModels) {
    const catalog = inventory(gender);
    for (const cut of [undefined, ...fittedCuts]) {
      const { scene: bind, animations } = await loadRig(model, cut);
      const clips = new Map();
      function stride(phase) {
        if (!clips.has(phase)) {
          const c = animations.find((c) => c.name === phase);
          assert.ok(c?.tracks.length && c.duration > 0, phase);
          clips.set(
            phase,
            phase === "Jump" || phase === "JumpFall"
              ? trialJump(bind, model, c, 1, "wardrobe")
              : trialStride(bind, model, c, undefined, "wardrobe"),
          );
        }
        return clips.get(phase);
      }
      const checks = cut
        ? catalog.filter(({ code }) => code.startsWith("set-") || new Set(code).size === 1)
        : catalog;
      for (const [idx, { code, look }] of checks.entries()) {
        try {
          const scene = clone(bind),
            body = scene.getObjectByName(node),
            original = body.geometry;
          const shape = createTrialProportions(scene, model),
            mixer = new AnimationMixer(scene);
          const put = (l, textures) => equipOutfit(scene, model, bind, l, textures);
          scene.scale.setScalar(trialScale(model, look));
          const textures = await fabrics(model, look);
          if (code === "000") {
            assert.ok(usesCollection(look), "Neutral outfit must use the sewn pattern");
            assert.deepEqual(textures, {}, "Neutral outfit must not wait for a texture");
          }
          const remove = put(look, textures);
          const mesh = bindCheck(scene, body, look, textures);
          assert.notEqual(body.geometry, original, "Bundled outfit is still visible");
          const triangles = mesh.geometry.index.count / 3;

          const arms = applyOutfitPose(scene, model, "T");
          const positions = sample(mesh);
          for (const { arm, elbow, wrist } of arms)
            for (const b of [elbow, wrist]) assert.ok(Math.abs(world(b).y - world(arm).y) < 0.0001);
          for (const pose of ["Down", "Elbow", "T"]) {
            applyOutfitPose(scene, model, pose);
            const delta = sample(mesh).map((p, i) => p.distanceTo(positions[i]));
            assert.ok(delta.every(Number.isFinite));
            assert.ok(pose === "T" ? Math.max(...delta) < 1e-5 : Math.max(...delta) > 0.05, pose);
          }
          let frames = 0;
          for (const { id: age } of EXPLORER_AGES)
            for (const { id: build } of EXPLORER_BUILDS) {
              const variant = { ...look, age, build };
              scene.scale.setScalar(trialScale(model, variant));
              for (const phase of phases) {
                mixer.stopAllAction();
                const clip = stride(phase);
                mixer.clipAction(clip).play();
                mixer.setTime(clip.duration * 0.37);
                shape.apply(variant, phase, 1 / 60);
                scene.updateMatrixWorld(true);
                assert.ok(sample(mesh).every((v) => Number.isFinite(v.lengthSq())));
                shape.restore();
                frames++;
              }
            }
          scene.updateMatrixWorld(true);
          const joints = body.skeleton.bones.map((b) => b.matrixWorld.clone());
          remove();
          assert.equal(body.geometry, original);
          present(scene, "SharedOutfit", 0);
          // Alternate fabric and baked-colour accessories independently. Also
          // exercise the complete Lensa outfit with each compatible haircut.
          const neck = code === "666" || idx % 2 ? "lensa-necklace" : "awan-scarf";
          const bag = code === "666" || idx % 4 >= 2 ? "lensa-bag" : "awan-bag";
          const extra = playerLook({
            ...look,
            neck,
            bag,
            eyewear: "awan-eyewear",
            back: wing[idx % wing.length],
            aura: trail[idx % trail.length],
          });
          assert.equal(extra.neck, neck);
          assert.equal(extra.bag, bag);
          assert.ok(eligible(extra, cut));
          const maps = await fabrics(model, extra);
          const clear = put(extra, maps);
          const full = bindCheck(scene, body, extra, maps);
          const withTrim = full.geometry.index.count / 3;
          assert.ok(withTrim > triangles);
          const props = createTrialAccessories(scene, model, source, extra, cut);
          const names = ["Socket_back", extra.back, "awan-eyewear"];
          for (const tier of ["LOW", "MEDIUM", "HIGH"]) {
            props.update(1 / 60, tier, true);
            for (const key of names) present(scene, key);
            present(scene, "Socket_neck", 0);
            present(scene, "Socket_bag", 0);
            present(scene, "SharedOutfit");
          }
          scene.updateMatrixWorld(true);
          assert.ok(body.skeleton.bones.every((b, i) => b.matrixWorld.equals(joints[i])));
          props();
          clear();
          mixer.stopAllAction();
          for (const key of [...names, "SharedOutfit"]) present(scene, key, 0);
          assert.equal(body.geometry, original);
          if (!cut)
            rows.push({
              gender: name,
              variants: triplet(look).map((id) => garmentVariant(id, gender)),
              code,
              top: look.top,
              bottom: look.bottom,
              footwear: look.footwear,
              triangles,
              withTrim,
              frames,
              neck,
              bag,
              wing: extra.back,
              aura: extra.aura,
            });
        } catch (e) {
          console.error(name, code, cut);
          throw e;
        }
      }
      variants.push({
        gender: name,
        cut: cut ?? "default",
        tested: checks.length,
      });
      console.log(name, cut ?? "default", checks.length);
    }
  }
  const report = {
    phases,
    products: products.map(({ id, label, slot }) => ({ id, label, slot })),
    textures: maps.size,
    variants,
    rows,
  };
  if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(report, null, 2) + "\n");
  console.log(
    rows.length,
    "looks,",
    maps.size,
    "textures,",
    variants.reduce((a, v) => a + v.tested, 0),
    "rig / outfit checks",
  );
  disposeFabrics();
}
