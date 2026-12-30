import assert from "node:assert/strict";
import test from "node:test";
import { Group, PerspectiveCamera, SkinnedMesh, Vector3 } from "three";
import { createCelestialScene } from "../src/game/pets/celestial-scene.ts";
import {
  PetAnimationClock,
  petDetail,
  petInRange,
  petInView,
  petLodDistance,
  petShadows,
} from "../src/game/pets/pet-lod.ts";

test("mesh changes have separate approach and retreat boundaries, including legacy LOD3", () => {
  assert.deepEqual(
    [0, 7.99, 8, 19.99, 20, 40].map((d) => petDetail(d)),
    [0, 0, 1, 1, 2, 2],
  );
  let last;
  const walk = [3, 8.3, 7.7, 9, 8, 7.3, 6.9, 14, 20.1, 22, 19, 17.99];
  assert.deepEqual(
    walk.map((d) => (last = petDetail(d, last))),
    [0, 0, 0, 1, 1, 1, 0, 1, 1, 2, 2, 1],
  );
  let legacy;
  assert.deepEqual(
    [3, 14, 26, 40, 32, 30, 21, 14, 3].map((d) => (legacy = petDetail(d, legacy, 3))),
    [0, 1, 2, 3, 3, 2, 2, 1, 0],
  );
  assert.ok(petInRange(40, false));
  assert.ok(!petInRange(41, false));
  assert.ok(petInRange(42, true));
  assert.ok(!petInRange(43.1, true));
});

test("adaptive graphics reserve close detail without changing the simulation distance", () => {
  const level = (d, tier, local = false, mounted = false) =>
    petDetail(petLodDistance(d, tier, local, mounted));
  assert.equal(level(3, "LOW"), 1);
  assert.equal(level(3, "LOW", true), 0);
  assert.equal(level(3, "LOW", false, true), 0);
  assert.equal(level(17, "LOW"), 2);
  assert.equal(level(9, "MEDIUM"), 1);
  assert.equal(level(9, "HIGH"), 0);
  assert.equal(level(20, "HIGH"), 2);
});

test("a landscape camera turn refreshes culling and includes partially visible wings", () => {
  const camera = new PerspectiveCamera(60, 844 / 390, 0.1, 100);
  const front = new Vector3(0, 0, -8),
    back = new Vector3(0, 0, 8),
    side = new Vector3(12, 0, -8);
  assert.ok(petInView(camera, 0, front, 1));
  assert.ok(!petInView(camera, 0, back, 1));
  assert.ok(!petInView(camera, 0, side, 0.6));
  assert.ok(petInView(camera, 0, side, 4.5));
  camera.rotation.y = Math.PI;
  assert.ok(petInView(camera, 1, back, 1));
  assert.ok(!petInView(camera, 1, front, 1));
});

test("only remote visual samples slow down, with elapsed time and immediate re-entry", () => {
  for (const fps of [30, 45, 60, 120]) {
    for (const [distance, local, mounted, rate] of [
      [4, false, false, fps],
      [14, false, false, 24],
      [14, false, true, 30],
      [38, false, false, 15],
      [38, true, false, fps],
      [85, true, true, fps],
    ]) {
      const clock = new PetAnimationClock(1);
      let count = 0,
        elapsed = 0;
      for (let frame = 0; frame < fps * 3; frame++) {
        const dt = clock.step(1 / fps, distance, true, local, mounted);
        elapsed += dt;
        if (dt) count++;
      }
      assert.ok(Math.abs(count - rate * 3) <= 1);
      assert.ok(elapsed > 2.92 && elapsed <= 3.001);
    }
  }
  const clock = new PetAnimationClock(2);
  const dt = 1 / 60;
  assert.equal(clock.step(dt, 30, true, false, false), dt);
  for (let i = 0; i < 120; i++) assert.equal(clock.step(dt, 30, false, false, false), 0);
  assert.equal(clock.step(dt, 30, true, false, false), dt);
  assert.equal(clock.step(dt, 99, false, true, true), dt);
});

test("a quality change only restores eligible legacy shadow casters", () => {
  const root = new Group(),
    body = new SkinnedMesh(),
    glow = new Group();
  root.add(body, glow);
  body.castShadow = true;
  root.userData.lod = 0;
  petShadows(root, "LOW", true, 2);
  assert.ok(body.castShadow);
  petShadows(root, "LOW", false, 2);
  assert.ok(!body.castShadow);
  // Loading the next LOD can set the cast flag again.
  body.castShadow = true;
  root.userData.lod = 1;
  petShadows(root, "LOW", false, 10);
  assert.ok(!body.castShadow);
  petShadows(root, "HIGH", false, 10);
  assert.ok(body.castShadow && !glow.castShadow);
  petShadows(root, "HIGH", false, 23);
  assert.ok(!body.castShadow);
  root.userData.lod = 2;
  petShadows(root, "HIGH", false, 4);
  assert.ok(!body.castShadow);
});

test("the Celestial fallback respects remote sample intervals without starting offscreen VFX", (t) => {
  const camera = new PerspectiveCamera(56, 16 / 9, 0.1, 80);
  const world = new Group(),
    owner = new Group(),
    root = new Group();
  world.add(owner, root);
  const env = {
    key: "city",
    tier: 2,
    hour: 8,
    rain: 0,
    outdoors: true,
    reduced: false,
    blocked: false,
  };
  const scene = createCelestialScene(world, {
    frame: () => env,
    sample: () => assert.fail("far and hidden pets are not VFX candidates"),
  });
  t.after(() => scene.dispose());
  const calls = [];
  const rig = {
    root,
    animate(_time, dt, pose) {
      calls.push([dt, pose.distance]);
    },
  };
  root.userData.lod = 2;
  function tick(visible, step) {
    root.position.z = visible ? -24 : 24;
    root.visible = visible;
    scene.begin(camera, 1 / 60);
    scene.add(rig, 3, false, owner, 2, 0, 0, Infinity, 0, undefined, false, false, step, 31);
    scene.finish();
    assert.equal(scene.debug.stats.pets, 0);
  }
  tick(true, 1 / 60);
  for (let i = 0; i < 3; i++) tick(true, 0);
  tick(true, 4 / 60);
  for (let i = 0; i < 20; i++) tick(false, 0);
  tick(true, 1 / 60);
  assert.deepEqual(calls, [
    [1 / 60, 31],
    [4 / 60, 31],
    [1 / 60, 31],
  ]);
});

test("a cold remote hybrid on LOW applies its shadow cap after the GLB arrives", () => {
  const root = new Group();
  root.userData.hybrid = true;
  petShadows(root, "LOW", false, 3);
  const mesh = new SkinnedMesh();
  mesh.castShadow = true;
  root.add(mesh);
  root.userData.lod = 0;
  petShadows(root, "LOW", false, 3);
  assert.equal(mesh.castShadow, false);
  petShadows(root, "MEDIUM", false, 3);
  assert.equal(mesh.castShadow, true);
  // A low-quality swap may still be active while the sharper model downloads.
  const flex = new Group();
  flex.castShadow = true;
  root.add(flex);
  petShadows(root, "LOW", false, 3);
  root.userData.lod = 2;
  petShadows(root, "MEDIUM", false, 3);
  assert.ok(!mesh.castShadow && !flex.castShadow);
});
