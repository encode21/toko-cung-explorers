import assert from "node:assert/strict";
import test from "node:test";
import { JET_SKIS } from "../src/game/seribu/jet-ski-docks.ts";
import {
  JET_SKI_MAX_SPEED,
  jetSkiClear,
  jetSkiTrim,
  stepJetSki,
} from "../src/game/seribu/jet-ski-motion.ts";
import {
  SERIBU_BOATS,
  SERIBU_DECKS,
  SERIBU_SEA,
  shoreDistance,
  SX,
} from "../src/game/seribu/model.ts";
import { SPEEDBOAT_DOCKS } from "../src/game/seribu/speedboat-docks.ts";
import { SERIBU_YACHT } from "../src/game/seribu/yacht-dock.ts";

function start({ x, z }) {
  return { x, z, yaw: Math.PI, speed: 0, lean: 0 };
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test("both turn directions bank into the curve, braking shifts into reverse, and idle pivots work", () => {
  const p = start(JET_SKIS[0]);
  const turning = stepJetSki(p, 0, 1, 0.5);
  assert.equal(distance(p, turning), 0);
  assert.ok(turning.yaw < p.yaw && turning.lean === 0);
  const away = stepJetSki(p, 1, 0, 1);
  assert.ok(away.z < p.z && away.speed > 0 && away.speed < JET_SKI_MAX_SPEED);
  const right = stepJetSki(away, 1, 1, 0.5);
  const left = stepJetSki(away, 1, -1, 0.5);
  assert.ok(right.x > away.x && right.lean > 0 && left.x < away.x && left.lean < 0);
  assert.ok(Math.abs(left.lean + right.lean) < 1e-6);
  const reverse = stepJetSki(away, -1, 0, 1);
  assert.ok(reverse.speed < 0 && Math.abs(reverse.speed) < away.speed);
  const stopped = stepJetSki(reverse, 0, 0, 1);
  assert.equal(stopped.speed, 0);
  assert.ok(stopped.z > reverse.z);
});

test("both berths support a full island circuit and return at 30 and 120 fps", () => {
  assert.ok(JET_SKI_MAX_SPEED <= 14);
  for (const [i, home] of JET_SKIS.entries()) {
    const parked = JET_SKIS[1 - i];
    const lap = (fps) => {
      let p = start(home);
      assert.ok(jetSkiClear(p.x, p.z, parked));
      let frames = 0;
      const route = [
        [-60, -128],
        [72, -128],
        [95, 78],
        [-131, 86],
        [-132, -85],
        [-62, -86],
        [home.x - SX, -69],
      ].map(([x, z]) => ({ x: SX + x, z }));
      for (const goal of [...route, home]) {
        while (distance(p, goal) > (goal === home ? 0.65 : 3)) {
          const bearing = Math.atan2(goal.x - p.x, goal.z - p.z);
          const delta = p.yaw - bearing;
          const steer = 2 * Math.atan2(Math.sin(delta), Math.cos(delta));
          const next = stepJetSki(p, Math.min(1, distance(p, goal) / 15), steer, 1 / fps, parked);
          assert.ok(distance(next, p) <= JET_SKI_MAX_SPEED / fps + 1e-8);
          assert.ok(jetSkiClear(next.x, next.z, parked));
          p = next;
          assert.ok(++frames < fps * 120, "failed to circle the island");
        }
      }
      return frames / fps;
    };
    assert.ok(Math.abs(lap(30) - lap(120)) < 0.5);
  }
});

test("a stalled frame cannot drive through the pier, yacht, parked ski or map edge", () => {
  const [x, , z] = SERIBU_YACHT.position;
  for (const obstacle of [...SERIBU_DECKS, ...SERIBU_BOATS, SPEEDBOAT_DOCKS.seribu, { x, z }])
    assert.equal(jetSkiClear(obstacle.x, obstacle.z), false);
  for (const [u, v, yaw, parked] of [
    [-47, -71, 0], // main jetty
    [-28, -76, 0], // yacht
    [-22, -43, Math.PI], // moored speedboat
    [-47, -72, 0, JET_SKIS[0]],
    [24, -107, 0], // villa crosswalk
    [-145, 0, -Math.PI / 2],
    [145, 0, Math.PI / 2],
    [0, -145, Math.PI],
    [0, 145, 0],
  ]) {
    const p = { x: SX + u, z: v, yaw, speed: JET_SKI_MAX_SPEED, lean: 0 };
    assert.ok(jetSkiClear(p.x, p.z, parked));
    const stopped = stepJetSki(p, 1, 0, 1, parked);
    assert.ok(jetSkiClear(stopped.x, stopped.z, parked));
    assert.equal(stopped.speed, 0);
    assert.deepEqual(stepJetSki(stopped, 1, 0, 1 / 60, parked), stopped);
    const reverse = stepJetSki(stopped, -1, 0, 0.5, parked);
    assert.ok(distance(reverse, p) < distance(stopped, p));
  }
});

test("the hull glides onto wet sand, settles without pulsing and can back out or pivot away", () => {
  for (const [u, z, yaw] of [
    [-25, 68, Math.PI], // main island
    [-26, -123, 0], // small island
    [-51, 66, Math.PI], // oblique approach
  ]) {
    for (const fps of [1, 30, 120]) {
      let p = { x: SX + u, z, yaw, speed: JET_SKI_MAX_SPEED, lean: 0 };
      assert.equal(jetSkiTrim(p).y, SERIBU_SEA);
      for (let i = 0; i < 5 * fps; i++) {
        const next = stepJetSki(p, 1, 0, 1 / fps);
        assert.ok(jetSkiClear(next.x, next.z));
        assert.ok(next.speed <= p.speed && p.speed - next.speed <= 23 / fps, "progressive braking");
        assert.ok(Math.abs(jetSkiTrim(next).y - jetSkiTrim(p).y) < 2 / fps, "no jump in height");
        p = next;
      }
      const d = shoreDistance(p.x, p.z);
      assert.ok(d < 0 && d > -1, "only a short run up the sand");
      assert.equal(p.speed, 0);
      assert.deepEqual(stepJetSki(p, 1, 0, 1), p);
      const trim = jetSkiTrim(p);
      assert.ok(trim.y > SERIBU_SEA && trim.pitch < 0, "nose rests uphill");
      const reverse = stepJetSki(p, -1, 0, 1);
      assert.ok(shoreDistance(reverse.x, reverse.z) > 0 && reverse.speed < 0);
      const turned = stepJetSki(stepJetSki(p, 0, 1, 1), 0, 1, 0.5);
      const away = stepJetSki(turned, 1, 0, 1);
      assert.ok(shoreDistance(away.x, away.z) > 0 && away.speed > 0);
    }
  }
});
