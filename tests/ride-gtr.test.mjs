import assert from "node:assert/strict";
import test from "node:test";
import { gtrMix, revGtrAtRest } from "../src/game/audio/gtr-engine.ts";
import {
  createGearbox,
  rideEngineKind,
  stepGearbox,
} from "../src/game/audio/ride-engine-params.ts";
import { starterProfile } from "../src/game/audio/ride-starter.ts";
import { advanceRide } from "../src/game/vehicles/model.ts";
import { vehiclePerformance } from "../src/game/vehicles/performance.ts";

const spec = vehiclePerformance("sport");
const gearbox = () => createGearbox(rideEngineKind("sport"), 0, spec.topKmh, "sport");

test("GT-R has its own cranking, catch and idle, with no boost at rest", () => {
  const profile = (model) => starterProfile(rideEngineKind(model), model);
  assert.notDeepEqual(profile("sport"), profile("sedan"));
  assert.notDeepEqual(profile("sport"), profile("cung-velocity"));
  assert.notDeepEqual(profile("sport"), profile("cung-m4-csl"));
  const idle = gtrMix(gearbox(), false, 0, 1);
  assert.equal(idle.cycle * 6, 40, "three firings per turn at 800 rpm");
  assert.equal(idle.pull + idle.boost + idle.vent, 0);
  assert(!idle.limiting);
});

test("both pedals at rest build boost and reach two-step without drive torque or a shift", () => {
  for (const hz of [20, 60, 120]) {
    const box = gearbox();
    let mix = gtrMix(box, false, 0, 0);
    for (let i = 0; i < hz; i++) {
      stepGearbox(box, 0, 0, true, 1 / hz);
      revGtrAtRest(box, 1 / hz);
      mix = gtrMix(box, true, mix.boost, 1 / hz);
      if (i === 0) assert(!mix.limiting);
    }
    assert(mix.limiting && mix.boost > 0.6);
    assert.equal(box.rpm, 0.58);
    assert.equal(box.load, 0);
    assert.equal(box.gear, 0);
    stepGearbox(box, 0, 0, true, 1 / hz);
    const released = gtrMix(box, false, mix.boost, 1 / hz);
    assert(!released.limiting && released.vent > 0.4 && box.rpm < 0.58);
  }
});

test("every GT-R shift vents existing pressure, drops pitch and recovers on the real gearbox", () => {
  for (const hz of [20, 60, 120]) {
    const box = gearbox();
    let car = { x: 0, y: 0, z: 0, yaw: 0, speed: 0 };
    const gas = { throttle: 1, steer: 0, brake: false };
    const changes = [];
    let cycle = 0;
    let boost = 0;
    for (let i = 0; i < hz * 13; i++) {
      car = advanceRide(car, gas, 1 / hz, i >= 11 * hz, false, spec);
      stepGearbox(box, car.speed, 1, false, 1 / hz);
      const mix = gtrMix(box, false, boost, 1 / hz);
      boost = mix.boost;
      assert(!mix.limiting && boost >= 0 && boost <= 1);
      if (box.upshiftAge === 0) {
        changes.push(box.gear);
        cycle = mix.cycle;
      }
      if (box.upshiftAge > 0 && box.upshiftAge <= box.drive.cut * 0.45) {
        assert(mix.cycle < cycle && mix.pull < 0.02 && mix.vent > 0.2);
      }
      if (box.upshiftAge >= 0.4 && box.upshiftAge < 0.5) assert(mix.pull > 0.5 && mix.vent === 0);
    }
    assert.deepEqual(changes, [1, 2, 3, 4, 5]);
    stepGearbox(box, car.speed, 0, false, 1 / hz);
    const coast = gtrMix(box, false, boost, 1 / hz);
    assert(coast.vent > 0.3 && coast.pull === 0);
    assert(gtrMix(box, false, coast.boost, 1).vent < 0.01);
  }
});
