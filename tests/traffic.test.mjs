import { test } from "node:test";
import { queuedLane } from "../src/game/traffic/route-safety.ts";
import { circuitTarget, reconcileProgress } from "../src/game/traffic/traffic-protocol.ts";
import assert from "node:assert/strict";
import {
  atTrafficHeight,
  impactVelocity,
  vehicleOverlaps,
  canImpact,
  approachSpeed,
  HIT_SECONDS,
  skidOf,
  INVULNERABILITY,
  driverClearance,
  trafficDelay,
} from "../src/game/traffic/traffic-math.ts";

test("a moving city car crosses the lap boundary without waiting for the next phone packet", () => {
  let distance = 99;
  for (let i = 1; i <= 16; i++) {
    const target = 99 + i * 0.25;
    const remote = i < 10 ? target : target % 100;
    const next = reconcileProgress(
      distance,
      circuitTarget(distance, remote, 100),
      Infinity,
      1 / 30,
      7.5,
    );
    assert.ok(Math.abs(next - distance - 0.25) < 1e-6);
    distance = next % 100;
  }
  assert.equal(reconcileProgress(99.9, 101, 100, 1 / 30, 7.5), 100);
  assert.equal(reconcileProgress(24, 24, 100, 1 / 30, 0), 24);
});

test("NPC waits for a driver backing away after contact, including a pause to steer", () => {
  const npc = { x: 0, z: 0, dx: 0, dz: 1, speed: 0, halfLength: 2.6 };
  const car = { ...npc, dz: -1, z: 5.3 };
  const cars = new Map([["ride-player", car]]);
  const hold = { until: 0 };
  const room = (now) => driverClearance(npc, cars, hold, now);
  assert.equal(room(0), 0);
  car.speed = -1;
  for (let t = 1; t <= 8; t++) {
    car.z += 1;
    assert.equal(room(t), 0, "do not follow the reversing car");
  }
  Object.assign(car, { speed: 0, x: 4, dx: 1, dz: 0 });
  assert.equal(room(10), 0);
  assert.equal(room(11), Infinity, "resume when the turn is complete");
});

test("NPC leaves reversing space behind a stopped car and respects separate lanes and decks", () => {
  const npc = { x: 0, z: 0, dx: 1, dz: 0, speed: 10, halfLength: 2 };
  const car = { ...npc, speed: 0, halfLength: 3, x: 14 };
  const cars = new Map([
    ["ride-a", car],
    ["npc", { ...npc, x: 5 }],
  ]);
  const clearance = () => driverClearance(npc, cars, { until: 0 }, 1);
  assert.equal(clearance(), 3);
  car.speed = -2;
  assert.equal(clearance(), 1);
  car.x -= 1;
  assert.equal(clearance(), 0);
  car.z = 3.2;
  assert.equal(clearance(), Infinity);
  Object.assign(car, { z: 0, y: 5 });
  assert.equal(clearance(), Infinity);
});

test("Malang traffic stays stopped through slow frames and clock corrections, then resumes gradually", () => {
  let time = 500,
    lag = 0;
  for (const elapsed of [0.02, 0.5, -0.08, 0.15, 2, 0.016]) {
    time += elapsed;
    lag = trafficDelay(lag, elapsed, 0, 0.12);
    assert.ok(Math.abs(time - lag - 500) < 1e-8);
  }
  const resumed = time + 0.05 - trafficDelay(lag, 0.05, 1, 0.12);
  assert.ok(resumed > 500 && resumed < 500.06);
});

test("car impact is moderate fall-knock; truck launches farther", () => {
  const pose = { x: 0, z: 0, dx: 1, dz: 0, speed: 6 };
  assert.equal(vehicleOverlaps({ x: 1, z: 0 }, pose), true);
  const car = impactVelocity({ x: 1, z: 0 }, { ...pose, kind: "car" });
  const truck = impactVelocity({ x: 1, z: 0 }, { ...pose, kind: "truck" });
  assert.ok(car.x > 0 && car.y > 0);
  assert.ok(Math.hypot(car.x, car.z) <= 7);
  assert.ok(Math.hypot(truck.x, truck.z) > Math.hypot(car.x, car.z));
  assert.ok(truck.y > car.y);
  assert.ok(HIT_SECONDS > 2 && HIT_SECONDS < INVULNERABILITY);
});

test("impact cooldown and city braking are bounded", () => {
  assert.equal(canImpact(3, 0), true);
  assert.equal(canImpact(1, 0), false);
  assert.ok(approachSpeed(6, 0, 0.05) < 6);
  assert.ok(approachSpeed(0, 6, 0.05) > 0);
});

test("NPC falls, stays down, and returns to its safe standing point", async () => {
  const { npcImpactPose, npcAirTime, npcKnockPower, NPC_KNOCK_SECONDS, NPC_KNOCK_COOLDOWN } =
    await import("../src/game/traffic/npc-impact.ts");
  assert.ok(npcImpactPose(0.2).lift > 0);
  assert.ok(npcImpactPose(0.6).lean < -1.4);
  assert.equal(npcImpactPose(1).lift, 0);
  assert.ok(npcImpactPose(2.4).slide < npcImpactPose(1.2).slide, "gets up and walks back");
  // Harder hits throw further and higher, and land before the NPC gets up.
  const soft = npcKnockPower(1.5, 0),
    hard = npcKnockPower(8, 0);
  assert.ok(npcImpactPose(1.5, hard).slide > npcImpactPose(1.5, soft).slide * 2);
  assert.ok(npcImpactPose(0.4, hard).lift > npcImpactPose(0.4, soft).lift);
  assert.ok(npcAirTime(hard) < NPC_KNOCK_SECONDS - 0.6);
  assert.ok(Math.abs(npcImpactPose(0.3, hard).lean) <= 1.45);
  const air = npcAirTime(hard);
  const before = npcImpactPose(air - 1e-4, hard).lean,
    after = npcImpactPose(air + 1e-4, hard).lean;
  assert.ok(
    Math.abs((((before - after) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) < 0.01 ||
      Math.abs(((((before - after) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - 2 * Math.PI) <
        0.01,
  );
  assert.deepEqual(npcImpactPose(NPC_KNOCK_SECONDS), { lift: 0, lean: 0, slide: 0 });
  assert.ok(NPC_KNOCK_COOLDOWN > NPC_KNOCK_SECONDS);
});

test("road cars neither hit nor obstruct actors on the JPO or below street level", () => {
  const car = { x: 2.5, z: 20, dx: 0, dz: 1, speed: 5 };
  for (const y of [5.83, 7.83, -13.17]) {
    const actor = { x: 2.5, y, z: 20 };
    assert.equal(atTrafficHeight(actor), false);
    assert.equal(vehicleOverlaps(actor, car, 0.6), false);
  }
  for (const y of [0.83, 1.03, 2.2]) assert.equal(vehicleOverlaps({ x: 2.5, y, z: 20 }, car), true);
});

test("a blocked city lane suppresses spawns without stopping a free lane", () => {
  const start = { x: 0, z: 0, dx: 1, dz: 0, speed: 0 };
  const cars = [10, 20, 30].map((x) => ({ ...start, x }));
  assert.ok(queuedLane(start, cars));
  assert.ok(!queuedLane({ ...start, z: 3 }, cars));
  assert.ok(!queuedLane({ ...start, dx: -1 }, cars));
  cars[2].speed = 3;
  assert.ok(!queuedLane(start, cars));
});

test("only an emergency stop locks the tyres", () => {
  assert.equal(skidOf(10, 8), 0);
  assert.equal(skidOf(1.5, 0), 0);
  assert.ok(skidOf(5, 0) > 0.5);
  assert.equal(skidOf(12, 0), 0.9);
});
