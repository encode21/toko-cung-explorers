import assert from "node:assert/strict";
import test from "node:test";
import RAPIER from "@dimforge/rapier3d-compat";
import { createGroundProbe } from "../src/game/player/ground-support.ts";
import { JUMP_ANTICIPATION_SECONDS, JUMP_LANDING_SECONDS } from "../src/game/avatar/jump-clips.ts";
import {
  AIR_ACCEL,
  advanceTakeoff,
  approachVelocity,
  createStrideMeter,
  GROUND_ACCEL,
  RUN_SPEED,
  WALK_SPEED,
  WORLD_GRAVITY,
} from "../src/game/player/movement.ts";

const rest = { x: 0, z: 0 };
function settle(from, to, accel, fps) {
  let velocity = from;
  let seconds = 0;
  let distance = 0;
  while (velocity.x !== to.x || velocity.z !== to.z) {
    velocity = approachVelocity(velocity, to, accel / fps);
    seconds += 1 / fps;
    distance += Math.hypot(velocity.x, velocity.z) / fps;
    assert.ok(seconds < 2, "velocity never settled");
  }
  return { seconds, distance };
}

test("run starts and stops quickly but never in one frame", () => {
  for (const fps of [30, 60, 120]) {
    const start = settle(rest, { x: 0, z: RUN_SPEED }, GROUND_ACCEL, fps);
    assert.ok(start.seconds > 0.1 && start.seconds < 0.2, `${fps} fps: ${start.seconds}`);
    const stop = settle({ x: 0, z: RUN_SPEED }, rest, GROUND_ACCEL, fps);
    assert.ok(stop.distance < 0.6, `${fps} fps slides ${stop.distance} m`);
  }
});

test("letting go in the air keeps momentum longer than on the ground", () => {
  const run = { x: RUN_SPEED, z: 0 };
  assert.ok(settle(run, rest, AIR_ACCEL, 60).seconds > settle(run, rest, GROUND_ACCEL, 60).seconds);
});

test("Aether and Oguri take off on input, without an anticipation frame or a second impulse", () => {
  for (const model of ["aether", "oguri"]) {
    for (const fps of [30, 40, 60, 120]) {
      const jump = { anticipation: 0, landing: JUMP_LANDING_SECONDS };
      const request = { model, onFoot: true, anticipation: JUMP_ANTICIPATION_SECONDS };
      assert.equal(advanceTakeoff(jump, 1 / fps, request), true);
      assert.deepEqual(jump, { anticipation: 0, landing: 0 });
      for (let frame = 0; frame < fps; frame++) assert.equal(advanceTakeoff(jump, 1 / fps), false);
    }
  }
});

test("mounts and legacy rigs keep the existing windup and launch only once", () => {
  for (const model of [null, "valeriy", "aether", "oguri"]) {
    const jump = { anticipation: 0, landing: JUMP_LANDING_SECONDS };
    const request = {
      model,
      onFoot: model === null || model === "valeriy",
      anticipation: JUMP_ANTICIPATION_SECONDS,
    };
    const delta = JUMP_ANTICIPATION_SECONDS / 2;
    assert.equal(advanceTakeoff(jump, delta, request), false);
    assert.deepEqual(jump, { anticipation: JUMP_ANTICIPATION_SECONDS, landing: 0 });
    assert.equal(advanceTakeoff(jump, delta), false);
    assert.equal(advanceTakeoff(jump, delta), true);
    assert.equal(advanceTakeoff(jump, delta), false);
  }
});

test("gait follows fixed physics time, not the number of render frames", () => {
  const meter = createStrideMeter();
  const walk = { x: 3.6, z: 0 };
  const pos = { x: 0, z: 0 };
  meter.beginFrame();
  assert.equal(meter.sample(pos, walk, 0), 3.6);
  for (const steps of [1, 0, 2, 0, 0, 1]) {
    for (let i = 0; i < steps; i++) meter.tick(1 / 30);
    pos.x += (steps * 2) / 30;
    meter.beginFrame();
    assert.ok(Math.abs(meter.sample(pos, walk, 0) - 2) < 1e-6);
  }
  meter.tick(1 / 30);
  meter.beginFrame();
  assert.equal(meter.sample(pos, walk, 0), 0);
  meter.beginFrame();
  assert.equal(meter.sample(pos, walk, 0), 0);
  // Skip an entire frame on foot, as in a teleport or vehicle transition.
  meter.beginFrame();
  pos.x = 100;
  meter.tick(1 / 30);
  meter.beginFrame();
  assert.equal(meter.sample(pos, walk, 0), 3.6);
});

test("standing on a belt stays idle and motion is relative to the previous belt", () => {
  const meter = createStrideMeter();
  const pos = { x: 0, z: 0 };
  const walk = { x: 0, z: 1.8 };
  meter.beginFrame();
  assert.equal(meter.sample(pos, rest, 1.7), 0);
  for (const velocity of [rest, walk, walk]) {
    pos.z += (velocity.z + 1.7) / 60;
    meter.tick(1 / 60);
    meter.beginFrame();
    assert.ok(Math.abs(meter.sample(pos, velocity, 1.7) - velocity.z) < 1e-6);
  }
  pos.z += (1.8 + 1.7) / 60;
  meter.tick(1 / 60);
  meter.beginFrame();
  assert.ok(Math.abs(meter.sample(pos, walk, 0) - 1.8) < 1e-6);
});

await RAPIER.init();

function walkCourse(t, hz, grade = 0) {
  const world = new RAPIER.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
  t.after(() => world.free());
  world.timestep = 1 / hz;
  const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const angle = Math.atan(grade);
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(30, 0.1, 30)
      .setTranslation(0.1 * Math.sin(angle), -0.1 * Math.cos(angle), 0)
      .setRotation({ x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) }),
    fixed,
  );
  if (!grade)
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.1, 2, 20).setTranslation(10, 2, 0), fixed);
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(0, 0.45 + 0.38 / Math.cos(angle), 0)
      .lockRotations()
      .setCcdEnabled(true)
      .setCanSleep(false),
  );
  world.createCollider(RAPIER.ColliderDesc.capsule(0.45, 0.38), body);
  const probe = createGroundProbe(RAPIER, world, 0x00020001);
  const meter = createStrideMeter();
  let walk = rest;
  function advance(x, z = 0) {
    world.step();
    meter.tick(world.timestep);
    meter.beginFrame();
    const p = body.translation();
    const v = body.linvel();
    const floor = probe.sample(p, v, false, false, !!grade);
    assert.ok(floor.grounded);
    walk = approachVelocity(walk, { x, z }, GROUND_ACCEL / hz);
    const y = floor.assisted
      ? probe.vertical(p, floor.floor.normal, walk.x, walk.z, world.timestep, v.y)
      : v.y;
    body.setLinvel({ x: walk.x, y, z: walk.z }, true);
    return meter.sample(p, walk, 0);
  }
  return advance;
}

for (const hz of [30, 60]) {
  test("Rapier gait follows analog, turns and wall contact at " + hz + " Hz", (t) => {
    const move = walkCourse(t, hz);
    for (const speed of [WALK_SPEED / 4, WALK_SPEED, RUN_SPEED]) {
      for (let i = 0; i < hz / 3; i++) move(speed);
      const actual = move(speed);
      assert.ok(actual > speed - 0.3 && actual < speed);
    }
    for (let i = 0; i < hz; i++) assert.ok(move(0, RUN_SPEED) > 2);
    for (let i = 0; i < hz * 2; i++) move(RUN_SPEED);
    for (let i = 0; i < hz / 2; i++) assert.equal(move(RUN_SPEED), 0);
    // Sliding along the wall and turning away must both resume footsteps.
    for (let i = 0; i < hz / 3; i++) move(2, 4);
    const sliding = move(2, 4);
    assert.ok(sliding > 1 && sliding < 4);
    for (let i = 0; i < hz / 3; i++) move(-WALK_SPEED);
    assert.ok(move(-WALK_SPEED) > 3);
    for (let i = 0; i < hz / 3; i++) move(0);
    assert.equal(move(0), 0);
  });

  test("Rapier slope gait ignores vertical support correction at " + hz + " Hz", (t) => {
    const move = walkCourse(t, hz, 0.32);
    for (const dir of [1, -1]) {
      for (let i = 0; i < hz / 3; i++) move(dir * WALK_SPEED);
      for (let i = 0; i < hz / 2; i++) {
        const actual = move(dir * WALK_SPEED);
        assert.ok(Math.abs(actual - WALK_SPEED) < 0.45, String(actual));
      }
    }
  });
}
