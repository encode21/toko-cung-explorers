import test from "node:test";
import assert from "node:assert/strict";
import {
  BENCH_SEATS,
  BENCHES,
  CITY_BENCHES,
  benchSitPose,
} from "../src/game/world/street-props.ts";
import { GBK_BENCHES } from "../src/game/world/gbk-trees.ts";
import { restAreas } from "../src/game/touring/model.ts";
import {
  availableBenchSeat,
  benchSeatClaims,
  SHARED_SEATS,
} from "../src/game/world/bench-occupancy.ts";
import { SITES, siteAt } from "../src/game/venues/layout.ts";
import { VENUE_BENCHES, venueFurniture } from "../src/game/venues/seats.ts";

const [left, right] = BENCH_SEATS.filter((seat) => seat.benchId === CITY_BENCHES[0].id);
const claim = (id, seat) => ({ id, seatId: seat.id });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8);

test("physical city benches have two side-by-side seats each", () => {
  const ids = new Set(BENCH_SEATS.map((seat) => seat.id));
  assert.equal(ids.size, BENCH_SEATS.length);
  assert.equal(CITY_BENCHES.length, 6);
  for (const id of ["bench-road-west", "bench-road-east"]) {
    assert.ok(!BENCHES.some((bench) => bench.id === id));
    assert.ok(!BENCH_SEATS.some((seat) => seat.benchId === id || seat.id === id));
  }
  for (const bench of CITY_BENCHES) {
    assert.equal(BENCHES.filter((item) => item.id === bench.id).length, 1);
    const pair = BENCH_SEATS.filter((seat) => seat.benchId === bench.id);
    assert.equal(pair.length, 2);
    const [a, b] = pair;
    assert.equal(a.id, bench.id);
    assert.equal(b.id, bench.id + "-2");
    const first = benchSitPose(a),
      second = benchSitPose(b);
    close(second.x - first.x, 0.96 * Math.cos(bench.yaw));
    close(second.z - first.z, -0.96 * Math.sin(bench.yaw));
    assert.equal(first.y, second.y);
    assert.equal(first.yaw, second.yaw);
  }
  for (const seat of BENCHES.filter((item) => !CITY_BENCHES.includes(item))) {
    assert.ok(BENCH_SEATS.includes(seat), "venue seat identity stays unchanged");
  }
});

test("each rendered padel and Ragunan bench has two usable seats inside the same venue", () => {
  for (const site of SITES.filter((s) => s.sport === "padel" || s.sport === "zoo")) {
    const furniture = venueFurniture(site);
    const benches = VENUE_BENCHES.filter((b) => b.id.startsWith(`bench-${site.key}-`));
    assert.equal(
      benches.length,
      furniture.wood.length + furniture.courts.length + furniture.sofas.length,
    );
    assert.ok(benches.length > 0);
    for (const bench of benches) {
      const pair = BENCH_SEATS.filter((seat) => seat.benchId === bench.id);
      assert.equal(pair.length, 2);
      for (const seat of pair) {
        const { x, y, z } = benchSitPose(seat, "explorer");
        assert.equal(siteAt(x, z), site);
        assert.ok(y > 1 && y < 1.3);
        if (seat.standPosition)
          assert.equal(siteAt(seat.standPosition[0], seat.standPosition[2]), site);
      }
      assert.equal(availableBenchSeat(pair[0], benchSeatClaims([claim("A", pair[0])])), pair[1]);
    }
  }
});

test("the GBK–Malang route has two usable places per bench, with clear exits", () => {
  function pair(id) {
    const seats = SHARED_SEATS.filter((seat) => seat.benchId === id);
    assert.equal(seats.length, 2, id);
    const [a, b] = seats;
    assert.equal(availableBenchSeat(a, benchSeatClaims([claim("A", a)])), b);
    assert.equal(availableBenchSeat(a, benchSeatClaims([claim("A", a), claim("B", b)])), undefined);
    return seats;
  }
  assert.equal(GBK_BENCHES.length, 17);
  for (const bench of GBK_BENCHES) pair(bench.id);
  for (const {
    id,
    center: [x, y, z],
    yaw,
  } of restAreas.slice(1, -1)) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const v of [-15, -9, 0, 9, 15]) {
      const name = v ? `bench-tour-${id}-${v}` : `bromo-bench-tour-${id}`;
      for (const seat of pair(name)) {
        const [u, h, w] = seat.position;
        close((u - x) * c - (w - z) * s, v ? 23.53 : 21);
        close(Math.abs((u - x) * s + (w - z) * c - v), v ? 0.48 : 0.72);
        close(h, y);
        close(seat.yaw, yaw + Math.PI / 2);
        close(seat.seatHeight, v ? 0.57 : 0.44);
        const [sx, , sz] = seat.standPosition ?? [u + c * 1.05, h, w - s * 1.05];
        const exit = (sx - x) * c - (sz - z) * s;
        assert.ok(exit > (v ? 24.2 : 21.7) && exit < 26);
      }
    }
  }
  for (const side of [-1, 1]) {
    for (const [x, z] of [
      [side * 12, 2132],
      [side * 12, 2168],
      [side * 28, 2168],
    ]) {
      for (const seat of pair(`bench-park-malang-${x}-${z}`)) {
        close(seat.position[1], z === 2132 ? 370.035 : 370);
        close(seat.seatHeight, 0.489);
        close(seat.yaw, 0);
      }
    }
    for (const x of [-6683, -6677]) {
      for (const seat of pair(`bromo-bench-malang-${x}-${side}`)) {
        close(Math.abs(seat.position[0] - (x + 13330)), 0.42);
        close(Math.cos(seat.yaw), -side);
        close(seat.standPosition[2], 7823 + side * 1.8);
      }
    }
  }
});

test("a stale prompt selects the other place or reports a full bench", () => {
  assert.equal(availableBenchSeat(left, benchSeatClaims([])), left);
  assert.equal(availableBenchSeat(right, benchSeatClaims([])), right);
  const one = benchSeatClaims([claim("A", left)]);
  assert.equal(availableBenchSeat(left, one), right);
  const full = benchSeatClaims([claim("A", left), claim("B", right)]);
  assert.equal(availableBenchSeat(left, full), undefined);
});

test("simultaneous seat claims converge regardless of message order", () => {
  assert.equal(availableBenchSeat(left, benchSeatClaims([claim("B", left)]), "A"), left);
  assert.equal(availableBenchSeat(left, benchSeatClaims([claim("A", left)]), "B"), right);
  for (const ids of [
    ["A", "B"],
    ["B", "A"],
  ]) {
    const others = ids.map((id) => claim(id, left));
    const claims = benchSeatClaims([...others, claim("C", right)]);
    assert.equal(claims.get(left.id).id, "A");
    assert.equal(availableBenchSeat(left, claims, "D"), undefined);
  }
});

test("old seated clients occupy one place and modern ground emotes occupy none", () => {
  const pose = benchSitPose(CITY_BENCHES[0]);
  const legacy = { ...pose, id: "old", anim: "Sit" };
  const claims = benchSeatClaims([legacy]);
  assert.equal(claims.size, 1);
  const occupied = claims.has(left.id) ? left : right;
  assert.notEqual(availableBenchSeat(occupied, claims, "A"), occupied);
  assert.equal(benchSeatClaims([{ ...legacy, seatId: null }]).size, 0);
  assert.equal(benchSeatClaims([{ ...legacy, y: 0.83 }]).size, 0);
  assert.equal(benchSeatClaims([{ ...legacy, anim: "Idle" }]).size, 0);
  assert.equal(benchSeatClaims([{ ...legacy, x: pose.x + 5 }]).size, 0);
});

test("Explorer fits the city slats while original venue and collectible poses stay unchanged", () => {
  for (const seat of BENCH_SEATS.filter((entry) => entry.benchId)) {
    const base = benchSitPose(seat);
    const explorer = benchSitPose(seat, "explorer");
    close(explorer.y - base.y, 0.14);
    close(explorer.x - base.x, 0.04 * Math.sin(seat.yaw));
    close(explorer.z - base.z, 0.04 * Math.cos(seat.yaw));
    close(explorer.y - 0.83 + 0.22, seat.position[1] + (seat.seatHeight ?? 0.51));
    assert.deepEqual(benchSitPose(seat, "base"), base);
  }
  for (const seat of BENCH_SEATS.filter((entry) => !entry.benchId)) {
    assert.deepEqual(benchSitPose(seat, "explorer"), benchSitPose(seat));
  }
});
