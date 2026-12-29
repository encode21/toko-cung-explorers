import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  deliveryApproach,
  deliveryWalkLeg,
  HANDOVER_RADIUS,
  parkedForDelivery,
  recipientReturn,
  tailgate,
} from "../src/game/delivery/dropoff.ts";
import { adminRequest } from "../src/game/delivery/model.ts";
import { VEHICLE_SIZE } from "../src/game/vehicles/definitions.ts";
import { roadRoute } from "../src/game/navigation/roads.ts";
import { BUILDING_LOTS, buildingBounds, contains } from "../src/game/world/outdoor-layout.ts";

test("the pickup target follows the parked bed instead of the driver's cab", () => {
  const pose = { x: 10, z: 20, yaw: 0 };
  assert.deepEqual(tailgate({ model: "truck", pose }), [10, 0, 16.75]);
  assert.deepEqual(tailgate({ model: "viar", pose: { ...pose, yaw: Math.PI / 2 } }), [8.25, 0, 20]);
  assert.deepEqual(tailgate({ model: "pickup", pose: { ...pose, yaw: Math.PI } }), [10, 0, 22.35]);
  assert.deepEqual(tailgate({ model: "scooter", pose }), [10, 0, 20]);
});

test("the pickup marker sits just outside a personal car's rear bumper at any angle", () => {
  for (const model of ["city-car", "luxury-van", "cung-raptor", "cung-mini"]) {
    for (const yaw of [0, Math.PI / 2, Math.PI, -0.7]) {
      const [x, , z] = tailgate({ model, pose: { x: 10, z: 20, yaw } });
      const back = (10 - x) * Math.sin(yaw) + (20 - z) * Math.cos(yaw);
      assert.ok(Math.abs((10 - x) * Math.cos(yaw) - (20 - z) * Math.sin(yaw)) < 1e-6);
      assert.ok(
        back > VEHICLE_SIZE[model][2] / 2 && back < VEHICLE_SIZE[model][2] / 2 + 0.4,
        model,
      );
    }
  }
});

test("only a prepared admin parcel requests approval in the phone inbox", () => {
  const order = {
    id: 12,
    status: "PREPARED",
    courierId: 4,
    boxes: 3,
    npcName: "Teh Euis",
    createdAt: "2026-12-27T02:00:00Z",
  };
  const couriers = [{ id: order.courierId, name: "Dewi" }];
  const request = adminRequest({ couriers, orders: [order] });
  assert.equal(request.name, "Dewi");
  assert.equal(request.id, "admin-12");
  assert.match(request.preview, /3 dus untuk Teh Euis/);
  assert.equal(adminRequest({ couriers, orders: [{ ...order, courierId: null }] }), null);
  assert.equal(adminRequest({ couriers, orders: [{ ...order, status: "IN_TRANSIT" }] }), null);
  assert.equal(adminRequest({ couriers, orders: [] }), null);
});

const start = { x: 0, z: 20 };
test("the west alley has a reachable parking stop and the final walk still reaches the door", () => {
  const door = { x: -61, z: -18 };
  const end = roadRoute(start, deliveryApproach(door), HANDOVER_RADIUS).at(-1);
  assert.equal(end.name, "Jl. Utama");
  assert.equal(end.x, door.x);
  assert.ok(parkedForDelivery(end, door));
  assert.ok(!parkedForDelivery(start, door));
  const pos = [door.x, 0, door.z];
  const crossing = deliveryWalkLeg([0, 0, 12], pos);
  const alley = deliveryWalkLeg(crossing, pos);
  assert.equal(alley[0], door.x);
  assert.equal(deliveryWalkLeg(alley, pos), pos);
  assert.equal(deliveryWalkLeg([end.x, 0, end.z], pos), pos);
});

test("a car stopped short of or past the route's end still counts as parked", () => {
  const euis = { x: -61, z: -18 };
  const end = roadRoute(start, deliveryApproach(euis), HANDOVER_RADIUS).at(-1);
  for (const off of [-35, 35]) assert.ok(parkedForDelivery({ x: end.x + off, z: end.z }, euis));
  assert.ok(parkedForDelivery({ x: -31.6, z: 35 }, { x: -38, z: -18 }));
  assert.ok(!parkedForDelivery({ x: 104, z: 15 }, euis));
});

test("recipients walk along the fence to the gate before heading to their own doorstep", () => {
  for (const [x, z, endX, endZ] of [
    [-38, -18, -40.45, -22.52],
    [-39.4, -7, -40.45, -9.52],
    [-61, -18, -59.05, -15.55],
    [-38.4, 5, -40.45, 3.2],
    [-61, 6, -59.05, 7.8],
    [139.7, 84, 141.75, 86.52],
  ]) {
    const { dx, dz, tx, tz, house } = recipientReturn([x, 0, z]);
    assert.ok(house);
    assert.ok(Math.abs(dx * tx + dz * tz) < 1e-6);
    assert.ok(Math.hypot(x + dx + tx - endX, z + dz + tz - endZ) < 0.01);
  }
  for (const x of [88, 104, 120]) {
    const { dx, dz, tx, tz, house } = recipientReturn([x, 0, 0.6]);
    assert.ok(!house);
    assert.ok(Math.hypot(dx + tx + 1.75, dz + tz + 0.85) < 0.01);
  }
  assert.equal(recipientReturn([104, 0, 40]).tz, 2.5);
});

const backend = process.env.WORLD_QA_BACKEND;
test(
  "every server delivery address is clear of buildings and reachable from a cargo stop",
  { skip: !backend },
  () => {
    const config = readFileSync(backend + "/config/world-delivery.php", "utf8");
    const houses = [...config.matchAll(/'key' => '(\w+)'.*?'x' => ([\d.-]+), 'z' => ([\d.-]+)/g)];
    assert.ok(houses.length >= 10);
    assert.ok(HANDOVER_RADIUS <= Number(config.match(/'handover_radius' => (\d+)/)[1]));
    for (const [, name, x, z] of houses) {
      const door = { x: +x, z: +z };
      assert.ok(!BUILDING_LOTS.some((lot) => contains(buildingBounds(lot), door)), name);
      const end = roadRoute(start, deliveryApproach(door), HANDOVER_RADIUS).at(-1);
      assert.ok(end && parkedForDelivery(end, door), name);
    }
  },
);
