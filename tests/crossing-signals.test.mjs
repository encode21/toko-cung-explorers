import { test } from "node:test";
import assert from "node:assert/strict";
import { CROSSWALKS } from "../src/game/world/outdoor-layout.ts";
import { crossingPhase } from "../src/game/traffic/crossing-signals.ts";
import { crossingStopGap, pedestrianStopGap } from "../src/game/traffic/crossing-stop.ts";
import { crossingGap } from "../src/game/npc/ambient-profiles.ts";

test("perpendicular traffic alternates with an all-red clearance and a shared walk phase", () => {
  const green = new Set();
  for (let t = 0; t < 182_000; t += 100) {
    const x = crossingPhase(t, "x"),
      z = crossingPhase(t, "z");
    assert(x.vehicle === "red" || z.vehicle === "red");
    assert.equal(x.pedestrian, z.pedestrian);
    if (x.pedestrian === "walk") assert.equal(x.vehicle + z.vehicle, "redred");
    if (x.vehicle === "green") green.add("x");
    if (z.vehicle === "green") green.add("z");
  }
  assert.equal(green.size, 2);
  for (const t of [9_000, 10_499, 17_500, 18_999])
    assert.equal(crossingPhase(t, "x").vehicle + crossingPhase(t, "z").vehicle, "redred");
});

test("pedestrian stops leave two metres ahead of the bumper for short and long vehicles", () => {
  const player = { x: 27, z: 21.6 };
  for (const halfLength of [1.7, 2.65, 3.18]) {
    const car = { x: 40, z: 21.6, dx: -1, dz: 0, speed: 6, halfLength };
    const travel = pedestrianStopGap(car, player);
    car.x -= travel;
    assert.ok(Math.abs(car.x - halfLength - player.x - 2) < 1e-6);
    assert.ok(pedestrianStopGap({ ...car, speed: 0 }, player) < 1e-6);
    assert.equal(pedestrianStopGap(car, { ...player, x: 26, z: 24.8 }), Infinity);
    assert.equal(pedestrianStopGap(car, { ...player, x: 36 }), Infinity);
    assert.equal(pedestrianStopGap(car, { ...player, y: 5.8 }), Infinity);
  }
});

test("a pedestrian entering close stops travel immediately and a zebra covers the next lane", () => {
  const car = { x: 96, z: 18.4, dx: 1, dz: 0, speed: 6, halfLength: 2.5, halfWidth: 1.1 };
  assert.equal(pedestrianStopGap(car, { x: 99, z: 20 }), 0);
  assert.equal(pedestrianStopGap(car, { x: 104, z: 21.6 }), 1.5);
  assert.equal(pedestrianStopGap(car, { x: 104, z: 23 }), Infinity);
});

test("stop gaps follow the light facing the vehicle and amber allows safe clearance", () => {
  const east = { x: 90, z: 17.2, dx: 1, dz: 0, speed: 5, halfLength: 5.5 };
  const south = { x: -28.4, z: -3, dx: 0, dz: 1, speed: 5, halfLength: 5.5 };
  assert.equal(crossingStopGap(east, 0), Infinity);
  assert(Number.isFinite(crossingStopGap(south, 0)));
  assert(Number.isFinite(crossingStopGap(east, 15_000)));
  assert.equal(crossingStopGap(south, 15_000), Infinity);
  assert.equal(crossingStopGap({ ...east, x: 94 }, 7_000), Infinity);
  assert(Number.isFinite(crossingStopGap({ ...east, x: 80 }, 7_000)));
});

test("vehicles clear an exit zebra after entering on green but still yield to the walk phase", () => {
  const east = { x: -32, z: 18.4, dx: 1, dz: 0, speed: 3.5 };
  const turningNorth = { x: -31.6, z: 19, dx: 0, dz: -1, speed: 3 };
  assert.ok(crossingStopGap(east, 11_000) > 40, "the next signal still applies");
  assert.equal(crossingStopGap(turningNorth, 0), Infinity);
  assert.ok(crossingStopGap({ ...east, x: -43 }, 11_000) < 20);
  assert.ok(Number.isFinite(crossingStopGap({ ...turningNorth, z: 36 }, 0)));
  for (const ms of [76_500, 89_000]) {
    assert.ok(crossingStopGap(east, ms) < 10);
    assert.ok(Number.isFinite(crossingStopGap(turningNorth, ms)));
  }
});

test("shorter turns keep ordinary reds to 10 and 12 seconds without shortening pedestrian clearance", () => {
  for (const axis of ["x", "z"]) {
    const red = axis === "x" ? 10_000 : 12_000;
    const reds = [];
    let since = null;
    for (let t = 0; t < 182_000; t += 100) {
      const phase = crossingPhase(t, axis).vehicle;
      if (phase !== "red") {
        if (since !== null) reds.push(t - since);
        since = null;
      } else if (t && crossingPhase(t - 100, axis).vehicle !== "red") since = t;
    }
    assert.deepEqual(reds.slice(0, 7), [red, red, red, red + 15_000, red, red, red]);
  }
});

test("a pedestrian can finish crossing before the lights release traffic", () => {
  // Real route between Dek Nayla's two curb waiting points, at 1.2 m/s.
  const crossingTime = (14.8 / 1.2) * 1_000;
  let lastWalk;
  let sawAmber = false;
  for (let t = 0; t <= 122_000; t += 100) {
    const phase = crossingPhase(t);
    if (phase.pedestrian === "walk") {
      assert.equal(phase.vehicle, "red");
      lastWalk = t;
    } else if (phase.vehicle === "green" && lastWalk !== undefined) {
      assert.ok(t - lastWalk >= crossingTime);
    }
    if (phase.vehicle === "amber") sawAmber = true;
  }
  assert.ok(sawAmber && lastWalk !== undefined);
});

test("traffic stops before both edges on both road axes, with room for each bumper", () => {
  for (const cross of CROSSWALKS) {
    const x = (cross.minX + cross.maxX) / 2;
    const z = (cross.minZ + cross.maxZ) / 2;
    const roadX = cross.maxX - cross.minX < cross.maxZ - cross.minZ;
    for (const sign of [-1, 1]) {
      const dx = roadX ? sign : 0;
      const dz = roadX ? 0 : sign;
      for (const halfLength of [1, 2.05, 5.5]) {
        const fromCenter = 1.5 + 0.8 + halfLength;
        const pose = {
          x: x - dx * fromCenter,
          z: z - dz * fromCenter,
          dx,
          dz,
          halfLength,
          speed: 0,
        };
        assert.ok(crossingStopGap(pose) < 1e-8);
        assert.ok(
          Math.abs(crossingStopGap({ ...pose, x: pose.x - dx, z: pose.z - dz }) - 1) < 1e-8,
        );
        assert.ok(crossingStopGap({ ...pose, x, z }) > 0.1, "traffic on a zebra clears it");
        assert.equal(crossingGap(cross, 13, [pose]), true, "a stationary queue permits crossing");
        assert.equal(crossingGap(cross, 13, [{ ...pose, x, z }]), false, "occupied zebra");
        assert.equal(crossingGap(cross, 13, [{ ...pose, speed: 2 }]), false, "approaching vehicle");
      }
    }
  }
  assert.equal(crossingStopGap({ x: -43, z: 5, dx: 1, dz: 0, speed: 2 }), Infinity);
});
