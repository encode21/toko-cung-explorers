import test from "node:test";
import assert from "node:assert/strict";
import { createJunctionAdmission } from "../src/game/traffic/junctions.ts";
import { BUS_TRAFFIC_ID } from "../src/game/world/bus-collision.ts";
import {
  vehiclesOverlap,
  vehicleGapAhead,
  vehicleSweepOverlaps,
} from "../src/game/traffic/traffic-math.ts";
import { advanceBus, pathLength, sampleRide } from "../src/game/world/bus-motion.ts";
import { cityBusLegs, cityBusReturn } from "../src/game/world/bus-routes.ts";
import { INTERSECTIONS } from "../src/game/world/outdoor-layout.ts";
const pose = (p, speed, length) => ({
  ...p,
  dx: Math.sin(p.yaw),
  dz: Math.cos(p.yaw),
  speed,
  halfLength: length,
  halfWidth: length > 4 ? 1.25 : 0.92,
});
test("a bus waiting to turn from Kampung leaves the opposite lane open for an MPV", () => {
  const path = cityBusReturn(200);
  const length = pathLength(path);
  const junction = createJunctionAdmission();
  const mpv = { ...pose({ x: -28.4, z: 26, yaw: 0 }, 0, 2.851), halfWidth: 1.104 };
  const vehicles = new Map([["mpv", mpv]]);
  let distance = 150,
    speed = 7;
  for (let frame = 0; frame < 160; frame++) {
    const bus = pose(sampleRide(path, distance), speed, 5.5);
    vehicles.set(BUS_TRAFFIC_ID, bus);
    const gap = junction.clearance(BUS_TRAFFIC_ID, bus, vehicles);
    const next = advanceBus(
      path,
      distance,
      length,
      speed,
      0.05,
      (p) => Math.hypot(p.x - bus.x, p.z - bus.z) >= gap,
    );
    distance = next.distance;
    speed = next.speed;
  }
  const bus = vehicles.get(BUS_TRAFFIC_ID);
  assert.equal(speed, 0);
  assert(bus.z > 34 && bus.z < 36);
  assert.equal(vehicleGapAhead(mpv, bus), Infinity, "the MPV must be able to release the junction");
  assert(!vehicleSweepOverlaps(mpv, { ...mpv, z: 45 }, bus));
  vehicles.set("mpv", { ...mpv, z: 45 });
  assert.equal(junction.clearance(BUS_TRAFFIC_ID, bus, vehicles), Infinity);
});

test("a passenger bus leaves turning room for an oncoming bus from the bay", () => {
  const junction = createJunctionAdmission();
  const turn = pose({ x: -26.83, z: 24.24, yaw: -0.93 }, 2.4, 5.5);
  const bus = pose({ x: -31.6, z: 45, yaw: Math.PI }, 5.5, 5.5);
  const vehicles = new Map([
    ["transcung-2", turn],
    [BUS_TRAFFIC_ID, bus],
  ]);
  assert.equal(junction.clearance("transcung-2", turn, vehicles), Infinity);
  const gap = junction.clearance(BUS_TRAFFIC_ID, bus, vehicles);
  assert.ok(bus.z - gap > 40, "keep the nose clear of the other bus's turn");
  vehicles.delete("transcung-2");
  assert.equal(junction.clearance(BUS_TRAFFIC_ID, bus, vehicles), Infinity);
});

test("a blocked approach waits behind the zebra until the next green", () => {
  const junction = createJunctionAdmission();
  const mpv = pose({ x: -28.4, z: 4, yaw: 0 }, 4, 2.85);
  const blocker = pose({ x: -30, z: 20, yaw: 0 }, 0, 2.05);
  const vehicles = new Map([
    ["mpv", mpv],
    ["ride-player", blocker],
  ]);
  const gap = junction.clearance("mpv", mpv, vehicles);
  assert.ok(mpv.z + gap + mpv.halfLength <= 10.5 - 0.8);
  vehicles.delete("ride-player");
  const stopped = { ...mpv, z: mpv.z + gap, speed: 0 };
  vehicles.set("mpv", stopped);
  assert.ok(Number.isFinite(junction.clearance("mpv", stopped, vehicles, 0)));
  assert.equal(junction.clearance("mpv", stopped, vehicles), Infinity);
});

test("a car turning north is not the leader of a northbound bus coming from Kampung", () => {
  const junction = createJunctionAdmission();
  const car = pose({ x: -31.6, z: 17, yaw: Math.PI }, 3.5, 2.05);
  const bus = pose({ x: -31.6, z: 42.8, yaw: Math.PI }, 0, 5.5);
  const vehicles = new Map([
    ["city-north", car],
    ["transcung-3", bus],
  ]);
  junction.clearance("city-north", car, vehicles);
  assert.ok(junction.clearance("transcung-3", bus, vehicles) < 3);
});

test("a bus carrying the player never stops for a red light on an empty road", () => {
  const path = cityBusReturn(200),
    length = pathLength(path);
  for (const start of [0, 35, 50, 61, 79]) {
    const junction = createJunctionAdmission();
    const vehicles = new Map();
    let distance = 0,
      speed = 0,
      moving = false;
    for (let frame = 0; frame < 2000; frame++) {
      const bus = pose(sampleRide(path, distance), speed, 5.5);
      vehicles.set(BUS_TRAFFIC_ID, bus);
      if (bus.x > -18) break;
      if (moving) assert(speed > 0, `stopped at ${start}s: ${JSON.stringify(bus)}`);
      const room = junction.clearance(BUS_TRAFFIC_ID, bus, vehicles);
      const next = advanceBus(
        path,
        distance,
        length,
        speed,
        0.05,
        (p) => Math.hypot(p.x - bus.x, p.z - bus.z) >= room,
      );
      distance = next.distance;
      speed = next.speed;
      moving ||= speed > 0;
    }
    assert(vehicles.get(BUS_TRAFFIC_ID).x > -18, "must reach Jalan Utama");
  }
});

test("a waiting bus can go first on green, but cannot displace a moving car", () => {
  for (const speed of [0, 3]) {
    const junction = createJunctionAdmission();
    const car = pose({ x: -18, z: 21.6, yaw: -Math.PI / 2 }, speed, 2.3);
    const bus = pose({ x: -31.6, z: 35, yaw: Math.PI }, 0, 5.5);
    const vehicles = new Map([
      ["car", car],
      [BUS_TRAFFIC_ID, bus],
    ]);
    assert.equal(junction.clearance("car", car, vehicles), Infinity);
    const gap = junction.clearance(BUS_TRAFFIC_ID, bus, vehicles);
    assert.equal(gap === Infinity, speed === 0);
    assert.equal(junction.clearance("car", car, vehicles) === Infinity, speed > 0);
  }
});
test("a red-light queue cannot reserve the junction ahead of green cross traffic", () => {
  const junction = createJunctionAdmission();
  const red = pose({ x: -46, z: 22.8, yaw: Math.PI / 2 }, 3, 2.05);
  const green = pose({ x: -28.4, z: 4, yaw: 0 }, 3, 2.05);
  const vehicles = new Map([
    ["red", red],
    ["green", green],
  ]);
  assert(Number.isFinite(junction.clearance("red", red, vehicles, 18)));
  assert.equal(junction.clearance("green", green, vehicles, Infinity), Infinity);
  vehicles.set("green", { ...green, z: 60 });
  assert.equal(junction.clearance("red", red, vehicles, Infinity), Infinity);
});

test("an arrival on green cannot pass an older vehicle still processing the light change", () => {
  const junction = createJunctionAdmission();
  const car = pose({ x: -42.07, z: 18.4, yaw: Math.PI / 2 }, 0, 2.05);
  const bus = pose({ x: -14.77, z: 24.5, yaw: -Math.PI / 2 }, 0, 5.5);
  const vehicles = new Map([["car", car]]);
  assert.ok(Number.isFinite(junction.clearance("car", car, vehicles, 1)));
  vehicles.set("transcung-2", bus);
  assert.ok(Number.isFinite(junction.clearance("transcung-2", bus, vehicles)));
  assert.equal(junction.clearance("car", car, vehicles), Infinity);
});

test("a green queue can follow a moving leader while conflicting traffic waits", () => {
  for (const leader of ["car", "transcung-2"]) {
    const junction = createJunctionAdmission();
    const front = pose({ x: -34, z: 18.4, yaw: Math.PI / 2 }, 3, leader === "car" ? 2.05 : 5.5);
    const rear = pose({ x: -43, z: 18.4, yaw: Math.PI / 2 }, 0, 2.05);
    const cross = pose({ x: -28.4, z: 7.8, yaw: 0 }, 0, 2.05);
    const vehicles = new Map([
      [leader, front],
      ["rear", rear],
      ["cross", cross],
    ]);
    assert.equal(junction.clearance(leader, front, vehicles), Infinity);
    assert.ok(Number.isFinite(junction.clearance("rear", rear, vehicles, 1)));
    assert.equal(junction.clearance("rear", rear, vehicles), Infinity);
    assert.ok(Number.isFinite(junction.clearance("cross", cross, vehicles)));
    vehicles.set("rear", { ...rear, x: -33, speed: 3 });
    vehicles.set(leader, { ...front, x: -14 });
    assert.ok(Number.isFinite(junction.clearance("cross", cross, vehicles)));
    vehicles.set("rear", { ...rear, x: -24, speed: 3 });
    assert.equal(junction.clearance("cross", cross, vehicles), Infinity);
  }
});

test("the first bus or car keeps its place across red lights regardless of frame order", () => {
  for (const first of ["city-east", "transcung-2"]) {
    const junction = createJunctionAdmission();
    const east = pose({ x: -42.07, z: 18.4, yaw: Math.PI / 2 }, 0, 2.05);
    const west = pose({ x: -14.77, z: 24.5, yaw: -Math.PI / 2 }, 0, 5.5);
    const vehicles = new Map([
      ["city-east", east],
      ["transcung-2", west],
    ]);
    const second = first === "city-east" ? "transcung-2" : "city-east";
    const gap = (id, signal) => junction.clearance(id, vehicles.get(id), vehicles, signal);
    assert.ok(Number.isFinite(gap(first, 1)));
    assert.ok(Number.isFinite(gap(second, 1)));
    const cross = pose({ x: -28.4, z: 7.8, yaw: 0 }, 0, 2.05);
    vehicles.set("cross", cross);
    assert.equal(gap("cross"), Infinity, "waiting on red must leave cross traffic free");
    vehicles.set("cross", { ...cross, z: 20 });
    assert.ok(Number.isFinite(gap(second)));
    assert.ok(Number.isFinite(gap(first)));
    gap(second, 1);
    gap(first, 1);
    vehicles.delete("cross");
    assert.ok(Number.isFinite(gap(second)), "updating first after green cannot skip the queue");
    assert.equal(gap(first), Infinity);
    assert.ok(Number.isFinite(gap(second)));
    vehicles.delete(first);
    assert.equal(gap(second), Infinity);
  }
});

test("a vehicle merging ahead of the reservation owner clears before the car behind", () => {
  const junction = createJunctionAdmission();
  const car = pose({ x: -28.4, z: -4, yaw: 0 }, 6, 2.05);
  const bus = pose({ x: -28.4, z: 4, yaw: 0 }, 0, 5.5);
  const vehicles = new Map([["car", car]]);
  assert.equal(junction.clearance("car", car, vehicles), Infinity);
  vehicles.set("bus", bus);
  assert.equal(junction.clearance("bus", bus, vehicles), Infinity);
  assert(Number.isFinite(junction.clearance("car", vehicles.get("car"), vehicles)));
  vehicles.set("bus", { ...bus, z: 50 });
  assert.equal(junction.clearance("car", vehicles.get("car"), vehicles), Infinity);
});

test("a bus braking outside the Pasar approach cannot block the car ahead of it", () => {
  const junction = createJunctionAdmission();
  const bus = pose({ x: 73.6, z: -2.46, yaw: 0 }, 6, 5.5);
  const car = pose({ x: 73.6, z: 8.73, yaw: 0 }, 0, 1.885);
  const vehicles = new Map([
    ["transcung-3", bus],
    ["city-ring", car],
    ["ride-player", pose({ x: 72, z: 20, yaw: 0 }, 0, 2.05)],
  ]);
  assert.ok(Number.isFinite(junction.clearance("transcung-3", bus, vehicles)));
  assert.ok(Number.isFinite(junction.clearance("city-ring", car, vehicles)));
  const stopped = { ...bus, speed: 0 };
  vehicles.set("transcung-3", stopped);
  junction.clearance("transcung-3", stopped, vehicles);
  vehicles.delete("ride-player");
  assert.equal(junction.clearance("city-ring", car, vehicles), Infinity);
});
test("an early reservation is released when red stops its owner outside the approach", () => {
  const junction = createJunctionAdmission();
  const red = pose({ x: -54, z: 18.4, yaw: Math.PI / 2 }, 6, 2.05);
  const green = pose({ x: -28.4, z: 4, yaw: 0 }, 3, 2.05);
  const vehicles = new Map([
    ["red", red],
    ["green", green],
  ]);
  assert.equal(junction.clearance("red", red, vehicles), Infinity);
  vehicles.set("red", { ...red, speed: 0 });
  junction.clearance("red", vehicles.get("red"), vehicles, 25);
  assert.equal(junction.clearance("green", green, vehicles), Infinity);
});
test("a player's vehicle releases the junction after reversing or turning away from the bus", () => {
  const point = INTERSECTIONS[0];
  for (const away of [
    { x: point.x, z: point.z - 30 },
    { x: point.x + 30, z: point.z },
  ]) {
    const junction = createJunctionAdmission();
    const bus = pose({ x: point.x - 16, z: point.z, yaw: Math.PI / 2 }, 0, 5.5);
    const car = pose({ ...point, yaw: 0 }, 0, 2.05);
    const vehicles = new Map([
      ["bus", bus],
      ["ride-player", car],
    ]);
    assert(
      Number.isFinite(junction.clearance("bus", bus, vehicles)),
      "bus waits while the car occupies the junction",
    );
    vehicles.set("ride-player", { ...car, ...away });
    assert.equal(
      junction.clearance("bus", bus, vehicles),
      Infinity,
      "a departed car cannot keep the bus waiting",
    );
  }
});
test("traffic waits outside the bus turnaround and continues after the bus clears it", () => {
  const junction = createJunctionAdmission();
  const bus = pose({ x: -41, z: -55, yaw: Math.PI / 2 }, 2, 5.5);
  const car = pose({ x: -31.6, z: -16, yaw: Math.PI }, 4, 2.05);
  const vehicles = new Map([
    ["bus", bus],
    ["car", car],
  ]);
  assert(
    Number.isFinite(junction.clearance("car", car, vehicles)),
    "incoming traffic must not trap the turning bus",
  );
  vehicles.set("bus", pose({ x: -28.4, z: -10, yaw: 0 }, 3, 5.5));
  assert.equal(junction.clearance("car", car, vehicles), Infinity);
});

test("bus and approaching NPCs clear the turn in both arrival orders without overlap or deadlock", () => {
  for (const headStart of [0, 8, 20]) {
    const junction = createJunctionAdmission();
    const busPath = cityBusLegs("kota", "keliling")
      .slice(0, 2)
      .flatMap((leg) => leg.path);
    const actors = [
      { id: "bus", path: busPath, length: 5.5, d: 0, speed: 0 },
      {
        id: "gate",
        path: [
          { x: -31.6, z: -15 },
          { x: -31.6, z: -100 },
        ],
        length: 2.75,
        d: headStart,
        speed: 3,
      },
      {
        id: "south",
        path: [
          { x: -28.4, z: -15 },
          { x: -28.4, z: 60 },
        ],
        length: 2.05,
        d: headStart,
        speed: 3,
      },
      {
        id: "west",
        path: [
          { x: -68, z: 17.2 },
          { x: 12, z: 17.2 },
        ],
        length: 2.05,
        d: headStart,
        speed: 3,
      },
      {
        id: "behind",
        path: [
          { x: 17, z: 22.8 },
          { x: -75, z: 22.8 },
        ],
        length: 2.05,
        d: 0,
        speed: 3,
      },
    ];
    const vehicles = new Map();
    for (const a of actors) vehicles.set(a.id, pose(sampleRide(a.path, a.d), a.speed, a.length));
    for (let frame = 0; frame < 60 * 140; frame++) {
      for (const a of actors) {
        if (!vehicles.has(a.id)) continue;
        const before = vehicles.get(a.id),
          gap = junction.clearance(a.id, before, vehicles),
          total = pathLength(a.path);
        if (a.id === "bus") {
          const next = advanceBus(
            a.path,
            a.d,
            total,
            a.speed,
            1 / 60,
            (p) =>
              Math.hypot(p.x - before.x, p.z - before.z) >= gap ||
              [...vehicles].some(
                ([id, v]) => id !== a.id && vehiclesOverlap(pose(p, 0, a.length), v, 0.15),
              ),
          );
          a.d = next.distance;
          a.speed = next.speed;
        } else {
          let target = Math.min(3.5, Math.sqrt(12 * Math.max(0, gap - 0.5)));
          for (const [id, v] of vehicles)
            if (id !== a.id)
              target = Math.min(
                target,
                Math.sqrt(12 * Math.max(0, vehicleGapAhead(before, v) - 0.8)),
              );
          a.speed += Math.max(-6 / 60, Math.min(2 / 60, target - a.speed));
          const d = Math.min(total, a.d + a.speed / 60),
            p = pose(sampleRide(a.path, d), a.speed, a.length);
          if ([...vehicles].some(([id, v]) => id !== a.id && vehicleSweepOverlaps(before, p, v)))
            a.speed = 0;
          else a.d = d;
        }
        const after = pose(sampleRide(a.path, a.d), a.speed, a.length);
        for (const [id, v] of vehicles)
          if (id !== a.id) assert(!vehiclesOverlap(after, v), `${a.id} overlaps ${id}`);
        if (total - a.d < 0.03) vehicles.delete(a.id);
        else vehicles.set(a.id, after);
      }
      if (!vehicles.size) break;
    }
    assert.equal(vehicles.size, 0, `traffic must clear: ${JSON.stringify([...vehicles])}`);
  }
});

test("the westbound MPV beside Halte Toko Cung can clear the bus merge on green", () => {
  for (const busId of ["transcung-2", BUS_TRAFFIC_ID]) {
    const junction = createJunctionAdmission();
    const bus = pose({ x: -13.46, z: 24.57, yaw: -Math.PI / 2 - 0.04 }, 0, 5.5);
    const mpv = { ...pose({ x: -17.76, z: 21.6, yaw: -Math.PI / 2 }, 0, 2.851), halfWidth: 1.104 };
    const vehicles = new Map([
      [busId, bus],
      ["mpv", mpv],
    ]);
    assert.equal(junction.clearance(busId, bus, vehicles), Infinity);
    assert.equal(junction.clearance("mpv", mpv, vehicles), Infinity);
    assert.ok(Number.isFinite(junction.clearance(busId, bus, vehicles)));
    vehicles.set("mpv", { ...mpv, x: -31.6, z: 5, dx: 0, dz: -1 });
    assert.equal(junction.clearance(busId, bus, vehicles), Infinity);
  }
});

test("a bus waits in the bay before swinging into an MPV beside its rear wheels", () => {
  const junction = createJunctionAdmission();
  const bus = pose({ x: -11.89, z: 24.6, yaw: -Math.PI / 2 }, 2.52, 5.5);
  const mpv = { ...pose({ x: -7.47, z: 21.6, yaw: -Math.PI / 2 }, 3.5, 2.851), halfWidth: 1.104 };
  const vehicles = new Map([
    ["transcung-2", bus],
    ["mpv", mpv],
  ]);
  const arriving = { ...bus, x: -2 };
  const queue = new Map([["mpv", { ...mpv, x: 1 }]]);
  assert.equal(junction.clearance("transcung-2", arriving, queue), Infinity);
  assert.ok(junction.clearance("transcung-2", bus, vehicles) < 1);
  assert.equal(vehicleGapAhead(mpv, bus), Infinity);
  assert.equal(junction.clearance("mpv", mpv, vehicles), Infinity);
  vehicles.set("mpv", { ...mpv, x: -46 });
  assert.equal(junction.clearance("transcung-2", bus, vehicles), Infinity);
});

test("a sedan braking behind the rear bumper cannot pin the bus in its bay", () => {
  const junction = createJunctionAdmission();
  const bus = pose({ x: -14.37, z: 24.52, yaw: -Math.PI / 2 - 0.062 }, 0, 5.5);
  const car = { ...pose({ x: -5.2, z: 21.6, yaw: -Math.PI / 2 }, 0, 2.76), halfWidth: 1.1475 };
  const vehicles = new Map([
    [BUS_TRAFFIC_ID, bus],
    ["city-north", car],
  ]);
  assert.ok(vehicleGapAhead(car, bus) < 1);
  assert.equal(junction.clearance(BUS_TRAFFIC_ID, bus, vehicles), Infinity);
});
