import test from "node:test";
import assert from "node:assert/strict";
import {
  AIRPORT_STAIRS,
  AIRPORT_LANE_Z,
  airportCrossing,
  inAirport,
  nearStairs,
} from "../src/game/airport/model.ts";
import { inBromo } from "../src/game/bromo/model.ts";
import { inMandalika } from "../src/game/mandalika/model.ts";
import { isMountainPosition } from "../src/game/mountain/model.ts";
import { siteAt } from "../src/game/venues/layout.ts";
import { isNiagaRoom, isShowroomRoom } from "../src/game/showroom/layout.ts";
import { WARUNG_ORIGIN } from "../src/game/warung/model.ts";
import { HOME_ORIGIN } from "../src/game/home/model.ts";
import { JAKARTA_LAND } from "../src/game/world/expansion-plan.ts";

const car = (x, z, yaw, speed = 8) => ({ x, y: 0, z, yaw, speed, gang: null });

test("the airport region overlaps no other scene", () => {
  for (let x = 2300; x <= 3700; x += 20)
    for (let z = -3800; z <= -2200; z += 20) {
      if (!inAirport(x, z)) continue;
      assert.ok(!inBromo(x, z) && !inMandalika(x, z) && !isMountainPosition(x, z), `${x},${z}`);
      assert.ok(!siteAt(x, z) && !isShowroomRoom(x, z) && !isNiagaRoom(x, z), `${x},${z}`);
    }
  assert.ok(JAKARTA_LAND.every((b) => b.maxX < 2400));
  // Rooms, kampung and homes live at z >= 3000.
  for (const [x, , z] of [WARUNG_ORIGIN, HOME_ORIGIN, [6000, 0, 3000]]) assert.ok(!inAirport(x, z));
  assert.ok(inAirport(...[AIRPORT_STAIRS[0], AIRPORT_STAIRS[2]]));
  assert.ok(nearStairs(...AIRPORT_STAIRS) && !nearStairs(3060, 0.83, -2980));
  assert.deepEqual([...AIRPORT_STAIRS], [3060, 0.83, -3000]);
});

test("the Cawang slip lane enters the airport and the west gate returns to Jakarta", () => {
  const into = airportCrossing(car(690, AIRPORT_LANE_Z, Math.PI / 2), true);
  assert.ok(into && inAirport(into.x, into.z) && into.speed === 0);
  assert.equal(airportCrossing(car(690, AIRPORT_LANE_Z, Math.PI / 2), false), null);
  assert.equal(
    airportCrossing(car(690, 17, Math.PI / 2), true),
    null,
    "the Bromo lane is separate",
  );
  assert.equal(airportCrossing(car(690, AIRPORT_LANE_Z, -Math.PI / 2), true), null);
  const out = airportCrossing(car(2935, -3050, -Math.PI / 2), true);
  assert.ok(out && !inAirport(out.x, out.z) && out.x < 700);
  assert.equal(airportCrossing(car(2935, -3050, Math.PI / 2), true), null);
  // The arrival lane does not trip the exit gate.
  assert.equal(airportCrossing(car(into.x, into.z, -Math.PI / 2), true), null);
});
