import assert from "node:assert/strict";
import test from "node:test";
import { SHOWROOM_GEAR_DISPLAY } from "../src/game/showroom/gear-display.ts";
import { MOTOR_STANDS, SALES_DESK } from "../src/game/showroom/gallery.ts";
import { MOTOR_VENUE, NIAGA_VENUE, venueAt } from "../src/game/showroom/layout.ts";
import { SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

const room = MOTOR_VENUE.room;
const stands = Object.values(MOTOR_STANDS);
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

test("the Supra fills the last front bay opposite the BMW without blocking the aisle", () => {
  const supra = SHOWROOM_EXHIBITS.find((v) => v.model === "cung-supra");
  assert.equal(supra.x, -MOTOR_STANDS.bmw.x);
  assert.equal(supra.z, MOTOR_STANDS.bmw.z);
  const cabinet = SHOWROOM_GEAR_DISPLAY;
  const all = stands.concat([
    {
      x: cabinet.position[0],
      z: cabinet.position[2],
      width: cabinet.width,
      depth: cabinet.depth,
      wallMounted: true,
    },
    { ...SALES_DESK, width: 5.35, depth: 1.16 },
  ]);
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
});

test("the footprint of every display vehicle fits on its stand after rotation", () => {
  assert.equal(new Set(SHOWROOM_EXHIBITS.map((v) => v.id)).size, SHOWROOM_EXHIBITS.length);
  for (const v of SHOWROOM_EXHIBITS) {
    const [width, , length] = VEHICLE_DEFINITIONS[v.model].size;
    const stand = stands.find(
      (s) => Math.abs(s.x - v.x) < halfWidth(s) && Math.abs(s.z - v.z) < halfDepth(s),
    );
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
