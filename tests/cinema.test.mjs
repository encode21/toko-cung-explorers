import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import {
  applyCinemaIntro,
  CINEMA_INTRO_SECONDS,
  LOBBY_SECONDS,
  cinemaArrival,
  endCinemaIntro,
  useCinemaIntro,
} from "../src/game/entertainment/cinema-intro.ts";
import {
  CINEMA,
  CINEMA_SEATS,
  FOYER_SEATS,
  PARTITION_X,
  SCREEN,
  STUDIO_DOORS,
  STUDIOS,
  STUDIO_X,
} from "../src/game/entertainment/layout.ts";
import { cinemaFloor } from "../src/game/entertainment/cinema-interior.ts";
import { BENCH_SEATS } from "../src/game/world/street-props.ts";

test("cinema intro runs once on entering, releases the player on timeout or skip, and respects reduced motion", () => {
  const enter = cinemaArrival(true);
  assert.equal(enter(1, true, false), null);
  assert.equal(enter(7, true, true), null, "wait for loading to finish");
  assert.equal(enter(8, false, true), 0);
  assert.ok(enter(9, false, true) > 0);
  assert.ok(enter(8 + LOBBY_SECONDS + 0.1, false, true) > LOBBY_SECONDS);
  assert.equal(useCinemaIntro.getState().active, true);
  assert.equal(enter(8 + CINEMA_INTRO_SECONDS + 0.01, false, true), null);
  assert.equal(useCinemaIntro.getState().active, false);
  assert.equal(enter(14, false, true), null, "only once per arrival");
  assert.equal(cinemaArrival(false)(12, false, true), null, "resume");
  const reduced = cinemaArrival(true);
  assert.equal(reduced(13, false, false), null);
  assert.equal(reduced(14, false, true), null);
  for (const t of [1, LOBBY_SECONDS + 1]) {
    const again = cinemaArrival(true);
    assert.equal(again(0, false, true), 0);
    assert.equal(again(t, false, true), t);
    endCinemaIntro();
    assert.equal(again(t + 0.1, false, true), null);
    assert.equal(useCinemaIntro.getState().active, false);
  }
  const interrupted = cinemaArrival(true);
  assert.equal(interrupted(0, false, true), 0);
  assert.equal(interrupted(LOBBY_SECONDS, true, true), null);
  assert.equal(interrupted(LOBBY_SECONDS + 1, false, true), null);
});

test("the tour frames the lobby sign, cuts across the wall and travels down Studio 01", () => {
  const { solid } = cinemaFloor();
  const { x, z } = CINEMA.block;
  const sign = new Vector3(x, 4.42, z + 2.32);
  const screen = new Vector3(x - STUDIO_X, SCREEN.y, z + SCREEN.z);
  for (const aspect of [844 / 390, 1024 / 768]) {
    const camera = new PerspectiveCamera(58, aspect, 0.06, 300);
    for (let frame = 0; frame <= Math.round(CINEMA_INTRO_SECONDS * 60); frame++) {
      const elapsed = frame / 60;
      const lobby = elapsed < LOBBY_SECONDS;
      applyCinemaIntro(camera, elapsed);
      camera.updateMatrixWorld();
      const eye = camera.position;
      if (lobby) assert.ok(eye.z > sign.z && eye.z < CINEMA.exitMarker[2]);
      else assert.ok(eye.z < z + 1 && eye.z > screen.z && eye.x === screen.x);
      const target = (lobby ? sign : screen).clone().project(camera);
      assert.ok(Math.abs(target.x) < 1 && Math.abs(target.y) < 1 && target.z < 1);
      for (const { p, s } of solid) {
        assert.ok(
          Math.abs(eye.x - x - p[0]) > s[0] / 2 + 0.12 ||
            Math.abs(eye.y - p[1]) > s[1] / 2 + 0.12 ||
            Math.abs(eye.z - z - p[2]) > s[2] / 2 + 0.12,
          "camera hit a solid at " + elapsed,
        );
      }
    }
  }
});

test("both cinemas, their four doorways and every seat exit can be reached from the lobby spawn", () => {
  const { solid } = cinemaFloor();
  const { x: cityX, z: cityZ, w, d } = CINEMA.block;
  // Flood the floor at 10 cm intervals, reserving clearance for the player capsule.
  const width = Math.ceil(w * 10) + 1,
    depth = Math.ceil((d + 2) * 10) + 1;
  const grid = new Uint8Array(width * depth);
  const col = (x) => Math.round((x + w / 2) * 10);
  const row = (z) => Math.round((z + d / 2) * 10);
  const cell = (x, z) => col(x) + row(z) * width;
  for (const {
    p: [x, y, z],
    s: [a, h, b],
  } of solid) {
    if (y + h / 2 < 0.13 || y - h / 2 > 1.8) continue;
    const r = 0.38;
    for (let j = Math.max(0, row(z - b / 2 - r)); j <= Math.min(depth - 1, row(z + b / 2 + r)); j++)
      for (
        let i = Math.max(0, col(x - a / 2 - r));
        i <= Math.min(width - 1, col(x + a / 2 + r));
        i++
      )
        grid[j * width + i] = 1;
  }
  const open = [cell(0, CINEMA.roomSpawn[2] - cityZ)];
  for (const i of open) {
    for (const next of [i - 1, i + 1, i - width, i + width]) {
      if (grid[next] !== 0 || next % width === 0 || next % width === width - 1) continue;
      grid[next] = 2;
      open.push(next);
    }
  }
  assert.equal(grid[cell(0, CINEMA.exitMarker[2] - cityZ)], 2);
  for (const s of STUDIOS) {
    for (const door of STUDIO_DOORS) assert.equal(grid[cell(s * PARTITION_X, door)], 2);
    assert.equal(grid[cell(s * STUDIO_X, -5)], 2);
  }
  assert.equal(CINEMA_SEATS.length, 32);
  assert.equal(FOYER_SEATS.length, 14);
  for (const seat of [...CINEMA_SEATS, ...FOYER_SEATS]) {
    assert.equal(BENCH_SEATS.filter((item) => item.id === seat.id).length, 1, seat.id);
    const [x, , z] = seat.standPosition ?? seat.position;
    assert.equal(grid[cell(x - cityX, z - cityZ - (seat.standPosition ? 0 : 1.05))], 2, seat.id);
  }
});
