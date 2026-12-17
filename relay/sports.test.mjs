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

function halfCourt() {
  const m = newMatch("basketball", 0, 3);
  m.players.forEach((p, i) => {
    p.id = String(i);
  });
  m.phase = "playing";
  return m;
}
function play(m, frames, player = 0, action = null, x = 0, z = 0) {
  const inputs = new Map([[String(player), { x, z, action }]]);
  for (let i = 0; i < frames; i++) step(m, inputs);
}

test("six basketball players share one hoop, dribble and pass in the stick direction", () => {
  const m = halfCourt();
  assert.deepEqual(
    m.players.map((p) => p.team),
    [0, 0, 0, 1, 1, 1],
  );
  assert.equal(m.seconds, 180);
  assert.equal(m.basket.clock, 720);
  const start = m.players[0].x,
    low = m.ball.y;
  play(m, 7, 0, null, 1, 0);
  assert.ok(m.players[0].x > start && m.ball.y > low);
  play(m, 1, 3, "shoot");
  assert.equal(m.basket.state, "live");
  play(m, 1, 0, "pass", -1, 0);
  assert.equal(m.basket.state, "pass");
  assert.equal(m.carrier, null);
  play(m, 15);
  assert.equal(m.carrier, 1);
  assert.equal(m.basket.clock, 696);
  play(m, 45, 1, "drive", -1, 0);
  assert.ok(m.players[1].x >= -7.1);
});

test("the three-point arc, layups and basket count only when the ball reaches the ring", () => {
  for (const [z, points] of [
    [-4.35, 3],
    [-9, 2],
    [-11.5, 2],
  ]) {
    const m = halfCourt();
    for (const q of m.players.slice(3)) q.x = 6.9;
    m.players[0].z = z;
    play(m, 1);
    play(m, 1, 0, "shoot");
    assert.equal(m.players[0].stroke, z === -11.5 ? "layup" : "shot");
    play(m, 10);
    assert.equal(m.basket.state, "shot");
    while (m.basket.state === "shot" && m.tick < 60) {
      assert.deepEqual(m.score, [0, 0]);
      play(m, 1);
    }
    assert.equal(m.ball.y, 3.05);
    assert.equal(m.ball.z, -12.425);
    assert.deepEqual(m.score, [points, 0]);
    play(m, 35);
    assert.equal(m.serve, 1);
    assert.equal(m.carrier, 3);
    assert.deepEqual(m.score, [points, 0]);
  }
});

test("the crossover transfers the bounce from one hand to the other", () => {
  const m = halfCourt();
  play(m, 2);
  const p = m.players[0];
  const side = () => (m.ball.x - p.x) * Math.cos(p.yaw) - (m.ball.z - p.z) * Math.sin(p.yaw);
  const before = side();
  play(m, 5, 0, "cross", -1, 0);
  assert.ok(Math.abs(side()) < 0.01 && m.ball.y < 0.24);
  play(m, 4);
  assert.ok(before * side() < 0);
});
test("close steals require clearing beyond the arc and crossing over protects the drive", () => {
  for (const cross of [false, true]) {
    const m = halfCourt();
    m.players[0].z = -9;
    m.players[3].z = -9.1;
    play(m, 10);
    step(
      m,
      new Map([
        ["0", { x: -1, z: 0, action: cross ? "cross" : null }],
        ["3", { x: 0, z: 0, action: "steal" }],
      ]),
    );
    if (cross) {
      assert.equal(m.carrier, 0);
      continue;
    }
    assert.equal(m.carrier, 3);
    assert.equal(m.basket.clear, true);
    play(m, 1, 3, "shoot");
    assert.equal(m.basket.state, "live");
    play(m, 33, 3, null, 0, 1);
    assert.equal(m.basket.clear, false);
    play(m, 1, 3, "shoot");
    assert.equal(m.basket.state, "gather");
  }
});

test("a well-timed block creates a loose ball that either team can rebound", () => {
  const m = halfCourt();
  Object.assign(m.players[3], { x: m.players[0].x, z: m.players[0].z - 0.86 });
  step(
    m,
    new Map([
      ["0", { x: 0, z: 0, action: "shoot" }],
      ["3", { x: 0, z: 0, action: "block" }],
    ]),
  );
  play(m, 10);
  assert.equal(m.basket.event, "block");
  assert.equal(m.basket.state, "rebound");
  assert.deepEqual(m.score, [0, 0]);
  play(m, 7, 0, "board");
  assert.equal(m.basket.event, "board");
  assert.equal(m.basket.clock <= 14 * 30, true);
  assert.equal(m.carrier, 0);
});

test("defensive bots track their marked players between them and the basket", () => {
  const m = halfCourt();
  m.players.slice(3).forEach((p) => {
    p.id = null;
  });
  play(m, 40);
  for (const [i, attacker] of m.players.slice(0, 3).entries()) {
    const defender = m.players[3 + i];
    assert.ok(defender.z < attacker.z && defender.z > -12.425);
    assert.ok(Math.hypot(attacker.x - defender.x, attacker.z - defender.z) < 1.9);
  }
});

test("bots respond to a pass request and can finish a game without a human", () => {
  const m = halfCourt();
  m.players.forEach((p) => {
    p.id = null;
  });
  m.players[1].id = "1";
  play(m, 24, 1, "call");
  assert.equal(m.carrier, 1);
  m.players[1].id = null;
  for (let i = 0; i < 5500 && m.phase === "playing"; i++) {
    step(m, new Map());
    assert.ok(m.players.every((p) => Math.abs(p.x) < 7.5 && p.z < 0 && p.z > -14));
    assert.ok(Number.isFinite(m.ball.x + m.ball.y + m.ball.z));
  }
  assert.equal(m.phase, "finished");
  assert.ok(Math.max(...m.score) >= 11);
});

test("24 seconds gives the ball away, three minutes ends a draw and shots beat the buzzer", () => {
  const m = halfCourt();
  play(m, 720);
  assert.equal(m.basket.event, "clock");
  play(m, 35);
  assert.equal(m.carrier, 3);
  play(m, 5400);
  assert.equal(m.seconds, 0);
  assert.equal(m.phase, "finished");
  assert.deepEqual(m.score, [0, 0]);
  const last = halfCourt();
  last.score = [10, 10];
  last.players[0].z = -11.5;
  last.tick = 5385;
  play(last, 16, 0, "shoot");
  assert.equal(last.seconds, 0);
  assert.equal(last.basket.state, "shot");
  play(last, 25);
  assert.equal(last.phase, "finished");
  assert.deepEqual(last.score, [12, 10]);
});
