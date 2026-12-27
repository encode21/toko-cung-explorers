import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  deliveryApproach,
  deliveryWalkLeg,
  HANDOVER_RADIUS,
  parkedForDelivery,
  tailgate,
} from "../src/game/delivery/dropoff.ts";
import { adminRequest } from "../src/game/delivery/model.ts";
import { roadRoute } from "../src/game/navigation/roads.ts";
import { BUILDING_LOTS, buildingBounds, contains } from "../src/game/world/outdoor-layout.ts";

test("the pickup target follows the parked bed instead of the driver's cab", () => {
  const pose = { x: 10, z: 20, yaw: 0 };
  assert.deepEqual(tailgate({ model: "truck", pose }), [10, 0, 16.75]);
  assert.deepEqual(tailgate({ model: "viar", pose: { ...pose, yaw: Math.PI / 2 } }), [8.25, 0, 20]);
  assert.deepEqual(tailgate({ model: "pickup", pose: { ...pose, yaw: Math.PI } }), [10, 0, 22.35]);
  assert.deepEqual(tailgate({ model: "city-car", pose }), [10, 0, 20]);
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
  const request = adminRequest([order]);
  assert.equal(request.id, "admin-12");
  assert.match(request.preview, /3 dus untuk Teh Euis/);
  assert.equal(adminRequest([{ ...order, courierId: null }]), null);
  assert.equal(adminRequest([{ ...order, status: "IN_TRANSIT" }]), null);
  assert.equal(adminRequest([]), null);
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
