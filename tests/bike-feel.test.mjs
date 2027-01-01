import test from "node:test";
import assert from "node:assert/strict";
import {
  carSprings,
  plantWheels,
  roadTremor,
  speedLens,
  stepSuspension,
  suspension,
  windRush,
} from "../src/game/vehicles/bike-feel.ts";

function ride(seconds, fps, speedAt, riseAt = () => 0) {
  const s = suspension();
  const trace = [];
  for (let i = 1; i <= seconds * fps; i++) {
    const t = i / fps;
    stepSuspension(
      s,
      { speed: speedAt(t - 1 / fps) },
      { speed: speedAt(t), rise: riseAt(t) },
      1 / fps,
    );
    trace.push({ t, dive: s.dive, heave: s.heave });
  }
  return trace;
}

test("the fork dives under braking, the tail squats under drive and both settle", () => {
  const brake = ride(3, 60, (t) => Math.max(0, 20 - 9 * t));
  assert.ok(Math.max(...brake.map((s) => s.dive)) > 0.04);
  assert.ok(Math.abs(brake.at(-1).dive) < 0.02);
  const drive = ride(1.5, 60, (t) => 6 * t);
  assert.ok(drive.at(-1).dive < -0.015);
  assert.ok(Math.abs(ride(2, 60, () => 15).at(-1).dive) < 1e-9);
});

test("a bump throws the body and the spring returns it at any frame rate", () => {
  const rise = (t) => (t > 0.2 && t < 0.4 ? 1.5 : 0);
  const [slow, fast] = [30, 120].map((fps) => ride(2, fps, () => 12, rise));
  for (const run of [slow, fast]) {
    const travel = run.map((s) => s.heave);
    assert.ok(Math.min(...travel) < -0.004 && Math.max(...travel) > 0.004);
    assert.ok(Math.abs(run.at(-1).heave) < 0.001);
  }
  const brake = (fps) => ride(1, fps, (t) => 20 - 8 * t).at(-1).dive;
  assert.ok(Math.abs(brake(30) - brake(120)) < 0.004);
});

test("tyres stay on the road while the body moves", () => {
  const s = { ...suspension(), dive: 0.06, heave: 0.03 };
  const wheels = [
    [0, 0.3, -0.7],
    [0, 0.3, 0.7],
  ];
  const offsets = plantWheels(wheels, s, [0.01, 0]);
  wheels.forEach(([, , z], i) => {
    const ground = offsets[i] + s.heave - z * Math.sin(s.dive);
    assert.ok(Math.abs(ground - (i ? 0 : 0.01)) < 1e-9);
  });
});

test("the lens, wind and tremor grow smoothly with speed and rest when parked", () => {
  assert.equal(speedLens(0, 180), 0);
  assert.equal(speedLens(200 / 3.6, 180), 15);
  assert.ok(speedLens(15, 180) < speedLens(30, 180));
  // A 330 km/h car must not need 300 km/h before anything happens.
  assert.equal(speedLens(200 / 3.6, 330), 15);
  assert.ok(Math.abs(carSprings({ ...suspension(), dive: 0.07 }).dive) < 0.035);
  assert.equal(windRush(8), 0);
  for (const t of [0.1, 2.7]) {
    assert.equal(Math.abs(roadTremor(t, 0, 1).pitch), 0);
    assert.ok(Math.abs(roadTremor(t, 40, 1).pitch) < 0.01);
  }
});
