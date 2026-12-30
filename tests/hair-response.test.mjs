import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createExplorerRig, EXPLORER_URL } from "../src/game/avatar/explorer-rig.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { hairTier, hasFittedMotion } from "../src/game/avatar/hair-motion.ts";
import { SALON_STYLES, HAIR_STYLES } from "../src/identity/avatar.ts";
import { wardrobeIdle } from "../src/game/avatar/wardrobe-idle.ts";

const bytes = await readFile(new URL("../public" + EXPLORER_URL, import.meta.url));
const source = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), "");
const fitted = [...SALON_STYLES, ...HAIR_STYLES].map(({ id }) => id);
const rigid = new Set([
  "buzz",
  "hijab",
  "salon-ivy",
  "salon-smart",
  "salon-peak",
  "salon-baby",
  "salon-bowl",
  "salon-recede",
  "salon-flat",
  "salon-silver",
]);

test("fitted hair follows local turns at 30 and 60 fps, ignoring camera orbit and body yaw", (t) => {
  for (const hair of fitted) assert(hasFittedMotion(hair), hair);
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  const head = rig.scene.getObjectByName("Head");
  function simulate(hair, fps) {
    rig.apply({ ...DEFAULT_EXPLORER, headwear: "none" }, false, { hair });
    const locks = head.getObjectByName("HairLocks_" + (hair === "cap" ? "short" : hair));
    const weights = locks?.morphTargetInfluences ?? [];
    if (["ponytail", "twintails", "waves", "braids", "hime", "sidetail"].includes(hair)) {
      assert.deepEqual(locks.morphTargetDictionary, {
        sway: 0,
        trail: 1,
        tip: 2,
        ...(["twintails", "braids"].includes(hair) ? { rightLag: 3 } : {}),
      });
      const original = source.scene.getObjectByName(locks.name);
      assert.equal(original.geometry.morphAttributes.position.length, 2);
      const sway = original.geometry.morphAttributes.position[0];
      const [body, , tip] = locks.geometry.morphAttributes.position;
      for (let i = 0; i < sway.count; i++) {
        assert(Math.abs(body.getX(i) + tip.getX(i) - sway.getX(i)) < 1e-6, hair);
      }
    }
    const step = (speed = 0) => rig.updateHair(1 / fps, speed, "HIGH");
    const quiet = () =>
      assert(
        weights.every((x) => x === 0),
        hair + " " + weights,
      );
    head.rotation.y = 0;
    for (let i = 0; i < fps; i++) {
      rig.scene.rotation.y += 0.04;
      head.parent.rotation.y -= 0.02;
      step();
      quiet();
    }
    let peak = 0,
      tip = 0;
    for (let i = 1; i <= fps * 0.5; i++) {
      head.rotation.y = Math.min(0.6, (3 * i) / fps);
      step();
      peak = Math.max(peak, Math.abs(weights[0] ?? 0));
      tip = Math.max(tip, Math.abs(weights[2] ?? 0));
      if (weights.length > 2 && i === fps / 10) {
        assert(Math.abs(weights[0]) > Math.abs(weights[2]) && Math.abs(weights[2]) > 0, hair);
      }
    }
    if (rigid.has(hair)) assert.equal(peak, 0);
    else assert(peak > 0.05, hair);
    if (weights.length > 2) assert(tip > 0.05, hair);
    for (let i = 0; i < 2 * fps; i++) step();
    quiet();
    for (let i = 0; i < fps / 3; i++) step(7.4);
    if (!rigid.has(hair)) assert(weights[1] > 0, hair);
    for (let i = 0; i < 2 * fps; i++) step();
    quiet();
    step(7.4);
    rig.scene.position.x += 30;
    step();
    quiet();
    rig.scene.position.y += 0.1;
    step();
    if (!rigid.has(hair)) assert(weights[1] < 0, hair);
    for (let i = 0; i < 5; i++) {
      rig.scene.position.y -= 0.08;
      step();
    }
    if (!rigid.has(hair)) assert(weights[1] > 0, hair);
    head.rotation.y = -0.7;
    rig.updateHair(1, 0, "HIGH");
    quiet();
    rig.updateHair(1 / fps, 0, "LOW");
    if (hair.startsWith("salon-")) assert(!locks.geometry.morphAttributes.position);
    else quiet();
    step();
    assert(locks?.morphTargetInfluences?.every((x) => x === 0) ?? true);
    return peak;
  }
  for (const hair of fitted) assert(Math.abs(simulate(hair, 30) - simulate(hair, 60)) < 0.03, hair);
});

test("Onyx beads follow each braid as a unit on turns", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  for (const headwear of ["none", "explorer-cap"]) {
    rig.apply({ ...DEFAULT_EXPLORER, headwear }, false, { hair: "salon-onyx" });
    const name = headwear === "none" ? "HairLocks_salon-onyx" : "HairHat_salon-onyx";
    const mesh = rig.scene.getObjectByName(name);
    for (const tier of ["HIGH", "MEDIUM"]) {
      rig.updateHair(1 / 30, 0, tier);
      const { hairAxis, uv } = mesh.geometry.attributes;
      const [sway, trail, tip] = mesh.geometry.morphAttributes.position;
      const rings = new Map();
      for (let i = 0; i < uv.count; i++) {
        // Exclude the fixed trim on the head above the braids.
        if (hairAxis.getW(i) !== 0 || mesh.geometry.attributes.position.getY(i) >= 0) continue;
        const at = uv.getY(i);
        const delta = [sway.getX(i), trail.getY(i), trail.getZ(i), tip.getX(i)];
        if (!rings.has(at)) rings.set(at, delta);
        else assert.deepEqual(delta, rings.get(at));
      }
      assert.deepEqual([...rings.keys()].sort(), [5 / 8, 7 / 8]);
      for (const delta of rings.values()) assert(delta[0] + delta[3] > 0 && delta[1] > 0);
    }
  }
});

test("wardrobe idle uses one track per property and keeps the original planted feet", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  const sourceClip = rig.actions.get("Idle").getClip();
  const saved = sourceClip.clone();
  const clip = wardrobeIdle(sourceClip, rig.scene);
  assert(clip.validate());
  assert.equal(new Set(clip.tracks.map((x) => x.name)).size, clip.tracks.length);
  assert.deepEqual(sourceClip.tracks, saved.tracks);
  const track = (name) => clip.tracks.find((x) => x.name === name);
  for (const original of sourceClip.tracks) {
    if (!/Body|Leg|Knee|Foot/.test(original.name)) continue;
    const copy = track(original.name);
    assert.deepEqual(
      copy.values.slice(0, original.values.length - original.getValueSize()),
      original.values.slice(0, -original.getValueSize()),
    );
  }
  const starts = [...track("Eyelids.scale").times].filter((_, i) => i % 4 === 1).slice(0, 4);
  assert.equal(
    new Set(starts.map((x, i) => (i ? (x - starts[i - 1]).toFixed(2) : "start"))).size,
    4,
  );
  const iris = rig.scene.getObjectByName("Iris_1");
  const head = rig.scene.getObjectByName("Head");
  const neutral = iris.position.clone();
  rig.mixer.clipAction(clip).play();
  rig.mixer.setTime(1.04);
  assert(iris.position.x - neutral.x > 0.003);
  const before = head.rotation.y;
  rig.mixer.setTime(1.4);
  assert(head.rotation.y - before > 0.1);
  rig.mixer.setTime(clip.duration);
  assert(iris.position.distanceTo(neutral) < 1e-5);
});

test("a switch between tied, rigid and standard cuts restores the right finish and movement", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  function wear(hair, headwear = "none") {
    rig.apply({ ...DEFAULT_EXPLORER, headwear }, false, { hair });
    const mesh = rig.scene.getObjectByName(
      (headwear === "none" ? "HairLocks_" : "HairHat_") + hair,
    );
    assert(mesh.visible);
    assert(mesh.morphTargetInfluences?.every((x) => x === 0) ?? true);
    return mesh;
  }
  const original = wear("salon-oasis").material.customProgramCacheKey();
  for (const movement of ["Walk", "Run"]) {
    rig.mixer.stopAllAction();
    rig.actions.get(movement).reset().play();
    for (const { id: hair } of SALON_STYLES) {
      const mesh = wear(hair);
      const program = mesh.material.customProgramCacheKey();
      assert.equal(program, original);
      for (let i = 0; i < 36; i++) {
        rig.mixer.update(1 / 30);
        rig.updateProportions(movement);
        rig.updateHair(1 / 30, movement === "Walk" ? 4.2 : 7.4, "HIGH");
        assert(
          mesh.morphTargetInfluences?.every((x) => Number.isFinite(x) && Math.abs(x) <= 1) ?? true,
        );
      }
      const geometry = mesh.geometry;
      const count = mesh.morphTargetInfluences?.length ?? 0;
      if (rigid.has(hair)) assert.equal(count, 0, hair);
      if (hair === "salon-oasis") assert.equal(count, 4, hair);
      if (["salon-berry", "salon-waterfall", "salon-lilac"].includes(hair))
        assert.equal(count, 3, hair);
      if (["salon-center", "salon-clip", "salon-afro", "salon-crest"].includes(hair))
        assert.equal(count, 2, hair);
      wear(hair, "explorer-cap");
      assert.equal(wear(hair).geometry, geometry);
      assert.equal(wear("salon-oasis").material.customProgramCacheKey(), original);
    }
  }
});

test("projected hair detail resists a moving camera at both transitions", () => {
  const budget = { tier: "HIGH", fps: 60, sharp: true };
  const samples = [204, 180, 179, 181, 195, 201, 92, 70, 69, 73, 77, 78, 180, 200, 201];
  let previous;
  const trail = samples.map((px) => {
    previous = hairTier("HIGH", budget, false, true, 4, px, previous);
    return previous;
  });
  assert.deepEqual(trail, [
    "HIGH",
    "HIGH",
    "MEDIUM",
    "MEDIUM",
    "MEDIUM",
    "HIGH",
    "MEDIUM",
    "MEDIUM",
    "LOW",
    "LOW",
    "LOW",
    "MEDIUM",
    "MEDIUM",
    "MEDIUM",
    "HIGH",
  ]);
  assert.equal(hairTier("LOW", budget, false, true, 4, 260, "HIGH"), "LOW");
  assert.equal(hairTier("MEDIUM", budget, false, true, 4, 260, "HIGH"), "MEDIUM");
  assert.equal(hairTier("AUTO", { ...budget, fps: 22 }, true, true, 4, 260, "HIGH"), "LOW");
});
