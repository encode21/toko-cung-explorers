import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import {
  advanceHorseRide,
  attachRideScene,
  film,
  horseRide,
  RIDE_SECONDS,
  shots,
  startRide,
} from "../src/game/bromo/horse.ts";
import { elevation, routes, setHeightData } from "../src/game/bromo/model.ts";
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

test("the descent follows the trail, clears the waiting horses and frames the guide", () => {
  const waiting = [
    [-5417.8, -5799],
    [-5416, -5797],
    [-5420, -5800],
    [-5440, -5797],
    [-4958, -6352],
    ...Array.from({ length: 8 }, (_, i) => [-4979 + i * 3.1, -6352 + (i % 2) * 5]),
  ];
  const clear = (x, z) => waiting.every(([a, b]) => Math.hypot(a - x, b - z) > 2);
  const camera = new PerspectiveCamera(58, 16 / 9, 0.1, 28500);
  camera.zoom = 1.2;
  camera.updateProjectionMatrix();
  startRide(true);
  const start = horseRide.pony;
  assert.ok(Math.hypot(start.x + 5417.8, start.z + 5799) < 8);
  let previous = start;
  const seen = new Set();
  for (let i = 0; i < RIDE_SECONDS * 20 + 1 && !horseRide.arrived; i++) {
    const step = advanceHorseRide(0.05, false);
    const { shot, eye, look, pony: p } = horseRide;
    assert.ok(step.pace < 3);
    const dx = Math.sin(p.yaw),
      dz = Math.cos(p.yaw);
    if (seen.has(shot)) {
      assert.ok(dx * (p.x - previous.x) + dz * (p.z - previous.z) >= 0);
    } else {
      assert.ok(step.sync);
      seen.add(shot);
    }
    previous = p;
    assert.ok(routes.walk.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 6));
    assert.ok(Math.abs(p.y - elevation(p.x, p.z)) < 0.3);
    const reach = 1.75 * Math.cos(p.pitch);
    const gx = p.x + reach * dx + 0.75 * dz,
      gz = p.z + reach * dz - 0.75 * dx;
    assert.ok(clear(p.x, p.z) && clear(gx, gz));
    for (let n = 0; n <= 10; n++) {
      const u = n / 10;
      const x = eye[0] + u * (p.x - eye[0]),
        z = eye[2] + u * (p.z - eye[2]);
      assert.ok(clear(x, z));
      assert.ok(eye[1] + u * (p.y + 1 - eye[1]) > elevation(x, z) + 0.4);
    }
    camera.position.set(...eye);
    camera.lookAt(...look);
    camera.updateMatrixWorld();
    const gy = elevation(gx, gz) + 0.1;
    for (const pos of [
      [p.x, p.y, p.z],
      [p.x, p.y + 2.7, p.z],
      [gx, gy, gz],
      [gx, gy + 1.7, gz],
    ]) {
      const screen = new Vector3(...pos).project(camera);
      assert.ok(Math.abs(screen.x) < 1 && Math.abs(screen.y) < 0.82 && screen.z < 1);
    }
  }
  assert.equal(seen.size, shots.length);
  assert.equal(horseRide.arrived, true);
  assert.deepEqual(horseRide.pony, film(RIDE_SECONDS - 1, true).pony);
  const end = horseRide.pony;
  assert.ok(Math.hypot(end.x + 4953.5, end.z + 6353) < 8);
  assert.ok(Math.hypot(end.x + 4958, end.z + 6352) < 8);
  assert.equal(advanceHorseRide(0.05, false), null);
  assert.equal(riding(), false);
});

test("skip and teleport work in either direction without changing the next ride", () => {
  for (const downhill of [false, true]) {
    startRide(downhill);
    horseRide.t = RIDE_SECONDS;
    assert.equal(advanceHorseRide(0.02, false).sync, true);
    assert.deepEqual(horseRide.pony, film(RIDE_SECONDS, downhill).pony);
    assert.ok(riding());
    advanceHorseRide(0.02, false);
    assert.equal(riding(), false);
    startRide(downhill);
    assert.equal(horseRide.t, 0);
    assert.equal(advanceHorseRide(0.02, true), null);
    assert.equal(riding(), false);
    assert.deepEqual(horseRide.pony, film(0, downhill).pony);
  }
  startRide();
  assert.equal(horseRide.downhill, false);
  assert.deepEqual(horseRide.pony, film(0).pony);
  advanceHorseRide(0.02, true);
});
