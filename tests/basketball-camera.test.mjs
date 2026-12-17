import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { newMatch, step } from "../relay/sports.mjs";
import { basketballCamera, basketballJump } from "../src/game/venues/basketball-motion.ts";

test("both teams see the same hoop, players and ball throughout the half-court game", () => {
  const m = newMatch("basketball", 0, 3);
  m.phase = "playing";
  for (let i = 0; i < 1900 && m.phase === "playing"; i++) {
    step(m, new Map());
    if (i % 12) continue;
    for (const aspect of [568 / 320, 855 / 400, 16 / 9, 4 / 3]) {
      const camera = new PerspectiveCamera(58, aspect, 0.1, 260);
      for (const me of m.players) {
        const view = basketballCamera(m.players, me, m.ball, aspect);
        camera.position.set(view.x, view.height, view.z);
        camera.lookAt(view.focusX, view.focusY, -7.8);
        camera.updateMatrixWorld(true);
        const check = (x, y, z) => {
          const p = new Vector3(x, y, z).project(camera);
          assert.ok(
            Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1,
            JSON.stringify({ i, view, x, y, z, p }),
          );
        };
        check(0, 3.05, -12.425);
        check(0, 4.95, -12.88);
        check(m.ball.x, m.ball.y, m.ball.z);
        for (const p of m.players) {
          check(p.x, 0, p.z);
          check(p.x, 1.78 + basketballJump(p, p.swing), p.z);
        }
      }
    }
  }
});

test("camera pans towards the ball and a change of possession never flips the movement axes", () => {
  const m = newMatch("basketball", 0, 3);
  const left = basketballCamera(m.players, m.players[0], { x: -6, z: -10 }, 2);
  const right = basketballCamera(m.players, m.players[0], { x: 6, z: -10 }, 2);
  assert.ok(left.x < right.x);
  for (const me of m.players) {
    const view = basketballCamera(m.players, me, m.ball, 2);
    assert.ok(view.z > me.z && view.height > 4);
    assert.ok(view.focusY < view.height);
  }
});

test("a player near either sideline stays between the touch controls on a small phone", () => {
  const camera = new PerspectiveCamera(58, 568 / 320, 0.1, 260);
  for (const x of [-7, -5, 5, 7]) {
    for (const z of [-0.7, -4.4, -7.1]) {
      const me = { x, z };
      const ball = { x: -x, z: -8 };
      const v = basketballCamera([me, ball], me, ball, camera.aspect);
      camera.position.set(v.x, v.height, v.z);
      camera.lookAt(v.focusX, v.focusY, -7.8);
      camera.updateMatrixWorld(true);
      const centre = new Vector3(x, 0.85, z).project(camera);
      assert.ok(Math.abs(centre.x) < 0.34);
    }
  }
});
