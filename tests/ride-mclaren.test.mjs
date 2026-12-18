import { test } from "node:test";
import assert from "node:assert/strict";
import { spider } from "../src/game/audio/turbo-engine.ts";
import { createGearbox, stepGearbox } from "../src/game/audio/ride-engine-params.ts";
import { advanceRide } from "../src/game/vehicles/model.ts";
import { vehiclePerformance } from "../src/game/vehicles/performance.ts";

const spec = vehiclePerformance("cung-velocity");
const gas = { throttle: 1, brake: false, steer: 0 };

test("a pending McLaren sample never selects the fallback, a failed download does", async (t) => {
  const request = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 404 }),
  );
  const ctx = {};
  const pending = spider.preload(ctx);
  const engine = spider.start(ctx, {});
  assert.equal(engine.failed, false);
  assert.equal(request.mock.callCount(), 1);
  await pending;
  assert.equal(engine.failed, true);
  engine.stop();
});

test("McLaren goes from quiet idle to the recorded pull on the first throttle frame", () => {
  for (const hz of [20, 60, 120]) {
    const box = createGearbox("sport-car", 0, spec.topKmh, "cung-velocity");
    const idle = spider.mixAt(box, 0, false);
    assert(idle.coast > 0 && idle.coast < 0.4);
    assert.equal(idle.pull, 0);
    stepGearbox(box, 0, 1, false, 1 / hz);
    const launch = spider.mixAt(box, 0, false);
    assert.equal(launch.pull, 1);
    assert.equal(launch.coast, 0);
    assert(launch.rate > idle.rate);
    for (const speed of [0.1, 1, 3, 4, 6, 9]) {
      stepGearbox(box, speed, 1, false, 1 / hz);
      const mix = spider.mixAt(box, speed, false);
      assert.equal(mix.pull + mix.high, 1);
      assert.equal(mix.coast, 0);
    }
    stepGearbox(box, 0, 0, true, 1 / hz);
    assert.equal(spider.mixAt(box, 0, true).pull, 0);
    stepGearbox(box, 0, 0.1, false, 1 / hz);
    assert(spider.mixAt(box, 0, false).pull > 0, "light throttle also works after stopping");
  }
});

test("McLaren pull dips and changes pitch with each actual upshift at different frame rates", () => {
  for (const hz of [20, 60, 120]) {
    const box = createGearbox("sport-car", 0, spec.topKmh, "cung-velocity");
    let car = { x: 0, y: 0, z: 0, speed: 0, yaw: 0 };
    const changes = [];
    const dips = new Set();
    let startRate = 0;
    for (let i = 0; i < 14 * hz; i++) {
      car = advanceRide(car, gas, 1 / hz, i >= 12 * hz, false, spec);
      stepGearbox(box, car.speed, 1, false, 1 / hz);
      const mix = spider.mixAt(box, car.speed, false);
      if (box.upshiftAge === 0) {
        changes.push(box.gear);
        startRate = mix.rate;
      }
      if (box.upshiftAge > 0 && box.upshiftAge <= box.drive.cut * 0.5) {
        dips.add(box.gear);
        assert(mix.high + mix.pull < 0.05);
        assert(mix.rate < startRate);
      }
      if (box.upshiftAge >= box.drive.cut && box.upshiftAge < box.drive.cut + 0.08)
        assert(mix.high + mix.pull > 0.95);
    }
    assert.deepEqual(changes, [1, 2, 3, 4, 5, 6]);
    assert.deepEqual([...dips], changes);
    assert(Math.abs(car.speed * 3.6 - spec.nosKmh) < 0.01);
    assert.equal(spider.mixAt(box, car.speed, false).coast, 0);
  }
});

test("brake overrides gas immediately and coasting releases the engine", () => {
  const box = createGearbox("sport-car", 45, spec.topKmh, "cung-velocity");
  stepGearbox(box, 45, 1, false, 0.05);
  const braking = spider.mixAt(box, 45, true);
  assert.equal(braking.pull + braking.high, 0);
  assert(braking.coast > 0);
  stepGearbox(box, 45, 0, false, 0.05);
  assert(spider.mixAt(box, 45, false).coast > 0);
});

test("both pedals raise Spider RPM in neutral, only lifting the gas triggers the burst", () => {
  for (const hz of [20, 60, 120]) {
    const dt = 1 / hz;
    for (const driveAway of [false, true]) {
      const box = createGearbox("sport-car", 0, spec.topKmh, "cung-velocity");
      const fire = box.afterfire;
      for (let i = 0; i < hz; i++) {
        stepGearbox(box, 0, 0, true, dt);
        spider.stepRev(box, true, 0, 0, dt);
        assert.equal(box.load, 0);
        assert.equal(box.gear, 0);
        assert.equal(box.upshiftAge, Infinity);
      }
      assert.equal(box.rpm, 0.82);
      assert.equal(spider.mixAt(box, 0, true).high, 1);
      assert.equal(fire.serial, 0);
      const throttle = Number(driveAway);
      stepGearbox(box, 0, throttle, !driveAway, dt);
      spider.stepRev(box, false, 0, throttle, dt);
      assert.equal(fire.revving, false);
      assert.equal(fire.stationary, !driveAway);
      assert.equal(fire.age, driveAway ? Infinity : 0);
      assert.equal(box.load, throttle);
      for (let i = 0; i < hz; i++) {
        stepGearbox(box, 0, throttle, !driveAway, dt);
        spider.stepRev(box, false, 0, throttle, dt);
      }
      assert.equal(fire.serial, driveAway ? 0 : 1);
      assert.equal(fire.age, Infinity);
      assert(box.rpm < 0.25);
    }
  }
});

test("a tap below half revs, normal braking and reverse cannot start the parked burst", () => {
  for (const speed of [0, -1, 1]) {
    const box = createGearbox("sport-car", speed, spec.topKmh, "cung-velocity");
    for (let i = 0; i < (speed ? 50 : 4); i++) {
      stepGearbox(box, speed, 0, true, 0.02);
      spider.stepRev(box, true, speed, 0, 0.02);
    }
    assert(box.rpm < 0.5);
    spider.stepRev(box, false, speed, 0, 0.02);
    assert.equal(box.afterfire.serial, 0);
  }
});
