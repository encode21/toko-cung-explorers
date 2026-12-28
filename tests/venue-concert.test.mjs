import test from "node:test";
import assert from "node:assert/strict";
import { CONCERT_BENCHES, CONCERT_CENTER, atConcert } from "../src/game/club/venue-layout.ts";
import { BENCH_SEATS, benchSitPose } from "../src/game/world/street-props.ts";
import { availableBenchSeat, benchSeatClaims } from "../src/game/world/bench-occupancy.ts";

test("Cung Live benches face the stage and leave the dance floor clear", () => {
  assert.equal(CONCERT_BENCHES.length, 6);
  for (const { x, z, yaw } of CONCERT_BENCHES) {
    const facing = (CONCERT_CENTER - x) * Math.sin(yaw) + (-8.35 - z) * Math.cos(yaw);
    assert.ok(facing > 0);
    assert.ok(Math.abs(x + facing * Math.sin(yaw) - CONCERT_CENTER) < 0.01);
    // Even the inside armrest remains outside the record on the plaza.
    assert.ok(Math.hypot(x - CONCERT_CENTER, z - 2.2) > 5.28 + 1.25);
  }
});

test("each Cung Live bench can seat two visitors without leaving the concert", () => {
  for (const { id } of CONCERT_BENCHES) {
    const pair = BENCH_SEATS.filter((seat) => seat.benchId === id);
    assert.deepEqual(
      pair.map((seat) => seat.id),
      [id, id + "-2"],
    );
    const [a, b] = pair.map((seat) => benchSitPose(seat, "explorer"));
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1);
    for (const { x, y, z } of [a, b]) assert.ok(atConcert([x, y, z]));
    const occupied = pair.map((seat) => ({ id: "visitor-" + seat.id, seatId: seat.id }));
    assert.equal(availableBenchSeat(pair[0], benchSeatClaims(occupied.slice(0, 1))), pair[1]);
    assert.equal(availableBenchSeat(pair[0], benchSeatClaims(occupied)), undefined);
  }
});
