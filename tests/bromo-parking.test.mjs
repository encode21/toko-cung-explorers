import assert from "node:assert/strict";
import test from "node:test";
import { convoy, convoyAt, convoyTravel, CONVOY_SPEED, LOOP } from "../src/game/bromo/convoy.ts";
import {
  carBays,
  jeepBays,
  parkingQueue,
  visitorBays,
} from "../src/game/bromo/jemplang-parking.ts";
import { atPost, post } from "../src/game/bromo/model.ts";
import { parked, people, personAt } from "../src/game/bromo/places.ts";
import { TOLL_LOOP, tollCars, tollCarAt, tollTravel } from "../src/game/bromo/toll-cars.ts";
import { vehiclesOverlap } from "../src/game/traffic/traffic-math.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

function box(p, kind) {
  const [halfWidth, , halfLength] = VEHICLE_DEFINITIONS[kind].collision.half;
  return { ...p, dx: Math.sin(p.yaw), dz: Math.cos(p.yaw), halfWidth, halfLength };
}

const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
const centre = { x: post[0], z: post[2] };
const local = (p) => distance(p, centre) < 75;
const world = (bay) => ({ ...bay, x: centre.x + bay.x, z: centre.z + bay.z });
const parkedJeeps = [
  ...parked.filter(local),
  // All eleven rental slots from WorldBromo::rent occupied at once.
  ...Array.from({ length: 11 }, (_, i) => ({ x: -8525 + 5 * i, z: -1814, yaw: 0 })),
].map((p) => box(p, "bromo-jeep"));
const walkers = people
  .filter(local)
  .flatMap((p) => (p.to ? Array.from({ length: 50 }, (_, i) => personAt(p, i)) : [p]));

test("the new visitor row stays clear of both NPC routes and the rental row", () => {
  assert.equal(visitorBays.length, 7);
  const visitors = visitorBays.map((bay) => box(world(bay), "cung-raptor"));
  for (const car of visitors) {
    assert.ok(atPost(car.x, car.z));
    assert.ok(
      [...visitors, ...parkedJeeps].every((p) => p === car || !vehiclesOverlap(p, car, 0.6)),
    );
  }
  assert.equal(carBays.length + jeepBays.length, 9);
});

for (const [kind, bays, pose] of [
  ["bromo-jeep", jeepBays, (t, bay) => convoyAt(LOOP + (t - 60) * CONVOY_SPEED, bay)],
  ["family-mpv", carBays, (t, bay) => tollCarAt(TOLL_LOOP / 2 + t - 30, false, bay)],
]) {
  test(`${kind} reserves other bays around a player and queues outside a full lot`, () => {
    const fleet = bays.map((_, bay) => ({ bay }));
    const lag = new Float64Array(fleet.length);
    const park = parkingQueue(bays, fleet, 100, 150);
    const progress = new Map([
      [0, 110],
      [1, 106],
    ]);
    const assigned = park(progress, [world(bays[0])], lag);
    assert.ok(assigned.get(0) > 0 && assigned.get(1) > 0);
    assert.notEqual(assigned.get(0), assigned.get(1));
    const first = assigned.get(0);
    assert.equal(park(progress, [], lag).get(0), first, "no jumping to a newly released spot");
    park(new Map(), [], lag);
    const full = park(progress, bays.map(world), lag);
    assert.deepEqual([...full.values()], [-1, -1]);
    assert.ok(progress.get(0) < 100 && progress.get(0) - progress.get(1) > 3);
    assert.equal(park(progress, bays.slice(1).map(world), lag).get(0), 0, "enter when clear");
  });

  test(`${kind} slows into each Jemplang bay, stays parked and drives out forwards`, () => {
    for (const [slot, bay] of bays.entries()) {
      const stopped = [];
      for (let frame = 0; frame <= 620; frame++) {
        const t = frame / 10;
        const p = pose(t, slot);
        const next = pose(t + 0.1, slot);
        assert.ok(distance(p, next) < 1.2, "no jump into or out of the lot");
        const angle = next.yaw - p.yaw;
        assert.ok(Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < 0.25, "no spin");
        const body = box(p, kind);
        for (const other of [...visitorBays, ...bays])
          if (other !== bay)
            assert.ok(
              !vehiclesOverlap(body, box(world(other), "cung-raptor"), 0.15),
              "parked player",
            );
        assert.ok((next.x - p.x) * body.dx + (next.z - p.z) * body.dz >= -0.001, "forward");
        assert.ok(distance(p, centre) > 5, "leave spawn clear");
        assert.ok(
          parkedJeeps.every((j) => !vehiclesOverlap(body, j, 0.3)),
          "parked jeep",
        );
        assert.ok(
          walkers.every((person) => distance(person, p) > 3.2),
          "pedestrian aisle",
        );
        if (p.speed === 0) {
          stopped.push(frame);
          assert.deepEqual(p, { x: post[0] + bay.x, z: post[2] + bay.z, yaw: bay.yaw, speed: 0 });
        }
      }
      assert.ok(stopped.length >= 240, "park for at least 24 seconds");
      assert.equal(stopped.at(-1) - stopped[0], stopped.length - 1, "one continuous stop");
      assert.ok(pose((stopped[0] - 1) / 10, slot).speed < 0.5, "smooth braking");
      assert.ok(pose((stopped.at(-1) + 1) / 10, slot).speed < 0.5, "smooth departure");
    }
  });
}

test("successive convoys and toll traffic can arrive and leave together without overlap", () => {
  const seen = new Set();
  for (let frame = 0; frame < 2400; frame++) {
    const t = frame / 10;
    const traffic = [];
    for (const jeep of convoy) {
      const u = convoyTravel(jeep, t);
      if (u < 100 || u > LOOP - 650) traffic.push(box(convoyAt(u, jeep.bay), "bromo-jeep"));
    }
    for (const car of tollCars) {
      const u = tollTravel(car, t);
      if (Math.abs(u - TOLL_LOOP / 2) < 32)
        traffic.push(box(tollCarAt(u, car.inner, car.bay), car.kind));
    }
    traffic.forEach((p, i) => {
      if (p.speed === 0) seen.add([p.x, p.z].join(","));
      for (let j = 0; j < i; j++)
        assert.ok(!vehiclesOverlap(p, traffic[j], 0.2), `vehicles overlap at ${t}s`);
    });
  }
  assert.equal(seen.size, carBays.length + jeepBays.length, "all marked bays used");
});
