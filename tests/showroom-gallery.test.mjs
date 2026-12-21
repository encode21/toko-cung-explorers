import assert from "node:assert/strict";
import test from "node:test";
import { SHOWROOM_GEAR_DISPLAY } from "../src/game/showroom/gear-display.ts";
import {
  MOTOR_ROUNDS,
  MOTOR_BAYS,
  BIKE_STANDS,
  SALES_DESK,
  rotatingStand,
  motorZone,
} from "../src/game/showroom/gallery.ts";
import {
  MOTOR_FLOORS,
  MOTOR_STAIRS,
  MOTOR_DECK,
  ATRIUM_EDGE,
  onMotorStairs,
  MOTOR_VENUE,
  NIAGA_VENUE,
  motorFloorAt,
  venueAt,
} from "../src/game/showroom/layout.ts";
import { SHOWROOM_EXHIBITS, MOTOR_GALLERIES } from "../src/game/showroom/models.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

const room = MOTOR_VENUE.room;
const stands = (floor) => ({
  ...MOTOR_ROUNDS[floor],
  ...MOTOR_BAYS,
  ...(floor === 1 ? BIKE_STANDS : {}),
});
const halfWidth = (s) => s.radius ?? s.width / 2;
const halfDepth = (s) => s.radius ?? s.depth / 2;

test("the larger Cung Motor room keeps its entrance, exit and wings independent of Niaga", () => {
  assert.equal(room.halfWidth * room.halfDepth * 4, 48 * 34);
  assert.equal(NIAGA_VENUE.room.halfWidth * NIAGA_VENUE.room.halfDepth * 4, 30 * 24);
  for (const venue of [MOTOR_VENUE, NIAGA_VENUE]) {
    const {
      origin: [x, , z],
      halfDepth: d,
    } = venue.room;
    assert.equal(venue.roomSpawn[2], z + d - 0.8);
    assert.equal(venue.exit.marker[2], z + d - 1.85);
    assert.equal(venueAt(x, z + d - 0.1), venue);
    assert.equal(venueAt(x, z + d + 1.2), null);
  }
  assert.equal(venueAt(room.origin[0] + SALES_DESK.x, room.origin[2] + SALES_DESK.z), MOTOR_VENUE);
});

test("11 car positions per floor, spare podiums have no exhibits or duplicate occupants", () => {
  for (const floor of [1, 2]) {
    const { exhibits, reserves, occupiedBays } = MOTOR_GALLERIES[floor];
    assert.deepEqual(
      occupiedBays.map((bay) => bay.code).sort(),
      exhibits
        .filter((v) => v.stand in MOTOR_BAYS)
        .map((v) => v.stand)
        .sort(),
      "only occupied side stands have a wall number",
    );
    const codes = exhibits.filter((v) => !(v.stand in BIKE_STANDS)).map((v) => v.stand);
    assert.deepEqual(
      [...codes, ...reserves.map((v) => v.code)].sort(),
      Object.keys({ ...MOTOR_ROUNDS[floor], ...MOTOR_BAYS }).sort(),
    );
    assert.equal(reserves.length, 3);
    assert.equal(exhibits.filter((v) => v.stand in BIKE_STANDS).length, floor === 1 ? 4 : 0);
    assert.equal(exhibits.filter((v) => v.category === "Mobil sport").length, floor === 1 ? 0 : 8);
  }
});

test("the staircase opens onto the sport deck and the atrium is clear", () => {
  const [ox, , oz] = room.origin;
  const { stairsX, bottomZ, frontZ, y } = MOTOR_STAIRS;
  const supported = (x, z) =>
    MOTOR_DECK.some((s) => Math.abs(x - s.x) <= halfWidth(s) && Math.abs(z - s.z) <= halfDepth(s));
  assert.equal(y, MOTOR_FLOORS[2].y);
  assert(y / (bottomZ - frontZ) < 0.6);
  assert.equal(motorFloorAt(y + 0.83), 2);
  assert.equal(motorFloorAt(2.5), 1);
  for (let z = frontZ + 0.01; z <= bottomZ; z += 0.5) {
    assert(onMotorStairs(ox + stairsX, oz + z));
    assert(!supported(stairsX, z));
    assert(!supported(0, z));
    assert(supported(ATRIUM_EDGE + 1, z));
    assert(supported(-ATRIUM_EDGE - 1, z));
  }
  assert(supported(stairsX, frontZ - 1));
  for (const stand of Object.values(stands(2))) {
    for (const side of [-1, 1])
      for (const end of [-1, 1])
        assert(supported(stand.x + side * halfWidth(stand), stand.z + end * halfDepth(stand)));
    assert(
      stand.z + halfDepth(stand) < frontZ - 1.2 ||
        Math.abs(stand.x) - halfWidth(stand) > ATRIUM_EDGE + 1.2,
    );
  }
});

test("upper gallery groups classic JDM on the right, modern sport on the left and hypercars in the centre", () => {
  const { exhibits, reserves, rounds } = MOTOR_GALLERIES[2];
  const occupants = (zone) =>
    Object.fromEntries(
      exhibits.filter((v) => motorZone(v.floor, v.stand) === zone).map((v) => [v.stand, v.id]),
    );
  assert.deepEqual(occupants("JDM klasik"), {
    B1: "cung-supra",
    B2: "gtr",
    B3: "cung-rx7",
    B4: "cung-nsx",
  });
  assert.deepEqual(occupants("Sport modern"), {
    A1: "cung-m4-csl",
    A2: "cung-eclipse-gsx",
    A3: "bima",
  });
  assert.deepEqual(occupants("Hypercar"), { rear: "cung-velocity" });
  for (const [code, bay] of Object.entries(MOTOR_BAYS)) {
    assert.equal(motorZone(2, code), bay.x < 0 ? "Sport modern" : "JDM klasik");
    assert.equal(motorZone(1, code), undefined);
  }
  assert(rounds.every((stage) => motorZone(2, stage.code) === "Hypercar"));
  assert.deepEqual(reserves.map((v) => v.code).sort(), ["A4", "left", "right"]);
});

test("two entrance and three upper turntables keep moving cars separate from static colliders", () => {
  for (const floor of [1, 2]) {
    const { exhibits, fixed, rounds } = MOTOR_GALLERIES[floor];
    const rotating = rounds.filter((stage) => stage.rotating);
    assert.equal(rotating.length, floor === 1 ? 2 : 3);
    assert.equal(rotating.filter((stage) => !stage.exhibit).length, floor === 1 ? 0 : 2);
    assert(fixed.every((v) => !rotatingStand(floor, v.stand)));
    assert.deepEqual(
      [...fixed, ...rotating.flatMap((s) => s.exhibit ?? [])].map((v) => v.id).sort(),
      exhibits.map((v) => v.id).sort(),
    );
    for (const { exhibit, radius } of rotating) {
      if (!exhibit) continue;
      const [width, , length] = VEHICLE_DEFINITIONS[exhibit.model].size;
      assert(Math.hypot(width, length) / 2 < radius);
    }
  }
});

test("the Supra faces the BMW with clear aisles around all podiums and the stairs", () => {
  const supra = SHOWROOM_EXHIBITS.find((v) => v.model === "cung-supra");
  const bmw = SHOWROOM_EXHIBITS.find((v) => v.model === "cung-m4-csl");
  assert.equal(supra.floor, bmw.floor);
  assert.equal(supra.x, -bmw.x);
  assert.equal(supra.z, bmw.z);
  const cabinet = SHOWROOM_GEAR_DISPLAY;
  const { stairsX, frontZ, bottomZ, stairsWidth } = MOTOR_STAIRS;
  for (const floor of [1, 2]) {
    const all = Object.values(stands(floor)).concat(
      floor === 2
        ? []
        : [
            { x: stairsX, z: (bottomZ + frontZ) / 2, width: stairsWidth, depth: bottomZ - frontZ },
            {
              x: cabinet.position[0],
              z: cabinet.position[2],
              width: cabinet.width,
              depth: cabinet.depth,
              wallMounted: true,
            },
            { ...SALES_DESK, width: 5.35, depth: 1.16 },
          ],
    );
    for (const [i, s] of all.entries()) {
      assert(Math.abs(s.x) + halfWidth(s) < room.halfWidth - 1);
      assert(Math.abs(s.z) + halfDepth(s) < room.halfDepth - (s.wallMounted ? 0.5 : 1));
      if (s.z > 0) assert(Math.abs(s.x) - halfWidth(s) > 1.5);
      for (const b of all.slice(i + 1)) {
        const dx = Math.abs(s.x - b.x) - halfWidth(s) - halfWidth(b);
        const dz = Math.abs(s.z - b.z) - halfDepth(s) - halfDepth(b);
        assert(Math.max(dx, dz) > 1.2, "walkway between " + JSON.stringify([s, b]));
      }
    }
  }
});

test("the footprint of every display vehicle fits on its stand after rotation", () => {
  assert.equal(new Set(SHOWROOM_EXHIBITS.map((v) => v.id)).size, SHOWROOM_EXHIBITS.length);
  for (const v of SHOWROOM_EXHIBITS) {
    const [width, , length] = VEHICLE_DEFINITIONS[v.model].size;
    const stand = stands(v.floor)[v.stand];
    assert(stand, v.id);
    for (const x of [-width / 2, width / 2])
      for (const z of [-length / 2, length / 2]) {
        const dx = v.x - stand.x + x * Math.cos(v.yaw) + z * Math.sin(v.yaw);
        const dz = v.z - stand.z + z * Math.cos(v.yaw) - x * Math.sin(v.yaw);
        if (stand.radius) assert(Math.hypot(dx, dz) < stand.radius, v.id);
        else assert(Math.abs(dx) < halfWidth(stand) && Math.abs(dz) < halfDepth(stand), v.id);
      }
  }
});
