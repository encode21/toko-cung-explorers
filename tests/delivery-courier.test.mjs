import assert from "node:assert/strict";
import test from "node:test";
import { adminDelivery } from "../src/game/delivery/model.ts";
import {
  cityDock,
  courierAlerts,
  courierKind,
  courierTrip,
  courierTrips,
  packingSpot,
} from "../src/game/delivery/courier.ts";
import { WARUNG_LOTS } from "../src/game/warung/lots.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

const admin = { id: 8, role: "admin", name: "Nisa" };
const offer = { id: 4, courierId: 8, status: "PREPARED", boxes: 2 };

test("only the admin's prepared order opens permission at the shop", () => {
  const delivery = { couriers: [admin], orders: [{ ...offer, courierId: 9 }, offer] };
  assert.equal(adminDelivery(delivery).offer, offer);
  assert.equal(adminDelivery({ ...delivery, couriers: [] }).offer, undefined);
  delivery.orders[1] = { ...offer, status: "IN_TRANSIT" };
  assert.equal(adminDelivery(delivery).offer, undefined);
});

test("one courier loads all stops, excluding self-delivery and idle vehicles", () => {
  const vehicle = { id: 1, type: "viar", variant: "pickup_bak" };
  const order = { ...offer, vehicleId: 1, status: "IN_TRANSIT", etaAt: "2026-12-29T03:00:00Z" };
  const trips = courierTrips({
    vehicles: [vehicle, { id: 2, type: "motor" }],
    couriers: [admin],
    orders: [order, { ...order, id: 5, boxes: 3 }, { ...order, id: 6, assignedSelf: true }, offer],
  });
  assert.deepEqual(trips, [{ order, vehicle, courier: admin, boxes: 5 }]);
  assert.equal(courierKind(vehicle), "pickup");
});

test("the courier walks from the clickable spot to the stationary bed, loads, boards and drives away", () => {
  const gang = [-1, 1].map((side) => ({
    x: 7 * side,
    z: 10,
    yaw: (-side * Math.PI) / 2,
    side,
    road: 7 + side * 1.6,
    gangExit: { x: -1.6, z: -160 },
  }));
  for (const dock of [...gang, ...WARUNG_LOTS.map(cityDock)]) {
    for (const kind of ["motorcycle", "viar", "pickup", "truck"]) {
      const { pose, depart, back } = courierTrip(dock, kind, { x: 0, z: 20 });
      const start = pose(0, 15);
      const { x, z, yaw } = start.vehicle;
      const spot = packingSpot(dock);
      assert.ok(Math.abs(x + Math.cos(yaw) * start.x + Math.sin(yaw) * start.z - spot.x) < 1e-6);
      assert.ok(Math.abs(z - Math.sin(yaw) * start.x + Math.cos(yaw) * start.z - spot.z) < 1e-6);
      assert.equal(start.lift, 0);
      assert.equal(start.loaded, false);
      assert.equal(pose(1, 15).animation, "CarryBox");
      let sawLoading = false;
      for (let t = 0; t < depart; t += 0.1) {
        const p = pose(t, 15);
        assert.deepEqual(p.vehicle, start.vehicle);
        if (p.transfer > 0 && p.transfer < 1) {
          assert.equal(p.x, 0);
          assert.equal(p.z, -back);
          assert.equal(p.loaded, false);
          sawLoading = true;
        }
        if (p.boarding) assert.ok(p.loaded);
      }
      assert.ok(sawLoading);
      const seated = pose(depart, 15);
      const [sx, sy, sz] = VEHICLE_DEFINITIONS[kind].seats[0].cushion;
      assert.ok(Math.hypot(seated.x - sx, seated.y + 0.36 - sy, seated.z - sz) < 1e-6);
      const moving = pose(depart + 0.5, 15).vehicle;
      assert.ok((moving.x - x) * Math.sin(yaw) + (moving.z - z) * Math.cos(yaw) > 0);
      assert.ok(Number.isFinite(pose(15, 15).vehicle.z));
    }
  }
});

test("the owner is alerted once per troubled trip and per sickness", () => {
  const gimmick = { key: "flat_tire", label: "Ban Bocor", text: "Aduh, ban bocor di jalan!" };
  const trip = { ...offer, vehicleId: 1, npcName: "Bu Romlah", status: "IN_TRANSIT", etaAt: "x" };
  const budi = { id: 9, name: "Mas Budi", status: "SICK", lastPaidDay: "2026-12-28" };
  const delivery = {
    vehicles: [{ id: 1, type: "viar" }],
    couriers: [{ ...admin, status: "DELIVERING" }, budi],
    orders: [
      { ...trip, gimmick },
      { ...trip, id: 5, gimmick },
    ],
  };
  const [flat, sick, ...rest] = courierAlerts(delivery);
  assert.equal(rest.length, 0);
  assert.equal(flat.title, "Ban Bocor · Nisa");
  assert.equal(sick.title, "Mas Budi sakit");
  assert.match(sick.hint, /hari ini supaya pulih/);

  const paid = { ...budi, lastPaidDay: "2026-12-29" };
  const [again] = courierAlerts({ ...delivery, orders: [], couriers: [paid] });
  assert.notEqual(again.key, sick.key);

  const calm = { ...delivery, couriers: [admin], orders: [{ ...trip, gimmick: null }] };
  assert.deepEqual(courierAlerts(calm), []);
  const self = { ...trip, gimmick, assignedSelf: true };
  assert.deepEqual(courierAlerts({ ...calm, orders: [self] }), []);
});
