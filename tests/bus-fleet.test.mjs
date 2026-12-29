import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CITY_FLEET,
  fleetPose,
  fleetVehicle,
  followFleetClock,
  stepFleetDelay,
} from "../src/game/world/bus-fleet.ts";
import { BUS_STOPS } from "../src/game/world/bus-routes.ts";
import { BUS_TIMETABLE } from "../src/game/world/bus-timetable.ts";
import { vehiclesOverlap } from "../src/game/traffic/traffic-math.ts";

// Bus footprint 2.5 x 11 m; a corner of one inside the other means they touch.
const inside = (p, x, z) => {
  const dx = x - p.x,
    dz = z - p.z;
  const along = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw);
  const across = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw);
  return Math.abs(along) < 5.5 && Math.abs(across) < 1.25;
};
const corners = (p) =>
  [-1, 1].flatMap((l) =>
    [-1, 1].map((w) => [
      p.x + Math.sin(p.yaw) * 5.5 * l + Math.cos(p.yaw) * 1.25 * w,
      p.z + Math.cos(p.yaw) * 5.5 * l - Math.sin(p.yaw) * 1.25 * w,
    ]),
  );
const bodiesTouch = (a, b) =>
  corners(b).some(([x, z]) => inside(a, x, z)) || corners(a).some(([x, z]) => inside(b, x, z));

test("bus playback absorbs clock corrections while following real stops and timetable resets", () => {
  let previous = 5000;
  for (let i = 1; i <= 60; i++) {
    const target = 5000 + (i * 1000) / 60 + (i % 2 ? 80 : -80);
    const next = followFleetClock(previous, target, 1, 1 / 60);
    assert.ok(next - previous >= 8 && next - previous <= 21);
    previous = next;
  }
  assert.equal(followFleetClock(previous, 6000, 0, 1 / 60), 6000);
  assert.equal(followFleetClock(previous, 20000, 1, 1 / 60), 20000);
});

test("TransCung fleet dwells at every halte on schedule and keeps its distance", () => {
  const { cycleMs, offsets } = BUS_TIMETABLE;
  for (const { shift } of CITY_FLEET)
    for (const stop of ["kota", "gerbang", "pasar"]) {
      const at = fleetPose(shift, shift * cycleMs + offsets[stop] + 5000, BUS_TIMETABLE);
      assert.equal(at.speed, 0);
      assert.equal(at.door, 1);
      assert.ok(Math.hypot(at.x - BUS_STOPS[stop].pose.x, at.z - BUS_STOPS[stop].pose.z) < 0.01);
    }
  // Continuous motion, and never on top of the boardable bus's timetable slot or each other.
  let prev = fleetPose(CITY_FLEET[0].shift, 0, BUS_TIMETABLE);
  for (let now = 100; now < cycleMs * 2; now += 100) {
    const poses = [0, ...CITY_FLEET.map((b) => b.shift)].map((s) =>
      fleetPose(s, now, BUS_TIMETABLE),
    );
    assert.ok(Math.hypot(poses[1].x - prev.x, poses[1].z - prev.z) < 3, `jump at ${now}`);
    prev = poses[1];
    for (let a = 0; a < poses.length; a++)
      for (let b = a + 1; b < poses.length; b++)
        assert.ok(!bodiesTouch(poses[a], poses[b]), `overlap ${now}`);
  }
});

test("a fleet bus waits behind a car in its lane instead of driving through it", () => {
  const shift = CITY_FLEET[0].shift;
  // The kota -> gerbang leg heads west in the lane at z = 22.8, past the outdoor stage.
  const begin = shift * BUS_TIMETABLE.cycleMs + BUS_TIMETABLE.dwellMs - 1000;
  const parked = { x: -20, z: 21.6, dx: -1, dz: 0, speed: 0, halfWidth: 0.92, halfLength: 2.3 };
  const run = (id, removeAt, seconds) => {
    const delay = { at: begin, lag: 0, held: 0 };
    let hit = false,
      prev = fleetPose(shift, begin, BUS_TIMETABLE);
    for (let t = 16; t < seconds * 1000; t += 16) {
      stepFleetDelay(delay, shift, begin + t, BUS_TIMETABLE, t < removeAt ? [[id, parked]] : []);
      const pose = fleetPose(shift, begin + t - delay.lag, BUS_TIMETABLE);
      assert.ok(Math.hypot(pose.x - prev.x, pose.z - prev.z) < 0.4, `jump at ${t}`);
      prev = pose;
      if (t < removeAt && vehiclesOverlap(fleetVehicle(pose), parked)) hit = true;
    }
    return { hit, lag: delay.lag, pose: prev };
  };
  const held = run("ride-1", Infinity, 60);
  assert.equal(held.hit, false);
  assert.ok(held.pose.x > parked.x + 7, "the bus stops behind the car");
  assert.ok(held.lag > 20_000);
  // Once the car leaves, the bus drives on and is back on its timetable.
  const freed = run("ride-1", 20_000, 150);
  assert.equal(freed.hit, false);
  assert.ok(freed.lag < 1);
  for (const id of ["city-north", "transjakarta-ride", "transcung-3"]) {
    const queue = run(id, 35_000, 65);
    assert.equal(queue.hit, false, id + " remains solid after a long red");
    assert.ok(queue.pose.z > 25, "continues after the blocker leaves");
  }
});

test("a long red or a suspended tab cannot advance a fleet bus through a stop line", () => {
  const { shift } = CITY_FLEET[0];
  const start = shift * BUS_TIMETABLE.cycleMs + BUS_TIMETABLE.dwellMs + 2000;
  const delay = { at: start, lag: 0 };
  for (const elapsed of [16, 50, 5000, 42000]) {
    assert.equal(stepFleetDelay(delay, shift, start + elapsed, BUS_TIMETABLE, [], 0), 0);
    assert.equal(delay.lag, elapsed);
  }
  assert.ok(stepFleetDelay(delay, shift, start + 42100, BUS_TIMETABLE, []) > 0);
});
