import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mcLarenMix,
  preloadMcLarenEngine,
  startMcLarenEngine,
} from "../src/game/audio/mclaren-engine.ts";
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
  const pending = preloadMcLarenEngine(ctx);
  const engine = startMcLarenEngine(ctx, {});
  assert.equal(engine.failed, false);
  assert.equal(request.mock.callCount(), 1);
  await pending;
  assert.equal(engine.failed, true);
  engine.stop();
});

test("McLaren goes from quiet idle to the recorded pull on the first throttle frame", () => {
  for (const hz of [20, 60, 120]) {
    const box = createGearbox("sport-car", 0, spec.topKmh);
    const idle = mcLarenMix(box, 0, false);
    assert(idle.coast > 0 && idle.coast < 0.4);
    assert.equal(idle.pull, 0);
    stepGearbox(box, 0, 1, false, 1 / hz);
    const launch = mcLarenMix(box, 0, false);
    assert.equal(launch.pull, 1);
    assert.equal(launch.coast, 0);
    assert(launch.rate > idle.rate);
    for (const speed of [0.1, 1, 3, 4, 6, 9]) {
      stepGearbox(box, speed, 1, false, 1 / hz);
      assert.equal(mcLarenMix(box, speed, false).pull, 1);
    }
    stepGearbox(box, 0, 0, true, 1 / hz);
    assert.equal(mcLarenMix(box, 0, true).pull, 0);
    stepGearbox(box, 0, 0.1, false, 1 / hz);
    assert(mcLarenMix(box, 0, false).pull > 0, "light throttle also works after stopping");
  }
});

test("McLaren pull dips and changes pitch with each actual upshift at different frame rates", () => {
  for (const hz of [20, 60, 120]) {
    const box = createGearbox("sport-car", 0, spec.topKmh);
    let car = { x: 0, y: 0, z: 0, speed: 0, yaw: 0 };
    const changes = [];
    let startRate = 0;
    for (let i = 0; i < 10 * hz; i++) {
      car = advanceRide(car, gas, 1 / hz, i >= 8 * hz, false, spec);
      stepGearbox(box, car.speed, 1, false, 1 / hz);
      const mix = mcLarenMix(box, car.speed, false);
      if (box.upshiftAge === 0) {
        changes.push(box.gear);
        startRate = mix.rate;
      }
      if (box.upshiftAge >= 0.08 && box.upshiftAge < 0.15) {
        assert(mix.high + mix.pull < 0.05);
        assert(mix.rate < startRate);
      }
      if (box.upshiftAge >= 0.4 && box.upshiftAge < 0.5) assert(mix.high + mix.pull > 0.95);
    }
    assert.deepEqual(changes, [1, 2, 3]);
    assert(Math.abs(car.speed * 3.6 - spec.nosKmh) < 0.01);
    assert.equal(mcLarenMix(box, car.speed, false).coast, 0);
  }
});

test("brake overrides gas immediately and coasting releases the engine", () => {
  const box = createGearbox("sport-car", 45, spec.topKmh);
  stepGearbox(box, 45, 1, false, 0.05);
  const braking = mcLarenMix(box, 45, true);
  assert.equal(braking.pull + braking.high, 0);
  assert(braking.coast > 0);
  stepGearbox(box, 45, 0, false, 0.05);
  assert(mcLarenMix(box, 45, false).coast > 0);
});
