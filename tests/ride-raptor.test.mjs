import assert from "node:assert/strict";
import test from "node:test";
import { raptorMix } from "../src/game/audio/raptor-engine.ts";
import {
  createGearbox,
  rideEngineKind,
  stepGearbox,
} from "../src/game/audio/ride-engine-params.ts";
import { starterProfile } from "../src/game/audio/ride-starter.ts";
import { advanceRide } from "../src/game/vehicles/model.ts";
import { vehiclePerformance } from "../src/game/vehicles/performance.ts";

const model = "cung-raptor";
const spec = vehiclePerformance(model);
const gearbox = () => createGearbox(rideEngineKind(model), 0, spec.topKmh, model);

test("the Ford settles on diesel idle and leaves other pickup starters unchanged", () => {
  const profile = (id) => starterProfile(rideEngineKind(id), id);
  assert.notEqual(profile(model), profile("double-cabin"));
  assert.equal(profile("double-cabin"), profile("pickup"));
  const idle = raptorMix(gearbox());
  assert.equal(idle.low, 0);
  assert.equal(idle.blend, 0);
  assert.equal(idle.coast + idle.gas, 0);
  assert(idle.hz > 29 && idle.hz < 32);
});

test("Raptor revs use the recorded diesel pull at zero wheel load, then coast back to idle", () => {
  const box = gearbox();
  box.rpm = 0.62;
  const held = raptorMix(box, true);
  assert(held.hz > 85 && held.hz < 100);
  assert.equal(held.gas, 1);
  assert.equal(held.coast, 0);
  assert.equal(box.load, 0);
  assert.equal(box.gear, 0);
  assert.deepEqual(held, raptorMix({ ...box, load: 1 }), "same layers as driving at equal RPM");
  const lift = raptorMix(box);
  assert.equal(lift.hz, held.hz);
  assert.equal(lift.gas, 0);
  assert.equal(lift.coast, 1);
  for (let i = 0; i < 180; i++) stepGearbox(box, 0, 0, true, 1 / 60);
  assert.equal(raptorMix(box).coast, 0);
  assert(raptorMix(box).hz < 32);
});

test("Raptor exhaust follows the shared ten-speed box, unloading and returning to idle", () => {
  for (const fps of [20, 60, 120]) {
    const box = gearbox();
    let car = { x: 0, y: 0, z: 0, yaw: 0, speed: 0 };
    const shifts = [];
    const gas = { throttle: 1, steer: 0, brake: false };
    let before;
    for (let i = 0; i < fps * 12; i++) {
      car = advanceRide(car, gas, 1 / fps, false, false, spec);
      stepGearbox(box, car.speed, 1, false, 1 / fps);
      const mix = raptorMix(box);
      if (box.upshiftAge === 0) {
        shifts.push(box.gear);
        assert.equal(mix.gas, 0);
        assert(mix.coast > 0 && mix.coast < 1);
        before = mix.hz;
      }
      if (box.upshiftAge > 0 && box.upshiftAge < box.drive.cut * 0.65) assert(mix.hz < before);
      assert(mix.blend >= 0 && mix.blend <= Math.PI / 2);
    }
    assert.deepEqual(shifts, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.equal(raptorMix(box).gas, 1);
    stepGearbox(box, car.speed, 0, false, 1 / fps);
    assert.equal(raptorMix(box).coast, 1);
    for (let i = 0; i < fps * 4; i++) stepGearbox(box, 0, 0, true, 1 / fps);
    assert.equal(raptorMix(box).coast, 0);
    assert(raptorMix(box).hz < 32);
  }
});
