import test from "node:test";
import assert from "node:assert/strict";
import {
  FRUIT_REGROW_MS,
  treeReady,
  kuliTarget,
  kuliGuidancePosition,
  kuliExpired,
  KULI_DELIVERIES,
  KULI_TIME_MS,
  KULI_STALLS,
  gangHasEmpang,
  EMPANG_LOCAL,
  FRUIT_TREES,
  FRUIT_STALL,
  FISH_STALL,
  KULI_TRUCK,
  MARKET_TRUCK,
} from "../src/game/easyjobs/model.ts";
import {
  BUILDING_LOTS,
  PARKING,
  ROADS,
  buildingBounds,
  contains,
  intersects,
  rect,
} from "../src/game/world/outdoor-layout.ts";

test("fruit regrows only after the cooldown", () => {
  assert.equal(treeReady(undefined, 5), true);
  assert.equal(treeReady(1000, 1000 + FRUIT_REGROW_MS - 1), false);
  assert.equal(treeReady(1000, 1000 + FRUIT_REGROW_MS), true);
});

test("kuli job targets the stalls in order and expires after the time limit", () => {
  const job = { startedAt: 0, done: 0, carrying: false };
  for (let i = 0; i < KULI_DELIVERIES; i++)
    assert.deepEqual(kuliTarget({ ...job, done: i }), KULI_STALLS[i % KULI_STALLS.length]);
  assert.equal(kuliExpired(job, KULI_TIME_MS), false);
  assert.equal(kuliExpired(job, KULI_TIME_MS + 1), true);
  assert.deepEqual(kuliGuidancePosition(job), KULI_TRUCK);
  assert.deepEqual(kuliGuidancePosition({ ...job, carrying: true }), [101, 0, 4.6]);
});

test("the market truck leaves the shared pickup ring and the west parking bays clear", () => {
  const {
    position: [x, , z],
    yaw,
    collision: {
      half: [width, , length],
    },
  } = MARKET_TRUCK;
  const [px, , pz] = KULI_TRUCK;
  // Local -Z is the open rear. The player must reach the marker from the stalls.
  const tailX = x - Math.sin(yaw) * length,
    tailZ = z - Math.cos(yaw) * length;
  assert.ok(Math.abs(tailX - px) < 0.01);
  assert.ok(pz - tailZ > 1.1 && pz - tailZ < 2.8);
  const footprint = rect(x, z, width * 2, length * 2);
  for (const area of [...PARKING, ...ROADS, ...BUILDING_LOTS.map(buildingBounds)]) {
    assert.equal(intersects(footprint, area), false);
  }
});

test("empang rule is deterministic, only some gangs, none for temporary gangs", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(gangHasEmpang), [false, false, true, false, false, true]);
  assert.equal(gangHasEmpang(-3), false);
  assert.equal(gangHasEmpang(9), gangHasEmpang(9));
});

test("easy-job props stay clear of building lots", () => {
  const points = [
    ...FRUIT_TREES.map((t) => ({ x: t.x, z: t.z })),
    ...[FRUIT_STALL, FISH_STALL, KULI_TRUCK, ...KULI_STALLS].map((p) => ({ x: p[0], z: p[2] })),
  ];
  for (const p of points)
    for (const lot of BUILDING_LOTS)
      assert.equal(
        contains(buildingBounds(lot), p, -1.5),
        false,
        `${JSON.stringify(p)} vs ${lot.id}`,
      );
});

test("empang sits between the lane gate and the first houses", () => {
  assert.ok(EMPANG_LOCAL.z + EMPANG_LOCAL.rz + 0.8 < 3);
  assert.ok(EMPANG_LOCAL.x - EMPANG_LOCAL.rx > 8);
});
