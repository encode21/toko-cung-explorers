import assert from "node:assert/strict";
import { test } from "node:test";
import { newMatch, step } from "./sports.mjs";

for (const venue of ["republic", "tennis", "gbk"]) {
  for (const size of venue === "gbk" ? [5] : [1, 2]) {
    test(venue + " " + size + "v" + size + " bots finish a round", () => {
      const m = newMatch(venue, 0, size);
      m.phase = "playing";
      const inputs = new Map();
      assert.equal(m.players.length, size * 2);
      for (let t = 0; t < 15000 && m.phase === "playing"; t++) step(m, inputs);
      assert.equal(m.phase, "finished");
      assert.equal(Math.max(...m.score), size === 5 ? 5 : 7);
      assert.ok(Number.isFinite(m.ball.x + m.ball.y + m.ball.z));
    });
  }
}
test("a first bounce stays live off padel glass but exits the tennis court", () => {
  for (const venue of ["fork", "tennis"]) {
    const m = newMatch(venue, 0, 1);
    Object.assign(m, { phase: "playing", last: 0, serve: -1, bounces: 1 });
    Object.assign(m.ball, { x: m.width - 0.02, y: 0.6, z: -3, vx: 5 });
    step(m, new Map());
    if (m.tennis) assert.deepEqual(m.score, [1, 0]);
    else {
      assert.deepEqual(m.score, [0, 0]);
      assert.ok(m.ball.vx < 0);
    }
  }
});
test("football ends level at five minutes and ignores further input", () => {
  const m = newMatch("gbk", 0, 1);
  Object.assign(m, { phase: "playing", score: [2, 2], tick: 8999 });
  step(m, new Map());
  step(m, new Map());
  assert.equal(m.tick, 9000);
  assert.equal(m.seconds, 0);
  assert.equal(m.phase, "finished");
  assert.deepEqual(m.score, [2, 2]);
});
test("football dribble, pass, interception and shot are decided by position", () => {
  const m = newMatch("gbk", 0, 1);
  m.phase = "playing";
  const a = m.players[2],
    b = m.players[5];
  a.id = "a";
  b.id = "b";
  const inputs = new Map([["a", { x: 0, z: -1 }]]);
  step(m, inputs);
  assert.ok(m.ball.z < a.z && a.z < 1);
  inputs.set("a", { x: 0, z: -1, action: "pass" });
  step(m, inputs);
  assert.ok(Math.hypot(m.ball.vx, m.ball.vz) > 13);
  b.x = m.ball.x;
  b.z = m.ball.z;
  inputs.set("b", { x: 1, z: 0, action: "power" });
  step(m, inputs);
  assert.ok(m.ball.vz > 18 && b.swing > 0);
});

test("serve, forehand, backhand and overhead return drive distinct poses", () => {
  for (const venue of ["kemang", "tennis"]) {
    const m = newMatch(venue, 0, 1);
    const p = m.players[0];
    m.phase = "playing";
    p.id = "player";
    step(m, new Map());
    assert.ok(m.ball.x > p.x + 0.5 && m.ball.x < m.width);
    const hit = (action) => step(m, new Map([[p.id, { x: 0, z: 0, action }]]));
    hit("hit");
    assert.equal(p.stroke, "serve");
    for (const [stroke, x, height] of [
      ["forehand", 0.6, 1],
      ["backhand", -0.6, 1],
      ["smash", 0, 2],
    ]) {
      m.last = 1;
      p.cool = 0;
      Object.assign(m.ball, { x, y: height, z: p.z - 0.5 });
      hit(stroke === "smash" ? "power" : "hit");
      assert.equal(p.stroke, stroke);
      assert.equal(p.swing, stroke === "backhand" ? -10 : 10);
      assert.ok(m.ball.vz < 0);
    }
  }
});

test("GBK dribblers take one step per tick and the ball travels through turns and tackles", () => {
  const m = newMatch("gbk", 0, 5);
  m.phase = "playing";
  const inputs = new Map();
  let overlap = 0;
  for (let tick = 0; tick < 600; tick++) {
    const positions = m.players.map(({ x, z }) => ({ x, z }));
    const { x, z } = m.ball;
    const reset = m.pause === 1;
    step(m, inputs);
    if (reset) continue;
    m.players.forEach((p, i) => {
      assert.ok(Math.hypot(p.x - positions[i].x, p.z - positions[i].z) <= 5.8 / 30 + 1e-6);
    });
    const stacked = m.players.some((p, i) =>
      m.players.some((q, j) => j > i && Math.hypot(p.x - q.x, p.z - q.z) < 0.5),
    );
    overlap = stacked ? overlap + 1 : 0;
    assert.ok(overlap < 30, "bots should separate after a challenge");
    assert.ok(Math.hypot(m.ball.x - x, m.ball.z - z) <= 24 / 30 + 1e-6);
  }
});

test("turning back and releasing movement keeps the ball on the facing side", () => {
  const m = newMatch("gbk", 0, 5);
  const p = m.players[2];
  p.id = "a";
  m.phase = "playing";
  for (const x of [1, 1, 1, -1, -1, -1, -1, 0, 0]) {
    const before = { ...m.ball };
    step(m, new Map([["a", { x, z: 0 }]]));
    assert.ok(Math.hypot(m.ball.x - before.x, m.ball.z - before.z) <= 12 / 30 + 1e-6);
  }
  assert.ok(m.ball.x < p.x);
  assert.equal(m.ball.z, p.z);
});

test("basketball alternates five throws apiece and only counts a hit at the rim once", () => {
  const m = newMatch("basketball", 0, 2);
  assert.equal(m.players.length, 2);
  m.phase = "playing";
  m.players[0].id = "blue";
  m.players[1].id = "red";
  const inputs = new Map([
    ["blue", {}],
    ["red", {}],
  ]);
  for (let turn = 0; turn < 10; turn++) {
    assert.equal(m.serve, turn % 2);
    assert.equal(m.basket.round, Math.floor(turn / 2) + 1);
    assert.equal(m.basket.flight, 0);
    assert.equal(m.basket.result, null);
    const blue = m.serve === 0;
    const first = m.score.slice();
    const shooter = blue ? "blue" : "red";
    inputs.get(blue ? "red" : "blue").action = "hit";
    step(m, inputs);
    assert.equal(m.basket.flight, 0);
    if (blue) for (let i = 1; i < 23; i++) step(m, inputs);
    for (let i = 1; i <= 62; i++) {
      inputs.get(shooter).action = "hit";
      step(m, inputs);
      if (i < 32) assert.deepEqual(m.score, first);
      if (i === 32) {
        assert.equal(m.basket.result, blue ? "in" : "miss");
        assert.equal(m.ball.y, 3.05);
        assert.equal(Math.abs(m.ball.z), 12.425);
      }
    }
    assert.deepEqual(m.score, [Math.floor(turn / 2) + 1, 0]);
  }
  assert.equal(m.phase, "finished");
});

test("basketball skips idle shooters, can draw, and bots play to completion", () => {
  for (const bots of [false, true]) {
    const m = newMatch("basketball", 0, 1);
    if (!bots)
      m.players.forEach((p) => {
        p.id = String(p.team);
      });
    m.phase = "playing";
    for (let i = 0; i < 3000 && m.phase === "playing"; i++) {
      step(m, new Map());
      if (i === 239 && !bots) assert.equal(m.basket.result, "timeout");
    }
    assert.equal(m.phase, "finished");
    if (bots) assert.ok(m.score.some((n) => n > 0));
    else assert.deepEqual(m.score, [0, 0]);
  }
});
