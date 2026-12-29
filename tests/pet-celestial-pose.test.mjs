import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { weightedBounds } from "./pet-assets.mjs";
import { worldPetRig } from "../src/game/pets/companion.ts";
import { CelestialIdle } from "../src/game/pets/celestial-idle.ts";

const still = { speed: 0, sit: 0, happy: Infinity, roll: 0 };
const allowed = {
  speed: 0,
  ownerSpeed: 0,
  blocked: false,
  mounted: false,
  nearby: true,
  clear: true,
  special: true,
  young: false,
  delayRate: 1,
  event: null,
};

async function actor(t, stage, mounted = false) {
  const rig = worldPetRig("celestial", stage, 1, mounted);
  t.after(() => rig.dispose());
  await rig.ready;
  const node = (name) => rig.root.getObjectByName(name);
  const position = (name) => node(name).getWorldPosition(new Vector3());
  const state = new CelestialIdle(173);
  const frame = state.frame;
  frame.phase = 0;
  frame.yaw = 0.43;
  function pose(extra = {}, dt = 1 / 60) {
    rig.animate(frame.time, dt, { ...still, celestial: frame, ...extra });
    rig.root.updateMatrixWorld(true);
  }
  function at(seconds, extra = {}) {
    frame.time = frame.elapsed = seconds;
    state.update(0, allowed);
    pose(extra);
  }
  const bones = rig.root.getObjectsByProperty("isBone", true);
  const snapshot = () => bones.flatMap((b) => [...b.position, ...b.quaternion, ...b.scale]);
  return { rig, node, position, state, frame, pose, at, snapshot };
}

test("Divine Awakening folds, inhales, lifts, opens and settles on four real paws", async (t) => {
  for (const stage of [2, 3]) {
    const { rig, state, frame, at, node, position } = await actor(t, stage);
    const feet = ["ForePawL", "ForePawR", "HindPawL", "HindPawR"].map((name) =>
      weightedBounds(rig, (n) => n === name),
    );
    state.start("awakening");
    at(0);
    const start = position("WingCharmL"),
      jaw = position("Jaw"),
      chest = position("Chest");
    at(1);
    assert.ok(position("WingCharmL").x < start.x * 0.94);
    assert.ok(position("Jaw").y < jaw.y - 0.03);
    assert.ok(node("EyeL").scale.z < 0.05);
    at(2);
    assert.ok(position("Chest").y > chest.y + 0.02);
    at(5);
    const open = position("WingCharmL");
    assert.ok(open.x > start.x * 1.32);
    assert.ok(position("WingCharmR").x < -start.x * 1.32);
    assert.ok(node("EyeL").scale.z < 0.05);
    at(6.72);
    assert.ok(position("WingCharmL").y > open.y + 0.055);
    assert.ok(node("EyeR").scale.z > 0.98);
    for (let i = 0; i <= 80; i++) {
      at(i / 10);
      assert.equal(rig.root.position.y, 0);
      assert.ok(Math.abs(rig.root.children[0].position.y * rig.root.scale.y - frame.lift) < 1e-6);
      for (const foot of feet) {
        const y = foot().min.y;
        if (!frame.lift) assert.ok(Math.abs(y) < 0.004, "stance " + y);
        else assert.ok(y > -0.001 && Math.abs(y - frame.lift) < 0.07, "lift " + y);
      }
    }
    assert.equal(frame.action, null);
    assert.ok(position("WingCharmL").distanceTo(start) < 0.001);
  }
});

test("Blessing turns to the owner, lowers the muzzle, then reopens the eyes", async (t) => {
  const { state, frame, at, node, position } = await actor(t, 3);
  for (const sign of [-1, 1]) {
    state.start("blessing");
    frame.yaw = sign * 0.45;
    at(0);
    const jaw = position("Jaw");
    at(0.95);
    assert.ok(sign * position("Jaw").x > 0.03);
    assert.ok(node("EyeR").scale.z > 0.98);
    at(2.56);
    assert.ok(position("Jaw").z > jaw.z + 0.2);
    assert.ok(position("Jaw").y < jaw.y - 0.2);
    assert.ok(node("EyeR").scale.z < 0.05);
    at(4.9);
    assert.ok(node("EyeL").scale.z > 0.99);
    assert.ok(Math.abs(position("Jaw").y - jaw.y) < 0.03);
  }
});

test("gestures use a fresh mixer sample even on pause, interruption and return to idle", async (t) => {
  const { frame, pose, state, snapshot, node, position } = await actor(t, 3);
  frame.time = 3.2; // Inside one of the baked blinks. Scheduler now owns eyelids.
  pose();
  const idle = snapshot();
  assert.ok(node("EyeL").scale.z > 0.99);
  frame.blink = 1;
  pose();
  assert.ok(node("EyeL").scale.z < 0.05);
  frame.blink = 0;
  for (const key of [
    "look",
    "stretch",
    "affection",
    "levitate",
    "stars",
    "pet",
    "feed",
    "summon",
    "level",
    "awakening",
    "blessing",
  ]) {
    state.start(key);
    frame.elapsed = 0.51 * frame.duration;
    frame.lift = key === "levitate" ? 0.24 : 0;
    pose();
    const active = snapshot();
    assert.notDeepEqual(active, idle, key);
    for (let i = 0; i < 10; i++) pose({}, 0);
    assert.deepEqual(snapshot(), active, key + " accumulated during pause");
    frame.lift = frame.weight = 0;
    pose();
    assert.deepEqual(snapshot(), idle, key + " left offsets after interruption");
  }
  state.start("stretch");
  frame.elapsed = frame.duration * 0.48;
  pose();
  const span = position("WingCharmL").x;
  frame.compact = true;
  pose();
  assert.ok(position("WingCharmL").x < span - 0.15);
});

test("mounted rigs ignore follower poses and lifts", async (t) => {
  const { rig, frame, pose, state, snapshot } = await actor(t, 3, true);
  pose();
  const idle = snapshot();
  state.start("awakening");
  frame.elapsed = 5;
  frame.lift = 0.3;
  pose({}, 0);
  assert.deepEqual(snapshot(), idle);
  assert.equal(rig.root.children[0].position.y, 0);
});

test("sleep keeps the authored Rest eyelids and wakes without leaving the wings folded", async (t) => {
  const { frame, pose, state, node, position } = await actor(t, 2);
  pose();
  const standing = position("Jaw").y;
  const span = position("WingCharmL").x;
  state.start("sleep");
  for (let i = 0; i < 50; i++) pose({ sit: 1 });
  assert.ok(node("EyeL").scale.z < 0.05);
  assert.ok(position("Jaw").y < standing - 0.1);
  assert.ok(position("WingCharmL").x < span * 0.94);
  state.reset();
  frame.time = 0;
  for (let i = 0; i < 50; i++) pose();
  assert.ok(node("EyeR").scale.z > 0.98);
  assert.ok(Math.abs(position("WingCharmL").x - span) < 0.002);
});
