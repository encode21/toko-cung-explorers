import test from "node:test";
import assert from "node:assert/strict";
import { createActionBlend } from "../src/game/avatar/action-blend.ts";
import { createTurnLean } from "../src/game/avatar/turn-lean.ts";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import * as explorerRig from "../src/game/avatar/explorer-rig.ts";
import { mealClip } from "../src/game/avatar/meal.ts";
import { mascotClip } from "../src/game/avatar/mascot-details.ts";
import { updateDrinkCup } from "../src/game/avatar/drink-cup.ts";
import { withSeatedDrink } from "../src/game/avatar/social-clips.ts";
import { hairTier, hasFittedMotion } from "../src/game/avatar/hair-motion.ts";
import { wardrobeIdle } from "../src/game/avatar/wardrobe-idle.ts";
import { explorerClips } from "../src/game/avatar/explorer-clips.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import {
  isJumpAnimation,
  jumpBlendSeconds,
  jumpWithCarryPose,
} from "../src/game/avatar/jump-clips.ts";

const bytes = await readFile(new URL("../public" + explorerRig.EXPLORER_URL, import.meta.url));
const asset = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
const source = await readFile(
  new URL("../src/game/avatar/ExplorerAvatar.tsx", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
  },
}).outputText;

// Run the actual component's effects and animation frame against the real GLB
// and Three mixer; control only React lifecycle and unrelated world services.
function harness(remoteGroup, props = {}) {
  const effects = [],
    layoutEffects = [],
    frames = [];
  const animation = { current: undefined },
    speed = { current: 0 };
  let rig,
    cleanups = [];
  const pose = () => ({ restore() {}, apply() {} });
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react: {
      useRef: (current) => ({ current }),
      useMemo: (factory) => factory(),
      useEffect: (effect) => effects.push(effect),
      useLayoutEffect: (effect) => layoutEffects.push(effect),
    },
    three: T,
    "@react-three/drei": { useGLTF: () => asset },
    "@react-three/fiber": { useFrame: (frame) => frames.push(frame) },
    "../engine/AdaptiveQuality": {
      useRenderBudget: { getState: () => ({ tier: "HIGH", fps: 60, sharp: true }) },
    },
    "../engine/quality": { LOW_QUALITY: false },
    "@/state/game-settings": { useGameSettings: { getState: () => ({ graphics: "AUTO" }) } },
    "./hair-motion": { hairTier, hasFittedMotion },
    "./wardrobe-idle": { wardrobeIdle },
    "./meal": { mealClip },
    "./mascot-details": { mascotClip },
    "./SoftShadow": { SoftShadow: "SoftShadow" },
    "./drink-cup": { updateDrinkCup },
    "./social-clips": { withSeatedDrink },
    "./explorer-clips": { explorerClips },
    "./explorer-rig": {
      ...explorerRig,
      createExplorerRig: (...args) => (rig = explorerRig.createExplorerRig(...args)),
    },
    "@/identity/explorer": { DEFAULT_EXPLORER },
    "@/game/mountain/outfit-meshes": { attachMountainOutfit: () => undefined },
    "@/game/garasi/rider-gear": {
      useRiderGear: () => null,
      attachRiderGear: () => undefined,
    },
    "./lounge-clip": { loungeClip: () => null },
    "../seribu/sunbeds": { onLounger: () => false },
    "../arena/KalderaBlade": { KalderaBlade: () => null },
    "./ride-pose": { createRidePose: pose },
    "./body-pose": { createBodyPose: () => null },
    "./jump-feel": { createJumpFeel: () => () => undefined },
    "../vehicles/runtime": {
      riderSeat: () => undefined,
      carBoardingPose: () => undefined,
      riderAction: () => undefined,
    },
    "./ride-clips": { isRideAnimation: () => false },
    "./flight-clips": { isFlightAnimation: () => false },
    "./swim-clips": { isSwimAnimation: () => false },
    "@/game/photo/selfie-pose": { createSelfiePose: pose },
    "@/game/photo/photo-store": { usePhoto: { getState: () => ({}) } },
    "@/state/hud-store": { useHud: { getState: () => ({}) } },
    "./grounding": { avatarSurfaceY: () => 0 },
    "../club/store": { clubNow: () => 0, danceFor: () => null },
    "./action-blend": { createActionBlend },
    "./turn-lean": { createTurnLean },
    "./jump-clips": { isJumpAnimation, jumpBlendSeconds, jumpWithCarryPose },
  };
  const exports = {};
  new Function("require", "exports", compiled)((name) => {
    if (name.endsWith("jsx-runtime")) return { jsx, jsxs: jsx, Fragment: "fragment" };
    assert.ok(modules[name], `Unmocked module: ${name}`);
    return modules[name];
  }, exports);
  const camera = new T.PerspectiveCamera();
  const view = exports.ExplorerAvatar({ animation, speed, remoteGroup, ...props });
  return {
    rig,
    root: view.props.ref,
    animation,
    speed,
    mount: () => {
      cleanups = [...layoutEffects, ...effects].map((effect) => effect());
    },
    /** What React guarantees before the first frame is drawn. */
    layout: () => layoutEffects.forEach((effect) => effect()),
    cleanup: () => {
      for (const cleanup of cleanups) cleanup?.();
    },
    tick: () => {
      for (const frame of frames) frame({ camera }, 1 / 60);
    },
  };
}

test("an invisible remote rig pauses until it is back in view", () => {
  const remote = { current: new T.Group() };
  const h = harness(remote);
  h.mount();
  h.tick();
  const at = h.rig.mixer.time;
  assert.ok(at > 0);
  remote.current.visible = false;
  h.tick();
  assert.equal(h.rig.mixer.time, at);
  remote.current.visible = true;
  h.tick();
  assert.ok(h.rig.mixer.time > at);
  h.cleanup();
});

for (const initialFrames of [0, 12]) {
  test(`ExplorerAvatar survives effect cleanup/replay after ${initialFrames} frames`, () => {
    const h = harness();
    h.mount();
    for (let i = 0; i < initialFrames; i++) h.tick();

    for (let replay = 0; replay < 3; replay++) {
      h.cleanup();
      assert.equal(h.rig.mixer.stats.actions.total, 0, "cleanup releases cached actions");
      assert.equal(h.rig.mixer.stats.bindings.total, 0, "cleanup releases property bindings");
      h.mount();
      for (const name of [
        undefined,
        "Walk",
        "Drink",
        "EatSatay",
        "SitEatBakso",
        "Laugh",
        "Jump",
        "Idle",
      ]) {
        h.animation.current = name;
        h.speed.current = name === "Walk" ? 1.4 : 0;
        for (let frame = 0; frame < 30; frame++) h.tick();
        h.rig.scene.updateMatrixWorld(true);
        h.rig.scene.traverse((node) => {
          assert.ok(node.matrixWorld.elements.every(Number.isFinite), `${name}: finite transforms`);
        });
      }
      assert.ok(h.rig.mixer.stats.actions.inUse > 0, "avatar continues animating after replay");
    }

    h.cleanup();
    assert.equal(h.rig.mixer.stats.actions.total, 0);
    assert.equal(h.rig.mixer.stats.bindings.total, 0);
  });
}

test("an equipped wing pair follows the live vehicle animation through a remount", () => {
  const h = harness();
  for (let replay = 0; replay < 2; replay++) {
    h.mount();
    h.rig.apply({ ...DEFAULT_EXPLORER, back: "turbo" });
    const wings = h.rig.scene.getObjectByName("Socket_back").getObjectByName("turbo");
    for (const name of ["RideBoard", "RideDrive", "RidePassenger", "Idle"]) {
      h.animation.current = name;
      h.tick();
      assert.equal(wings.visible, name === "Idle", name);
    }
    h.cleanup();
  }
});

test("only the equipped back item is visible on the first drawn frame", () => {
  const h = harness();
  const items = h.rig.scene.getObjectByName("Socket_back").children;
  assert.ok(items.filter((item) => item.visible).length > 1, "the GLB ships every item visible");
  h.layout();
  assert.deepEqual(
    items.filter((item) => item.visible).map((item) => item.name),
    items.map((item) => item.name).filter((name) => name === DEFAULT_EXPLORER.back),
  );
});

test("only the wardrobe adds a relaxed pose, and reduced motion freezes its idle", (t) => {
  const previous = globalThis.matchMedia;
  const preference = { matches: false };
  globalThis.matchMedia = () => preference;
  t.after(() => {
    if (previous) globalThis.matchMedia = previous;
    else delete globalThis.matchMedia;
  });
  const avatar = { hair: "short", explorer: DEFAULT_EXPLORER };
  const profile = harness(undefined, { avatar, previewTrail: true });
  const wardrobe = harness(undefined, { avatar, previewTrail: true, wardrobePreview: true });
  for (const h of [profile, wardrobe]) {
    h.mount();
    t.after(() => h.cleanup());
    h.tick();
  }
  assert.equal(profile.rig.actions.get("Idle").isRunning(), true);
  assert.equal(wardrobe.rig.actions.get("Idle").isRunning(), false);
  const head = wardrobe.rig.scene.getObjectByName("Head");
  const pose = head.quaternion.clone();
  for (let i = 0; i < 85; i++) wardrobe.tick();
  assert(pose.angleTo(head.quaternion) > 0.1);
  preference.matches = true;
  for (let i = 0; i < 60; i++) wardrobe.tick();
  assert(Math.abs(wardrobe.rig.actions.get("Idle").time - 0.2) < 0.00001);
  const frozen = head.quaternion.clone();
  for (let i = 0; i < 60; i++) wardrobe.tick();
  assert.deepEqual(head.quaternion.toArray(), frozen.toArray());
  preference.matches = false;
  wardrobe.animation.current = "Wave";
  wardrobe.tick();
  assert(wardrobe.rig.actions.get("Wave").isRunning());
});

test("walking again before the stop has faded out does not snap the legs", (t) => {
  for (const stopFrames of [4, 8, 12]) {
    const h = harness();
    h.mount();
    t.after(() => h.cleanup());
    const joints = ["LeftLeg", "RightLeg", "LeftKnee", "RightKnee"].map((name) =>
      h.rig.scene.getObjectByName(name),
    );
    let before,
      largest = 0;
    const play = (speed, frames) => {
      h.speed.current = speed;
      for (let i = 0; i < frames; i++) {
        h.tick();
        if (before)
          joints.forEach((j, k) => (largest = Math.max(largest, j.quaternion.angleTo(before[k]))));
        before = joints.map((j) => j.quaternion.clone());
      }
    };
    play(4.2, 100);
    play(0, 8 + stopFrames);
    play(4.2, 60);
    assert(T.MathUtils.radToDeg(largest) < 9, `${stopFrames} frames: ${largest}`);
  }
});

test("running through a turn leans the body inward and straightens afterwards", (t) => {
  const degrees = (groundToWorld, direction) => {
    const h = harness(undefined, { groundToWorld });
    h.mount();
    t.after(() => h.cleanup());
    const root = (h.root.current = new T.Group());
    h.speed.current = 7.4;
    // Start near the angle seam: crossing it must not flip the lean.
    root.rotation.y = direction * 3;
    for (let i = 0; i < 60; i++) h.tick();
    let least = Infinity,
      most = -Infinity;
    for (let i = 0; i < 60; i++) {
      root.rotation.y += (direction * 1.5) / 60;
      h.tick();
      least = Math.min(least, h.rig.scene.rotation.z);
      most = Math.max(most, h.rig.scene.rotation.z);
    }
    for (let i = 0; i < 90; i++) h.tick();
    assert(Math.abs(h.rig.scene.rotation.z) < 0.002, "upright on a straight path");
    return [least, most].map(T.MathUtils.radToDeg);
  };
  const [left, wrongWay] = degrees(true, 1);
  assert(left < -5 && left > -9 && wrongWay <= 0, `${left} ${wrongWay}`);
  const [, right] = degrees(true, -1);
  assert(Math.abs(right + left) < 0.01);
  assert.deepEqual(degrees(false, 1).map(Math.abs), [0, 0], "the arena keeps its own stance");
});
