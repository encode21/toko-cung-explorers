import { test } from "node:test";
import { rideEngineParams } from "../src/game/audio/ride-engine-params.ts";
import assert from "node:assert/strict";
import {
  advanceRide,
  rideSteering,
  rideTireSlip,
  RIDE_TOP_SPEED,
} from "../src/game/vehicles/model.ts";

test("braking and cornering share a bounded tire-slip signal", () => {
  assert.equal(rideTireSlip(3, true, 0), 0);
  assert.equal(rideTireSlip(24, false, 0), 0);
  assert.equal(rideTireSlip(11, true, 0), 0.5);
  assert.equal(rideTireSlip(28, true, 0), 1);
  assert.equal(rideTireSlip(20, false, 0.05), rideTireSlip(20, false, -0.05));
  assert(rideTireSlip(20, false, 0.05) > 0);
});

test("tire noise follows lateral slip without the brake and fades when grip returns", () => {
  const sound = (curvature, braking = false) =>
    rideEngineParams("car", 20, 0.9, braking, 0.7, rideTireSlip(20, braking, curvature));
  const straight = sound(0),
    firstMarks = sound(0.034),
    slide = sound(-0.05),
    stop = sound(0, true);
  assert.equal(straight.squeal, 0);
  assert.equal(straight.scrape, 0);
  assert(firstMarks.squeal > 0.2 && firstMarks.scrape > 0);
  assert(slide.squeal > firstMarks.squeal && slide.scrape > firstMarks.scrape);
  assert.deepEqual(slide, sound(0.05));
  assert(stop.squeal > slide.squeal && stop.squeal < 1);
  assert(stop.squealPitch < slide.squealPitch);
  assert.equal(rideEngineParams("car", 1, 0, true, 0.1, 0).squeal, 0);
});

function drive(speed, input, hz = 60) {
  let pose = { x: 0, y: 0, z: 0, yaw: 0, speed };
  let steer = 0;
  for (let frame = 0; frame < hz; frame++) {
    steer = rideSteering(steer, input(frame / hz), 1 / hz, false);
    pose = advanceRide(
      pose,
      { throttle: speed < 0 ? -1 : speed / RIDE_TOP_SPEED, steer, brake: false },
      1 / hz,
    );
  }
  return { ...pose, steer };
}

test("a tap nudges the heading, sustained lock turns, release recentres without oscillation", () => {
  const tap = drive(10, (t) => (t < 0.1 ? 1 : 0));
  const held = drive(10, () => 1);
  assert(tap.yaw < 0 && tap.yaw > -0.18 && tap.steer < 0.001);
  assert(held.yaw < -0.9 && held.yaw > -1.5);
  assert.equal(drive(0, () => 1).yaw, 0);
  assert(drive(-3, () => 1).yaw > 0);
});

test("highway steering widens the arc and sheds speed only in hard corners", () => {
  const tight = drive(5, () => 1);
  const fast = drive(27, () => 1);
  assert(Math.abs(fast.yaw / 27) < Math.abs(tight.yaw / 5) / 2);
  assert(fast.speed < 25);
  assert.equal(drive(27, () => 0.1).speed, 27);
});

test("touch countersteering traces the same line at 30 and 120 fps", () => {
  const laneChange = (t) => (t < 0.4 ? 0.55 : t < 0.8 ? -0.55 : 0);
  const a = drive(16, laneChange, 30);
  const b = drive(16, laneChange, 120);
  assert(Math.abs(a.yaw - b.yaw) < 0.015);
  assert(Math.hypot(a.x - b.x, a.z - b.z) < 0.15);
});
