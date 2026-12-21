import { test } from "node:test";
import { RIDE_MODELS } from "../src/game/vehicles/definitions.ts";
import { bikeModel } from "../src/game/vehicles/model.ts";
import { vehiclePerformance } from "../src/game/vehicles/performance.ts";
import assert from "node:assert/strict";
import {
  createGearbox,
  stepGearbox,
  stepStationaryRev,
  rideEngineKind,
  rideEngineParams,
  holdRideGear,
  rideGear,
  rideLoad,
  rideRpmTarget,
} from "../src/game/audio/ride-engine-params.ts";

test("gas revs the engine louder and higher", () => {
  const idle = rideEngineParams("car", 0, 0, false, rideRpmTarget("car", 0, 0));
  const gas = rideEngineParams("car", 0, 1, false, rideRpmTarget("car", 0, 1));
  assert(gas.pitch > idle.pitch && gas.motor > idle.motor && gas.cutoff > idle.cutoff);
  assert(
    rideRpmTarget("car", 10, 1) <= 1 && rideRpmTarget("car", -3, 0) > 0,
    "clamped, reverse revs",
  );
});

test("pitch and volume follow road speed", () => {
  for (const kind of ["bebek", "matic", "car", "diesel", "truck"]) {
    const slow = rideEngineParams(kind, 1, 0.5, false, rideRpmTarget(kind, 1, 0.5));
    const fast = rideEngineParams(kind, 9.5, 0.5, false, rideRpmTarget(kind, 9.5, 0.5));
    assert(fast.pitch > slow.pitch && fast.motor > slow.motor, kind);
  }
});

const shiftPoint = (kind) => {
  let v = 0;
  while (rideGear(kind, v) === 0) v += 0.01;
  return v;
};

test("top gear cruises at top speed instead of sitting on the limiter", () => {
  for (const kind of ["car", "sport-car", "bebek", "truck"]) {
    const top = rideRpmTarget(kind, 100 / 3.6, rideLoad(100 / 3.6, 1));
    assert(top > 0.5 && top < 0.75, `${kind} top-speed revs ${top}`);
  }
  assert(rideLoad(10, 1) < rideLoad(2, 1), "less strain once cruising");
});

test("geared bebek drops revs on a shift, matic CVT never does", () => {
  const rpm = (kind, v) => rideRpmTarget(kind, v, 1);
  const edge = shiftPoint("bebek");
  assert(rpm("bebek", edge + 0.05) < rpm("bebek", edge - 0.05), "1st -> 2nd shift");
  for (let v = 0; v < 10; v += 0.5) assert(rpm("matic", v + 0.5) >= rpm("matic", v));
});

test("models map to distinct characters; bebek above car above truck", () => {
  assert.equal(rideEngineKind("motorcycle"), "matic");
  assert.equal(rideEngineKind("scooter"), "matic");
  assert.equal(rideEngineKind("sport-bike"), "sporty");
  assert.equal(rideEngineKind("mpv"), "car");
  const at = (kind) => rideEngineParams(kind, 5, 0.5, false, 0.5).pitch;
  assert(at("bebek") > at("car") && at("car") > at("truck"));
});

test("brake squeal only while braking above 3 m/s; values stay finite", () => {
  assert.equal(rideEngineParams("car", 8, 0, false, 0.6).squeal, 0);
  assert.equal(rideEngineParams("car", 1.5, 0, true, 0.1).squeal, 0);
  assert(rideEngineParams("car", 8, 0, true, 0.6).squeal > 0);
  for (const v of Object.values(rideEngineParams("truck", NaN, Infinity, true, NaN)))
    assert(Number.isFinite(v));
  assert(Number.isFinite(rideRpmTarget("bajaj", NaN, NaN)));
});

test("gearbox climbs one gear at a time with speed; CVT stays in 0", () => {
  let last = 0;
  for (let v = 0; v <= 100 / 3.6; v += 0.25) {
    const g = rideGear("sport-car", v);
    assert(g === last || g === last + 1, `no skipped gear at ${v}`);
    last = g;
  }
  assert.equal(last, 5, "default sport gearbox tops out in 6th");
  assert.equal(rideGear("sport-car", -6), rideGear("sport-car", 6), "reverse uses |speed|");
  assert.equal(rideGear("matic", 9), 0);
});

test("held gear does not hunt when speed jitters around a shift point", () => {
  const edge = shiftPoint("sport-car");
  let gear = holdRideGear("sport-car", edge + 0.05, 0);
  assert.equal(gear, 1, "upshifts at the boundary");
  for (const v of [edge - 0.1, edge + 0.05, edge - 0.2, edge + 0.1])
    gear = holdRideGear("sport-car", v, gear);
  assert.equal(gear, 1, "small dips below the boundary keep 2nd");
  assert.equal(holdRideGear("sport-car", edge * 0.5, 1), 0, "a real slowdown downshifts");
  assert.equal(holdRideGear("sport-car", 9.9, 0), 1, "one gear per step");
  assert.equal(holdRideGear("matic", 9, 0), 0);
});

test("engine layers crossfade with equal power between neighbouring loops", async () => {
  const { layerWeights } = await import("../src/game/audio/engine-layers.ts");
  const revs = [0, 0.33, 0.66, 1];
  assert.deepEqual(
    layerWeights(revs, 0).map((w) => +w.toFixed(3)),
    [1, 0, 0, 0],
  );
  assert.deepEqual(
    layerWeights(revs, 1).map((w) => +w.toFixed(3)),
    [0, 0, 0, 1],
  );
  const mid = layerWeights(revs, 0.495);
  assert(Math.abs(mid[1] ** 2 + mid[2] ** 2 - 1) < 1e-9, "constant power");
  assert.equal(mid[0] + mid[3], 0, "only the two neighbours play");
});

test("parked revs follow each pedal car's voice with no drive load or gear change", () => {
  for (const hz of [20, 60, 120]) {
    const dt = 1 / hz;
    const profiles = new Set();
    for (const model of RIDE_MODELS) {
      const spec = vehiclePerformance(model);
      const box = createGearbox(rideEngineKind(model), 0, spec.topKmh, model);
      if (bikeModel(model) || spec.electric) {
        assert(!box.parkedRev && !box.blowOff, model);
        continue;
      }
      if (
        model === "sport" ||
        model === "cung-velocity" ||
        model === "cung-supra" ||
        model === "cung-eclipse-gsx" ||
        model === "cung-nsx" ||
        model === "cung-rx7"
      ) {
        assert(box.blowOff && !box.parkedRev, model);
        continue;
      }
      const rev = box.parkedRev;
      assert(rev && !box.blowOff, model);
      const voice = [rev.limit, rev.rise, rev.pitch, rev.brightness].join();
      assert(!profiles.has(voice), model);
      profiles.add(voice);
      for (let i = 0; i < 2 * hz; i++) {
        stepGearbox(box, 0, 0, true, dt);
        stepStationaryRev(box, true, true, 0, dt);
        assert.equal(box.load, 0);
        assert.equal(box.gear, 0);
        assert.equal(box.upshiftAge, Infinity);
      }
      assert.equal(box.rpm, rev.limit, model);
      assert.equal(rev.mix, 1);
      for (let i = 0; i < 3 * hz; i++) {
        const last = box.rpm;
        stepGearbox(box, 0, 0, true, dt);
        stepStationaryRev(box, true, false, 0, dt);
        assert(box.rpm <= last);
      }
      assert(box.rpm < 0.11);
      assert.equal(rev.mix, 0);
    }
  }
});

test("a turbo car vents once per neutral lift and never when leaving the line on gas", () => {
  for (const model of [
    "sport",
    "cung-velocity",
    "cung-supra",
    "cung-nsx",
    "cung-eclipse-gsx",
    "cung-rx7",
  ]) {
    const box = createGearbox("sport-car", 0, vehiclePerformance(model).topKmh, model);
    const valve = box.blowOff;
    const pedals = (stopped, launch, throttle = 0) =>
      stepStationaryRev(box, stopped, launch, throttle, 0.02);
    pedals(true, false);
    assert.equal(valve.age, Infinity);
    box.rpm = 0.28;
    pedals(true, true);
    pedals(true, false);
    assert.equal(valve.age, 0);
    pedals(true, false);
    assert.equal(valve.age, 0.02);
    pedals(true, true);
    pedals(true, false, 1);
    pedals(false, false, 1);
    pedals(false, false);
    assert.equal(valve.age, Infinity);
    // Rising RPM with the dashboard still reading zero also counts as a blip.
    pedals(true, false, 1);
    pedals(true, false);
    assert.equal(valve.age, 0);
  }
});
