import { test } from "node:test";
import assert from "node:assert/strict";
import { createArena } from "./arena.mjs";
import { newBrain, think } from "./bots.mjs";
import { fighter, start, tick } from "./combat.mjs";
import { nextStep } from "./routes.mjs";
import {
  DT,
  distance,
  eyeHeight,
  fields,
  ground,
  gunMaps,
  leanOf,
  loud,
  spreadOf,
  weapons,
} from "./arena-world.mjs";

function match(field, mode = "deathmatch", size = 1) {
  const m = {
    mode,
    field,
    gun: true,
    level: 2,
    players: Array.from({ length: size * 2 }, (_, i) =>
      fighter("p" + i, "P" + i, i % 2, (i >> 1) % 4),
    ),
  };
  start(m);
  m.intro = 0;
  return m;
}
function drive(m, seconds, more) {
  for (let i = 0; i < Math.round(seconds / DT); i++)
    tick(
      m,
      new Map([["p0", { press: {}, ticks: 1, x: 0, z: 0, yaw: 0, pitch: 0, seq: i, ...more }]]),
    );
}

test("every map on foot treats both teams alike and keeps its zones and spawns open", () => {
  assert.deepEqual(
    gunMaps.filter((v) => !v.air).map((v) => v.id),
    Object.keys(fields),
  );
  for (const [id, map] of Object.entries(fields)) {
    for (const b of map.boxes) {
      assert.ok(Math.abs(b.x) + b.w / 2 <= map.wall && Math.abs(b.z) + b.d / 2 <= map.depth, id);
      assert.ok(
        map.boxes.some(
          (v) => v.x === -b.x && v.z === -b.z && v.w === b.w && v.d === b.d && v.h === b.h,
        ),
        id + ": " + b.kind + " has no twin",
      );
    }
    for (const z of map.points)
      for (let a = 0; a < 6.3; a += 0.2)
        assert.ok(ground({ x: z.x + Math.cos(a) * 3, z: Math.sin(a) * 3 }, map) < 0.5, id + z.id);
    const m = match(id, "deathmatch", 5);
    for (const p of m.players) assert.equal(ground(p, map), 0, id + " spawn");
  }
});

test("a walk leads from the spawn to every zone and up every deck", () => {
  for (const [id, map] of Object.entries(fields)) {
    const decks = map.boxes.filter((b) => ["deck", "ledge"].includes(b.kind) && b.h > 2);
    for (const goal of [...map.points, ...decks]) {
      const m = match(id);
      const p = m.players[0];
      const high = ground(goal, map);
      let t = 0;
      while ((distance(p, goal) > 0.9 || Math.abs(p.y - high) > 0.1) && t++ < 30 * 40) {
        const to = nextStep(map, p, goal);
        assert.ok(to, id + " has no way");
        const yaw = Math.atan2(to.x - p.x, p.z - to.z);
        tick(m, new Map([["p0", { press: {}, ticks: 1, x: 0, z: 1, yaw, pitch: 0, seq: t }]]));
      }
      assert.ok(t < 30 * 40, id + " never reached " + goal.x + "," + goal.z);
    }
  }
});

test("bots finish a match on every map and mode without getting stuck", () => {
  for (const id of Object.keys(fields))
    for (const mode of ["elimination", "bomb"]) {
      const m = match(id, mode, 3);
      const inputs = new Map(),
        brains = new Map();
      let stuck = 0,
        walked = 0;
      m.phase = "play";
      for (let t = 0; m.phase === "play" && m.round < 3 && t < 30 * 240; t++) {
        const { round } = m;
        if (m.intro <= 0 && m.breakTime <= 0)
          for (const p of m.players) {
            if (p.hp <= 0) continue;
            if (!brains.has(p.id)) brains.set(p.id, newBrain(p.yaw));
            const i = think(m, p, brains.get(p.id));
            inputs.set(p.id, i);
            if ((i.x || i.z) && !i.fire) {
              walked++;
              if (p.speed < 0.8) stuck++;
            }
          }
        tick(m, inputs);
        if (m.round !== round) {
          inputs.clear();
          brains.clear();
        }
      }
      assert.ok(m.round >= 3 || m.phase === "done", id + " " + mode + " never ended");
      assert.ok(stuck / walked < 0.05, id + " " + mode + " stuck " + stuck / walked);
    }
});

test("jet, grapple and wall jump stay on Cawang", () => {
  for (const [field, high] of [
    ["cawang", true],
    ["downtown", false],
  ]) {
    const m = match(field);
    const p = m.players[0];
    Object.assign(p, { x: 0, y: 0, z: 0 });
    drive(m, DT, { press: { jump: true }, jump: true });
    let top = 0;
    for (let i = 0; i < 30; i++) {
      drive(m, DT, { jump: true, press: i === 5 ? { hook: true } : {}, pitch: 0 });
      top = Math.max(top, p.y);
    }
    assert.equal(top > 2, high, field);
    assert.equal(p.hookCD > 0, high, field);
  }
});

test("stairs carry a runner up and down without leaving the ground", () => {
  const m = match("downtown");
  const p = m.players[0];
  const deck = m.map.boxes.find((b) => b.kind === "deck");
  Object.assign(p, { x: deck.x, y: 0, z: 22 });
  let airborne = 0;
  for (const yaw of [0, Math.PI]) {
    for (let i = 0; i < 34; i++) {
      drive(m, DT, { z: 1, yaw, run: true });
      if (p.vy) airborne++;
    }
    assert.equal(p.y, yaw ? 0 : deck.h);
  }
  assert.equal(airborne, 0);
});

test("standing or crouching shoots straighter than running, and jumping is worst", () => {
  const { map } = match("downtown");
  const rest = { bloom: 0.5, slide: 0, speed: 0, vy: 0, crouch: 0 };
  for (const w of weapons.filter((v) => !v.pellets))
    for (const aim of [true, false]) {
      const cone = (more) => spreadOf(w, { ...rest, ...more }, aim, map);
      assert.ok(cone({ crouch: 1 }) < cone({}));
      assert.ok(cone({}) < cone({ speed: 6 }) && cone({ speed: 6 }) < cone({ speed: 10.4 }));
      assert.ok(cone({ speed: 10.4 }) < cone({ speed: 10.4, vy: 3 }));
    }
});

test("a held crouch lowers the view, slows the walk and silences the boots", () => {
  const speed = {};
  for (const [name, more] of Object.entries({
    run: { run: true },
    walk: {},
    crouch: { crouch: true, run: true },
  })) {
    const m = match("downtown");
    const p = m.players[0];
    Object.assign(p, { x: -18, y: 0, z: 0 });
    drive(m, 1, { z: 1, ...more });
    speed[name] = p.speed;
    assert.equal(loud(p), name === "run");
    assert.equal(eyeHeight(p) < 0.8, name === "crouch");
  }
  assert.ok(speed.run > speed.walk && speed.walk > speed.crouch);
});

test("a lean sees and shoots past a corner while the body stays covered", () => {
  const m = match("downtown");
  const [p, enemy] = m.players;
  m.map = {
    ...m.map,
    boxes: [{ x: -1, z: 0, w: 2, d: 1, h: 5, kind: "office" }],
  };
  Object.assign(p, { x: -0.3, y: 0, z: 2 });
  Object.assign(enemy, { x: -0.1, y: 0, z: -8, yaw: Math.PI, immune: 0 });
  // Straight ahead there is only the wall.
  drive(m, DT, { aim: true, press: { fire: true } });
  assert.equal(enemy.hp, 100);
  drive(m, 0.6, { aim: true, lean: 1 });
  assert.ok(leanOf(p, m.map) > 0.45);
  drive(m, DT, { aim: true, lean: 1, press: { fire: true } });
  assert.ok(enemy.hp < 100);
  // A wall right beside the head stops the lean.
  m.map = { ...m.map, boxes: [{ x: 1, z: 2, w: 1.6, d: 4, h: 5, kind: "office" }] };
  Object.assign(p, { x: -0.2, lean: 1 });
  assert.ok(leanOf(p, m.map) < 0.35);
  drive(m, 0.6, { run: true, z: 1 });
  assert.ok(Math.abs(p.lean) < 0.01);
});

test("only the host picks a known map, and the snapshot names it instead of sending it", () => {
  const arena = createArena((ws, msg) => (ws.data = structuredClone(msg.payload)));
  arena.close();
  const users = [0, 1].map((i) => {
    const ws = {
      session: { channel: "local", player: "p" + i, name: "User" + i, connection: "c" + i },
    };
    arena.auth(ws, { venue: "gun", visitId: "v" + i });
    return ws;
  });
  const send = (i, action, args) => arena.command(users[i], { action, ...args });
  const room = () => users[0].arena.room.match;
  send(0, "create", { mode: "capture", field: "constructor" });
  assert.equal(room().field, "cawang");
  assert.equal(users[1].data.rooms[0].field, "cawang");
  send(1, "join", { id: room().id });
  send(1, "ready");
  send(1, "field", { field: "redrock" });
  send(0, "field", { field: "nowhere" });
  assert.equal(room().field, "cawang");
  send(0, "field", { field: "nusantara" });
  send(0, "start");
  assert.equal(room().map, fields.nusantara);
  assert.equal(users[1].data.room.field, "nusantara");
  assert.equal(users[1].data.room.map, undefined);
  send(0, "field", { field: "redrock" });
  assert.equal(room().field, "nusantara");
});

test("a bot shoots back at someone peeking around cover", () => {
  const m = match("downtown");
  const [p, bot] = m.players;
  Object.assign(p, { x: -19.9, y: 0, z: 21.4, yaw: 0, lean: 1, grace: 0 });
  Object.assign(bot, { x: -20, y: 0, z: 4.5, yaw: Math.PI, bot: true });
  const see = (lean) => {
    p.lean = lean;
    const b = newBrain(Math.PI);
    let shots = 0;
    for (let i = 0; i < 90; i++) if (think(m, bot, b).fire) shots++;
    return shots;
  };
  assert.equal(see(0), 0);
  assert.ok(see(1) > 0);
});
