import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  advanceHorseRide,
  attachRideScene,
  film,
  horseRide,
  RIDE_SECONDS,
  shots,
  startRide,
} from "../src/game/bromo/horse.ts";
import { setHeightData } from "../src/game/bromo/model.ts";
import { useBromoTrip } from "../src/game/bromo/trip.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);
const riding = () => useBromoTrip.getState().horse;

test("remounting the Bromo scene keeps the paid ride, leaving it releases the player", async () => {
  startRide();
  const cleanup = attachRideScene();
  assert.equal(advanceHorseRide(1 / 60, false).sync, true);
  const time = horseRide.t;
  cleanup();
  const leave = attachRideScene();
  await Promise.resolve();
  assert.equal(riding(), true);
  assert.equal(horseRide.t, time);
  leave();
  await Promise.resolve();
  assert.equal(riding(), false);
});

test("the rider opens in close view, moves through six shots, and dismounts at the stairs", () => {
  startRide();
  const start = film(0).pony;
  for (let t = 0; t < shots[0].seconds; t += 0.1) {
    const { pony, eye, look } = film(t);
    const range = Math.hypot(eye[0] - pony.x, eye[2] - pony.z);
    assert.ok(range > 4 && range < 6);
    assert.ok(Math.hypot(look[0] - pony.x, look[2] - pony.z) < 1);
  }
  const seen = new Set();
  for (let i = 0; i < RIDE_SECONDS * 30 + 1 && !horseRide.arrived; i++) {
    const step = advanceHorseRide(1 / 30, false);
    assert.ok(step.pace < 3);
    if (!seen.has(horseRide.shot)) assert.ok(step.sync);
    seen.add(horseRide.shot);
  }
  assert.equal(seen.size, shots.length);
  assert.equal(horseRide.arrived, true);
  assert.equal(riding(), true);
  assert.deepEqual(horseRide.pony, film(RIDE_SECONDS).pony);
  assert.ok(Math.hypot(horseRide.pony.x - start.x, horseRide.pony.z - start.z) > 600);
  const toFirstStep = Math.hypot(horseRide.pony.x + 5428, horseRide.pony.z + 5783);
  assert.ok(toFirstStep > 2 && toFirstStep < 5);
  assert.equal(advanceHorseRide(1 / 30, false), null);
  assert.equal(riding(), false);
});

test("skip publishes the destination before release, a teleport cancels in place", () => {
  startRide();
  horseRide.t = RIDE_SECONDS;
  assert.equal(advanceHorseRide(0.02, false).sync, true);
  assert.deepEqual(horseRide.pony, film(RIDE_SECONDS).pony);
  assert.ok(riding());
  advanceHorseRide(0.02, false);
  assert.equal(riding(), false);
  startRide();
  assert.equal(horseRide.t, 0);
  assert.equal(advanceHorseRide(0.02, true), null);
  assert.equal(riding(), false);
  assert.deepEqual(horseRide.pony, film(0).pony);
});
