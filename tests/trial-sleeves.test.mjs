import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { AnimationMixer, MeshBasicMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { createTrialOutfit } from "../src/game/avatar/trial-outfit.ts";
import { createTrialProportions, trialScale } from "../src/game/avatar/trial-proportions.ts";
import { trialStride } from "../src/game/avatar/trial-stride.ts";
import { createActionBlend } from "../src/game/avatar/action-blend.ts";
import { availableStyles, modelGender } from "./fixtures/collections/queue.mjs";
import { applyOutfitPose } from "./fixtures/collections/pose.mjs";

async function asset(file) {
  const bytes = await readFile(new URL("../public" + file, import.meta.url));
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register(() => ({ name: "SkipImages", loadMaterial: async () => new MeshBasicMaterial() }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
}
function checkSkin(mesh) {
  const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
  for (const attr of [skinIndex, skinWeight]) {
    assert.equal(attr.count, position.count);
    assert.equal(attr.itemSize, 4);
  }
  for (let i = 0; i < position.count; i++) {
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      const j = skinIndex.getComponent(i, k),
        w = skinWeight.getComponent(i, k);
      assert.ok(mesh.skeleton.bones[j]?.isBone && w >= 0 && w <= 1);
      sum += w;
    }
    assert.ok(Math.abs(sum - 1) < 1e-5);
  }
}

const world = (bone) => bone.getWorldPosition(new Vector3());
const vertex = (mesh, i) => mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld);

// Imported and legacy pieces have authored gathers and bracelets. Keep
// their ease separate from the five printed patterns. Metres, adult T-pose.
const authored = {
  senja: [0.065, 0.095],
  awan: [0.045, 0.063],
  lensa: [0.045, 0.075],
  gloomy: [0.065, 0.082],
  forest: [0.086, 0.11],
  oasis: [0.072, 0.094],
};

// Front/back orthographic upper silhouette, 2 mm steps. Interpolate along
// triangle edges so a denser mesh doesn't imply a smoother result.
function sleeveOutline(mesh, top, shoulder, side, upper, lower, long, rolled) {
  const points = [],
    index = mesh.geometry.index.array;
  for (const i of top) {
    const p = vertex(mesh, i);
    p.sub(shoulder).multiplyScalar(1000);
    p.x *= side;
    points[i] = p;
  }
  const upperMM = upper * 1000,
    lowerMM = lower * 1000;
  // The turned band starts below the elbow. Measure the straight sleeve
  // right to that joint and check the folded opening separately.
  const end = rolled ? upperMM : long ? upperMM + 0.68 * lowerMM : 0.725 * upperMM;
  // Keep the no-gap scan through the entire roll, excluding only the last
  // millimetre of its sloping lip. The roll itself is not a fabric wrinkle.
  const scanEnd = rolled ? Math.max(...top.map((i) => points[i].x)) - 1 : end;
  const start = -23,
    height = Array(Math.ceil((scanEnd - start) / 2)).fill(-Infinity);
  for (let k = 0; k < index.length; k++) {
    let a = points[index[k]],
      b = points[index[k % 3 === 2 ? k - 2 : k + 1]];
    if (!a || !b || a.x === b.x) continue;
    if (a.x > b.x) [a, b] = [b, a];
    for (let i = Math.max(0, Math.ceil((a.x - start) / 2)); i < height.length; i++) {
      const x = start + i * 2;
      if (x > b.x) break;
      height[i] = Math.max(height[i], a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y));
    }
  }
  assert.ok(height.every(Number.isFinite), "gap in sleeve outline");
  const band = (lo, hi) => height.filter((_, i) => start + 2 * i >= lo && start + 2 * i <= hi);
  const rise = Math.max(...band(40, 0.7 * upperMM)) - Math.min(...band(start, 20));
  // Total vertical travel beyond natural taper. Stop before a ribbed cuff.
  const sleeve = band(0.5 * upperMM, end);
  let wave = -Math.abs(sleeve.at(-1) - sleeve[0]);
  for (let i = 1; i < sleeve.length; i++) wave += Math.abs(sleeve[i] - sleeve[i - 1]);
  return { rise, wave };
}

// Select the same cloth samples throughout the motion. A fresh spatial
// slice every frame would miss a twisting sleeve or a sliding cuff.
function sections(mesh, arms, style) {
  const { garmentSlot, fabricUV, outfitSkin } = mesh.geometry.attributes;
  const ids = Array.from({ length: outfitSkin.count }, (_, i) => i);
  // Old GLB sets have no print slot attribute. Restrict those points
  // below to the collar or to the volume around the raised arm.
  const top = ids.filter((i) => !outfitSkin.getX(i) && (!garmentSlot || garmentSlot.getX(i) === 1));
  const skin = ids.filter((i) => outfitSkin.getX(i));
  const samples = [];
  const rolled = style === "arsa";
  const long = rolled || ["midnight-comet", "mampang-65", "lensa"].includes(style);
  const level = world(arms[0].arm).y;
  const collar = top.filter((i) => {
    const p = vertex(mesh, i);
    return Math.abs(p.x) < 0.05 && p.y > level + 0.01;
  });
  const neck = mesh.skeleton.bones.find((b) => /^(mixamorig)?Neck_0/.test(b.name));
  function track(indices, bone, label) {
    assert.ok(indices.length > 8, label);
    const inverse = bone.matrixWorld.clone().invert();
    for (const i of indices)
      samples.push({ i, bone, label, local: vertex(mesh, i).applyMatrix4(inverse) });
  }
  track(collar, neck, "collar");
  for (const { arm, elbow, wrist, side, middle, pinky, index } of arms) {
    const a = world(arm),
      b = world(elbow),
      c = world(wrist);
    const palm = world(index).sub(world(pinky)).cross(world(middle).sub(c)).normalize();
    assert.ok(side * palm.y > 0.999, "palm faces down");
    for (const p of [a, b, c]) assert.ok(Math.abs(p.y - level) < 0.001, "level arms");
    const upper = (b.x - a.x) * side,
      lower = (c.x - b.x) * side;
    assert.ok(upper > 0 && lower > 0);
    const local = (i) => {
      const p = vertex(mesh, i).sub(a);
      return { i, x: side * p.x, r: Math.hypot(p.y, p.z), angle: Math.atan2(p.y, p.z) };
    };
    if (!authored[style] || style === "lensa") {
      const { rise, wave } = sleeveOutline(mesh, top, a, side, upper, lower, long, rolled);
      assert.ok(Math.abs(rise) < 6, style + " shoulder to upper arm (mm) " + rise);
      assert.ok(wave < 4, style + " extra sleeve undulation (mm) " + wave);
    }
    if (authored[style]) {
      const sleeve = top.map(local).filter((p) => p.x > upper * 0.3 && p.r < 0.15);
      const max = Math.max(...sleeve.map((p) => p.r));
      const [lo, hi] = authored[style];
      assert.ok(max > lo && max < hi, style + " drape " + max);
      if (style === "gloomy") {
        const end = Math.max(...sleeve.map((p) => p.x)) - upper - lower;
        assert.ok(end < 0 && end > -0.03, "striped cuff stops before thumb");
      }
      // Sample the drape on the upper arm and the gathered panel on
      // the forearm. The bracelets of the short styles move separately.
      const sample = (start, end, bone) =>
        track(
          sleeve.filter((p) => p.x > start && p.x < end).map((p) => p.i),
          bone,
          style,
        );
      sample(upper * 0.54, upper * 0.71, arm);
      if (["gloomy", "senja", "lensa"].includes(style))
        sample(upper + lower * 0.34, upper + lower * 0.64, elbow);
      continue;
    }
    // The formal shirt uses baked vertex colours. Printed styles use
    // channel 1 to exclude their turned lining and separate watch.
    const shell = top
      .filter((i) => rolled || fabricUV.getZ(i) === 1)
      .map(local)
      .filter(({ x }) => x > 0 && (long || x < upper * 1.2));
    // Compare the opening in eight angular sectors around the limb.
    const end = Array(8).fill(-Infinity);
    const sector = (angle) => Math.round(((angle + Math.PI) * 4) / Math.PI) % 8;
    for (const { angle, x } of shell) {
      const k = sector(angle);
      end[k] = Math.max(end[k], x);
    }
    const hem = Math.min(...end);
    const minLength = rolled ? upper + 0.22 * lower : long ? upper + 0.82 * lower : upper * 0.68;
    assert.ok(hem > minLength && Math.max(...end) - hem < 0.006, "square cuff");
    const overlap = skin.map(local).filter(({ x, r }) => x > 0 && x < hem && r < 0.1);
    assert.ok(overlap.length > 5, "skin reaches the cuff");
    if (rolled) {
      assert.ok(hem < upper + 0.34 * lower, "roll ends on the upper forearm");
      const underRoll = overlap.filter((p) => p.x > upper);
      assert.equal(
        new Set(underRoll.map((p) => sector(p.angle))).size,
        8,
        "complete forearm under roll",
      );
    }
    // Metres at the regular adult scale. Leave room for the wider knits
    // but catch the old 88–101 mm bulge half way down the upper arm.
    for (const [label, bone, x, lo, hi] of [
      ["upper", arm, upper * 0.5, long ? 0.053 : 0.047, long ? 0.083 : 0.076],
      rolled
        ? ["cuff", elbow, hem, 0.048, 0.08]
        : long
          ? ["cuff", elbow, upper + lower * 0.8, 0.036, 0.062]
          : ["cuff", arm, upper * 0.65, 0.048, 0.077],
    ]) {
      const ring = shell.filter((p) => Math.abs(p.x - x) < 0.01);
      // Arsa also has an inward-facing lining among these unprinted points.
      // Measure the exposed lip and roll, then track all layers of the fold.
      const radii =
        rolled && label === "cuff"
          ? end.flatMap((limit, i) => {
              const cut = ring.filter((p) => sector(p.angle) === i);
              return [
                Math.min(...cut.filter((p) => p.x === limit).map((p) => p.r)),
                Math.max(...cut.map((p) => p.r)),
              ];
            })
          : ring.map((p) => p.r);
      const min = Math.min(...radii),
        max = Math.max(...radii);
      assert.ok(min > lo && max < hi && max - min < 0.016, label + " radii " + min + " – " + max);
      if (label === "cuff")
        assert.ok(
          overlap.every((p) => p.r < min),
          "skin inside sleeve",
        );
      track(
        ring.map((p) => p.i),
        bone,
        label,
      );
    }
  }
  return (phase) => {
    for (const { i, bone, label, local } of samples) {
      const expected = local.clone().applyMatrix4(bone.matrixWorld);
      const delta = vertex(mesh, i).distanceTo(expected);
      // The neckline partly follows the chest during a stride. Isolated arm
      // poses may not pull it at all. At T the original points must recover.
      const fixed =
        phase === "T" || (label === "collar" && (phase === "Down" || phase === "Elbow"));
      const tolerance = fixed ? 1e-6 : label === "collar" ? 0.03 : 0.01;
      if (!(delta < tolerance)) assert.fail(phase + " " + label + " drift " + delta);
    }
  };
}

const { scene: source } = await asset("/assets/characters/chibi-v4.glb");
for (const model of ["aether", "oguri"]) {
  const outfits = availableStyles(modelGender(model));
  const node = model === "oguri" ? "Object_710" : "Object_7";
  const { scene: bind, animations, parser } = await asset(sharedAssetUrl(model));
  const clipFor = (phase) =>
    trialStride(
      bind,
      model,
      animations.find((c) => c.name === phase),
      undefined,
      "wardrobe",
    );
  test(model + " – GLB joints and inverse bind matrices match the imported palette", async () => {
    const mesh = bind.getObjectByName(node);
    const { nodes } = parser.associations.get(mesh);
    const skin = parser.json.skins[parser.json.nodes[nodes].skin];
    const matrices = await parser.getDependency("accessor", skin.inverseBindMatrices);
    const { bones, boneInverses } = mesh.skeleton;
    assert.equal(boneInverses.length, bones.length);
    assert.equal(matrices.itemSize, 16);
    assert.equal(matrices.count, bones.length);
    assert.deepEqual(
      bones.map((b) => parser.associations.get(b).nodes),
      skin.joints,
    );
    for (const [i, m] of boneInverses.entries())
      assert.ok(
        m.elements.every(
          (value, j) => Number.isFinite(value) && value === matrices.array[i * 16 + j],
        ),
      );
    checkSkin(mesh);
  });
  for (const style of outfits.keys())
    test(model + " – " + style + " sleeves follow joints through posing and movement", () => {
      const scene = clone(bind),
        look = outfits.get(style);
      scene.scale.setScalar(trialScale(model));
      const shape = createTrialProportions(scene, model);
      const remove = createTrialOutfit(scene, model, source, look, bind);
      const mesh = scene.getObjectByName("SharedOutfit");
      assert.equal(mesh.skeleton, scene.getObjectByName(node).skeleton);
      checkSkin(mesh);
      const arms = applyOutfitPose(scene, model, "T");
      const check = sections(mesh, arms, style);
      for (const pose of ["Down", "T", "Elbow", "T"]) {
        applyOutfitPose(scene, model, pose);
        for (const { arm, elbow, wrist } of arms) {
          const a = world(arm),
            b = world(elbow),
            c = world(wrist);
          if (pose === "Elbow")
            assert.ok(Math.abs(a.sub(b).angleTo(c.sub(b)) - Math.PI / 2) < 0.001);
          if (pose === "Down") assert.ok(c.y < a.y - 0.3);
        }
        check(pose);
      }
      const mixer = new AnimationMixer(scene),
        blend = createActionBlend();
      for (const phase of ["Idle", "Walk", "Run", "Idle"]) {
        const clip = clipFor(phase);
        const fade = 0.15;
        blend.to(mixer.clipAction(clip), fade);
        // Run a full cycle after the crossfade finishes, including both arm extrema.
        const swing = arms.map(() => []);
        const steps = 32,
          dt = clip.duration / steps,
          transition = Math.ceil(fade / dt);
        for (let i = 0; i < steps + transition; i++) {
          shape.restore();
          blend.update(dt);
          mixer.update(dt);
          shape.apply(look, phase, dt);
          scene.updateMatrixWorld(true);
          check(phase);
          if (i >= transition)
            arms.forEach(({ arm, wrist }, side) => swing[side].push(world(wrist).z - world(arm).z));
        }
        if (phase !== "Idle")
          for (const z of swing) {
            assert.ok(Math.max(...z) - Math.min(...z) > 0.1, phase + " arm swing");
          }
      }
      shape.restore();
      remove();
    });
  test(model + " – shirt to jacket and back preserves the current idle and walk poses", () => {
    const scene = clone(bind),
      mixer = new AnimationMixer(scene);
    scene.scale.setScalar(trialScale(model));
    for (const phase of ["Idle", "Walk"]) {
      const clip = clipFor(phase);
      mixer.clipAction(clip).play();
      mixer.setTime(clip.duration * 0.37);
      scene.updateMatrixWorld(true);
      const rig = scene.getObjectByName(node).skeleton;
      const pose = rig.bones.map((b) => b.matrixWorld.clone());
      function wear(style) {
        const remove = createTrialOutfit(scene, model, source, outfits.get(style), bind);
        scene.updateMatrixWorld(true);
        const mesh = scene.getObjectByName("SharedOutfit");
        assert.equal(mesh.skeleton, rig);
        assert.ok(rig.bones.every((b, i) => pose[i].equals(b.matrixWorld)));
        const { garmentSlot } = mesh.geometry.attributes;
        const surface = [];
        for (let i = 0; i < garmentSlot.count; i++)
          if (garmentSlot.getX(i) === 1) surface.push(vertex(mesh, i));
        remove();
        assert.equal(scene.getObjectByName("SharedOutfit"), undefined);
        return surface;
      }
      const shirt = wear("basic-casual");
      assert.notDeepEqual(wear("mampang-65"), shirt);
      assert.deepEqual(wear("basic-casual"), shirt);
      mixer.stopAllAction();
    }
  });
}
