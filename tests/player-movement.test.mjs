import assert from "node:assert/strict";
import test from "node:test";
import {
  AIR_ACCEL,
  approachVelocity,
  GROUND_ACCEL,
  RUN_SPEED,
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
