import { test } from "node:test";
import { lowSide } from "../src/game/vehicles/bike-fall.ts";
import { rideEngineParams } from "../src/game/audio/ride-engine-params.ts";
import assert from "node:assert/strict";
import {
  advanceRide,
  bikeGrip,
  motorcycleTurn,
  rideCurvature,
  rideSteering,
  rideTireSlip,
  RIDE_TOP_SPEED,
} from "../src/game/vehicles/model.ts";
import { MOTORCYCLES } from "../src/game/vehicles/motorcycles.ts";
import { vehiclePerformance } from "../src/game/vehicles/performance.ts";

test("Trail MX reaches the grip limit in a mountain bend with throttle and steering held", () => {
  const spec = vehiclePerformance("sport-bike");
  function ride(kmh, input, hz) {
    let pose = { x: 0, y: 0, z: 0, yaw: 0, speed: kmh / 3.6 };
    let steer = 0,
      lean = 0,
      slip = 0;
    for (let i = 0; i < hz / 2; i++) {
      steer = rideSteering(steer, input, 1 / hz, true, pose.speed);
      ({ lean, slip } = motorcycleTurn("sport-bike", pose.speed, steer, lean, 1 / hz));
      pose = advanceRide(
        pose,
        { throttle: 1, steer, brake: false, bikeSlip: slip },
        1 / hz,
        false,
        true,
        spec,
      );
    }
    return { degrees: (lean * 180) / Math.PI, slip, yaw: pose.yaw };
  }
  for (const hz of [30, 60, 120]) {
    assert.equal(ride(25, 1, hz).slip, 0);
    assert.equal(ride(50, 0.5, hz).slip, 0);
    const lock = ride(50, 1, hz);
    const analog = ride(50, 0.9, hz);
    assert(lock.degrees > 38 && lock.degrees < 50);
    assert(analog.slip > 0 && analog.slip < lock.slip && lock.slip < 1);
    assert(analog.yaw < -0.48);
    assert.equal(ride(50, -1, hz).degrees, -lock.degrees);
  }
});

test("deep lean progressively widens a motorcycle turn without adding speed", () => {
  for (const model of Object.keys(MOTORCYCLES)) {
    const turn = (speed, steer) => motorcycleTurn(model, speed, steer, 0, 1);
    assert.equal(turn(5, 1).slip, 0);
    assert.equal(turn(25, 0.35).slip, 0);
    const { lean, slip } = turn(25, 1);
    assert(slip > turn(18, 1).slip && slip <= 1);
    assert.equal(turn(25, -1).slip, -slip);
    assert.equal(motorcycleTurn(model, 25, 0, lean, 0.2).slip, 0);
    assert.equal(motorcycleTurn(model, -5, 1, lean, 0.05).slip, 0);
    const start = { x: 0, y: 0, z: 0, yaw: 0, speed: 25 };
    const step = (bikeSlip) =>
      advanceRide(start, { throttle: 1, steer: 1, brake: false, bikeSlip }, 1 / 30, false, true);
    const planted = step(0),
      sliding = step(slip);
    assert(sliding.yaw < 0 && sliding.yaw > planted.yaw);
    assert(sliding.x > planted.x);
    assert(Math.abs(Math.hypot(sliding.x, sliding.z) - planted.speed / 30) < 1e-9);
  }
});

test("a wet road costs motorcycles grip in corners and under braking, but never a car", () => {
  assert.equal(bikeGrip(0), 1);
  const wet = bikeGrip(1);
  assert(wet < bikeGrip(0.4) && wet > 0.5);
  for (const model of Object.keys(MOTORCYCLES)) {
    const turn = (speed, steer, grip, braking) =>
      motorcycleTurn(model, speed, steer, 0, 1, grip, braking);
    const dry = turn(14, 0.9, 1),
      soaked = turn(14, 0.9, wet);
    assert.equal(soaked.lean, dry.lean);
    assert(soaked.slip > dry.slip + 0.2, model);
    assert(turn(14, 0.4, wet, true).slip > turn(14, 0.4, wet).slip, model);
    assert.equal(turn(14, 0.1, wet).slip, 0, "gentle riding stays planted");
    assert.equal(turn(20, 0, wet, true).slip, 0, "upright braking stays straight");
  }
  const start = { x: 0, y: 0, z: 0, yaw: 0, speed: 20 };
  const stop = (grip, bike) =>
    advanceRide(start, { throttle: 0, steer: 0, brake: true, grip }, 1 / 30, false, bike).speed;
  assert(stop(wet, true) > stop(1, true));
  assert.equal(stop(wet, false), stop(1, false));
});

test("tyres let go from cornering plus gas or brake, never upright or in gentle bends", () => {
  for (const model of Object.keys(MOTORCYCLES)) {
    const load = (speed, steer, braking, throttle, grip = 1) =>
      motorcycleTurn(model, speed, steer, 0, 1, grip, braking, throttle).load;
    const coasting = load(24, 1, false, 0);
    assert(load(24, 1, false, 1) > coasting && load(24, 1, true, 0) > load(24, 1, false, 1));
    for (const grip of [1, bikeGrip(1)]) {
      assert(load(28, 0, true, 0, grip) < 1, "upright braking");
      assert(load(28, 0, false, 1, grip) < 1, "upright gas");
      assert(load(22, 0.3, false, 1, grip) < 1, "gentle bend");
    }
    assert(load(24, 1, false, 1) > 1 && load(24, 1, true, 0) > 1, model);
  }
  // A larger overload falls sooner, every fall leaves time to react, and easing off recovers.
  assert.equal(lowSide(0, 0.99, 20, 0.1), 0);
  assert(lowSide(0, 1.3, 20, 0.1) > lowSide(0, 1.1, 20, 0.1));
  assert(lowSide(0, 9, 20, 0.39) < 1);
  assert.equal(lowSide(0.9, 0.5, 20, 0.5), 0);
  assert.equal(lowSide(0, 9, 3, 1), 0, "walking pace");
});

test("bike steering keeps parking lock but cushions corrections and short taps at speed", () => {
  assert.equal(rideCurvature(1, 0, true), 1 / 3.6);
  assert(rideCurvature(1, 25, true, true) > rideCurvature(1, 25, true));
  const tap = (speed, input, hz) => {
    let pose = { x: 0, y: 0, z: 0, yaw: 0, speed };
    let steer = 0;
    for (let i = 0; i < hz; i++) {
      steer = rideSteering(steer, i < hz / 10 ? input : 0, 1 / hz, true, pose.speed);
      pose = advanceRide(
        pose,
        { throttle: speed / RIDE_TOP_SPEED, steer, brake: false },
        1 / hz,
        false,
        true,
      );
    }
    assert(Math.abs(steer) < 0.001);
    return pose.yaw;
  };
  const fast = tap(25, 1, 60);
  assert(fast < -0.04 && fast > -0.06);
  assert(tap(5, 1, 60) < fast);
  assert.equal(tap(25, -1, 60), -fast);
  assert(Math.abs(tap(25, 0.3, 60)) < Math.abs(fast) * 0.2);
  assert(Math.abs(tap(25, 1, 30) - tap(25, 1, 120)) < 0.001);
});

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
