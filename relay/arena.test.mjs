import { newBrain, think } from "./bots.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { createKalderaBook } from "./kaldera.mjs";
import { createArena } from "./arena.mjs";
import { fighter, finish, retry, start, tick } from "./combat.mjs";
import {
  DT,
  toss,
  huntLevels,
  rescue,
  riseTicks,
  eyeHeight,
  spreadOf,
  weapons,
  swords,
  swordCooldown,
  beginMove,
  motion,
  moveBody,
  trailX,
  bounds,
  ground,
  gunModes,
  goal,
  goalOf,
  rayMap,
  wallNear,
} from "./arena-world.mjs";

function setup(venue, n, book) {
  const arena = createArena((ws, msg) => (ws.data = structuredClone(msg.payload)), book);
  arena.close();
  const connect = (i, connection = "c" + i) => {
    const ws = { session: { channel: "local", player: "p" + i, name: "User" + i, connection } };
    arena.auth(ws, { venue, visitId: "v" + i });
    return ws;
  };
  const users = Array.from({ length: n }, (_, i) => connect(i));
  const send = (index, action, args = {}) => arena.command(users[index], { action, ...args });
  const room = () => users[0].arena.room.match;
  const join = (i) => {
    send(i, "join", { id: room().id });
    send(i, "ready");
  };
  return { arena, users, connect, send, room, join };
}
function match(mode, size = 1) {
  const gun = gunModes.includes(mode);
  const m = {
    mode,
    gun,
    players: Array.from({ length: size * (mode === "hunt" ? 1 : 2) }, (_, i) =>
      fighter("p" + i, "P" + i, mode === "hunt" ? 0 : i % 2, 0),
    ),
  };
  start(m);
  // Isolated combat fixtures place the fighters in contact on their first tick.
  for (const b of m.bots) b.rise = 0;
  m.intro = 0;
  return m;
}
const input = (press = {}, more = {}) =>
  new Map([["p0", { press, ticks: 8, x: 0, z: 0, yaw: 0, pitch: 0, ...more }]]);
function steps(m, n, inputs = new Map()) {
  for (let i = 0; i < n; i++) tick(m, inputs);
}
function enterArena(m) {
  m.bots.forEach((b) => (b.hp = 0));
  tick(m, new Map());
  assert.equal(m.map.trail.phase, "open");
  m.players[0].z = m.map.depth - 2;
  tick(m, new Map());
  assert.equal(m.map.trail.phase, "fight");
  steps(m, Math.max(...m.bots.map((b) => b.rise)));
}
test("guards surface once on approach and cannot deal or take damage underground", () => {
  const m = match("hunt", 2);
  start(m);
  const b = m.bots.at(-1);
  steps(m, 90);
  assert.equal(b.rise, riseTicks(false));
  const p = m.players[0];
  Object.assign(p, { x: b.x, z: b.z + 2 });
  b.attack = 0;
  tick(m, input({ one: true }));
  assert.equal(m.effects.filter((e) => e.kind === "emerge" && e.actor === b.id).length, 1);
  steps(m, riseTicks(false) - 1);
  assert.deepEqual([b.rise, b.wind, b.hp, b.stagger], [0, 0, b.max, 0]);
  tick(m, new Map());
  assert.ok(b.wind > 0);
  assert.ok(!m.effects.some((e) => e.kind === "emerge"));
});
function reachExit(m) {
  m.bots.forEach((b) => (b.hp = 0));
  steps(m, 130);
  if (m.phase === "done") return;
  assert.equal(m.map.trail.phase, "exit");
  assert.equal(m.breakTime, 0);
  Object.assign(m.players[0], { x: 0, z: 1 - m.map.depth });
  steps(m, 33);
}
test("signed visit gates, channel isolation, host transfer and locked 5v5 with a spectator", () => {
  const { arena, send, room, join, users } = setup("gun", 13);
  const outsider = { session: { channel: "other", player: "x" } };
  arena.command(outsider, { action: "create", mode: "capture" });
  assert.equal(outsider.data, undefined);
  arena.auth(outsider, { venue: "gun", visitId: "v" });
  send(0, "create", { mode: "hunt" });
  assert.equal(users[0].data.room, null);
  send(0, "create", { mode: "capture" });
  for (let i = 1; i <= 10; i++) join(i);
  assert.equal(users[10].arena.player.team, -1);
  send(0, "assign", { id: "p10", team: 1 });
  assert.equal(users[10].arena.player.team, -1, "a sixth player cannot join a full team");
  send(2, "assign", { id: "p0", team: -1 });
  assert.equal(users[0].arena.player.team, 0);
  send(0, "assign", { id: "p4", team: -1 });
  send(0, "start");
  assert.equal(room().phase, "lobby");
  send(0, "assign", { id: "p4", team: 0 });
  send(4, "ready");
  send(0, "start");
  assert.equal(room().phase, "play");
  join(11);
  assert.equal(users[11].data.room, null);
  const cmd = { room: room().id, round: 1, game: 1, seq: 1, press: { jump: true }, x: 999 };
  send(10, "input", cmd);
  assert.equal(users[10].arena.room.inputs.size, 0);
  send(0, "input", cmd);
  send(0, "input", { ...cmd, x: -1 });
  assert.equal(users[0].arena.room.inputs.get("p0").x, 1);
  send(0, "assign", { id: "p10", team: 0 });
  assert.equal(users[10].arena.player.team, -1);
  arena.disconnect(users[10]);
  assert.equal(room().pause, 0);
  arena.disconnect(users[1]);
  assert.equal(room().pause, 0, "a team match plays on");
  const end = users[0].data.room.players[1].offline;
  arena.step(end + 1);
  assert.equal(room().pause, 0);
  assert.equal(room().phase, "play");
  const red = room().players.filter((v) => v.team === 1);
  assert.equal(red.length, 5);
  assert.equal(red.filter((v) => v.bot).length, 1, "a bot takes the empty place");
  assert.ok(!room().players.some((v) => v.id === "p1"));
  assert.deepEqual(outsider.data.rooms, []);
  assert.equal(users[12].data.room, null);
  send(12, "create", { mode: "deathmatch" });
  send(11, "join", { id: users[12].data.room.id });
  arena.disconnect(users[12]);
  assert.equal(users[11].data.room.host, "p11");
});
test("duel freezes for 29 seconds, reconnect restores the fighter and timeout awards the opponent", () => {
  const { arena, send, room, join, users, connect } = setup("sword", 2);
  send(0, "create", { mode: "best" });
  join(1);
  send(0, "start");
  room().players[1].cd1 = 4;
  arena.disconnect(users[1]);
  arena.step(room().players[1].offline - 1000);
  assert.equal(room().intro, 2);
  assert.equal(room().pause, 1);
  const ws = connect(1, "new-tab");
  assert.equal(ws.arena.player.cd1, 4);
  assert.equal(room().pause, 0);
  arena.disconnect(ws);
  arena.step(room().players[1].offline);
  assert.equal(room().phase, "done");
  assert.equal(room().winner, 0);
});
test("a 1v1 waits 30 seconds per player in total, and a dropped team player can still be hit", () => {
  const { arena, send, room, join, users, connect } = setup("gun", 2);
  send(0, "create", { mode: "deathmatch" });
  join(1);
  send(0, "start");
  const p = room().players[1];
  arena.disconnect(users[1]);
  p.offline -= 20000;
  const ws = connect(1, "back");
  assert.equal(p.offline, 0);
  arena.disconnect(ws);
  assert.ok(p.offline - Date.now() <= 10000);
  assert.equal(room().pause, 10);
  arena.step(p.offline);
  assert.equal(room().winner, 0);

  const m = match("deathmatch", 2);
  Object.assign(m.players[0], { x: 0, z: 1 });
  Object.assign(m.players[1], { x: 0, z: -1, immune: 0, offline: 1 });
  tick(m, input({ fire: true }));
  assert.ok(m.players[1].hp < 100);

  const last = match("elimination", 2);
  last.players[1].hp = 0;
  last.players[3].offline = 1;
  steps(last, 5);
  assert.deepEqual(last.score, [0, 0], "a short drop does not lose the round");
  assert.equal(last.breakTime, 0);
});
test("gun matches end when the clock runs out", () => {
  for (const mode of ["deathmatch", "capture"])
    for (const [score, winner] of [
      [[4, 7], 1],
      [[3, 3], -1],
    ]) {
      const m = match(mode);
      m.score = score;
      m.clock = DT / 2;
      tick(m, new Map());
      assert.deepEqual([m.phase, m.winner, m.reason], ["done", winner, "Waktu habis"]);
    }
  const m = match("elimination", 2);
  m.players[1].hp = 40;
  m.clock = DT / 2;
  tick(m, new Map());
  assert.deepEqual([m.phase, m.score], ["play", [1, 0]], "the healthier team takes the round");
  const idle = match("elimination");
  steps(idle, 30 * 60 * 20);
  assert.deepEqual([idle.phase, idle.winner, idle.round], ["done", -1, 7]);
  const late = match("elimination");
  late.round = 7;
  late.players[0].hp = 0;
  steps(late, 95);
  assert.deepEqual([late.phase, late.winner, late.round], ["done", 1, 7]);
});
test("private invitation, public last slot, late kit selection and boss lock", () => {
  const { send, room, join, users, arena } = setup("sword", 6);
  send(0, "create", { mode: "hunt", access: "solo" });
  join(1);
  assert.equal(room().players.length, 1);
  send(0, "leave");
  send(0, "create", { mode: "hunt", access: "friends" });
  join(1);
  assert.equal(room().players.length, 1);
  send(0, "invite", { id: "p1" });
  assert.equal(users[1].data.rooms[0].invited, true);
  join(1);
  assert.equal(room().players.length, 2);
  send(1, "leave");
  send(0, "leave");
  send(0, "create", { mode: "hunt", access: "public" });
  send(0, "start");
  for (let i = 1; i <= 5; i++) join(i);
  const m = room();
  assert.equal(m.players.length, 5);
  assert.equal(users[5].data.room, null);
  assert.equal(m.players[2].waiting, true);
  send(2, "kit", { kit: 4 });
  assert.equal(m.players[2].kit, 4);
  assert.equal(m.bots[0].max, Math.round(65 * huntLevels[1].health));
  m.intro = 0;
  enterArena(m);
  reachExit(m);
  assert.equal(m.stage, 1);
  assert.ok(m.players.every((v) => v.hp === 100 && !v.waiting));
  assert.equal(m.bots[0].max, Math.round(65 * 4.4 * huntLevels[1].health));
  arena.disconnect(users[2]);
  assert.equal(m.pause, 0);
  arena.step(m.players[2].offline + 1);
  assert.equal(m.players.length, 4);
  m.stage = 3;
  join(5);
  assert.equal(m.players.length, 4);
});
for (const size of [1, 2, 3])
  for (const mode of gunModes)
    test(mode + " " + size + "v" + size, () => {
      const m = match(mode, size);
      const [p, q] = m.players;
      m.score[0] = goalOf(m) - 1;
      if (mode === "capture") {
        Object.assign(p, { x: 0, y: 0, z: 1 });
        Object.assign(q, { x: 0, y: 0, z: -1 });
        steps(m, 30);
        assert.equal(m.score[0], 99, "a contested zone does not move");
        q.z = -6;
        steps(m, 150);
        assert.equal(m.score[0], 99, "no score before 100%");
        assert.ok(m.points[1].fill > 80 && m.points[1].team === -1);
        steps(m, 115);
      } else if (mode === "elimination" || mode === "bomb") {
        for (const v of m.players) if (v.team === 1) v.hp = 0;
        steps(m, 2);
      } else {
        Object.assign(p, { x: 0, z: 1 });
        Object.assign(q, { x: 0, z: -1, hp: 5, immune: 0 });
        tick(m, input({ fire: true }));
      }
      assert.equal(m.winner, 0);
      assert.equal(m.phase, "done");
    });
test("wall blocks fire, grapple and jetpack respect map and energy, reload and swap work", () => {
  const m = match("deathmatch"),
    [p, q] = m.players;
  Object.assign(p, { x: -2, y: 0, z: 14 });
  Object.assign(q, { x: -2, y: 0, z: 4, immune: 0 });
  assert.ok(rayMap(m.map, { x: -2, y: 1, z: 14 }, { x: 0, y: 0, z: -1 }) < 5);
  tick(m, input({ fire: true }));
  assert.equal(q.hp, 100);
  assert.equal(p.ammo[0], 29);
  tick(m, input({ reload: true }));
  steps(m, 50);
  assert.equal(p.ammo[0], 30);
  tick(m, input({ hook: true }));
  assert.ok(p.hookCD > 0);
  steps(m, 32);
  assert.ok(p.y > 0);
  tick(m, input({ swap: true }));
  assert.equal(p.slot, 1);
  Object.assign(p, { x: 0, y: 0, z: 0, vy: 0 });
  tick(m, input({ jump: true }, { jump: true }));
  for (let i = 0; i < 90; i++) tick(m, input({}, { jump: true }));
  assert.equal(p.fuel, 0);
  assert.ok(p.y <= 23);
  steps(m, 75);
  assert.equal(p.y, 0);
  assert.ok(p.fuel > 0);
});
test("all 25 element pairings, two independent cooldowns, parry, dodge and round reset", () => {
  for (let a = 0; a < 5; a++)
    for (let b = 0; b < 5; b++) {
      const m = match("best"),
        [p, q] = m.players;
      Object.assign(p, { kit: a, x: 0, z: 1, hp: 63 });
      Object.assign(q, { kit: b, x: 0, z: -1, immune: 0 });
      tick(m, input({ one: true }));
      assert.equal(p.cd1, 5);
      assert.equal(p.cd2, 0);
      steps(m, 22);
      tick(m, input({ one: true }));
      assert.ok(p.cd1 < 5);
      tick(m, input({ two: true }));
      assert.equal(p.cd2, 8);
      if (a === 2) assert.equal(p.shield, 35);
      if (a === 4) assert.equal(p.hp, 91);
      q.hp = 0;
      steps(m, 94);
      assert.equal(m.round, 2);
      assert.equal(p.hp, 100);
      assert.equal(p.cd2, 0);
      m.intro = 0;
      q.hp = 0;
      steps(m, 1);
      assert.equal(m.winner, 0);
    }
  for (const key of ["parry", "dash"]) {
    const m = match("life"),
      [p, q] = m.players;
    Object.assign(p, { z: 1, immune: 0 });
    Object.assign(q, { z: -1, immune: 0, [key]: 0.25 });
    tick(m, input({ fire: true }));
    steps(m, 5);
    assert.equal(q.hp, 100);
    assert.ok(q.focus > 0, "a well-timed defence opens a counter");
  }
});
test("duel scores at five and one life ends immediately", () => {
  for (const mode of ["duel", "life"]) {
    const m = match(mode);
    m.score[0] = goal[mode] - 1;
    Object.assign(m.players[0], { z: 1 });
    Object.assign(m.players[1], { z: -1, hp: 2, immune: 0 });
    tick(m, input({ fire: true }));
    steps(m, 4);
    assert.equal(m.winner, 0);
  }
});
test("road pickups wait for an injured hero, are shared, and cap healing at full HP", () => {
  const m = match("hunt", 2);
  const [a, b] = m.players;
  Object.assign(a, m.pickups[0]);
  tick(m, new Map());
  assert.equal(m.pickups.length, 2);
  Object.assign(a, { hp: 94 });
  Object.assign(b, m.pickups[0], { hp: 50 });
  tick(m, new Map());
  assert.equal(m.pickups.length, 1);
  assert.equal(a.hp, 100);
  assert.equal(m.effects.find((e) => e.kind === "heal").amount, 6);
  assert.equal(b.hp, 50);
  Object.assign(b, m.pickups[0]);
  tick(m, new Map());
  assert.equal(b.hp, 80);
  assert.equal(m.pickups.length, 0);
});
test("each trail has its own bends and keeps the whole party, pickups and guards on stone", () => {
  const m = match("hunt", 4);
  const layouts = new Set();
  for (let stage = 0; stage < 4; stage++) {
    const { depth, trail } = m.map;
    const history = [];
    let distance = 0;
    let x = trailX(m.map, depth);
    assert.equal(x, 0);
    for (let i = 1; i <= trail.length; i++) {
      const next = trailX(m.map, depth + i);
      distance += Math.hypot(next - x, 1);
      if (Math.abs(next - x) > 0.05 && Math.sign(next - x) !== history.at(-1))
        history.push(Math.sign(next - x));
      x = next;
    }
    assert.equal(x, 0);
    assert.ok(distance >= 80 && history.length >= 3);
    layouts.add(history.join());
    for (const p of [...m.players, ...m.pickups, ...m.bots])
      assert.ok(Math.abs(p.x - trailX(m.map, p.z)) < trail.width - 0.6);
    const walker = m.players[0];
    while (walker.z > depth + 1) {
      moveBody(walker, m.map, 0, -0.4);
      assert.ok(Math.abs(walker.x - trailX(m.map, walker.z)) <= trail.width - 0.389);
    }
    enterArena(m);
    reachExit(m);
  }
  assert.equal(layouts.size, 4);
});
test("the wider caldera gates the trail and contains players and bosses on the deck", () => {
  const duel = match("duel");
  assert.deepEqual([duel.map.wall, duel.map.depth], [12, 12]);
  const m = match("hunt");
  for (const [width, length] of [
    [32, 32],
    [16, 36],
    [36, 36],
    [40, 40],
  ]) {
    const { wall, depth } = m.map;
    assert.deepEqual([2 * wall, 2 * depth], [width, length]);
    const p = m.players[0];
    assert.equal(p.z, depth + m.map.trail.length - 2);
    steps(m, 120);
    assert.ok(
      m.bots.every((b) => b.speed === 0),
      "guards wait until approached",
    );
    moveBody(p, m.map, 50, -m.map.trail.length);
    assert.ok(p.z > depth && Math.abs(p.x) <= m.map.trail.width);
    enterArena(m);
    for (const actor of [m.players[0], m.bots[0]]) {
      const r = actor.radius || 0.39;
      moveBody(actor, m.map, 50, -50);
      assert.deepEqual([actor.x, actor.z], [wall - r, -depth + r]);
    }
    reachExit(m);
  }
});
test("four encounters, telegraphed attack and full wipe retry", () => {
  const m = match("hunt", 4);
  for (let i = 0; i < 4; i++) {
    assert.equal(m.stage, i);
    enterArena(m);
    const b = m.bots[0],
      p = m.players[0];
    b.x = p.x;
    b.z = p.z - 1.5;
    b.attack = 0;
    tick(m, new Map());
    assert.ok(b.wind > 0);
    assert.equal(p.hp, 100);
    if (i === 3) assert.equal(b.type, 2);
    reachExit(m);
  }
  assert.equal(m.winner, 0);
  assert.equal(m.score[0], 4);
  const { send, room } = setup("sword", 1);
  send(0, "create", { mode: "hunt", access: "solo" });
  send(0, "start");
  const hunt = room();
  hunt.stage = 2;
  hunt.intro = 0;
  hunt.players[0].hp = 0;
  tick(hunt, new Map());
  assert.equal(hunt.winner, 1);
  send(0, "retry");
  assert.equal(hunt.stage, 2);
  assert.equal(hunt.map.trail.phase, "guards");
  enterArena(hunt);
  assert.equal(hunt.bots[0].type, 1);
  assert.equal(hunt.players[0].hp, 100);
});
test("only the host can advance past Kaldera and retry keeps earned tiers", (t) => {
  const book = createKalderaBook();
  t.after(() => book.close());
  const { send, join, room, arena } = setup("sword", 2, book);
  send(0, "create", { mode: "hunt", access: "public" });
  join(1);
  send(0, "start");
  const m = room();
  send(0, "challenge");
  assert.equal(m.stage, 0);
  m.stage = m.score[0] = 3;
  enterArena(m);
  const clear = () => {
    for (const b of m.bots) b.hp = 0;
    arena.step();
    assert.equal(m.winner, 0);
  };
  clear();
  assert.equal(book.fights("p1")[0].stage, 3);
  send(1, "challenge");
  assert.equal(m.stage, 3);
  let hp = m.bots[0].max;
  for (const stage of [4, 5]) {
    send(0, "challenge", { stage: 99 });
    assert.equal(m.stage, stage);
    assert.equal(m.map.trail.phase, "fight");
    assert.equal(m.bots[0].rise, riseTicks(true));
    for (const p of m.players) p.hp = 0;
    arena.step();
    send(0, "challenge");
    assert.equal(m.winner, 1);
    assert.equal(book.tier("p1"), stage);
    send(0, "retry");
    const b = m.bots[0];
    assert.ok(b.max > hp);
    hp = b.max;
    assert.equal(b.type, stage - 1);
    steps(m, riseTicks(true) + 20);
    assert.equal(b.marks.length, stage === 4 ? 6 : 4);
    clear();
    assert.equal(book.tier("p0"), stage + 1);
    assert.equal(book.tier("p1"), stage + 1);
  }
  send(0, "challenge");
  assert.equal(m.phase, "done");
  send(0, "rematch");
  send(1, "ready");
  send(0, "start");
  assert.equal(m.stage, 0);
});

for (const size of [1, 4, 5])
  test("clear all four encounters with only Frost player inputs, party of " + size, () => {
    const m = {
      mode: "hunt",
      gun: false,
      // These scripted heroes never dodge. The test is about the route through all four stages.
      level: 0,
      players: Array.from({ length: size }, (_, i) => fighter("p" + i, "P" + i, 0, 2)),
    };
    start(m);

    for (let frame = 0; frame < 6000 && m.phase === "play"; frame++) {
      const inputs = new Map();

      for (const p of m.players) {
        const distance = (b) => Math.hypot(b.x - p.x, b.z - p.z);
        const target = m.bots.filter((v) => v.hp > 0).sort((a, b) => distance(a) - distance(b))[0];
        if (!target) {
          const z = m.map.trail.phase === "exit" ? -m.map.depth : 0;
          inputs.set(p.id, {
            x: 0,
            z: 1,
            yaw: Math.atan2(-p.x, p.z - z),
            pitch: 0,
            run: true,
            ticks: 1,
            press: {},
          });
          continue;
        }
        const d = distance(target);
        inputs.set(p.id, {
          x: 0,
          z: d > 2 ? 1 : 0,
          yaw: Math.atan2(target.x - p.x, p.z - target.z),
          pitch: 0,
          run: true,
          ticks: 1,
          fire: false,
          press: {
            fire: d < 3,
            one: d < 3,
            two: d < 5 && p.shield <= 0,
            parry: m.bots.some((b) => b.wind > 0 && b.wind < 0.27 && distance(b.aim) < b.area),
          },
        });
      }
      tick(m, inputs);
    }

    assert.equal(m.winner, 0);
    assert.equal(m.score[0], 4);
  });
test("a guest can change their own lobby team and watch, but cannot move another player", () => {
  const { send, join, room } = setup("gun", 2);
  send(0, "create", { mode: "capture" });
  join(1);
  const [host, guest] = room().players;
  send(1, "assign", { id: host.id, team: 1 });
  assert.equal(host.team, 0);
  for (const team of [0, -1, 1]) {
    send(1, "assign", { id: guest.id, team });
    assert.equal(guest.team, team);
    assert.equal(guest.ready, false);
  }
  send(0, "start");
  assert.equal(room().phase, "lobby");
  send(1, "ready");
  send(0, "start");
  send(1, "assign", { id: guest.id, team: 0 });
  assert.equal(room().phase, "play");
  assert.equal(guest.team, 1);
});

test("both players receive the same final score after moving off the roof to capture", () => {
  const { send, join, room, arena, users } = setup("gun", 2);
  send(0, "create", { mode: "capture" });
  join(1);
  send(0, "start");
  const m = room();
  for (let i = 0; i < 8600 && m.phase === "play"; i++) {
    const p = m.players[0];
    if (i % 2 === 0) {
      const x = p.z > 6 ? 3.7 : 0;
      send(0, "input", {
        room: m.id,
        game: m.game,
        round: m.round,
        seq: i,
        x: Math.sign(x - p.x),
        z: p.z > 1 ? 1 : 0,
        run: true,
        yaw: 0,
        pitch: 0,
      });
    }
    arena.step();
  }
  assert.equal(m.winner, 0);
  assert.deepEqual(users[0].data.room.score, [100, 0]);
  assert.equal(users[0].data.room.podium[0].id, "p0");
  assert.equal(users[0].data.room.podium[0].objectives, 1);
  assert.deepEqual(users[0].data.room, users[1].data.room);
});

test("MVP rewards winning contributors and stays fixed after the roster changes", () => {
  const m = match("bomb", 3);
  const [fragger, opponent, planter, , spectator] = m.players;
  Object.assign(fragger, { dealt: 190, kills: 2 });
  Object.assign(opponent, { dealt: 1800, kills: 18 });
  Object.assign(planter, { objectives: 2, outfit: 3 });
  Object.assign(spectator, { team: -1, dealt: 4000 });
  finish(m, 0);
  assert.equal(m.podium[0].id, planter.id);
  assert.equal(m.podium[0].outfit, 3);
  m.players.splice(2, 1);
  assert.equal(m.podium[0].id, planter.id);
  start(m);
  assert.equal(m.podium, null);
  assert.equal(fragger.dealt, 0);
  assert.equal(fragger.kills, 0);
});

test("Kaldera credits effective healing of allies, resets on retry and skips losses", () => {
  const m = match("hunt", 2);
  enterArena(m);
  const [support, ally] = m.players;
  Object.assign(support, { x: 0, z: 10, hp: 50, kit: 4, outfit: 4 });
  Object.assign(ally, { x: 1, z: 10, hp: 88, dealt: 15 });
  tick(m, input({ one: true }));
  steps(m, 14);
  assert.equal(support.healed, 12);
  finish(m, 0);
  assert.equal(m.podium[0].id, support.id);
  assert.equal(m.podium[0].healed, 12);
  retry(m);
  assert.equal(m.podium, null);
  assert.equal(support.healed, 0);
  finish(m, 1);
  assert.equal(m.podium, null);
});

test("sprint, reversal, braking and dodge stay consistent at 30, 60 and 120 FPS", () => {
  const paths = [30, 60, 120].map((hz) => {
    const m = match("life"),
      p = m.players[0];
    const route = [];
    for (const [x, time, press] of [
      [1, 0.4, {}],
      [-1, 0.3, {}],
      [0, 0.2, {}],
      [1, 0.3, { dash: true }],
    ]) {
      const i = { x, z: 0, run: true };
      beginMove(p, i, press, m.map, false);
      for (let f = 0; f < hz * time; f++) motion(p, i, m.map, false, 1 / hz);
      route.push(p.x);
    }
    assert.ok(route[0] > 3.6 && route[0] < 4.16);
    assert.ok(route[0] - route[1] > 2.35);
    assert.ok(route[1] - route[2] < 0.36 && route[1] - route[2] > 0.3);
    assert.ok(route[3] - route[2] > 5);
    return route;
  });
  for (const path of paths.slice(1))
    path.forEach((x, i) => assert.ok(Math.abs(x - paths[0][i]) < 0.035, JSON.stringify(paths)));
});

test("standing slide carries forward, jumps cancel it, and early or late jump taps fire once", () => {
  const m = match("capture"),
    p = m.players[0];
  Object.assign(p, { x: 0, y: 0, z: 3 });
  tick(m, input({ slide: true }));
  assert.ok(p.speed > 12 && p.z < 3 && p.slide > 0);
  tick(m, input({ jump: true }));
  assert.ok(p.slide === 0 && p.vy > 0 && p.z < 2.5);
  steps(m, 26);
  assert.equal(p.y, 0);
  Object.assign(p, { y: 0.18, vy: -4, grace: 0 });
  tick(m, input({ jump: true }));
  assert.ok(p.vy < 0);
  steps(m, 2);
  assert.ok(p.vy > 0);
  steps(m, 30);
  assert.equal(p.vy, 0);
  Object.assign(p, { x: 0, y: 9, z: m.map.depth - 5.4 });
  steps(m, 1);
  tick(m, input({ jump: true }));
  assert.ok(p.vy > 0);
});

test("a dash stops against a dungeon pillar and cannot tunnel through it", () => {
  const m = match("life"),
    p = m.players[0];
  Object.assign(p, { x: 7, z: 9 });
  steps(m, 12, input({ dash: true }));
  assert.ok(p.z >= 6 + 1.45 / 2 + 0.39 && p.z < 8);
  assert.equal(p.vz, 0);
});

test("Genderuwo accelerates, commits its lunge to the marked spot and misses a sidestep", () => {
  const m = match("hunt"),
    p = m.players[0],
    b = m.bots[0];
  m.bots = [b];
  Object.assign(p, { z: 4, immune: 0 });
  Object.assign(b, { x: 0, z: -3, attack: 0 });
  tick(m, new Map());
  const first = b.speed;
  steps(m, 9);
  assert.ok(first > 0 && b.speed > first && b.speed > 4);
  for (let i = 0; i < 60 && !b.wind; i++) tick(m, new Map());
  assert.ok(b.wind > 0);
  assert.equal(b.pose, "claw");
  const mark = { ...b.aim },
    z = b.z;
  steps(m, 12, input({}, { x: 1, run: true, ticks: 12 }));
  assert.deepEqual(b.aim, mark);
  steps(m, 14);
  assert.ok(b.z > z + 1 && b.swing > 0);
  assert.equal(p.hp, 100);
  assert.ok(!m.effects.some((e) => e.kind === "wound"));
});
test("Buto Ijo circles and backs out of melee range before throwing", () => {
  const m = match("hunt"),
    p = m.players[0],
    b = m.bots[0];
  m.bots = [b];
  Object.assign(p, { z: 3 });
  Object.assign(b, { type: 1, x: 0, z: 1, attack: 0.5 });
  steps(m, 12);
  assert.ok(Math.abs(b.x) > 0.4 && b.z < 0.5);
  steps(m, 6);
  assert.ok(b.wind > 0 && b.pose === "throw");
});

test("Buto spreads a volley sideways, Kaldera erupts in a line, overlapping marks only hurt once", () => {
  for (const type of [1, 2]) {
    const m = match("hunt", 4);
    enterArena(m);
    const b = m.bots[0];
    m.bots = [b];
    Object.assign(b, { type, boss: true, radius: 1.35, x: 0, z: 0, attack: 0, turn: 1 });
    for (const p of m.players) Object.assign(p, { x: 0, z: 6, immune: 0 });
    tick(m, new Map());
    assert.equal(b.pose, type === 1 ? "throw" : "fissure");
    assert.equal(b.marks.length, 2);
    const mark = { ...b.marks[0] };
    assert.equal(type === 1 ? mark.z : mark.x, type === 1 ? b.aim.z : b.aim.x);
    Object.assign(m.players[1], mark);
    Object.assign(m.players[2], { x: mark.x / 2, z: (mark.z + 6) / 2 });
    Object.assign(m.players[3], { x: 4, z: 2 });
    steps(m, Math.ceil(b.windMax / DT) + 1);
    assert.deepEqual(
      m.players.map((p) => p.hp),
      [51, 51, 51, 100],
    );
    assert.deepEqual(b.marks[0], mark);
    assert.equal(m.effects.filter((e) => e.kind === "wound").length, 3);
  }
});

test("a parry cannot turn lava aside", () => {
  const m = match("hunt");
  m.stage = 1;
  m.map = bounds(false, 1, 1, true);
  m.map.trail.phase = "fight";
  const p = m.players[0];
  Object.assign(m.bots[0], { x: 0, z: -15, rise: 9999 });
  Object.assign(p, { x: 0, z: 0, immune: 0, parry: 9 });
  steps(m, 31);
  assert.deepEqual([p.hp, p.focus], [85, 0]);
});
test("dungeon distinguishes contact, a shield, a successful parry and an invulnerable dodge", () => {
  for (const [status, expected] of [
    ["shield", "block"],
    ["parry", "deflect"],
    ["dash", "evade"],
    ["immune", null],
  ]) {
    const m = match("hunt");
    const p = m.players[0],
      b = m.bots[0];
    m.bots = [b];
    Object.assign(p, { x: 0, z: 2, immune: 0 });
    Object.assign(b, { x: 0, z: 0, attack: 0 });
    tick(m, new Map());
    p[status] = status === "shield" ? 20 : 1;
    steps(m, 25);
    assert.equal(p.hp, 100);
    assert.equal(p.flash, 0);
    const events = m.effects.filter((e) => e.actor === p.id).map((e) => e.kind);
    assert.deepEqual(events, expected ? [expected] : []);
  }
});

test("only a confirmed sword hit identifies the struck monster", () => {
  const m = match("hunt"),
    p = m.players[0],
    b = m.bots[0];
  m.bots = [b];
  Object.assign(p, { x: 0, z: 2 });
  Object.assign(b, { x: 0, z: 0, attack: 10 });
  tick(m, input({ fire: true }));
  steps(m, 4);
  const damage = m.effects.find((e) => e.kind === "damage");
  assert.equal(damage.to, b.id);
  assert.equal(damage.blade, true);
  assert.ok(Math.cos(b.recoilYaw) < -0.98, "recoil points away from the sword");
  assert.equal(damage.amount, b.max - b.hp);
  assert.ok(b.flash > 0);
  steps(m, 15);
  p.z = 12;
  tick(m, input({ fire: true }));
  steps(m, 4);
  assert.ok(!m.effects.some((e) => e.kind === "damage"));
});

test("a fire patch does not replay blade contact or launch the monster", () => {
  const m = match("hunt"),
    b = m.bots[0];
  m.bots = [b];
  Object.assign(b, { recoilYaw: 0, attack: 10 });
  m.players[0].pose = "cut";
  m.roundTick = 11;
  m.zones = [{ owner: "p0", ttl: 1, x: b.x, z: b.z }];
  tick(m, new Map());
  assert.equal(b.hp, b.max - 10);
  assert.equal(b.recoilYaw, undefined);
  assert.equal(m.effects.find((e) => e.kind === "damage").blade, undefined);
});

test("hit effects and movement settle during the checkpoint countdown", () => {
  const m = match("hunt"),
    p = m.players[0];
  enterArena(m);
  p.z = 1.8 - m.map.depth;
  m.bots = [m.bots[0]];
  Object.assign(m.bots[0], { x: 0, z: p.z - 1.6, hp: 1 });
  tick(m, input({ fire: true }, { x: 1 }));
  steps(m, 3);
  assert.ok(m.breakTime > 0 && p.swing > 0 && m.effects.length);
  steps(m, 21);
  assert.ok(m.breakTime > 0);
  assert.equal(p.swing, 0);
  assert.equal(p.speed, 0);
  assert.equal(m.effects.length, 0);
});

test("gun momentum survives a slide jump and an air dash, then fades at every frame rate", () => {
  const ends = [30, 60, 120].map((hz) => {
    const m = match("capture"),
      p = m.players[0];
    m.map.boxes = [];
    Object.assign(p, { x: 0, y: 0, z: 20, yaw: 0 });
    const i = { x: 0, z: 1, run: true, jump: false };
    const run = (time) => {
      for (let f = 0; f < Math.round(hz * time); f++) motion(p, i, m.map, true, 1 / hz);
    };
    run(0.4);
    beginMove(p, i, { slide: true }, m.map, true);
    run(0.1);
    beginMove(p, i, { jump: true }, m.map, true);
    run(0.3);
    assert.ok(p.y > 1 && -p.vz > 9.5, "slide jump keeps more than running speed");
    p.moveCD = 0;
    p.vy = -9;
    beginMove(p, { x: 1, z: 0 }, { dash: true }, m.map, true);
    assert.equal(p.vy, 0);
    i.x = 1;
    i.z = 0;
    run(0.2);
    assert.ok(p.vx > 13 && Math.abs(p.vz) < 1, "air dash redirects");
    run(1.2);
    assert.ok(p.y === 0 && p.speed < 8.8, "landing settles back to a run");
    return [p.x, p.z];
  });
  for (const end of ends.slice(1))
    end.forEach((v, k) => assert.ok(Math.abs(v - ends[0][k]) < 0.6, JSON.stringify(ends)));
});

test("walls slow a fall and launch a jump, and jumping off the grapple keeps its speed", () => {
  const m = match("capture"),
    p = m.players[0];
  const roof = m.map.boxes.find((b) => b.kind === "tower");
  const x = roof.x - (Math.sign(roof.x) * roof.w) / 2 - Math.sign(roof.x) * 0.4;
  Object.assign(p, { x, y: 9, z: roof.z, vy: -12, yaw: 0, immune: 9 });
  const side = Math.sign(roof.x);
  assert.deepEqual(wallNear(p, m.map), { x: -side, z: 0 });
  tick(m, input({}, { x: side }));
  assert.equal(p.vy, -3);
  tick(m, input({ jump: true }, { x: side }));
  assert.ok(p.vy > 7 && p.vx * -side > 5);

  Object.assign(p, { x: 0, y: 6, z: 0, vx: 0, vy: 0, vz: 0, grace: 0, jumpBuffer: 0 });
  p.hook = { x: 0, y: 12, z: -16 };
  p.pull = 1.35;
  m.map.boxes = [];
  steps(m, 12);
  assert.ok(p.hook && -p.vz > 15);
  tick(m, input({ jump: true }));
  assert.equal(p.hook, null);
  steps(m, 8);
  assert.ok(-p.vz > 13, "release is a launch, not a stop");
});

test("taps chain three blows, holding charges one, and a dodge drops the swing", () => {
  const setupDuel = () => {
    const m = match("life"),
      [p, q] = m.players;
    Object.assign(p, { x: 0, z: 1, immune: 0 });
    Object.assign(q, { x: 0, z: -0.6, immune: 0, hp: 1000 });
    return { m, p, q };
  };
  {
    const { m, p, q } = setupDuel();
    const poses = [];
    for (let i = 0; i < 60; i++) {
      tick(m, input({ fire: i % 5 === 0 }));
      if (poses.at(-1) !== p.pose) poses.push(p.pose);
    }
    assert.deepEqual(poses.slice(0, 4), ["cut", "cut2", "cut3", "cut"]);
    assert.ok(1000 - q.hp >= 72);
  }
  for (const [hold, power] of [
    [8, 0],
    [20, 42],
    [40, 60],
  ]) {
    const { m, p, q } = setupDuel();
    for (let i = 0; i < hold; i++) tick(m, input({}, { fire: true }));
    assert.ok(p.charge > 0 && q.hp === 1000);
    for (let i = 0; i < 12; i++) tick(m, input());
    assert.equal(1000 - q.hp, power);
  }
  const { m, q } = setupDuel();
  tick(m, input({ fire: true }));
  tick(m, input({ dash: true }));
  steps(m, 10);
  assert.equal(q.hp, 1000);
});

test("a counter hits harder once, and a full balance gauge drops the guardian for bonus damage", () => {
  const m = match("hunt"),
    p = m.players[0];
  m.stage = 3;
  m.bots.length = 1;
  const b = m.bots[0];
  Object.assign(b, {
    boss: true,
    hp: 900,
    max: 900,
    poise: 100,
    x: 0,
    z: -1,
    attack: 99,
    radius: 1,
  });
  Object.assign(p, { x: 0, z: 1, immune: 0, focus: 1.8 });
  tick(m, input({ fire: true }));
  steps(m, 4);
  assert.equal(b.hp, 900 - Math.round(18 * 1.1 * 1.35));
  assert.equal(p.focus, 0);
  Object.assign(b, { stagger: 99, wind: 0.5, windMax: 1, aim: { x: 0, z: 1 }, area: 2 });
  Object.assign(p, { attack: 0, comboT: 0 });
  tick(m, input({ fire: true }));
  steps(m, 4);
  assert.ok(b.down > 3 && b.wind === 0);
  const before = b.hp;
  Object.assign(p, { attack: 0, comboT: 0 });
  tick(m, input({ fire: true }));
  steps(m, 4);
  assert.equal(before - b.hp, Math.round(18 * 1.1 * 1.5));
  assert.equal(p.hp, 100);
  steps(m, 120);
  assert.equal(b.down, 0);
  assert.equal(b.stagger, 0);
});

test("a boss sweeps around itself on its third close move, and backing away avoids it", () => {
  for (const away of [false, true]) {
    const m = match("hunt"),
      p = m.players[0];
    m.stage = 3;
    m.bots.length = 1;
    const b = m.bots[0];
    Object.assign(b, { type: 2, boss: true, radius: 1.35, hp: 900, max: 900, poise: 999 });
    Object.assign(b, { x: 0, z: 0, attack: 0, turn: 2, vx: 0, vz: 0 });
    Object.assign(p, { x: 0, z: 2.4, immune: 0 });
    tick(m, new Map());
    assert.equal(b.pose, "spin");
    if (away) p.z = 7;
    steps(m, 34);
    assert.equal(p.hp, away ? 100 : 64);
  }
});

test("one player can fill a gun room with bots, and bots never own or keep a room", () => {
  const { send, room, users, arena } = setup("gun", 2);
  send(0, "create", { mode: "elimination" });
  send(1, "join", { id: room().id });
  send(1, "bot");
  assert.equal(room().players.length, 2, "only the host adds bots");
  send(1, "leave");
  for (let i = 0; i < 6; i++) send(0, "bot", { team: 1 });
  assert.equal(room().players.filter((p) => p.team === 1).length, 5, "the host picks the side");
  assert.equal(room().players.length, 6);
  for (let i = 0; i < 6; i++) send(0, "bot");
  assert.deepEqual(
    [0, 1].map((t) => room().players.filter((p) => p.team === t).length),
    [5, 5],
  );
  send(0, "unbot", { id: "p0" });
  assert.equal(room().players.length, 10);
  for (let i = 2; i <= 9; i++) send(0, "unbot", { id: "bot-" + i });
  assert.deepEqual(
    room().players.map((p) => p.team),
    [0, 1],
  );
  send(0, "level", { level: 2 });
  send(0, "start");
  const m = room();
  for (let i = 0; i < 30 * 200 && m.phase === "play"; i++) arena.step();
  assert.equal(m.winner, 1, "an idle player loses to the bot");
  assert.ok(m.players[1].kills === 3);
  send(0, "rematch");
  send(0, "start");
  assert.equal(m.phase, "play", "bots stay ready for a rematch");
  const group = users[0].arena.group;
  send(0, "leave");
  assert.equal(group.rooms.size, 0);
});

test("a fallen gunner knows what hit them and can skip only the second half of the wait", () => {
  const { send, room, arena } = setup("gun", 2);
  send(0, "create", { mode: "deathmatch" });
  send(1, "join", { id: room().id });
  send(1, "ready");
  send(0, "start");
  const m = room(),
    [a, b] = m.players;
  while (m.intro > 0) arena.step();
  m.map.boxes = [];
  Object.assign(a, { x: 0, y: 0, z: 5, yaw: 0, pitch: 0 });
  Object.assign(b, { x: 0, y: 0, z: -5, immune: 0 });
  for (let i = 0; i < 90 && b.hp > 0; i++) {
    b.immune = 0;
    send(0, "input", {
      room: m.id,
      round: m.round,
      game: m.game,
      seq: i + 1,
      x: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      fire: true,
      press: {},
    });
    arena.step();
  }
  assert.equal(b.hp, 0);
  assert.equal(b.killer, a.id);
  assert.deepEqual(
    b.wounds.map((w) => [w.by, w.kit, w.amount]),
    [[a.id, 0, 100]],
  );
  assert.ok(b.wounds[0].hits > 1 && b.wounds[0].far === 10);
  assert.equal(m.effects.find((e) => e.kind === "out").by, a.id);
  send(1, "respawn");
  arena.step();
  assert.equal(b.hp, 0, "too early to skip");
  while (b.respawn > 2.4) arena.step();
  send(1, "respawn");
  arena.step();
  assert.equal(b.hp, 100);
  assert.deepEqual(b.wounds, []);
});
test("headshots hit harder, aiming tightens the cone and a shotgun lands pellets by distance", () => {
  function volley(kit, far, pitch, aim, shots = 1) {
    const m = match("deathmatch"),
      [p, q] = m.players;
    m.map.boxes = [];
    let total = 0,
      heads = 0;
    for (let n = 0; n < shots; n++) {
      Object.assign(p, { kit, x: 0, y: 0, z: far, yaw: 0, pitch, attack: 0, bloom: 0 });
      Object.assign(p, { ammo: [5, 12], reload: 0, speed: 0, vx: 0, vz: 0 });
      Object.assign(q, { x: 0, y: 0, z: 0, hp: 1000, immune: 0, dash: 0, wounds: [] });
      tick(m, input({ fire: true }, { aim, pitch }));
      total += 1000 - q.hp;
      heads += q.wounds[0]?.heads ?? 0;
    }
    return { mean: total / shots, heads, last: m.effects.at(-1), m };
  }
  const chest = -Math.atan2(0.5, 10);
  assert.equal(volley(0, 10, 0, true).mean, Math.round(19 * 1.6));
  assert.equal(volley(0, 10, chest, true).mean, 19);
  assert.equal(volley(0, 10, 0, true).heads, 1);
  assert.equal(volley(3, 60, 0, true, 30).mean, 190);
  assert.ok(volley(3, 60, 0, false, 200).mean < 120, "a sniper from the hip is unreliable");
  const near = volley(2, 2.5, chest, false, 40),
    wide = volley(2, 14, 0, false, 40);
  assert.ok(near.mean > 80 && wide.mean < near.mean * 0.75);
  const shot = near.m.effects.find((e) => e.kind === "hit");
  assert.equal(shot.ends.length, 8);
  assert.equal(shot.to, near.m.players[1].id);
});
test("only a fallen gunner can change weapon mid-match, and spawns with it", () => {
  const { send, room, arena } = setup("gun", 2);
  send(1, "outfit", { step: 1 });
  send(0, "create", { mode: "deathmatch" });
  send(1, "join", { id: room().id });
  send(1, "ready");
  send(0, "start");
  const [, b] = room().players;
  while (room().intro > 0) arena.step();
  send(1, "kit", { kit: 3 });
  assert.equal(b.kit, 0, "alive");
  Object.assign(b, { hp: 0, respawn: 0.5, fired: 8 });
  send(1, "kit", { kit: 9 });
  assert.equal(b.kit, 0);
  send(1, "kit", { kit: 2 });
  while (b.hp <= 0) arena.step();
  assert.equal(b.kit, 2);
  assert.equal(b.ammo[0], 6);
  assert.equal(b.fired, 0);
  assert.equal(b.outfit, 1);
});

test("a zone turns neutral before it changes hands, and all three pay out together", () => {
  const m = match("capture"),
    [p, q] = m.players;
  assert.deepEqual(
    m.points.map((z) => z.id),
    ["A", "B", "C"],
  );
  for (const z of m.points) Object.assign(z, { team: 1, fill: -100 });
  Object.assign(p, { x: m.points[0].x, y: 0, z: 0 });
  Object.assign(q, { x: 0, y: 0, z: -9 });
  steps(m, 30);
  assert.ok(Math.abs(m.score[1] - 1.2) < 0.01, "0.4 points a second for each zone");
  steps(m, 155);
  assert.equal(m.points[0].team, -1);
  steps(m, 185);
  assert.equal(m.points[0].team, 0);
  p.z = 12;
  m.points[0].fill = 50;
  steps(m, 200);
  assert.ok(m.points[0].fill > 99, "an empty zone settles back to its owner");
});

test("grenade and smoke wait for release at full power and travel farther with a longer hold", () => {
  for (const kind of ["nade", "smoke"]) {
    const distance = (ticks) => {
      const m = match("deathmatch"),
        [p] = m.players;
      m.map.boxes = [];
      Object.assign(p, { x: 0, y: 0, z: 10, nadeCD: 0, smokeCD: 0 });
      tick(m, input({ [kind]: true }));
      steps(m, 16);
      if (ticks) steps(m, ticks, input({ fire: true }, { fire: true, ticks }));
      assert.equal(m.nades.length, 0);
      assert.equal(p.throw, 0);
      assert.equal(p.nadeCD + p.smokeCD, 0);
      if (ticks * DT >= toss.full) assert.equal(p.charge, toss.full);
      tick(m, input({ fire: !ticks, lob: true }));
      steps(m, 16);
      assert.equal(m.nades.length, 1);
      assert.equal(m.nades[0].smoke, kind === "smoke");
      assert.equal(p.charge, 0);
      return 10 - m.nades[0].z;
    };
    const tap = distance(0),
      half = distance(18),
      full = distance(36);
    assert.ok(tap > 0 && tap < half && half < full);
    assert.equal(distance(90), full);
  }
});

test("a lost trigger or a weapon switch cancels grenade power without spending a grenade", () => {
  const m = match("deathmatch"),
    [p] = m.players;
  p.nadeCD = 0;
  tick(m, input({ nade: true }));
  steps(m, 18);
  steps(m, 9, input({ fire: true }, { fire: true }));
  assert.equal(p.charge, 0);
  tick(m, input({ lob: true }));
  assert.equal(p.throw, 0);
  steps(m, 6, input({ fire: true }, { fire: true }));
  assert.ok(p.charge > 0);
  tick(m, input({ one: true }));
  tick(m, input({ lob: true }));
  steps(m, 10);
  assert.deepEqual([p.hold, p.charge, p.throw, p.nadeCD, m.nades.length], [0, 0, 0, 0, 0]);
});

test("a grenade hurts everyone by distance, not through walls, and then cools down", () => {
  const m = match("deathmatch", 2),
    [p, near, mate, far] = m.players;
  m.map.boxes = [];
  const place = () => {
    Object.assign(p, { x: 0, y: 0, z: 14, nadeCD: 0 });
    for (const v of m.players) Object.assign(v, { hp: 100, immune: 0, wounds: [] });
    Object.assign(near, { x: 0, y: 0, z: 1 });
    Object.assign(mate, { x: 0, y: 0, z: -2 });
    Object.assign(far, { x: 4, y: 0, z: 0 });
  };
  const blow = () => {
    m.nades = [];
    tick(m, input({ nade: true }));
    assert.equal(p.hold, 1);
    steps(m, 40);
    assert.equal(m.nades.length, 0, "it stays in the hand until the trigger");
    tick(m, input({ fire: true, lob: true }));
    steps(m, 8);
    assert.equal(p.fired, 0, "the gun stays silent");
    assert.equal(m.nades.length, 1);
    Object.assign(m.nades[0], { x: 0, y: 0.2, z: 0, vx: 0, vy: 0, vz: 0 });
    tick(m, input({ nade: true }));
    assert.equal(m.nades.length, 1, "one at a time");
    steps(m, 52);
    assert.equal(m.nades.length, 0);
  };
  place();
  far.bot = true;
  blow();
  assert.ok(near.hp < 30 && far.hp > near.hp && far.hp < 100);
  assert.ok(mate.hp < 60 && mate.hp > 0, "mates too");
  assert.equal(near.wounds[0].kit, 5);
  const hits = () => m.effects.filter((e) => e.kind === "splash");
  assert.deepEqual(
    hits().map((e) => [e.actor, e.amount]),
    [
      [near.id, 100 - near.hp],
      [mate.id, 100 - mate.hp],
      [far.id, 100 - far.hp],
    ],
  );
  assert.equal(hits()[0].yaw, 0);
  assert.equal(hits()[2].yaw, Math.PI / 2);
  assert.equal(p.dealt, 200 - near.hp - far.hp, "hurting a mate is not damage dealt");
  // A mate or yourself: no kill, no badge, and the other team scores.
  place();
  const [kills, score] = [p.kills, [...m.score]];
  Object.assign(near, { x: 30 });
  Object.assign(far, { x: 30 });
  mate.hp = p.hp = 20;
  Object.assign(p, { x: 0, z: 2 });
  m.nades = [
    { id: 9, by: p.id, team: 0, x: 0, y: 0.2, z: 0, vx: 0, vy: 0, vz: 0, ttl: DT, radius: 0.14 },
  ];
  tick(m, new Map());
  assert.deepEqual([p.hp, mate.hp, p.kills], [0, 0, kills]);
  assert.deepEqual(m.score, [score[0], score[1] + 2]);
  assert.deepEqual(
    m.effects.filter((e) => e.kind === "out").map((e) => e.badges),
    [[], []],
  );
  p.respawn = mate.respawn = DT;
  steps(m, 2);
  place();
  far.immune = mate.immune = 5;
  m.map.boxes = [{ x: 0, z: 0.55, w: 6, d: 0.2, h: 4 }];
  blow();
  assert.equal(near.hp, 100, "a wall shields");
  assert.equal(hits().length, 0, "no reaction behind cover or during spawn protection");
});

test("the bomb is planted on a site, defused by hand or explodes, and the teams swap", () => {
  const m = match("bomb"),
    [p, q] = m.players;
  const use = (id, more = {}) =>
    new Map([[id, { press: {}, ticks: 999, x: 1, z: 0, yaw: 0, pitch: 0, use: true, ...more }]]);
  assert.equal(m.attack, 1, "blue defends first");
  assert.equal(m.pack.by, "p1");
  // Let blue attack here, and start with the bomb in the hands of its only player.
  m.attack = 0;
  m.pack.by = "p0";
  Object.assign(q, { x: 0, y: 0, z: -9 });
  Object.assign(p, { x: 0, y: 0, z: 0 });
  steps(m, 95, use("p0", { x: 0 }));
  assert.equal(m.bomb, null, "only on a site");
  const [a] = m.points;
  Object.assign(p, { x: a.x, y: 0, z: a.z });
  steps(m, 60, use("p0"));
  steps(m, 2);
  assert.equal(p.use, 0, "letting go starts over");
  steps(m, 92, use("p0"));
  assert.ok(m.bomb && Math.abs(m.bomb.x - a.x) < 0.01, "planting holds still");
  assert.equal(p.objectives, 1);
  Object.assign(q, { x: a.x + 1, y: 0, z: a.z });
  steps(m, 152, use("p1"));
  assert.deepEqual([m.score, m.why], [[0, 1], "Bom dijinakkan"]);
  assert.equal(q.objectives, 1);
  steps(m, 92);
  assert.deepEqual([m.round, m.attack, m.bomb, m.score], [2, 0, null, [0, 1]]);
  m.intro = 0;
  m.attack = 1;
  m.bomb = { x: a.x, y: 0, z: a.z, ttl: 0.05 };
  Object.assign(p, { x: a.x, y: 0, z: 3 });
  Object.assign(q, { x: 0, y: 0, z: -9 });
  steps(m, 3);
  assert.deepEqual([m.score, m.why, p.hp, q.hp], [[0, 2], "Bom meledak", 0, 100]);
  assert.deepEqual(
    m.effects.filter((e) => e.kind === "splash").map((e) => e.actor),
    [p.id],
  );
  // Every round gets its own three minutes, and five wins end the match.
  for (const wins of [3, 4, 5]) {
    steps(m, 92);
    m.intro = 0;
    assert.ok(m.clock > 175 && m.clock <= 180);
    m.score[0] = 0;
    // The side that defends wins when the time runs out.
    m.attack = 0;
    m.clock = 0.05;
    steps(m, 3);
    assert.equal(m.score[1], wins);
  }
  assert.deepEqual([m.winner, m.score, m.reason], [1, [0, 5], "Waktu habis"]);
});

test("only the carrier plants, a mate can take the bomb over, and it drops with its carrier", () => {
  const m = match("bomb", 2);
  const [p, foe, mate, other] = m.players;
  const carriers = new Set();
  for (let i = 0; i < 60; i++) {
    start(m);
    carriers.add(m.pack.by);
  }
  assert.deepEqual(
    [...carriers].sort(),
    [foe.id, other.id].sort(),
    "any attacker, never a defender",
  );
  m.intro = 0;
  m.attack = 0;
  Object.assign(m.pack, { by: p.id, from: "", wait: 0 });
  const [a] = m.points;
  Object.assign(foe, { x: 0, y: 0, z: -20 });
  Object.assign(other, { x: 2, y: 0, z: -20 });
  Object.assign(p, { x: a.x + 6, y: 0, z: a.z });
  Object.assign(mate, { x: a.x, y: 0, z: a.z });
  const hold = (id, press = {}) =>
    new Map([[id, { press, ticks: 999, x: 0, z: 0, yaw: 0, pitch: 0, use: true }]]);
  steps(m, 95, hold(mate.id));
  assert.equal(m.bomb, null, "a mate without the bomb cannot plant");
  tick(m, hold(p.id, { give: true }));
  steps(m, 2);
  assert.equal(m.pack.by, "", "nobody close: it lies on the ground");
  Object.assign(mate, { x: p.x + 0.5, z: p.z });
  steps(m, 2);
  assert.equal(m.pack.by, mate.id);
  Object.assign(mate, { x: p.x + 2, z: p.z });
  tick(m, hold(mate.id, { give: true }));
  assert.equal(m.pack.by, p.id, "handed over directly");
  const wall = { x: p.x + 1, z: p.z, w: 0.2, d: 3, h: 4, kind: "wall" };
  const open = m.map;
  m.map = { ...open, boxes: [...open.boxes, wall] };
  tick(m, hold(p.id, { give: true }));
  assert.equal(m.pack.by, "", "not through a wall");
  m.map = open;
  steps(m, 70);
  assert.equal(m.pack.by, p.id);
  p.hp = 0;
  steps(m, 1);
  assert.equal(m.pack.by, "");
  Object.assign(foe, { x: m.pack.x, z: m.pack.z });
  steps(m, 1);
  assert.equal(m.pack.by, "", "defenders cannot take it");
  Object.assign(foe, { x: 0, z: -20 });
  Object.assign(mate, { x: m.pack.x, z: m.pack.z });
  steps(m, 1);
  Object.assign(mate, { x: a.x, z: a.z });
  steps(m, 95, hold(mate.id));
  assert.ok(m.bomb && !m.pack);
});

test("only the host sets the bot level, in the lobby, and only to a real one", () => {
  const { send, room } = setup("gun", 2);
  send(0, "create", { mode: "bomb" });
  send(1, "join", { id: room().id });
  assert.equal(room().level, 0);
  send(1, "level", { level: 2 });
  for (const level of [9, "1", null]) send(0, "level", { level });
  assert.equal(room().level, 0);
  send(0, "level", { level: 2 });
  assert.equal(room().level, 2);
  send(0, "assign", { id: "p1", team: -1 });
  send(0, "bot");
  send(0, "start");
  assert.equal(room().phase, "play");
  send(0, "level", { level: 1 });
  assert.equal(room().level, 2);
});

test("only the host changes the mode, and a map locked in the new mode gives way", () => {
  const { send, room } = setup("gun", 2);
  send(0, "create", { mode: "deathmatch", field: "luxville" });
  assert.notEqual(room().field, "luxville", "locked at creation");
  send(1, "join", { id: room().id });
  send(0, "field", { field: "burninghall" });
  send(1, "mode", { mode: "bomb" });
  send(0, "mode", { mode: "hunt" });
  assert.deepEqual([room().mode, room().field], ["deathmatch", "burninghall"]);
  send(0, "mode", { mode: "bomb" });
  assert.equal(room().mode, "bomb");
  assert.notEqual(room().field, "burninghall");
  send(0, "field", { field: "burninghall" });
  assert.notEqual(room().field, "burninghall", "stays locked");
  send(0, "field", { field: "luxville" });
  assert.equal(room().field, "luxville");
  send(1, "ready");
  send(0, "start");
  assert.equal(room().phase, "play");
  send(0, "mode", { mode: "deathmatch" });
  assert.equal(room().mode, "bomb");
});

test("zones and bomb sites are in the open and equally far for both teams", () => {
  for (const size of [1, 2, 3, 4, 5]) {
    const map = bounds(true, size, 0);
    assert.equal(map.wall * 2, [64, 72, 80, 88, 96][size - 1]);
    assert.equal(map.wall, map.depth);
    for (const s of [-1, 1]) {
      for (let z = -16; z <= 16; z++)
        assert.equal(ground({ x: (map.wall - 1.5) * s, y: 20, z }, map), 0, "open flank");
    }
    for (const z of map.points) {
      assert.equal(z.z, 0);
      for (let a = 0; a < 6.3; a += 0.2)
        assert.equal(ground({ x: z.x + Math.cos(a) * 3, y: 20, z: Math.sin(a) * 3 }, map), 0);
    }
  }
});

test("Gun slides lower the firing position progressively and widen the hip cone more than ADS", () => {
  const m = match("deathmatch"),
    p = m.players[0];
  p.y = 0;
  const standing = eyeHeight(p);
  tick(m, input({ slide: true }, { z: 1 }));
  const start = eyeHeight(p);
  steps(m, 7);
  assert.ok(standing > start && start > eyeHeight(p));
  for (const w of weapons) {
    const cone = (aim, slide) =>
      spreadOf(w, { bloom: 0, slide, speed: 0, vy: 0, crouch: 0 }, aim, m.map);
    assert.ok(cone(false, 0.5) > cone(true, 0.5) && cone(true, 0.5) > cone(true, 0.2));
    assert.ok(cone(false, 0.2) > cone(false, 0));
  }
  steps(m, 25);
  assert.ok(Math.abs(standing - eyeHeight(p)) < 0.01);
});

test("Aimed shots clear the crate standing and hit it from the lowered slide view", () => {
  const m = match("deathmatch");
  m.map.boxes = [{ x: 0, z: 0, w: 3, d: 1, h: 1.25, kind: "crate" }];
  const [p, enemy] = m.players;
  Object.assign(p, { x: 0, y: 0, z: 4 });
  Object.assign(enemy, { x: 0, y: 0, z: -4, immune: 0 });
  for (const crouch of [0, 1, 0]) {
    Object.assign(p, { crouch, attack: 0, bloom: 0 });
    const hp = enemy.hp;
    tick(m, input({ fire: true }, { aim: true }));
    assert.equal(enemy.hp < hp, !crouch);
    if (crouch) assert.equal(m.effects.at(-1).ends[0][2], 0.5);
  }
  assert.equal(p.fired, 3);
});

test("Gun turns a slide with the stick, independently of the view and frame rate", () => {
  function route(hz, steer, turn) {
    const m = match("deathmatch"),
      p = m.players[0];
    m.map.boxes = [];
    Object.assign(p, { x: 0, z: 0, y: 0, yaw: 0 });
    beginMove(p, { x: 0, z: 1 }, { slide: true }, m.map, true);
    p.yaw = turn;
    for (let j = 0; j < hz * 0.5; j++) motion(p, { x: steer, z: 1 }, m.map, true, 1 / hz);
    return p;
  }
  const straight = route(60, 0, 2);
  assert.ok(Math.abs(straight.x) < 0.01 && straight.z < -4.2);
  const ref = route(60, 1, 0);
  assert.ok(ref.x > 1.7 && ref.z < -2.5 && ref.vx > 3 && ref.vz < -3);
  for (const hz of [30, 60, 120]) {
    const p = route(hz, 1, 2);
    assert.ok(Math.hypot(ref.x - p.x, ref.z - p.z) < 0.05);
    assert.ok(p.crouch > 0.95);
    assert.ok(Math.hypot(ref.vx - p.vx, ref.vz - p.vz) < 0.05);
  }
});

test("Gun slows for aim, jogs through reload and respects the last aim input", () => {
  for (const keepAim of [true, false]) {
    const m = match("deathmatch"),
      p = m.players[0];
    m.map.boxes = [];
    Object.assign(p, { z: 20, y: 0 });
    const run = { z: 1, run: true };
    const aiming = { ...run, aim: true };
    for (let j = 0; j < 12; j++) tick(m, input({}, run));
    assert.ok(p.speed > 8);
    tick(m, input({ fire: true }, aiming));
    for (let j = 0; j < 15; j++) tick(m, input({}, aiming));
    assert.ok(p.speed < 4.3 && p.ads);
    tick(m, input({ reload: true }, aiming));
    for (let j = 0; j < 12; j++) tick(m, input({}, aiming));
    assert.ok(p.reload > 0 && p.speed > 4.5 && p.speed < 8 && !p.ads);
    for (let j = 0; j < 55; j++) tick(m, input({}, keepAim ? aiming : run));
    assert.equal(p.ads, keepAim);
    assert.ok(keepAim ? p.speed < 4.3 : p.speed > 8);
    assert.equal(p.ammo[0], 30);
  }
});

test("One discharge per shot including shotgun pellets, with no extra shots on swap", () => {
  for (let kit = 0; kit < 4; kit++) {
    const m = match("deathmatch");
    const p = m.players[0];
    p.kit = kit;
    p.ammo[0] = weapons[kit].ammo;
    tick(m, input({ fire: true }));
    assert.equal(p.fired, 1);
    assert.equal(m.effects.at(-1).ends.length, weapons[kit].pellets ?? 1);
    assert.equal(p.ammo[0], weapons[kit].ammo - 1);
    tick(m, input({ swap: true, fire: true }));
    assert.equal(p.slot, 1);
    assert.equal(p.fired, 1);
    steps(m, 45);
    tick(m, input({ fire: true }));
    assert.equal(p.ammo[1], weapons[4].ammo - 1);
    assert.equal(p.fired, 2);
  }
});

test("Every Gun mode runs with human players and bots wearing their selected outfits", () => {
  for (const mode of gunModes) {
    const { send, room, join, arena } = setup("gun", 2);
    send(0, "outfit", { step: 1 });
    send(0, "create", { mode });
    join(1);
    for (let i = 0; i < 8; i++) send(0, "bot");
    send(0, "start");
    const m = room();
    assert.equal(m.phase, "play");
    for (let frame = 0; frame < 180; frame++) arena.step();
    assert.equal(m.players[0].outfit, 1);
    assert.equal(m.players.filter((p) => p.bot).length, 8);
    for (const p of m.players) {
      assert.ok(Number.isFinite(p.x + p.z + eyeHeight(p)));
      assert.ok(p.outfit >= 0 && p.outfit < 5);
    }
    m.players[8].dealt = 5000;
    finish(m, 0);
    assert.equal(m.podium[0].id, m.players[8].id);
    assert.deepEqual(
      m.podium.map((v) => v.id).sort(),
      m.players
        .filter((v) => v.team === 0)
        .map((v) => v.id)
        .sort(),
    );
  }
});

test("All five Gun outfits are free, validated in lobby and survive reconnect", () => {
  const { send, room, join, arena, users, connect } = setup("gun", 2);
  send(0, "outfit", { step: -1 });
  send(0, "outfit", { step: -1 });
  send(0, "create", { mode: "deathmatch" });
  join(1);
  const p = room().players[0];
  assert.equal(p.outfit, 3);
  send(0, "outfit", { step: 1 });
  for (let outfit = 0; outfit < 5; outfit++) {
    send(0, "outfit", { step: 1 });
    assert.equal(p.outfit, outfit);
    assert.equal(users[1].data.room.players[0].outfit, outfit);
  }
  for (const step of [0, 0.5, 5, "1", null]) send(0, "outfit", { step });
  assert.equal(p.outfit, 4);
  send(0, "start");
  send(0, "outfit", { step: 1 });
  assert.equal(p.outfit, 4);
  assert.equal(p.kit, 0);
  arena.disconnect(users[0]);
  assert.equal(connect(0, "back").data.room.players[0].outfit, 4);
});

test("two elements blend on one guardian, use up both marks, and never blend alone, late or in a duel", () => {
  const setupPair = (a, b) => {
    const m = match("hunt", 2),
      [p, q] = m.players;
    m.bots.length = 2;
    for (const [i, v] of m.bots.entries())
      Object.assign(v, { x: i * 2.5, hp: 900, max: 900, attack: 99, awake: true, poise: 999 });
    // On the open trail, clear of the pillars.
    const base = m.map.depth + m.map.trail.length / 2;
    for (const v of m.bots) Object.assign(v, { x: v.x + trailX(m.map, base), z: base - 1.5 });
    for (const v of [p, q])
      Object.assign(v, { x: trailX(m.map, base), z: base, yaw: 0, immune: 0, hp: 50 });
    p.kit = a;
    q.kit = b;
    return { m, p, q, near: m.bots[0], far: m.bots[1] };
  };
  const cast = (m, id, key) => {
    tick(m, new Map([[id, { press: { [key]: true }, ticks: 1, x: 0, z: 0, yaw: 0, pitch: 0 }]]));
    // Effects live for ten steps, so keep the blends that went by.
    for (let i = 0; i < 25; i++) {
      tick(m, new Map());
      for (const e of m.effects)
        if (e.kind === "blend" && !m.seen?.includes(e)) (m.seen ??= []).push(e);
    }
  };
  const blended = (m) => m.seen ?? [];
  {
    const { m, near, far } = setupPair(2, 0);
    cast(m, "p0", "one");
    assert.equal(blended(m).length, 0);
    const before = far.hp;
    cast(m, "p1", "one");
    assert.deepEqual(
      blended(m).map((e) => e.blend),
      [0],
      "one sweep over a pack blends once",
    );
    assert.equal(near.hp, 900 - swords[2].raid[0] - swords[0].raid[0] - 45);
    assert.ok(before - far.hp >= 45, "steam reaches the guardian beside it");
    assert.ok(near.brand[0] <= m.roundTick && near.brand[2] <= m.roundTick);
  }
  {
    const { m, near } = setupPair(2, 1);
    cast(m, "p0", "one");
    const stagger = near.stagger;
    cast(m, "p1", "two");
    assert.equal(blended(m)[0].blend, 1);
    assert.ok(near.slow > 2 && near.stagger - stagger > 75);
  }
  {
    const { m, p, q } = setupPair(3, 4);
    cast(m, "p0", "one");
    const hp = [p.hp, q.hp];
    cast(m, "p1", "two");
    assert.equal(blended(m)[0].blend, 2);
    assert.deepEqual([p.hp - hp[0], q.hp - hp[1]], [15, 15]);
  }
  {
    const { m } = setupPair(2, 0);
    cast(m, "p0", "one");
    steps(m, Math.ceil(4 / DT));
    cast(m, "p1", "one");
    assert.equal(blended(m).length, 0, "the mark has worn off");
  }
  {
    const { m, p } = setupPair(2, 2);
    cast(m, "p0", "one");
    cast(m, "p1", "one");
    assert.equal(blended(m).length, 0);
    assert.ok(p.hp > 0);
  }
  const duel = match("life"),
    [p, q] = duel.players;
  Object.assign(p, { x: 0, z: 1, kit: 2, immune: 0 });
  Object.assign(q, { x: 0, z: -0.6, immune: 0, hp: 1000 });
  tick(duel, input({ one: true }));
  assert.ok(q.hp < 1000 && !q.brand);
});

test("Dungeon roles equip their own set, allow overrides and never dress duelists", () => {
  const { send, join, room, users, connect, arena } = setup("sword", 2);
  send(0, "kit", { kit: 3 });
  assert.equal(users[0].data.outfit, 3);
  send(0, "create", { mode: "hunt", access: "public" });
  send(1, "outfit", { step: -1 });
  join(1);
  const [hunter, explorer] = room().players;
  assert.equal(hunter.outfit, 3);
  assert.equal(hunter.kit, 3);
  for (const kit of [0, 2, 3, 4, 1]) {
    send(0, "kit", { kit });
    assert.equal(users[1].data.room.players[0].outfit, kit);
    assert.equal(explorer.outfit, 5);
  }
  send(0, "outfit", { step: -1 });
  for (const step of [0, 2, 1.25, "1", null]) send(0, "outfit", { step });
  assert.equal(users[1].data.room.players[0].outfit, 0);
  send(0, "start");
  assert.equal(room().phase, "play");
  send(0, "outfit", { step: 1 });
  assert.equal(hunter.outfit, 0);
  arena.disconnect(users[1]);
  assert.equal(connect(1, "back").data.room.players[1].outfit, 5);
  send(0, "leave");
  send(0, "create", { mode: "best" });
  send(0, "outfit", { step: 1 });
  assert.equal(room().players[0].outfit, undefined);
  assert.equal(users[0].data.outfit, 0);
});

// Steps the match and returns every effect that went by.
function record(m, count) {
  const seen = new Map();
  for (let i = 0; i < count; i++) {
    for (const e of m.effects) seen.set(e.id, e);
    tick(m, new Map());
  }
  for (const e of m.effects) seen.set(e.id, e);
  return [...seen.values()];
}
function roleMatch(kit, z = 2) {
  const m = match("hunt", 2);
  enterArena(m);
  m.map.boxes = [];
  const [p, ally] = m.players;
  Object.assign(p, { kit, hp: 45, shield: 0, x: 0, z });
  Object.assign(ally, { hp: 45, x: 1, z, slow: 9 });
  const b = m.bots[0];
  Object.assign(b, { hp: 1000, max: 1000, poise: 9999, x: 0, z: 0, swing: 9, attack: 9 });
  m.bots = [b];
  return { m, p, ally, b };
}
test("every dungeon role moves in its own way and support heals instead of striking", () => {
  const styles = [];
  for (const [kit, sword] of swords.entries())
    for (const [index, key] of ["one", "two", "ultimate"].entries()) {
      const label = sword.name + " " + key;
      // Start the Abyss finisher beyond its reach so it has room to pull the target.
      const { m, p, ally, b } = roleMatch(kit, kit === 3 && index === 2 ? 6.5 : 2);
      tick(m, input({ [key]: true }));
      assert.equal(p["cd" + (index + 1)], swordCooldown[index]);
      assert.equal(b.hp, 1000, "wind-up does not deal damage");
      const seen = record(m, 47);
      assert.equal(p.cast, null, label + " ends");
      const own = seen.filter((e) => e.actor === p.id);
      assert.equal(own.filter((e) => e.kind === "skill" + (index + 1)).length, 1, label);
      styles.push(own.filter((e) => !/damage|heal|stagger/.test(e.kind)).map((e) => kit + e.kind));
      const mend = sword.mend?.[index];
      const burned = kit === 0 && index > 0;
      if (mend) assert.equal(b.hp, 1000, label + " never strikes");
      else if (burned) assert.ok(1000 - b.hp >= sword.raid[index], label);
      else assert.equal(1000 - b.hp, sword.raid[index], label);
      if (kit === 1 && index > 0) assert.ok(own.some((e) => e.kind === "bolt"));
      if (kit === 2) {
        if (index) assert.equal(ally.shield, index === 1 ? 35 : 50);
        assert.equal(!!b.taunt, index > 0);
      }
      if (kit === 3 && index !== 1) assert.ok(p.hp > 45);
      if (kit === 3 && index === 1) assert.ok(p.z < b.z - 0.5, "Shadow Step ends behind the foe");
      if (kit === 3 && index === 2) assert.ok(b.z > 0);
      if (mend) {
        assert.ok(ally.hp >= 45 + mend.heal && p.hp >= 45 + mend.heal);
        assert.equal(ally.slow, 0);
      }
      if (index !== 2) continue;
      tick(m, input({ ultimate: true }));
      assert.ok(p.cd3 < 24 && p.cd3 > 20 && !p.cast);
    }
  // Without the element, no two roles may share a sequence for the same skill.
  for (let i = 0; i < 3; i++) {
    const plain = styles.filter((_, n) => n % 3 === i).map((v) => v.map((k) => k.slice(1)).join());
    assert.equal(new Set(plain).size, 5, plain.join(" | "));
  }
});

test("the tanker takes less and freezes guards, while a boss only slows down", () => {
  const blow = (kit, level = 1, stage = 0, alone = false) => {
    const { m, p, ally, b } = roleMatch(kit);
    ally.x = 9;
    ally.waiting = alone;
    Object.assign(m, { level, stage });
    Object.assign(p, { hp: 100, immune: 0 });
    Object.assign(b, { attack: 0, swing: 0, type: 0 });
    for (let i = 0; i < 60 && p.hp === 100; i++) tick(m, new Map());
    return 100 - p.hp;
  };
  assert.equal(blow(2), Math.round(blow(0) * 0.7));
  // Sulit leaves a Tanker less cover, and a second hero makes every blow land harder.
  assert.equal(blow(2, 2), Math.round(blow(0, 2) * 0.85));
  const solo = blow(0, 2, 0, true);
  assert.deepEqual(
    [solo, blow(0, 2), blow(0, 2, 4)],
    [1, 1.6, 1.38].map((k) => Math.round(14 * 1.5 * k)),
  );

  const { m, b } = roleMatch(2);
  const boss = { ...b, id: "boss", x: 1.2, boss: true };
  m.bots.push(boss);
  Object.assign(b, { attack: 0, swing: 0, type: 0 });
  tick(m, input({ one: true }));
  steps(m, 13);
  assert.ok(b.frozen > 0.9 && b.wind === 0, "the wind-up breaks");
  assert.ok(!boss.frozen && boss.slow > 2);
  const { x, z } = b;
  steps(m, 20);
  assert.deepEqual([b.x, b.z, b.wind], [x, z, 0]);
  steps(m, 30);
  assert.ok(!b.frozen && b.wind > 0, "it fights again after thawing");
});

test("the sanctuary keeps healing those who stay inside and never burns the guardians", () => {
  const { m, p, ally, b } = roleMatch(4);
  ally.x = 9;
  tick(m, input({ ultimate: true }));
  steps(m, 16);
  const [near, far] = [p.hp, ally.hp];
  steps(m, 90);
  assert.ok(p.hp >= near + 15);
  assert.equal(ally.hp, far);
  assert.equal(b.hp, 1000);
  assert.ok(p.shield > 0);
  steps(m, 120);
  assert.equal(m.zones.length, 0);
  // A hero felled on the very step that heals stays down.
  m.zones = [{ x: 0, z: 0, owner: p.id, ttl: 6, r: 7 }];
  Object.assign(ally, { x: 0, z: 0, hp: 1, immune: 0, shield: 0 });
  m.stage = 1;
  m.map.trail.phase = "fight";
  m.roundTick = 59;
  tick(m, new Map());
  tick(m, new Map());
  assert.equal(ally.hp, 0);
});

test("a taunted guardian turns on the tanker, then goes back to the nearest hero", () => {
  const { m, p, ally, b } = roleMatch(2, 4);
  Object.assign(ally, { x: 0, z: 1.4, hp: 100 });
  Object.assign(b, { attack: 0.5, swing: 0, type: 0 });
  tick(m, input({ two: true }));
  let aim;
  for (let i = 0; i < 60 && !aim; i++) {
    tick(m, new Map());
    if (b.taunt && b.wind > 0) aim = b.aim;
  }
  assert.ok(Math.abs(aim.z - p.z) < 0.5, "it aims at the tanker, not at the closer ally");
  p.hp = 0;
  Object.assign(b, { wind: 0, swing: 0, attack: 0 });
  Object.assign(ally, { x: b.x, z: b.z + 1.5 });
  tick(m, new Map());
  assert.ok(b.wind > 0 && Math.hypot(b.aim.x - ally.x, b.aim.z - ally.z) < 0.5);
});

test("a skill outranks a cut, waits out a guard and is never cancelled by attacking", () => {
  for (const mode of ["hunt", "best"])
    for (const kit of [0, 1, 2, 3, 4]) {
      const { m, p } = mode === "hunt" ? roleMatch(kit) : { m: match("best") };
      const hero = p ?? Object.assign(m.players[0], { kit });
      tick(m, input({ fire: true }));
      steps(m, 1);
      assert.equal(hero.pose, "cut");
      tick(m, input({ one: true }));
      assert.equal(hero.cd1, 5, "cast in the middle of the cut");
      assert.equal(hero.strike, 0);
    }
  // Hammering attack through the whole cast changes nothing.
  for (const kit of [0, 1, 2, 3, 4])
    for (const [i, key] of ["one", "two", "ultimate"].entries()) {
      const play = (fire) => {
        const { m, p } = roleMatch(kit, 4);
        tick(m, input({ [key]: true }));
        const poses = [];
        while (p.cast) {
          poses.push(p.pose);
          tick(m, input(fire ? { fire: true } : {}));
        }
        return poses;
      };
      const calm = play(false);
      assert.ok(calm.includes("skill" + (i + 1)));
      assert.deepEqual(play(true), calm);
    }
  {
    const { m, p } = roleMatch(0);
    p.moveCD = 1;
    tick(m, input({ one: true }));
    tick(m, input({ dash: true }));
    assert.ok(p.cast, "a dodge still on cooldown does not drop the cast");
  }
  {
    const { m, p } = roleMatch(1);
    tick(m, input({ parry: true }));
    tick(m, input({ two: true }));
    assert.equal(p.cd2, 0);
    steps(m, 15);
    assert.ok(p.cd2 > 0, "cast as soon as the guard drops");
  }
  {
    const { m, p } = roleMatch(4);
    tick(m, input({ one: true }));
    steps(m, 2);
    tick(m, input({ ultimate: true }));
    assert.equal(p.cd3, 0);
    steps(m, 22);
    assert.ok(p.cd3 > 0, "the second skill follows the first");
  }
});

test("the fissure travels along the original aim, hits once and stops at a wall", () => {
  const m = match("hunt");
  enterArena(m);
  const p = m.players[0];
  Object.assign(p, { x: 0, z: 5, kit: 2 });
  const b = m.bots[0];
  m.bots = [3.7, 0, -2.5].map((z, i) => ({
    ...b,
    id: "g" + i,
    z,
    x: 0,
    hp: 120,
    down: 0,
    attack: 5,
    slow: 3,
  }));
  m.map.boxes = [{ x: 0, z: -1.5, w: 3, d: 0.1, h: 4 }];
  tick(m, input({ one: true }));
  steps(m, 9, input({}, { yaw: Math.PI }));
  assert.deepEqual(
    m.bots.map((b) => b.hp),
    [76, 120, 120],
  );
  steps(m, 10);
  assert.deepEqual(
    m.bots.map((b) => b.hp),
    [76, 76, 120],
  );
});

test("Ultimate closes distance, lifts regular guards, strikes in the air, then lands", () => {
  const m = match("hunt");
  enterArena(m);
  m.map.boxes = [];
  const p = m.players[0];
  Object.assign(p, { x: 0, z: 7 });
  const guard = m.bots[0];
  Object.assign(guard, { x: 0, z: 0, hp: 500, poise: 999, attack: 5 });
  const boss = { ...guard, id: "boss", x: 1, boss: true };
  m.bots = [guard, boss];
  tick(m, input({ ultimate: true }));
  steps(m, 6);
  assert.ok(p.z < 4 && guard.hp < 500);
  steps(m, 19);
  assert.ok(p.y > 2 && guard.y > 2);
  assert.equal(boss.y, 0);
  assert.equal(p.pose, "skycut");
  const hp = guard.hp;
  steps(m, 13);
  assert.equal(p.y, 0);
  assert.equal(guard.y, 0);
  assert.ok(guard.hp < hp);
  assert.equal(guard.hp, 500 - swords[0].raid[2]);
  assert.equal(boss.hp, guard.hp);
});

test("dodging out of a dungeon cast cancels its remaining strikes without refunding cooldown", () => {
  const { m, p, b } = roleMatch(1);
  tick(m, input({ two: true }));
  steps(m, 6);
  tick(m, input({ dash: true }));
  steps(m, 16);
  assert.equal(p.cast, null);
  assert.ok(p.cd2 > 0);
  assert.equal(b.hp, 1000);
});

test("difficulty is chosen by the host before play and changes guardian health", () => {
  const health = [];
  for (const level of [0, 1, 2]) {
    const { room, send, join } = setup("sword", 2);
    send(0, "create", { mode: "hunt", access: "public" });
    join(1);
    send(0, "level", { level });
    send(1, "level", { level: (level + 1) % 3 });
    send(0, "start");
    send(0, "level", { level: (level + 1) % 3 });
    assert.equal(room().level, level);
    health.push(room().bots[0].max);
  }
  assert.ok(health[0] < health[1] && health[1] < health[2]);
});

test("a clear grants each participating account one medal, survives a wipe, retry and relay restart", (t) => {
  const dir = mkdtempSync(tmpdir() + "/kaldera-");
  const path = dir + "/records.sqlite";
  let book = createKalderaBook(path);
  t.after(() => {
    book.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const { arena, room, send, users, join } = setup("sword", 3, book);
  send(0, "create", { mode: "hunt", access: "public", level: 2 });
  join(1);
  send(0, "start");
  const m = room();
  join(2);
  send(0, "clear", { stage: 3, level: 2 });
  assert.equal(book.tier("p0"), 0);
  function clear() {
    enterArena(m);
    m.bots.forEach((b) => (b.hp = 0));
    arena.step();
  }
  clear();
  assert.equal(book.tier("p0"), 1);
  assert.equal(book.tier("p1"), 1);
  assert.equal(book.tier("p2"), 0);
  m.players[0].x = 0;
  m.players[0].z = -m.map.depth + 1;
  for (let i = 0; i < 36; i++) arena.step();
  assert.equal(m.stage, 1);
  m.players.forEach((p) => (p.hp = 0));
  arena.step();
  assert.equal(m.winner, 1);
  assert.equal(users[0].data.medals.length, 1);
  send(0, "retry");
  assert.equal(m.stage, 1);
  for (let stage = 1; stage <= 3; stage++) {
    clear();
    assert.equal(book.tier("p0"), stage + 1);
    if (stage === 3) break;
    m.players[0].x = 0;
    m.players[0].z = -m.map.depth + 1;
    for (let i = 0; i < 36; i++) arena.step();
  }
  assert.equal(m.winner, 0);
  assert.equal(users[0].data.medals.length, 4);
  assert.equal(users[0].data.leaders[0].points, 3000);
  assert.deepEqual(
    users[0].data.fights.map((f) => [f.stage, f.hp, f.attempt]),
    [
      [3, 0, 1],
      [2, 0, 1],
      [1, 0, 2],
      [1, -1, 1],
      [0, 0, 1],
    ],
  );
  assert.equal(users[0].data.attempts.find((f) => f.stage === 1).total, 2);
  book.close();
  book = createKalderaBook(path);
  assert.equal(book.attempts("p0").find((f) => f.stage === 1).total, 2);
  assert.equal(book.tier("p0"), 4);
  book.clear(m.players[0], 2, 3, 9999);
  assert.equal(book.records("p0").length, 4);
  assert.ok(book.records("p0")[3].ticks < 9999);
  assert.equal(book.leaders("p0").filter((r) => r.mine).length, 1);
  book.clear(m.players[0], 1, 0, 1300);
  assert.equal(book.leaders("p0")[0].points, 3200);
});

test("a run into a wall rests on its face at every frame rate and slides along it", () => {
  const ends = [30, 60, 120].map((hz) => {
    const m = match("deathmatch"),
      p = m.players[0];
    m.map.boxes = [{ x: 0, z: 0, w: 4, d: 40, h: 5, kind: "roof" }];
    Object.assign(p, { x: -5, y: 0, z: 15, yaw: Math.PI / 4, vx: 0, vy: 0, vz: 0 });
    for (let f = 0; f < hz; f++) motion(p, { x: 0, z: 1, run: true }, m.map, true, 1 / hz);
    assert.ok(Math.abs(p.x + 2.39) < 0.001, "no gap: " + p.x);
    assert.ok(-p.vz > 5.5, "keeps running along the wall");
    return p.z;
  });
  for (const z of ends) assert.ok(Math.abs(z - ends[0]) < 0.3, JSON.stringify(ends));
});

test("a slide pressed just before landing starts on the ground, an early one is dropped", () => {
  for (const hz of [30, 60, 120])
    for (const [height, slides] of [
      [0.35, true],
      [4, false],
    ]) {
      const m = match("deathmatch"),
        p = m.players[0];
      m.map.boxes = [];
      Object.assign(p, { x: 0, y: height, z: 10, yaw: 0, vx: 0, vy: -6, vz: -8 });
      const i = { x: 0, z: 1, run: true };
      let started = 0;
      for (let f = 0; f < hz * 1.5; f++) {
        const before = p.slide;
        beginMove(p, i, f ? {} : { slide: true }, m.map, true);
        if (p.slide > before) started++;
        motion(p, i, m.map, true, 1 / hz);
      }
      assert.equal(started, Number(slides), hz + " fps from " + height);
    }
});

test("light guns outrun heavy ones", () => {
  const pace = (kit, slot) => {
    const m = match("deathmatch"),
      p = m.players[0];
    m.map.boxes = [];
    Object.assign(p, { kit, slot, x: 0, y: 0, z: 20, yaw: 0 });
    for (let f = 0; f < 30; f++) motion(p, { x: 0, z: 1, run: true }, m.map, true, DT);
    return p.speed;
  };
  const [rifle, smg, , sniper] = [0, 1, 2, 3].map((kit) => pace(kit, 0));
  assert.ok(pace(3, 1) > smg && smg > rifle && rifle > sniper);
  assert.ok(sniper > 7.5);
});

test("the pistol follows a sniper shot at once, but swapping never shortens the sniper's delay", () => {
  const m = match("deathmatch"),
    p = m.players[0];
  m.map.boxes = [];
  Object.assign(p, { kit: 3, ammo: [5, 12] });
  tick(m, input({ fire: true }));
  assert.equal(p.ammo[0], 4);
  tick(m, input({ swap: true }));
  let wait = 0;
  while (p.ammo[1] === 12 && ++wait < 60) tick(m, input({}, { fire: true }));
  assert.ok(wait * DT <= 0.24, "pistol after " + wait * DT);
  tick(m, input({ swap: true }));
  let ticks = wait + 2;
  while (p.ammo[0] === 4 && ++ticks < 90) tick(m, input({}, { fire: true }));
  assert.ok(ticks * DT >= weapons[3].delay, "sniper after " + ticks * DT);
});

test("a smoke opens where it lands, hides people from bots and clears again", () => {
  const m = match("deathmatch"),
    [p, foe] = m.players;
  m.map.boxes = [];
  Object.assign(p, { x: 0, y: 0, z: 12, smokeCD: 0, nadeCD: 0 });
  Object.assign(foe, { x: 0, y: 0, z: -4 });
  tick(m, input({ smoke: true }));
  tick(m, input({ swap: true }));
  assert.deepEqual([p.hold, p.slot, p.smokeCD], [0, 0, 0], "put away unused, same gun");
  tick(m, input({ smoke: true }));
  steps(m, 15);
  tick(m, input({ fire: true, lob: true }));
  steps(m, 9);
  assert.equal(m.nades.length, 1);
  assert.ok(p.smokeCD > 19 && !p.nadeCD, "each has its own wait");
  Object.assign(m.nades[0], { x: 0, y: 0.2, z: 4, vx: 0, vy: 0, vz: 0 });
  steps(m, 80);
  assert.equal(m.nades.length, 0);
  assert.equal(m.smokes.length, 1);
  assert.equal(p.hold, 0);
  assert.equal(foe.hp, 100);
  const seen = () => {
    const b = newBrain(0);
    think(m, p, b);
    return b.target === foe.id;
  };
  Object.assign(p, { x: 0, y: 0, z: 12 });
  Object.assign(foe, { x: 0, y: 0, z: -4 });
  assert.equal(seen(), false);
  foe.x = 12;
  assert.equal(seen(), true, "only what is behind the cloud");
  foe.x = 0;
  steps(m, 12 * 30);
  assert.equal(m.smokes.length, 0);
  assert.equal(seen(), true);
  p.nadeCD = 0;
  tick(m, input({ nade: true }));
  assert.equal(p.hold, 1);
  tick(m, input({ hook: true }));
  assert.equal(p.hold, 0, "the grapple frees the hand");
});

test("a grenade turns back on the step it meets a wall", () => {
  const m = match("deathmatch");
  m.map.boxes = [{ x: 5, z: 0, w: 2, d: 20, h: 6, kind: "roof" }];
  m.nades = [{ id: 1, x: 3.4, y: 3, z: 0, vx: 15, vy: 0, vz: 0, ttl: 1.5, radius: 0.13 }];
  tick(m, new Map());
  assert.ok(m.nades[0].x > 3.8 && m.nades[0].vx < 0, JSON.stringify(m.nades[0]));
});

test("a shot is judged by what was on the shooter's screen, within limits", () => {
  const shoot = (view) => {
    const m = match("elimination"),
      [p, q] = m.players;
    m.map = { ...m.map, boxes: [] };
    Object.assign(p, { x: 0, y: 0, z: 10 });
    Object.assign(q, { y: 0, z: -10, immune: 0 });
    for (let i = 0; i < 12; i++) {
      Object.assign(q, { x: i * 0.3 });
      tick(m, new Map());
    }
    // Aim at where the runner was four steps ago.
    const yaw = Math.atan2(7 * 0.3, 20);
    tick(m, input({ fire: true }, { aim: true, yaw, pitch: -0.025, view: view?.(m.roundTick) }));
    return q.hp;
  };
  assert.equal(shoot(), 100, "without a claimed view the present counts");
  assert.ok(shoot((now) => now - 4) < 100);
  assert.equal(
    shoot((now) => now - 40),
    100,
    "an old view is cut to the limit",
  );
  assert.equal(
    shoot((now) => now + 40),
    100,
  );
});
test("kills earn badges, helpers earn assists and a death ends the streak", () => {
  const m = match("deathmatch", 3);
  m.map = { ...m.map, boxes: [] };
  const [p, a, mate, b, , c] = m.players;
  const last = () => m.effects.filter((e) => e.kind === "out").at(-1);
  const down = (v, more = {}) => {
    m.players.forEach((o, i) => Object.assign(o, { x: 20 + i * 2, y: 0, z: 30 }));
    Object.assign(p, { x: 0, z: 8, attack: 0, bloom: 0, vx: 0, vz: 0, speed: 0 });
    Object.assign(v, { x: 0, z: -4, hp: 5, immune: 0, crouch: 0 });
    tick(m, input({ fire: true }, { aim: true, pitch: -0.04, ...more }));
    assert.equal(v.hp, 0);
    return last().badges;
  };
  a.wounds = [{ by: mate.id, kit: 0, hits: 2, heads: 0, amount: 38, far: 5 }];
  assert.deepEqual(down(a), ["first"]);
  assert.deepEqual([mate.assists, a.deaths, last().kit], [1, 1, 0]);
  assert.deepEqual(down(b, { pitch: 0.015 }), ["double", "head"]);
  c.life = 4;
  p.nemesis = c.id;
  assert.deepEqual(down(c, { pitch: 0.015 }), ["triple", "chainhead", "stopper", "revenge"]);
  assert.deepEqual([p.badges.double, p.badges.triple, p.heads, p.best], [1, 1, 2, 3]);
  p.hp = 0;
  p.respawn = DT;
  tick(m, new Map());
  assert.deepEqual([p.life, p.multi, p.best], [0, 0, 3]);
});
test("health returns after five quiet seconds, but not in one-life modes", () => {
  for (const [mode, heals] of [
    ["capture", true],
    ["deathmatch", true],
    ["elimination", false],
    ["bomb", false],
  ]) {
    const m = match(mode),
      p = m.players[0];
    p.hp = 40;
    steps(m, 140);
    assert.equal(p.hp, 40, mode);
    steps(m, 200);
    assert.equal(p.hp, heals ? 100 : 40, mode);
  }
});
test("a leaver hands the body to a bot, and only finished matches count for the career", (t) => {
  const book = createKalderaBook();
  t.after(() => book.close());
  const { arena, users, send, room, join } = setup("gun", 4, book);
  send(0, "create", { mode: "elimination" });
  for (const i of [1, 2, 3]) join(i);
  send(0, "start");
  const m = room();
  const seat = m.players.findIndex((v) => v.id === "p2");
  Object.assign(m.players[seat], { hp: 37, kills: 2 });
  send(2, "leave");
  assert.equal(m.phase, "play");
  const bot = m.players[seat];
  assert.ok(bot.bot && bot.team === 0 && bot.hp === 37 && bot.kills === 0 && !bot.connection);
  m.intro = 0;
  m.players[0].kills = 4;
  m.players[0].badges = { double: 2 };
  m.score = [2, 0];
  for (const v of m.players) if (v.team === 1) v.hp = 0;
  for (let i = 0; i < 5; i++) arena.step();
  assert.equal(m.phase, "done");
  const { matches, wins, kills, badges } = users[0].data.career;
  assert.deepEqual([matches, wins, kills, badges], [1, 1, 4, { double: 2 }]);
  assert.deepEqual([book.gunner("p1").matches, book.gunner("p1").wins], [1, 0]);
  assert.equal(book.gunner("p2").matches, 0);
  book.fought({ ...m.players[0], best: 1, badges: { double: 1 } }, false);
  assert.equal(book.gunner("p0").badges.double, 3);
});

test("each role fights differently between skills", () => {
  const hit = (kit, z, more = {}) => {
    const { m, p, ally, b } = roleMatch(kit, z);
    Object.assign(b, more);
    ally.x = 3;
    p.hp = 100;
    tick(m, input({ fire: true }));
    const seen = record(m, 8);
    return { dealt: 1000 - b.hp, stagger: b.stagger, ally, seen, p };
  };
  const near = swords.map((_, kit) => hit(kit, 1.6));
  assert.ok(near.every((v) => v.dealt > 0));
  for (const kit of [0, 2, 3]) assert.equal(hit(kit, 7).dealt, 0, "blades need contact");
  for (const kit of [1, 4]) {
    const far = hit(kit, 7);
    assert.ok(far.dealt > 0 && far.seen.some((e) => e.kind === "shot"));
  }
  assert.ok(near[2].stagger > near[0].stagger * 1.3, "the tanker topples foes faster");
  assert.ok(near[4].ally.hp > 45, "the support heals by hitting");
  // A guardian looking away takes more from the assassin, and only from the assassin.
  const back = (kit) =>
    hit(kit, 1.6, { yaw: 0, down: 9 }).dealt / hit(kit, 1.6, { yaw: Math.PI, down: 9 }).dealt;
  assert.ok(back(3) > 1.6 && back(0) === 1);
});

test("a swing turns to the best foe nearby, and a locked one always comes first", () => {
  const { m, p, b } = roleMatch(0, 0);
  const other = { ...b, id: "other", x: -1.2, z: -1.2 };
  Object.assign(b, { x: 1.7, z: 0.1 });
  m.bots.push(other);
  tick(m, input({ fire: true }));
  assert.ok(p.face < 0, "the one closer to the view");
  steps(m, 6);
  assert.ok(other.hp < 1000);
  Object.assign(p, { attack: 0, swing: 0, strike: 0, x: 0, z: 0 });
  tick(m, input({ fire: true }, { target: b.id }));
  assert.ok(p.face > 1, "the locked one");
  assert.equal(p.yaw, 0, "the camera is left alone");
  steps(m, 20);
  assert.equal(p.face, null, "it lets go after the swing");
});

test("the healer mends its friends until a skill breaks the chant", () => {
  for (const broken of [false, true]) {
    const { m, p, ally, b } = roleMatch(3, 2);
    Object.assign(ally, { x: 9, z: 9 });
    Object.assign(b, { type: 6, swing: 0, attack: 0, slow: 9 });
    const hurt = { ...b, id: "hurt", type: 0, x: 4, z: -4, hp: 500, attack: 99 };
    m.bots.push(hurt);
    tick(m, new Map());
    assert.equal(b.pose, "mend");
    if (broken) tick(m, input({ one: true }));
    steps(m, 24);
    if (broken) assert.equal(b.wind, 0);
    steps(m, 36);
    assert.equal(hurt.hp > 500, !broken);
    assert.ok(p.hp > 0);
  }
});

test("the archer aims past the front line down a lane that a sidestep escapes", () => {
  const { m, p, ally, b } = roleMatch(2, 2);
  Object.assign(ally, { x: 0, z: 8, hp: 100, immune: 0 });
  Object.assign(p, { x: 1.5, hp: 100, immune: 0 });
  Object.assign(b, { type: 5, swing: 0, attack: 0 });
  tick(m, new Map());
  assert.equal(b.pose, "shoot");
  assert.deepEqual(b.aim, { x: 0, z: 8 });
  steps(m, 32);
  assert.ok(ally.hp < 100);
  assert.equal(p.hp, 100, "beside the lane");

  // A mate out of range neither keeps it asleep nor draws it away from the one it can hit.
  Object.assign(b, { x: 0, z: 0, swing: 0, attack: 0, wind: 0, awake: false });
  Object.assign(ally, { x: 0, z: 11.5 });
  Object.assign(p, { x: 0, z: 6 });
  m.map.trail.phase = "guards";
  tick(m, new Map());
  assert.ok(b.awake && b.wind > 0);
  assert.deepEqual(b.aim, { x: 0, z: 6 });
});

test("a boss roars once at half health, shrugs off blows and calls helpers", () => {
  const { m, p, b } = roleMatch(0, 2);
  Object.assign(b, { boss: true, type: 2, radius: 1.35, hp: 499, swing: 0 });
  tick(m, new Map());
  assert.ok(b.enraged && b.immune > 1 && p.z > 3, "the hero is thrown back");
  const pack = m.bots.length;
  assert.ok(pack > 1);
  Object.assign(p, { x: 0, z: 2 });
  tick(m, input({ fire: true }));
  steps(m, 6);
  assert.equal(b.hp, 499);
  steps(m, 60);
  assert.equal(b.immune, 0);
  assert.equal(m.bots.length, pack, "only once");
});

test("standing by a fallen mate brings them back, fighting there does not, and a support is faster", () => {
  const lift = (kit, act) => {
    const { m, p, ally, b } = roleMatch(kit, 9);
    Object.assign(b, { x: 0, z: -8, attack: 999, slow: 999 });
    Object.assign(ally, { hp: 0, x: 1, z: 9 });
    let n = 0;
    while (ally.hp <= 0 && n < 200) {
      if (act && p.attack <= 0) tick(m, input({ fire: true }));
      else tick(m, new Map());
      n++;
    }
    return { n, ally };
  };
  const slow = lift(0);
  assert.equal(slow.ally.hp, rescue.hp);
  assert.ok(slow.ally.immune > 0 && Math.abs(slow.n - rescue.time / DT) < 3);
  assert.ok(lift(4).n < slow.n * 0.6);
  assert.equal(lift(0, true).ally.hp, 0);
});

test("a boss opens for direct fights once the one before it fell, and every fight is kept", () => {
  const book = createKalderaBook();
  const { room, send, join, users, arena } = setup("sword", 2, book);
  const fell = (id, level, stage) => book.clear({ id, name: id }, level, stage, 900);
  const lobby = () => (users[0].data.room ? send(0, "leave") : undefined);
  const open = (level, from) => {
    lobby();
    send(0, "create", { mode: "hunt", access: "public", level, from });
    return room().from;
  };
  assert.equal(open(1, 4), 0, "locked without a record");
  fell("p0", 1, 3);
  assert.equal(open(1, 4), 4);
  assert.equal(open(0, 4), 4, "a harder clear counts for easier levels");
  assert.equal(open(2, 4), 0, "but not for harder ones");
  assert.equal(open(1, 5), 0, "Tk. 6 needs Tk. 5");
  for (const bad of [3, 9, "4", null]) assert.equal(open(1, bad), 0);

  open(1, 4);
  join(1);
  const left = room();
  send(0, "leave");
  assert.deepEqual([left.host, left.from], ["p1", 0], "a new host starts from their own record");
  send(1, "leave");
  open(1, 4);
  join(1);
  send(1, "from", { stage: 0 });
  assert.equal(room().from, 4, "only the host picks");
  send(0, "level", { level: 2 });
  assert.equal(room().from, 0, "a harder level closes it again");
  send(0, "level", { level: 1 });
  send(0, "from", { stage: 4 });
  send(0, "start");
  const m = room();
  assert.deepEqual([m.stage, m.map.trail.phase, m.bots[0].name], [4, "fight", "Resi Embun"]);

  const win = () => {
    const b = m.bots[0];
    Object.assign(b, { rise: 0, hp: 1, enraged: true, attack: 99, x: 0, z: 0 });
    Object.assign(m.players[0], { x: 0, z: 2, yaw: 0 });
    m.bots = [b];
    send(0, "input", {
      room: m.id,
      round: m.round,
      game: m.game,
      seq: ++seq,
      yaw: 0,
      press: { fire: true },
    });
    for (let i = 0; i < 10 && m.phase === "play"; i++) arena.step();
  };
  let seq = 0;
  // A defeat is kept with what the boss had left.
  m.bots[0].hp = m.bots[0].max / 4;
  for (const p of m.players) p.hp = 0;
  arena.step();
  assert.equal(m.phase, "done");
  assert.deepEqual(
    book.fights("p0").map((f) => [f.level, f.stage, f.hp]),
    [[1, 4, 25]],
  );
  send(0, "retry");
  win();
  assert.equal(m.winner, 0);
  assert.deepEqual(
    book.fights("p0").map((f) => f.hp),
    [0, 25],
  );
  assert.ok(book.records("p0").some((v) => v.stage === 4));
  assert.equal(book.records("p1").length, 0, "a guest who never opened it earns no medal");
  assert.deepEqual(
    m.players.map((p) => p.blade),
    [5, 0],
    "only a new sword is announced",
  );
  assert.equal(book.fights("p1").length, 2);
  send(0, "sync");
  assert.equal(users[0].data.fights.length, 2);
  assert.deepEqual(
    users[0].data.fights.map((f) => f.attempt),
    [2, 1],
  );
  send(0, "challenge");
  assert.equal(m.stage, 5);
  assert.equal(m.players[0].blade, 0);

  for (let i = 0; i < 30; i++) book.log({ id: "p9", kit: 0 }, 1, 4, i, 0);
  assert.equal(book.fights("p9").length, 20);
  assert.equal(book.fights("p9")[0].ticks, 29);
  assert.equal(book.fights("p9")[0].attempt, 30);
  book.log({ id: "p9", kit: 1 }, 2, 4, 10, 9);
  book.log({ id: "p9", kit: 2 }, 1, 5, 20, 6);
  assert.deepEqual(
    book
      .fights("p9")
      .slice(0, 3)
      .map((f) => f.attempt),
    [1, 1, 30],
  );
  book.close();
});
test("a gun lobby keeps its team size, gives a bot's seat to a person and invites across World", () => {
  const sent = [];
  const far = { far: true };
  const arena = createArena(
    (ws, msg) =>
      msg.event === "arena_invite" ? sent.push([ws, msg.payload]) : (ws.data = msg.payload),
    undefined,
    (channel, id) => (channel === "local" && id === "friend" ? far : undefined),
  );
  arena.close();
  const users = [0, 1, 2, 3, 4].map((i) => {
    const ws = {
      session: { channel: "local", player: "p" + i, name: "User" + i, connection: "c" + i },
    };
    arena.auth(ws, { venue: "gun", visitId: "v" + i });
    return ws;
  });
  const send = (i, action, args) => arena.command(users[i], { action, ...args });
  const teams = () => users[0].arena.room.match.players.map((p) => p.id + p.team).join(" ");
  for (const seats of [0, 6, 2.5, "3", undefined]) {
    send(0, "create", { mode: "capture", seats });
    assert.equal(users[0].arena.room.match.seats, 5);
    send(0, "leave");
  }
  send(0, "create", { mode: "capture", seats: 2 });
  const id = users[0].arena.room.match.id;
  for (let i = 0; i < 4; i++) send(0, "bot", { team: 1 });
  send(0, "bot", { team: 0 });
  assert.equal(teams(), "p00 bot-11 bot-21 bot-30");
  const listed = users[1].data.rooms[0];
  assert.deepEqual([listed.count, listed.seats], [1, 2], "bots leave their seats open");
  for (const i of [1, 2, 3, 4]) send(i, "join", { id });
  assert.equal(teams(), "p00 p10 p21 p31 p4-1", "people take the bots' seats, then watch");
  send(0, "assign", { id: "p4", team: 1 });
  assert.equal(users[4].arena.player.team, -1, "a full team stays full");
  send(4, "leave");
  send(1, "invite", { id: "friend" });
  assert.equal(sent.length, 0, "only the host invites");
  for (const guest of ["friend", "friend", "nobody", "p4", 7]) send(0, "invite", { id: guest });
  assert.deepEqual(sent, [[far, { name: "User0" }]], "one notice per room");
  assert.deepEqual(users[0].data.invited, ["friend", "p4"]);
  assert.equal(users[4].data.rooms[0].invited, true);
});
test("spectators and bots never lock people out of a small gun lobby", () => {
  const { send, room, users } = setup("gun", 6);
  send(0, "create", { mode: "capture", seats: 1 });
  const teams = () =>
    room()
      .players.map((p) => p.id + p.team)
      .join(" ");
  for (const i of [1, 2, 3]) {
    send(i, "join", { id: room().id });
    if (i < 3) send(i, "assign", { id: "p" + i, team: -1 });
  }
  assert.equal(teams(), "p00 p1-1 p2-1 p31");
  send(3, "assign", { id: "p3", team: -1 });
  assert.equal(users[3].arena.player.team, 1, "only two may watch");
  assert.equal(users[4].data.rooms.length, 0, "every seat is taken by a person");
  send(3, "leave");
  send(0, "bot", { team: 1 });
  assert.equal(users[4].data.rooms.length, 1);
  send(4, "join", { id: room().id });
  assert.equal(teams(), "p00 p1-1 p2-1 p41");
});

test("numbers pick the primary, the pistol, the knife, a grenade and a smoke", () => {
  const m = match("deathmatch"),
    [p] = m.players;
  m.map.boxes = [];
  const press = (key) => {
    Object.assign(p, { nadeCD: 0, smokeCD: 0 });
    tick(m, input({ [key]: true }));
    return [p.slot, p.hold];
  };
  assert.deepEqual(press("one"), [0, 0]);
  assert.deepEqual(press("two"), [1, 0]);
  assert.deepEqual(press("two"), [1, 0], "stays");
  assert.deepEqual(press("knife"), [1, 3]);
  assert.deepEqual(press("knife"), [1, 3], "stays out");
  steps(m, 9);
  tick(m, input({ fire: true }));
  assert.ok(p.throw > 0);
  assert.deepEqual(press("one"), [0, 0], "straight from the knife to the primary");
  assert.deepEqual(press("nade"), [0, 1]);
  assert.deepEqual(press("smoke"), [0, 2]);
  assert.deepEqual(press("knife"), [0, 3]);
  assert.deepEqual(press("two"), [1, 0]);
});

test("a knife cuts one foe in front, kills from behind, and leaves mates alone", () => {
  const m = match("deathmatch", 2),
    [p, foe, mate, other] = m.players;
  m.map.boxes = [];
  const cut = (yaw, z, x = 0) => {
    for (const v of m.players) Object.assign(v, { hp: 100, immune: 0, wounds: [] });
    Object.assign(p, { x: 0, y: 0, z: 0, yaw: 0, hold: 0, throw: 0 });
    Object.assign(foe, { x, y: 0, z, yaw });
    Object.assign(mate, { x: 0.3, y: 0, z: -1 });
    Object.assign(other, { x: 20, y: 0, z: 20 });
    tick(m, input({ knife: true }));
    steps(m, 9);
    const { fired } = p;
    tick(m, input({ fire: true }));
    steps(m, 8);
    assert.equal(p.fired, fired, "no shot");
    assert.equal(p.hold, 3, "it stays out");
    assert.equal(mate.hp, 100);
    return foe.hp;
  };
  assert.equal(cut(Math.PI, -1.6), 45, "face to face");
  assert.equal(foe.wounds[0].kit, 7);
  assert.equal(cut(Math.PI, -3), 100, "too far");
  assert.equal(cut(Math.PI, 1.6), 100, "behind the attacker");
  const kills = p.kills;
  assert.equal(cut(0, -1.6), 0, "in the back");
  assert.equal(p.kills, kills + 1);
});

test("a hard bot runs from a grenade and never lobs one next to a mate", () => {
  const m = match("deathmatch", 2),
    [p, foe, mate] = m.players;
  m.map.boxes = [];
  m.level = 2;
  Object.assign(p, { x: 0, y: 0, z: 0, nadeCD: 0 });
  Object.assign(foe, { x: 0, y: 0, z: -12, hp: 100 });
  Object.assign(m.players[3], { hp: 0 });
  const lobs = (x) => {
    Object.assign(mate, { x, y: 0, z: -12 });
    const b = newBrain(0);
    let n = 0;
    for (let i = 0; i < 600; i++) if (think(m, p, b).press.nade) n++;
    return n;
  };
  assert.equal(lobs(3), 0);
  assert.ok(lobs(30) > 0);
  m.nades = [{ id: 1, by: "", x: 0, y: 0, z: -2, ttl: 1 }];
  const b = newBrain(0);
  let i;
  for (let n = 0; n < 12; n++) i = think(m, p, b);
  assert.ok(i.run && i.z < -0.9, "straight away from it");
  // It turns to whoever hit it, but only for a moment, in every mode.
  m.mode = "elimination";
  Object.assign(p, { calm: 0, wounds: [{ by: foe.id }] });
  steps(m, 40);
  assert.ok(p.calm > 1);
});
