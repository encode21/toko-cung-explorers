import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { campGroundError } from "../src/game/bromo/camping-ground.ts";
import { campSeat, ORANGE_TENT, tentOptions } from "../src/game/bromo/camping.ts";
import { routes, setHeightData } from "../src/game/bromo/model.ts";
import { tents, rentals } from "../src/game/bromo/places.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);

test("camping allows open savanna and sand but excludes roads, walkways, buildings, steep ground and other tents", () => {
  for (const [x, z] of [
    [-3600, -2400],
    [-3800, -5200],
    [-4180, -6900],
  ])
    assert.equal(campGroundError(x, z), "");
  for (const [x, z] of [
    [-8500, -1800],
    [-5281, -6465],
    [-5423, -5499],
    [-4930, -6410],
    [tents[0].x, tents[0].z],
  ])
    assert.ok(campGroundError(x, z));
  for (const route of Object.values(routes))
    for (const [x, z] of route) assert.ok(campGroundError(x, z), "blocked road " + x + "," + z);
});

test("free color tracks the jeep, visit rentals keep their price at zero", () => {
  const [black, red, blue] = rentals.map((v) => v.paint);
  const noJeep = tentOptions({ free: ORANGE_TENT, rented: [] });
  assert.deepEqual(
    noJeep.filter((c) => !c.price).map((c) => c.paint),
    [ORANGE_TENT],
  );
  const trip = tentOptions({ free: red, rented: [blue] });
  assert.equal(trip.length, 6);
  assert.equal(trip.find((c) => c.paint === black).price, 50000);
  assert.deepEqual(
    trip.filter((c) => !c.price).map((c) => c.paint),
    [red, blue],
  );
});

test("chairs rotate with the tent and all exit points remain within the camp", () => {
  const site = { id: "test", x: -3600, z: -2400, yaw: Math.PI / 2 };
  const seat = campSeat(site, "left");
  assert.equal(seat.position[0], site.x + 4.25);
  assert.equal(seat.position[2], site.z + 1.6);
  assert.equal(campSeat(site, "bed").standPosition[0], site.x + 2.82);
  for (const slot of ["bed", "left", "right"]) {
    const [x, y, z] = campSeat(site, slot).standPosition;
    assert.ok(Math.hypot(x - site.x, z - site.z) < 5.5 && Number.isFinite(y));
  }
});
