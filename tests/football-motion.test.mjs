import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { newMatch, step } from "../relay/sports.mjs";
import {
  footballCamera,
  footballInput,
  footballKeys,
  footballTransition,
  matchClock,
} from "../src/game/venues/football-motion.ts";

test("GBK actions follow possession and the intended receiver on either team", () => {
  const m = newMatch("gbk", 0, 5);
  for (const i of [0, 5]) {
    const me = m.players[i];
    m.carrier = i;
    assert.equal(footballKeys(m, me).KeyQ, "cut");
    m.carrier = i + 1;
    assert.equal(footballKeys(m, me).KeyE, "call");
    assert.equal(footballKeys(m, me).Space, "through");
    m.carrier = null;
    m.passTo = i;
    assert.equal(footballKeys(m, me).Space, "power");
    m.passTo = 5 - i;
    assert.equal(footballKeys(m, me).KeyE, "tackle");
    m.passTo = null;
    assert.equal(footballKeys(m, me).Space, "press");
  }
});

test("GBK interpolates players and ball together without changing the server poses", () => {
  const match = newMatch("gbk", 0, 5);
  match.phase = "playing";
  match.players[2].id = "self";
  const start = structuredClone(match);
  for (let i = 0; i < 2; i++) step(match, new Map([["self", { x: 0, z: -1 }]]));
  const sample = footballTransition(start, match, 100);
  for (const hz of [30, 60, 120]) {
    for (let i = 0; i < hz / 15; i++) {
      const frame = sample(100 + (i * 1000) / hz);
      assert.ok(Math.abs(frame.players[2].z - (1 - (i * 7.5) / hz)) < 1e-6);
      assert.ok(Math.abs(frame.ball.z - (match.ball.z * i * 15) / hz) < 1e-6);
    }
  }
  assert.equal(start.players[2].z, 1);
  assert.equal(match.players[2].z, 0.5);
  assert.equal(footballTransition({ ...start, pause: 1 }, match, 100), undefined);
  assert.equal(footballTransition(match, start, 100), undefined);
});

test("GBK keeps moving at an even speed when packets arrive late or bunched up", () => {
  // A 7.5 m/s run, one packet per 67 ms, each delayed by up to 80 ms.
  const pose = (k) => ({
    phase: "playing",
    host: "a",
    court: 0,
    tick: k * 2,
    pause: 0,
    players: [{ x: 0, z: k * 0.5 }],
    ball: { x: 0, y: 0, z: k * 0.5 },
  });
  const delays = [0, 70, 10, 80, 30, 0, 60, 80, 5, 45];
  let last = pose(0),
    clock,
    sample,
    before,
    k = 1,
    arrived = 0;
  const arrival = () => Math.max(arrived, (k * 200) / 3 + delays[k % 10]);
  for (let now = 0; now < 8000; now += 1000 / 60) {
    while (arrival() <= now) {
      arrived = arrival();
      const next = pose(k++);
      const shown = sample?.(arrived) ?? last;
      clock = matchClock(clock, next.tick, arrived);
      sample = footballTransition(last, next, arrived, clock, shown);
      last = next;
    }
    const z = sample?.(now).players[0].z;
    if (now > 1000) {
      const speed = (z - before) * 60;
      assert.ok(speed > 4 && speed < 11, `${speed.toFixed(1)} m/s at ${now.toFixed(0)} ms`);
    }
    before = z;
  }
});

test("GBK never overshoots a reset and stops when the relay goes silent", () => {
  const last = newMatch("gbk", 0, 1);
  last.phase = "playing";
  const next = structuredClone(last);
  next.tick += 2;
  next.ball.z += 12;
  next.players[0].z -= 0.5;
  const sample = footballTransition(last, next, 100);
  assert.equal(sample(140).ball.z < next.ball.z, true);
  assert.equal(sample(900).ball.z, next.ball.z);
  const held = sample(400).players[0].z;
  assert.ok(Math.abs(held - next.players[0].z) < 0.76);
  assert.equal(sample(900).players[0].z, held);
});

test("GBK looks from behind the player towards the opponent goal, up attacks", () => {
  for (const sign of [-1, 1]) {
    const center = { x: 0, z: 0 };
    const view = footballCamera(center, center, sign, 16 / 9);
    const camera = new PerspectiveCamera(58, 16 / 9);
    camera.position.set(view.x, view.height, view.z);
    camera.lookAt(view.focusX, 0, view.focusZ);
    camera.updateMatrixWorld();
    const up = footballInput(0, -1, sign);
    const right = footballInput(1, 0, sign);
    assert.equal(up.z, -sign, "up attacks the opponent's goal");
    assert.ok(sign * view.z > 0, "camera sits on our own half");
    assert.ok(new Vector3(0, 0, -sign * 25).project(camera).y > 0, "opponent goal up-screen");
    assert.ok(
      new Vector3(up.x * 9, 0, up.z * 9).project(camera).y > new Vector3(0, 0, 0).project(camera).y,
    );
    assert.ok(new Vector3(right.x, 0, right.z).project(camera).x > 0);
    const back = footballCamera({ x: 0, z: -sign * 10 }, { x: 0, z: sign * 10 }, sign, 16 / 9);
    assert.ok(Math.abs(back.z - -sign * 10) > Math.abs(view.z), "pull back when ball is behind");
  }
});

test("GBK frames the player and ball inside the roof opening", () => {
  for (const sign of [-1, 1])
    for (const aspect of [9 / 16, 1, 16 / 9, 2.16]) {
      const camera = new PerspectiveCamera(58, aspect);
      const points = [-16, 0, 16].flatMap((x) => [-25, -8, 0, 8, 25].map((z) => ({ x, z })));
      for (const player of points)
        for (const ball of points) {
          const view = footballCamera(player, ball, sign, aspect);
          camera.position.set(view.x, view.height, view.z);
          assert.ok((view.x / 27) ** 2 + (view.z / 45) ** 2 < 1, "inside roof opening");
          camera.lookAt(view.focusX, 0, view.focusZ);
          camera.updateMatrixWorld();
          for (const p of [player, ball]) {
            for (const y of [0, p === player ? 2.35 : 0.5]) {
              const q = new Vector3(p.x, y, p.z).project(camera);
              assert.ok(
                Math.max(Math.abs(q.x), Math.abs(q.y)) < 1 && q.z < 1,
                JSON.stringify({ sign, aspect, player, ball, q }),
              );
            }
          }
        }
    }
});
