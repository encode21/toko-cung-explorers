// One continuously playing character per rig. Change the look between cycles
// and twice within each run, without resetting the mixer or the body.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { AnimationMixer, Color } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { createActionBlend } from "../src/game/avatar/action-blend.ts";
import { drawCollection } from "../src/game/avatar/collection-mesh.ts";
import { createTrialProportions, trialScale } from "../src/game/avatar/trial-proportions.ts";
import { trialStride } from "../src/game/avatar/trial-stride.ts";
import { hasTrialOutfit } from "../src/identity/shared-look.ts";
import { outfitArms } from "../tests/fixtures/collections/pose.mjs";
import {
  disposeFabrics,
  equipOutfit,
  fabrics,
  inventory,
  loadRig,
  outfitModels,
  present,
  sample,
  vertex,
  world,
} from "./check-outfit-catalog.mjs";

const framesPerCycle = 32;
const transitionFrames = 8;
const fade = 0.16;
const phases = ["Idle", "Walk", "Run"];
const rows = [];
let swaps = 0;
for (const [model, gender, name, node] of outfitModels) {
  const catalog = inventory(gender);
  const { scene: bind, animations } = await loadRig(model);
  const scene = clone(bind),
    body = scene.getObjectByName(node),
    original = body.geometry;
  const shape = createTrialProportions(scene, model),
    mixer = new AnimationMixer(scene);
  const blend = createActionBlend(),
    arms = outfitArms(scene, model);
  const actions = new Map();
  for (const fit of ["wardrobe", "costume"])
    for (const phase of phases) {
      const clip = trialStride(
        bind,
        model,
        animations.find((c) => c.name === phase),
        undefined,
        fit,
      );
      actions.set(fit + phase, mixer.clipAction(clip));
    }

  let remove;
  async function equip(look) {
    const textures = await fabrics(model, look);
    const matrices = body.skeleton.bones.map((b) => b.matrixWorld.clone());
    if (remove) {
      remove();
      swaps++;
      present(scene, "SharedOutfit", 0);
      assert.equal(body.geometry, original);
    }
    remove = equipOutfit(scene, model, bind, look, textures);
    present(scene, "SharedOutfit");
    const shirt = scene.getObjectByName("SharedOutfit");
    assert.equal(shirt.skeleton, body.skeleton);
    scene.updateMatrixWorld(true);
    assert.ok(
      matrices.every((m, i) => body.skeleton.bones[i].matrixWorld.equals(m)),
      "joints changed on swap",
    );
    return shirt;
  }

  for (const [idx, { code, look }] of catalog.entries()) {
    const outfit = { ...look, age: "adult", build: "regular" };
    scene.scale.setScalar(trialScale(model, outfit));
    scene.updateMatrixWorld(true);
    let shirt = await equip(outfit);
    const fit = hasTrialOutfit(outfit) ? "wardrobe" : "costume";
    // Only sewn patterns expose paired UV borders. Reuse the generator's
    // offsets so a topology change cannot leave stale vertex numbers here.
    const seams = [];
    drawCollection(
      outfit,
      gender === "female",
      new Color(outfit.colors.skin),
      () => {},
      [],
      [],
      [],
      seams,
    );
    const row = { avatar: name, code, seams: seams.length / 2, frames: 0, gap: 0, reload: 0 };
    for (const phase of phases) {
      const key = [name, code, phase].join(" ");
      const action = actions.get(fit + phase);
      const lowest = [Infinity, Infinity],
        highest = [-Infinity, -Infinity];
      blend.to(action, fade, 0, true, true);
      for (let i = -transitionFrames; i < framesPerCycle; i++) {
        const dt = i < 0 ? fade / transitionFrames : action.getClip().duration / framesPerCycle;
        shape.restore();
        blend.update(dt);
        mixer.update(dt);
        shape.apply(outfit, phase, dt);
        scene.updateMatrixWorld(true);
        if (i === 13 && phase === "Run") {
          const prev = sample(shirt);
          const alt = catalog[(idx + Math.ceil(catalog.length / 2)) % catalog.length];
          await equip(alt.look);
          shirt = await equip(outfit);
          row.reload = Math.max(...sample(shirt).map((p, n) => p.distanceTo(prev[n])));
          assert.ok(row.reload < 1e-5, key + " swap drift " + row.reload);
        }
        for (let j = 0; j < seams.length; j += 2) {
          const gap = vertex(shirt, seams[j]).distanceTo(vertex(shirt, seams[j + 1]));
          row.gap = Math.max(row.gap, gap);
        }
        assert.ok(row.gap < 1e-5, key + " seam " + row.gap);
        assert.ok(
          sample(shirt).every((v) => Number.isFinite(v.lengthSq()) && v.lengthSq() < 16),
          key,
        );
        if (i >= 0)
          arms.forEach(({ wrist, arm }, k) => {
            const z = world(wrist).z - world(arm).z;
            lowest[k] = Math.min(lowest[k], z);
            highest[k] = Math.max(highest[k], z);
          });
        row.frames++;
      }
      row[phase] = lowest.map((v, i) => highest[i] - v);
      if (phase !== "Idle")
        assert.ok(
          row[phase].every((d) => d > 0.03),
          key + " arm excursion " + row[phase],
        );
    }
    rows.push(row);
  }
  remove();
  assert.equal(body.geometry, original);
  present(scene, "SharedOutfit", 0);
  shape.restore();
  blend.clear();
  mixer.stopAllAction();
}
const result = {
  looks: rows.length,
  framesPerCycle,
  transitionFrames,
  swaps,
  frames: rows.reduce((s, r) => s + r.frames, 0),
  sewn: rows.filter((r) => r.seams).length,
  pairFrames: rows.reduce((s, r) => s + r.frames * r.seams, 0),
  maxGap: Math.max(...rows.map((r) => r.gap)),
  maxSwap: Math.max(...rows.map((r) => r.reload)),
  minWalk: Math.min(...rows.flatMap((r) => r.Walk)),
  minRun: Math.min(...rows.flatMap((r) => r.Run)),
};
console.log(result);
if (process.argv[2])
  await writeFile(process.argv[2], JSON.stringify({ result, rows }, null, 2) + "\n");
disposeFabrics();
