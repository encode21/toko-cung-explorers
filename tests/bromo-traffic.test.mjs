import { test } from "node:test";
import assert from "node:assert/strict";
import { MALANG_ENTRY } from "../src/game/bromo/model.ts";
import { tollCarAt, tollCars, TOLL_LOOP } from "../src/game/bromo/toll-cars.ts";
import { convoyAt } from "../src/game/bromo/convoy.ts";
import {
  createTollFlow,
  tollHost,
  tollSample,
  trafficId,
  validTollFrame,
} from "../src/game/bromo/toll-flow.ts";

const vehicles = new Map();
const host = "first";
const base = Math.round(TOLL_LOOP * 1000) + 8000;

test("a stopped Malang arrival keeps its exit clear and caps new departures until traffic moves", () => {
  const advance = createTollFlow();
  let frame,
    peak = 0,
    passed = false;
  for (let n = 0; n <= 1700; n++) {
    const blocked = n < 1250;
    frame = advance(
      host,
      base + n * 100,
      frame,
      [MALANG_ENTRY],
      blocked ? [MALANG_ENTRY] : [],
      vehicles,
      {},
    );
    if (!n) assert.ok(frame.skipped.includes(0), "car due exactly at the portal was skipped");
    const lane = frame.cars.map((row) => tollSample(row, 0)).filter((p) => Math.cos(p.yaw) < 0);
    if (blocked) {
      for (const p of lane) assert.ok(Math.abs(p.z - MALANG_ENTRY.z) >= 10);
      peak = Math.max(peak, lane.filter((p) => p.z > MALANG_ENTRY.z && !p.speed).length);
    } else if (lane.some((p) => Math.abs(p.z - MALANG_ENTRY.z) < 2 && p.speed > 0)) passed = true;
  }
  assert.equal(peak, 3);
  assert.ok(passed, "the line moves when the driver leaves");
});

test("a new driver can arrive even when the host already has a car in the portal", () => {
  const advance = createTollFlow();
  const first = advance(host, base, undefined, [MALANG_ENTRY], [], vehicles, {});
  assert.ok(first.cars.some((row) => row[0] === 0));
  const next = advance(host, base + 100, first, [MALANG_ENTRY], [MALANG_ENTRY], vehicles, {});
  assert.ok(next.skipped.includes(0));
  assert.ok(!next.cars.some((row) => row[0] === 0));
});

test("two clients share car and jeep motion, validate the sender and retain progress on handoff", () => {
  const peers = [
    { id: "city", joinedAt: 0 },
    { id: host, joinedAt: 10, tollTraffic: true },
    { id: "second", joinedAt: 11, tollTraffic: true },
  ];
  assert.equal(tollHost(peers), host);
  assert.equal(tollHost(peers.reverse()), host);
  const observers = [tollCarAt(5, false), convoyAt(50)];
  const frame = createTollFlow()(host, 5000, undefined, observers, [], vehicles, {});
  const copy = JSON.parse(JSON.stringify(frame));
  assert.ok(validTollFrame(copy, host, 5100));
  assert.ok(!validTollFrame(copy, "second", 5100));
  assert.ok(!validTollFrame(copy, host, 8200));
  assert.ok(!validTollFrame(copy, host, 5100, frame));
  assert.ok(!validTollFrame({ ...copy, cars: [...copy.cars, copy.cars[0]] }, host, 5100));
  assert.ok(!validTollFrame({ ...copy, skipped: [copy.cars[0][0]] }, host, 5100));
  const next = createTollFlow()("second", 5100, copy, observers, [], vehicles, {});
  for (const i of [0, tollCars.length]) {
    const row = frame.cars.find((r) => r[0] === i);
    const follow = copy.cars.find((r) => r[0] === i);
    assert.deepEqual(tollSample(row, 100), tollSample(follow, 100));
    const taken = next.cars.find((r) => r[0] === i);
    assert.deepEqual(tollSample(taken, 0), tollSample(row, 100));
  }
});

test("a dented toll car resumes and a crushed tour jeep clears the road for both clients", () => {
  const advance = createTollFlow();
  const observers = [tollCarAt(5, false), convoyAt(50)];
  let frame = advance(host, 5000, undefined, observers, [], vehicles, {});
  const mark = (id, power) => ({ id, power, at: 5100, x: 0.2, z: 1 });
  const damage = { "tol-0": mark("tol-0", 0.36), "tour-0": mark("tour-0", 0.95) };
  const speed = (id) => frame.cars.find((row) => trafficId(row[0]) === id)?.[2];
  for (let now = 5100; now <= 14100; now += 100) {
    frame = advance(host, now, frame, observers, [], vehicles, damage);
    assert.ok(validTollFrame(frame, host, now));
    if (now === 5100) {
      assert.equal(frame.dents.length, 2);
      assert.equal(speed("tol-0"), 0);
    }
    if (now === 7300) assert.ok(speed("tol-0") > 0);
    if (now < 14100) assert.equal(speed("tour-0"), 0);
  }
  assert.equal(speed("tour-0"), undefined);
  assert.ok(frame.skipped.includes(tollCars.length));
});
