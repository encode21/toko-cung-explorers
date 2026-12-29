import assert from "node:assert/strict";
import test from "node:test";
import { Matrix4, PerspectiveCamera, Vector3 } from "three";
import { GarageOrbit } from "../src/game/garasi/garage-camera.ts";
import { OBB } from "three/addons/math/OBB.js";
import { atGarageDoor, atGarageDriveIn, BAY_FRONT, bayPlan } from "../src/game/garasi/home-bay.ts";
import {
  arrangeVehicles,
  exhibition,
  garageOrder,
  ownedVehicles,
} from "../src/game/garasi/collection.ts";
import {
  EXIT_RING,
  parkingBayAt,
  bayCenter,
  initialPose,
  ROW_Z,
  approachCar,
  canWalk,
  capacityFor,
  drivePose,
  halfWidth,
  nearestDisplay,
  parkRow,
} from "../src/game/garasi/garage-floor.ts";
import { RIDE_MODELS, VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

test("walking camera looks up and down without flipping or changing the walking heading", () => {
  const camera = new PerspectiveCamera(50, 844 / 390, 0.06, 80);
  const direction = new Vector3();
  for (const capacity of [2, 4, 6]) {
    const side = halfWidth(capacity) - 0.9;
    for (const [p, yaw] of [
      [initialPose(), 0],
      [{ x: 0, z: 11.24 }, 0],
      [{ x: side - 0.84, z: -7.99 }, Math.PI / 2],
    ]) {
      const orbit = new GarageOrbit();
      orbit.drag(-yaw / 0.008, 0);
      orbit.apply(camera, p, side);
      const start = camera.position.clone();
      assert(camera.getWorldDirection(direction).y < 0);
      for (const [dy, angle] of [
        [-1000, 1.42],
        [1000, -1.18],
        [-1000, 1.42],
      ]) {
        orbit.drag(0, dy);
        orbit.apply(camera, p, side);
        assert.equal(orbit.angle, yaw);
        assert.equal(camera.position.y, start.y);
        const reach = Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
        assert(Math.abs(reach - Math.min(1, Math.hypot(start.x - p.x, start.z - p.z))) < 1e-6);
        assert(Math.abs(Math.asin(camera.getWorldDirection(direction).y) - angle) < 1e-6);
        assert(direction.x * Math.sin(yaw) + direction.z * Math.cos(yaw) < 0);
      }
      orbit.drag(0, 2);
      orbit.apply(camera, p, side);
      assert(camera.getWorldDirection(direction).y < Math.sin(1.42));
    }
  }
});

const collection = {
  catalog: {
    car: [
      { id: "daily", model: "city-car", color: "#f5f5f5" },
      { id: "not-bought", model: "mpv" },
    ],
    showroom: [
      { id: "cung-velocity" },
      { id: "cung-raptor" },
      { id: "cung-rx7" },
      { id: "cung-eclipse" },
    ],
    paint: [],
  },
  garasi: {
    owned: [
      { kind: "car", itemId: "daily" },
      ...["cung-velocity", "cung-raptor", "cung-eclipse"].map((itemId) => ({
        kind: "showroom",
        itemId,
      })),
    ],
    motor: { id: "matic", name: "Pusing X" },
    niaga: [{ id: "niaga:bak", model: "truck", color: "#d6c471", capacity: 40 }],
    paintByVehicle: { "cung-velocity": "rgb-8b3441" },
  },
};

test("only owned vehicles appear, with saved paint and the selected vehicle in front", () => {
  const all = ownedVehicles(collection);
  assert.deepEqual(
    all.map((car) => car.id),
    ["motor", "daily", "niaga:bak", "cung-velocity", "cung-raptor", "cung-eclipse"],
  );
  assert.equal(all[0].model, "scooter");
  assert.equal(all[3].color, "#8b3441");
  assert.equal(exhibition(collection, null, 2)[0].id, "daily");
  assert.equal(exhibition(collection, "not-bought", 2)[0].id, "daily");
  assert.deepEqual(exhibition({ ...collection, garasi: { owned: [] } }, null, 6), []);
  for (const [level, slots] of [
    [1, 0],
    [2, 0],
    [3, 2],
    [4, 4],
    [5, 6],
  ]) {
    assert.equal(capacityFor(level), slots);
    const cars = parkRow(exhibition(collection, "cung-eclipse", slots), slots);
    assert.equal(cars.length, slots);
    assert.equal(new Set(cars.map((car) => car.id)).size, slots);
    assert.equal(new Set(cars.map((car) => car.x)).size, slots);
    if (slots) assert.equal(cars[0].id, "cung-eclipse");
  }
});

const ids = (order) => order.map((v) => v?.id ?? null);

test("slot numbers run left to right, including empty bays, with an independent edit target", () => {
  for (const capacity of [2, 4, 6]) {
    const slots = garageOrder(ownedVehicles(collection).slice(0, 2), capacity, null);
    const moved = arrangeVehicles(slots, 0, capacity - 1, "swap");
    const cars = parkRow(moved, capacity);
    assert.equal(cars.length, 2);
    assert.equal(cars.at(-1).id, "motor");
    assert.equal(cars.at(-1).bay, capacity - 1);
    for (let bay = 0; bay < capacity; bay++) {
      const x = bayCenter(bay, capacity);
      assert.equal(x, (bay - (capacity - 1) / 2) * 4.6);
      assert.equal(parkingBayAt(capacity, x, 0), bay);
      assert.equal(parkingBayAt(capacity, x, 5), -1);
      if (moved[bay]) assert.equal(cars.find((c) => c.bay === bay).x, x);
    }
    assert.equal(parkingBayAt(capacity, 0, 0), -1);
    assert.deepEqual(
      ids(garageOrder(ownedVehicles(collection).slice(0, 2), capacity, ids(moved))),
      ids(moved),
    );
  }
});

test("editing swaps only the selected pair and dragging inserts in order across the display limit", () => {
  const slots = garageOrder(exhibition(collection, null), 4, null);
  const picked = arrangeVehicles(slots, 4, 1, "swap");
  assert.deepEqual(ids(picked), [
    "daily",
    "cung-eclipse",
    "cung-velocity",
    "cung-raptor",
    "niaga:bak",
    "motor",
  ]);
  assert.deepEqual(ids(parkRow(picked, 4)), ids(picked).slice(0, 4));
  const sorted = arrangeVehicles(picked, 5, 2, "move");
  assert.deepEqual(ids(sorted), [
    "daily",
    "cung-eclipse",
    "motor",
    "cung-velocity",
    "cung-raptor",
    "niaga:bak",
  ]);
  assert.deepEqual(ids(arrangeVehicles(sorted, 2, 5, "move")), ids(picked));
  assert.equal(arrangeVehicles(sorted, 1, 6, "swap"), sorted);
  assert.equal(arrangeVehicles(sorted, -1, 0, "move"), sorted);
  assert.deepEqual(ids(garageOrder(exhibition(collection, "motor"), 6, ids(sorted))), ids(sorted));
  const cars = parkRow(sorted, 4);
  for (const [i, car] of cars.entries()) {
    const front = ROW_Z + VEHICLE_DEFINITIONS[car.model].size[2] / 2 + 1.1;
    assert.equal(nearestDisplay(cars, car.x, front), i);
    assert(approachCar(cars, 4, [car.x, 0, front], i));
  }
});

test("saved arrangements cannot duplicate, grant or retain a vehicle outside today's collection", () => {
  const current = ownedVehicles(collection).slice(0, 4);
  const saved = ["cung-velocity", "cung-velocity", "not-bought", "cung-raptor"];
  const order = garageOrder(current, 4, saved);
  assert.deepEqual(ids(order), ["cung-velocity", "motor", "daily", "niaga:bak"]);
  assert.equal(order[0].color, "#8b3441");
  assert.deepEqual(ids(garageOrder(current, 2, {})), ids(current));
  assert.equal(parkRow(garageOrder([], 6, saved), 6).length, 0);
});

test("the indoor exit is clear of spawn and reachable with every display occupied", () => {
  const start = initialPose();
  const [x, y, z] = EXIT_RING;
  assert.equal(y, 0);
  assert.equal(x, 0);
  assert(z > start.z + 1.8 && z < 12);
  for (const level of [3, 4, 5]) {
    const slots = capacityFor(level);
    const cars = parkRow(ownedVehicles(collection), slots);
    for (let step = 0; step <= 40; step++) {
      const at = start.z + ((z - start.z) * step) / 40;
      assert(canWalk(cars, slots, x, at));
      assert.equal(nearestDisplay(cars, x, at), -1);
    }
  }
});

test("each model is actionable from its front bumper and reachable at its driver door", () => {
  for (const level of [3, 4, 5]) {
    const slots = capacityFor(level);
    assert.equal(nearestDisplay([], 0, ROW_Z), -1);
    assert(!canWalk([], slots, halfWidth(slots), 0));
    for (const model of RIDE_MODELS) {
      const {
        size: [, , length],
        seats: [
          {
            door: [dx, , dz],
          },
        ],
      } = VEHICLE_DEFINITIONS[model];
      const cars = parkRow(
        Array.from({ length: slots }, () => ({ model })),
        slots,
      );
      assert.equal(nearestDisplay(cars, 0, 8), -1);
      for (const [index, car] of cars.entries()) {
        const from = [car.x, 0, ROW_Z + length / 2 + 0.9];
        assert(!canWalk(cars, slots, car.x, ROW_Z));
        assert(canWalk(cars, slots, from[0], from[2]));
        assert.equal(nearestDisplay(cars, from[0], from[2]), index);
        const path = approachCar(cars, slots, from, index);
        assert.deepEqual(path?.at(-1), [car.x + dx, 0, ROW_Z + dz], model);
        assert.equal(nearestDisplay(cars, car.x + dx, ROW_Z + dz), index);
      }
    }
  }
});

test("a fully occupied row clears the turning vehicle and the open shutter at every level", () => {
  // Enclose every model in the largest width, length and height, including the cargo truck.
  const size = new Vector3();
  for (const model of RIDE_MODELS) size.max(new Vector3(...VEHICLE_DEFINITIONS[model].size));
  const half = size.multiplyScalar(0.5);
  const vehicle = (x) => new OBB(new Vector3(x, half.y, ROW_Z), half.clone());
  const rotation = new Matrix4();
  for (const level of [3, 4, 5]) {
    const slots = capacityFor(level),
      width = halfWidth(slots);
    const bays = parkRow(ownedVehicles(collection), slots).map((c) => vehicle(c.x));
    // WorkshopShell's 6.4 m opening at Z=12, including the projecting frame.
    const walls = [-1, 1].map(
      (s) => new OBB(new Vector3(s * (3.2 + width), 2.3, 12), new Vector3(width, 2.3, 0.5)),
    );
    assert(size.y < 4.6);
    for (const bay of bays) {
      const obstacles = [...bays.filter((other) => other !== bay), ...walls];
      const moving = vehicle(bay.center.x);
      for (let frame = 0; frame <= 240; frame++) {
        const { x, z, yaw, steering } = drivePose(bay.center.x, frame / 240);
        moving.center.set(x, half.y, z);
        moving.rotation.setFromMatrix4(rotation.makeRotationY(yaw));
        assert(Math.abs(steering) <= 1);
        assert(
          !obstacles.some((box) => moving.intersectsOBB(box)),
          `Level ${level}, bay ${bay.center.x}, frame ${frame}`,
        );
      }
      assert(Math.abs(moving.center.x) < 0.001);
      assert(moving.center.z - half.z > 12);
    }
  }
});

test("the interaction works outside either door, auto-entry only just inside a clear opening", () => {
  for (const sign of [-1, 1]) {
    const bay = { x: 6000 - sign * 18, z: 3019.65, sign, ...bayPlan(3) };
    const at = (d, offset = 0, y = 0.83) => [bay.x + sign * (BAY_FRONT + d), y, bay.z + offset];
    assert(atGarageDoor(bay, at(2.25), true));
    assert(!atGarageDoor(bay, at(2.5), true));
    assert(!atGarageDoor(bay, at(0), false));
    assert(atGarageDoor(bay, at(-0.2), false));
    assert(!atGarageDoor(bay, at(-1, 1.9), false));
    assert(!atGarageDoor(bay, at(-1, 2.5), true));
    assert(!atGarageDoor(bay, at(-1, 0, 4), true));
    assert(!atGarageDoor(bay, at(-3), true));
    // Returning to the apron on foot must not immediately reopen the room.
    assert(!atGarageDoor(bay, at(1.85), false));
  }
});

test("cars can enter either home shutter nose or tail first, without recapturing departures", () => {
  for (const sign of [-1, 1]) {
    const bay = { x: 6000 - sign * 18, z: 3019.65, sign, ...bayPlan(4) };
    const entry = {
      x: bay.x + sign * BAY_FRONT,
      y: 0,
      z: bay.z,
      gang: 1,
      yaw: (-sign * Math.PI) / 2,
      speed: 3,
    };
    const at = (overrides = {}) => atGarageDriveIn(bay, 1, { ...entry, ...overrides });
    assert(at());
    assert(at({ yaw: -entry.yaw, speed: -3 }));
    assert(at({ x: entry.x - sign * 1.8, speed: 0 }));
    assert(!at({ x: entry.x + sign * 4.1, yaw: -entry.yaw, speed: 0 }));
    assert(!at({ speed: -2 }));
    assert(!at({ yaw: 0 }));
    assert(!at({ gang: 2 }));
    assert(!at({ z: entry.z + 2 }));
    assert(!at({ x: entry.x - sign * 3 }));
    assert(!at({ y: 2 }));
  }
});
