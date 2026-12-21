import assert from "node:assert/strict";
import test from "node:test";
import { boatPosition, crewSeat, validBoat } from "../src/game/fleet/crew.ts";
import { HAUL_LEAD_MS, idleHaul, pullNet } from "../src/game/fleet/haul.ts";
import { entryActions, registerEntry } from "../src/game/interactions/entry-action.ts";
import { BERTHS, BOAT_STOPS, FISHING_DECKS } from "../src/game/fishing/pier-layout.ts";
import { FISHING_RADIUS, FISHING_SPOT } from "../src/game/fishing/model.ts";
import { playOutside } from "../src/game/world/expansion-plan.ts";
import { coastDistance } from "../src/game/swimming/model.ts";

const pose = {
  model: "sedang",
  end: new Date(180000).toISOString(),
  trip: 101,
  seat: 0,
  duration: 180,
  casts: 0,
  castAt: null,
};

test("peer poses need a live trip, a valid seat and a plausible cast time", () => {
  assert.ok(validBoat(pose, 30000));
  assert.ok(validBoat({ ...pose, end: null }, 30000));
  assert.ok(!validBoat({ ...pose, end: null, castAt: 29000 }, 30000));
  assert.ok(validBoat({ ...pose, seat: 1, castAt: 29000 }, 30000));
  for (const changes of [
    { seat: 2 },
    { seat: 1, model: "umum" },
    { model: "bad" },
    { trip: 0 },
    { duration: Infinity },
    { castAt: 60000 },
    { end: "invalid" },
  ])
    assert.equal(validBoat({ ...pose, ...changes }, 30000), false);
  assert.equal(validBoat(pose, 180000), false);
  assert.equal(
    crewSeat(
      {
        crew: [
          { name: "Budi", me: false },
          { name: "Budi", me: true },
        ],
      },
      "Budi",
    ),
    1,
  );
});

test("each hull leaves and returns to its own berth, clearing the fingers before turning", () => {
  const halfWidth = { umum: 1.11, perahu: 1.11, sedang: 1.57, besar: 2.295 };
  for (const berth of BERTHS) {
    const grounds = new Set();
    for (let trip = 1; trip <= 20; trip++) {
      const route = { ...pose, model: berth.model, trip };
      const ground = boatPosition(route, 30000);
      grounds.add([ground.x, ground.z].join(","));
      for (const t of [0, 180000]) {
        const { x, z } = boatPosition(route, t);
        assert.deepEqual([x, z], [berth.x, berth.z]);
      }
      for (let t = 0; t <= 12000; t += 50) {
        const { x, z } = boatPosition(route, t);
        assert.deepEqual(boatPosition(route, t), boatPosition({ ...route, seat: 1 }, t));
        assert.ok(coastDistance(x, z) > 6 && playOutside(x, z) < -6);
        for (const d of FISHING_DECKS) {
          const clearance = Math.hypot(
            Math.max(0, Math.abs(x - d.x) - d.width / 2),
            Math.max(0, Math.abs(z - d.z) - d.depth / 2),
          );
          assert.ok(
            clearance > (x === berth.x ? halfWidth[route.model] : 6),
            route.model + " " + trip + " " + t + " " + clearance,
          );
        }
      }
    }
    assert.equal(grounds.size, 20);
  }
});

test("holding straight stalls the net, releasing and resuming can hit the best window", () => {
  for (let cast = 0; cast < 4; cast++) {
    let state = idleHaul;
    for (let i = 0; i < 100; i++) state = pullNet(state, true, 0.02, cast);
    assert.ok(state.locked && state.progress < 1);
    for (let i = 0; i < 16; i++) state = pullNet(state, false, 0.02, cast);
    assert.ok(!state.locked);
    state = idleHaul;
    let elapsed = 200;
    for (const [hold, frames] of [
      [true, 26],
      [false, 16],
      [true, 25],
    ]) {
      for (let i = 0; i < frames; i++) state = pullNet(state, hold, 0.02, cast);
      elapsed += frames * 20;
    }
    assert.equal(state.progress, 1);
    assert.ok(Math.abs(elapsed - HAUL_LEAD_MS) < 600);
  }
});

test("boarding rings are on the dry deck, separate from the rod and within server dock reach", () => {
  for (const [x, , z] of BOAT_STOPS) {
    assert.ok(
      FISHING_DECKS.some((d) => Math.abs(x - d.x) < d.width / 2 && Math.abs(z - d.z) < d.depth / 2),
    );
    assert.ok(Math.hypot(x - FISHING_SPOT[0], z - FISHING_SPOT[2]) > FISHING_RADIUS);
    assert.ok(Math.hypot(x + 559, z + 47) <= 28);
  }
});

test("desktop door registration does not auto-enter and respects range, lock and unmount", () => {
  let opened = 0,
    ready = false;
  const unregister = registerEntry({
    position: [1, 0, 2],
    label: "Keluar rumah",
    onEnter: () => opened++,
    canEnter: () => ready,
  });
  assert.deepEqual(entryActions([1, 0.83, 2]), []);
  ready = true;
  const [action] = entryActions([1, 0.83, 2]);
  assert.equal(action.label, "Buka pintu");
  assert.equal(opened, 0);
  action.execute();
  assert.equal(opened, 1);
  assert.deepEqual(entryActions([1, 0.83, 5]), []);
  unregister();
  assert.deepEqual(entryActions([1, 0.83, 2]), []);
});
