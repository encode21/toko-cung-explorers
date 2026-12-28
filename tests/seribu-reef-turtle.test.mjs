import assert from "node:assert/strict";
import test from "node:test";
import { Object3D, Vector3 } from "three";
import { SERIBU_SEA, SERIBU_DECKS, SERIBU_BOATS, seribuFloorY } from "../src/game/seribu/model.ts";
import { nearSeribuYacht } from "../src/game/seribu/yacht-dock.ts";
import {
  TURTLE_ROUTES,
  poseTurtle,
  posePaddle,
  turtleGeometry,
  turtlePaddleGeometry,
} from "../src/game/seribu/reef-turtle.ts";

test("sea turtles glide forward over the deep seabed clear of the surface, docks and moorings", () => {
  const turtle = new Object3D();
  const nose = new Vector3(),
    delta = new Vector3();
  for (let i = 0; i < TURTLE_ROUTES.length; i++) {
    for (let t = 0; t < 80; t += 0.25) {
      poseTurtle(i, t, turtle);
      const { x, y, z } = turtle.position;
      assert.ok(y < SERIBU_SEA - 0.9 && y > SERIBU_SEA - 1.28);
      assert.equal(seribuFloorY(x, z), -5);
      for (const d of SERIBU_DECKS) {
        assert.ok(Math.abs(x - d.x) > d.width / 2 + 1 || Math.abs(z - d.z) > d.depth / 2 + 1);
      }
      for (const boat of SERIBU_BOATS)
        assert.ok(Math.abs(x - boat.x) > 3 || Math.abs(z - boat.z) > 7);
      assert.equal(nearSeribuYacht(x, z, 1), false);
      nose.set(1, 0, 0).applyQuaternion(turtle.quaternion);
      poseTurtle(i, t + 0.05, turtle);
      delta.copy(turtle.position).sub(new Vector3(x, y, z));
      assert.ok(nose.dot(delta.normalize()) > 0.97);
    }
  }
});

test("paddles stroke together and remain attached through turns without reflecting instances", () => {
  const body = new Object3D(),
    fin = new Object3D();
  const tip = new Vector3();
  let low = Infinity,
    high = -Infinity;
  for (let t = 0; t < 20; t += 0.1) {
    poseTurtle(0, t, body);
    const inverse = body.matrix.clone().invert();
    let left;
    for (const s of [-1, 1]) {
      posePaddle(0, s, t, body, fin);
      assert.ok(fin.matrix.determinant() > 0);
      tip.set(0, 0, 0.57).applyMatrix4(fin.matrix);
      assert.ok(tip.y < SERIBU_SEA - 0.35 && tip.y > SERIBU_SEA - 1.95);
      tip.applyMatrix4(inverse);
      if (s === -1) left = tip.y;
      else assert.ok(Math.abs(left - tip.y) < 0.001);
      low = Math.min(low, tip.y);
      high = Math.max(high, tip.y);
    }
  }
  assert.ok(high - low > 0.38);
  const shell = turtleGeometry(),
    paddle = turtlePaddleGeometry();
  assert.ok((shell.index.count + 2 * paddle.index.count) / 3 < 2400);
  shell.dispose();
  paddle.dispose();
});
