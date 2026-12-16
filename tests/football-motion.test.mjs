import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { newMatch, step } from "../relay/sports.mjs";
import { footballCamera, footballTransition } from "../src/game/venues/football-motion.ts";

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
  assert.equal(sample(250), match);
  assert.equal(footballTransition({ ...start, pause: 1 }, match, 100), undefined);
  assert.equal(footballTransition(match, start, 100), undefined);
});

test("both teams keep the player and the ball on screen across long passes", () => {
  for (const sign of [-1, 1])
    for (const aspect of [9 / 16, 1, 16 / 9, 2.16]) {
      const camera = new PerspectiveCamera(58, aspect);
      for (const z of [-25, 0, 25]) {
        const player = { x: -15, z: sign * 24 },
          ball = { x: 16, z };
        const view = footballCamera(player, ball, sign, aspect);
        camera.position.set(view.x, view.height, view.z + view.offset);
        assert.ok(Math.abs(camera.position.z) <= 38);
        camera.lookAt(view.x, 0, view.z);
        camera.updateMatrixWorld();
        for (const p of [player, ball]) {
          const projected = new Vector3(p.x, 0, p.z).project(camera);
          assert.ok(Math.max(Math.abs(projected.x), Math.abs(projected.y)) < 0.94);
        }
      }
    }
});
