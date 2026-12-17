import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createGearbox,
  rideEngineKind,
  rideEngineParams,
  stepGearbox,
} from "../src/game/audio/ride-engine-params.ts";
import { vehicleSound } from "../src/game/audio/vehicle-sound.ts";
import { SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";
import { combustionRunning } from "../src/game/traffic/traffic-math.ts";
import { approachingBoundary } from "../src/game/vehicles/boundary.ts";
import { RIDE_MODELS, VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { EXHAUST_TIPS } from "../src/game/vehicles/exhaust-tips.ts";
import { advanceRide, bikeModel, rideCurvature } from "../src/game/vehicles/model.ts";
import { rideSpeedLimit, vehiclePerformance } from "../src/game/vehicles/performance.ts";

const gas = { throttle: 1, steer: 0, brake: false };
const start = { x: 0, y: 0, z: 0, speed: 0, yaw: 0 };
const variants = [
  ...RIDE_MODELS.filter((m) => !bikeModel(m)).map((m) => [m]),
  ["van"],
  ["truck", "#d6c471"],
  ["pickup", "#d9dee0"],
  ["viar", "#2f6fb0"],
];

test("engine-off cars emit no exhaust or motor sound while rolling tires still make noise", () => {
  const pose = { x: 0, z: 0, dx: 1, dz: 0, speed: 6, kind: "car", visualKind: "sedan" };
  assert(combustionRunning(pose), "NPC traffic has no ignition switch");
  assert(combustionRunning({ ...pose, engineOn: true }));
  assert(!combustionRunning({ ...pose, engineOn: true, visualKind: "city-car" }));
  for (const speed of [0, 6]) {
    const running = combustionRunning({ ...pose, speed, engineOn: false });
    assert.equal(running, false);
    const sound = vehicleSound(speed, pose.kind, !running);
    assert.equal(sound.motor, 0);
    assert.equal(sound.tires, vehicleSound(speed, pose.kind).tires);
  }
});

test("each road model and cargo variant reaches its own normal and NOS limits", () => {
  const seen = new Set();
  for (const [model, stock] of variants) {
    const perf = vehiclePerformance(model, stock);
    const { topKmh, nosKmh, sport } = perf;
    assert(!seen.has(topKmh), model);
    seen.add(topKmh);
    assert.equal(nosKmh, topKmh + 10);
    assert(nosKmh <= 220);
    assert(nosKmh / 3.6 <= rideSpeedLimit(model));
    if (nosKmh > 126) assert((nosKmh + 1) / 3.6 > rideSpeedLimit(model));
    assert.equal(sport, Boolean(EXHAUST_TIPS[model]), model);
    assert.equal(sport, rideEngineKind(model) === "sport-car");
    for (const hz of [20, 60, 120]) {
      let p = start;
      const tick = (boost, controls = gas) => advanceRide(p, controls, 1 / hz, boost, false, perf);
      for (let i = 0; i < 15 * hz; i++) p = tick(false);
      assert(Math.abs(p.speed * 3.6 - topKmh) < 0.001, model);
      for (let i = 0; i < 2.2 * hz; i++) p = tick(true);
      assert(Math.abs(p.speed * 3.6 - nosKmh) < 0.001, model);
      for (let i = 0; i < 2 * hz; i++) p = tick(false);
      assert(Math.abs(p.speed * 3.6 - topKmh) < 0.001, model);
      const stopTime = topKmh <= 126 ? 2 : 3;
      for (let i = 0; i < stopTime * hz; i++) p = tick(true, { ...gas, brake: true });
      assert.equal(p.speed, 0);
      for (let i = 0; i < 2 * hz; i++) p = tick(true, { ...gas, throttle: -1 });
      assert.equal(p.speed, -3);
    }
  }
});

test("the Spider runs at 210 km/h and can stop from 220 km/h with NOS", () => {
  const spec = vehiclePerformance("cung-velocity");
  assert.equal(spec.topKmh, 210);
  assert.equal(spec.nosKmh, 220);
  for (const hz of [20, 60, 120]) {
    let p = { ...start, speed: 220 / 3.6 };
    for (let i = 0; i < 3 * hz; i++)
      p = advanceRide(p, { ...gas, brake: true }, 1 / hz, true, false, spec);
    assert.equal(p.speed, 0);
    assert(p.z > 0 && p.z < 80, String(p.z));
  }
});

test("the city edge warning gives more room to brake at high speed", () => {
  const car = { ...start, x: 650, yaw: Math.PI / 2 };
  const half = VEHICLE_DEFINITIONS["cung-velocity"].collision.half;
  assert(!approachingBoundary({ ...car, speed: 20 }, half));
  assert(approachingBoundary({ ...car, speed: 220 / 3.6 }, half));
  assert(!approachingBoundary({ ...car, speed: 220 / 3.6, yaw: -Math.PI / 2 }, half));
});

test("published limits and sport classification match Cung Motor", () => {
  const doc = readFileSync(new URL("../docs/kecepatan-kendaraan.md", import.meta.url), "utf8");
  const cars = SHOWROOM_EXHIBITS.filter((v) => !bikeModel(v.model));
  const sport = [],
    ordinary = [];
  for (const v of cars) {
    const spec = vehiclePerformance(v.model);
    assert.equal(spec.sport, v.category === "Mobil sport", v.name);
    const label = spec.electric ? "Biasa · Listrik" : spec.sport ? "Sport" : "Biasa";
    assert(
      doc.includes(["", v.name, label, spec.topKmh, spec.nosKmh, ""].join(" | ").trim()),
      v.name,
    );
    (spec.sport ? sport : ordinary).push(spec.acceleration);
  }
  assert(Math.min(...sport) > Math.max(...ordinary));
  assert(rideCurvature(1, 23, false, true) > rideCurvature(1, 23, false));
  assert.equal(rideCurvature(1, 0, false, true), rideCurvature(1, 0, false));
});

test("every sports gearbox signals one short upshift per gear, independent of Web Audio", () => {
  for (const model of Object.keys(EXHAUST_TIPS)) {
    const perf = vehiclePerformance(model);
    for (const hz of [20, 60, 120]) {
      const box = createGearbox(rideEngineKind(model), 0, perf.topKmh);
      let p = start;
      const pulses = [];
      for (let i = 0; i < hz * 12; i++) {
        p = advanceRide(p, gas, 1 / hz, false, false, perf);
        const before = box.gear;
        stepGearbox(box, p.speed, 1, false, 1 / hz);
        if (box.upshiftAge === 0) {
          assert.equal(box.gear, before + 1);
          pulses.push(box.gear);
        }
      }
      assert.deepEqual(pulses, [1, 2, 3], model);
      for (const speed of [p.speed, 14, 6, 0, -3]) {
        stepGearbox(box, speed, 0, true, 1 / hz);
        assert(box.upshiftAge > 0.17);
      }
      const joining = createGearbox(box.kind, p.speed, perf.topKmh);
      assert.equal(joining.upshiftAge, Infinity);
      assert.equal(joining.gear, 3);
    }
  }
});

test("only the Wuling has a silent single-speed drive, including ambient traffic", () => {
  assert.deepEqual(
    RIDE_MODELS.filter((m) => vehiclePerformance(m).electric),
    ["city-car"],
  );
  assert.equal(rideEngineKind("city-car"), "electric");
  assert.equal(rideEngineKind("baja-ev"), "car");
  const spec = vehiclePerformance("city-car");
  const box = createGearbox("electric", 0, spec.topKmh);
  for (let speed = 0; speed <= spec.nosKmh / 3.6; speed += 0.25) {
    stepGearbox(box, speed, 1, false, 0.05);
    assert.equal(box.gear, 0);
    assert.equal(box.upshiftAge, Infinity);
    assert.equal(rideEngineParams(box.kind, speed, 1, false, box.rpm).motor, 0);
    assert.equal(vehicleSound(speed, "car", true).motor, 0);
  }
  assert(vehicleSound(10, "car", true).tires > 0);
  assert(rideEngineParams("electric", 15, 0, true, box.rpm).squeal > 0);
});
