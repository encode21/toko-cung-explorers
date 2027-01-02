import assert from "node:assert/strict";
import test from "node:test";
import { carAt, lineLength, scheduled, touringFleet } from "../src/game/touring/traffic.ts";
import { ahead, createTrafficPlan } from "../src/game/touring/traffic-plan.ts";
import { eventAt, mayPass, sites, stopLine, WINDOW } from "../src/game/touring/roadside/events.ts";

const now = 3700001 * WINDOW + 300;
const spots = (plan, t) => new Map([...plan.cars.keys()].map((id) => [id, plan.travelOf(id, t)]));

test("a player who joins late meets the same cars as one who was there all along", () => {
  const early = createTrafficPlan(),
    late = createTrafficPlan();
  for (let t = now - 2.3 * WINDOW; t <= now; t += 0.9) early.update(t);
  early.update(now);
  // On a phone the late player catches up over several frames.
  let frames = 1;
  while (!late.update(now, 2)) frames++;
  assert.ok(frames > 1);
  const [a, b] = [spots(early, now), spots(late, now)];
  assert.ok(a.size > touringFleet.length + 10, "queues are part of the plan");
  assert.deepEqual([...a.keys()].sort(), [...b.keys()].sort());
  for (const [id, travel] of a) assert.ok(Math.abs(travel - b.get(id)) < 0.5, id);
});

test("cars queue in order, give way at incidents and return to their timetable", () => {
  const plan = createTrafficPlan();
  let waiting = 0;
  let before;
  for (let t = now - WINDOW; t < now + WINDOW; t += 0.25) {
    plan.update(t);
    const at = spots(plan, t);
    const events = sites.flatMap((s) => eventAt(s, t) ?? []);
    for (const { car, speed } of plan.cars.values()) {
      const travel = at.get(car.id);
      assert.ok(speed >= 0 && speed <= 14);
      if (before?.has(car.id)) {
        const moved = travel - before.get(car.id);
        assert.ok((moved >= -1e-6 && moved < 4) || moved < -lineLength + 10, `${car.id} ${moved}`);
      }
      if (speed < 0.2) waiting++;
      for (const e of events) {
        const left = ahead(e, car, travel);
        // Once past the line a car always clears the single lane.
        if (left !== undefined && Math.abs(left) < stopLine(e.kind) - 4)
          assert.ok(speed > 0.5, `${car.id} stands in the single lane`);
      }
    }
    before = at;
  }
  assert.ok(waiting > 100, "somebody waits");
  assert.ok(events_seen(), "both directions get a turn");
  const quiet = touringFleet.filter(
    (c) =>
      !sites.some((s) => {
        const left = ahead({ site: s }, c, plan.travelOf(c.id, now + WINDOW - 0.25));
        return left !== undefined && left > -2500 && left < 200;
      }),
  );
  for (const c of quiet)
    assert.ok(
      Math.abs(plan.travelOf(c.id, now + WINDOW - 0.25) - scheduled(c, now + WINDOW - 0.25)) < 2,
    );
  assert.ok(carAt(touringFleet[3], 4000));
});
function events_seen() {
  const e = sites.flatMap((s) => eventAt(s, now) ?? [])[0];
  return [1, -1].every((d) =>
    Array.from({ length: 120 }, (_, t) => mayPass(e, d, now + t)).some(Boolean),
  );
}

test("two cars never share a spot in one lane", () => {
  const plan = createTrafficPlan();
  for (let t = now - 200; t < now + 300; t += 1) {
    plan.update(t);
    const list = [...plan.cars.values()];
    for (const a of list)
      for (const b of list) {
        if (a === b || a.car.direction !== b.car.direction || a.car.seaside !== b.car.seaside)
          continue;
        assert.ok(
          Math.abs(a.travel - b.travel) > 4,
          `${a.car.id} ${b.car.id} ${a.travel - b.travel}`,
        );
      }
  }
});

test("joining late costs little", () => {
  const plan = createTrafficPlan();
  const start = performance.now();
  plan.update(now + 170);
  const ms = performance.now() - start;
  console.log("replay", ms.toFixed(0), "ms");
  assert.ok(ms < 1500);
});
