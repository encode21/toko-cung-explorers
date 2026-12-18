import test from "node:test";
import assert from "node:assert/strict";
import {
  AIRPORT_STAIRS,
  airportCrossing,
  inAirport,
  nearStairs,
} from "../src/game/airport/model.ts";
import { inBromo } from "../src/game/bromo/model.ts";
import { atReader, tollLane, tollLimit } from "../src/game/bromo/toll.ts";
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

test("the Cawang toll lane enters the airport only when Bandara is picked", () => {
  const lane = car(690, 17, Math.PI / 2);
  const into = airportCrossing(lane, true, true, "cawang");
  assert.ok(into && inAirport(into.x, into.z) && into.speed === 0);
  assert.equal(airportCrossing(lane, false, true, "cawang"), null);
  assert.equal(airportCrossing(lane, true, true, null), null, "the Cawang toll is paid first");
  assert.equal(airportCrossing(lane, true, false, "cawang"), null, "Bromo stays the default");
  assert.equal(airportCrossing(car(690, 17, -Math.PI / 2), true, true, "cawang"), null);
  const exit = car(2935, -3050, -Math.PI / 2);
  assert.equal(airportCrossing(exit, true, false, null), null, "the airport toll is paid first");
  const out = airportCrossing(exit, true, false, "airport");
  assert.ok(out && !inAirport(out.x, out.z) && out.x < 700);
  assert.equal(airportCrossing(car(2935, -3050, Math.PI / 2), true, false, "airport"), null);
  // The arrival lane does not trip the exit gate.
  assert.equal(airportCrossing(car(into.x, into.z, -Math.PI / 2), true, false, "airport"), null);
});

test("each booth stops its paid lane at the reader the server checks", () => {
  // WorldFlights::TOLL_GATES
  const readers = {
    cawang: [673.7, 17, Math.PI / 2],
    pakis: [-8497, 2293.7, 0],
    airport: [2956.3, -3050, -Math.PI / 2],
  };
  for (const [id, [x, z, yaw]] of Object.entries(readers)) {
    const stopped = { x, y: 0, z, yaw, speed: 0, gang: null };
    assert.equal(tollLane(stopped)?.id, id);
    assert.ok(atReader(stopped), id);
    assert.equal(tollLimit(stopped, false), 0, id);
    assert.equal(tollLimit(stopped, true), Infinity, id);
    assert.equal(tollLane({ ...stopped, yaw: yaw + Math.PI }), null, `${id} other way`);
  }
  // Drivers from Jemplang arrive in the open lane; Pakis still stops them at the reader line.
  assert.ok(atReader({ x: -8503, y: 370, z: 2293.7, yaw: 0, speed: 0, gang: null }));
});
