import assert from "node:assert/strict";
import test from "node:test";
import { Group, Quaternion, Vector3 } from "three";
import { DT, toss, weapons } from "../relay/arena-world.mjs";
import { fighter, start, tick } from "../relay/combat.mjs";
import {
  freeHand,
  handSwing,
  overhand,
  newTrigger,
  pullTrigger,
  swapTrigger,
} from "../src/game/arena/gun-motion.ts";
import { aimFriction } from "../src/game/arena/aim-assist.ts";
import { createPrediction } from "../src/game/arena/prediction.ts";

const FRAME = 1 / 60;
test("late knife and throw snapshots never skip the hand wind-up or rewind it", () => {
  for (const fps of [30, 60, 120]) {
    let elapsed = 0;
    for (let i = 0; i < fps / 2; i++) {
      const packet = toss.swing - (Math.floor((i * 15) / fps) + 1) / 15;
      const next = handSwing(elapsed, Math.max(0.01, packet), 1 / fps);
      assert.ok(next >= elapsed && next - elapsed < 1.46 / fps);
      elapsed = next;
    }
    assert.equal(elapsed, toss.swing);
    assert.equal(handSwing(elapsed, 0, 1 / fps), 0);
  }
});

test("rolling a knife keeps the glove and cuff on the same wrist and the sleeve aimed at the elbow", () => {
  const hand = new Group(),
    glove = new Group(),
    sleeve = new Group();
  hand.add(glove, sleeve);
  glove.position.set(0.036, -0.057, 0.112);
  const elbow = new Vector3(0.49, -0.37, -0.12);
  for (const roll of [0.48, 0.79, 1.95]) {
    const wrist = new Vector3(0.315, -0.198, -0.46);
    freeHand(hand, glove, sleeve, wrist, elbow, roll, -0.17);
    for (const part of [glove, sleeve])
      assert.ok(part.getWorldPosition(new Vector3()).distanceTo(wrist) < 1e-6);
    const arm = new Vector3(0, 0, 1).applyQuaternion(sleeve.getWorldQuaternion(new Quaternion()));
    assert.ok(arm.angleTo(elbow.clone().sub(wrist)) < 1e-6);
    assert.ok(arm.angleTo(new Vector3(0, 0, 1).applyQuaternion(hand.quaternion)) < 0.18);
  }
});

test("a tap and a full throw both crest before release and follow through afterwards", () => {
  const release = 1 - toss.release / toss.swing;
  for (const charge of [0, 1]) {
    assert.equal(overhand(0, charge).wind, charge);
    const top = overhand(release * 0.55, charge);
    assert.ok(!top.open && top.crest > 0.85 && top.reach < 0.15);
    const cast = overhand(release, charge);
    assert.ok(cast.open && cast.reach === 1 && cast.down === 0);
    assert.equal(overhand(1, charge).down, 1);
  }
});

/** Plays a script against the real relay rules over a delayed, uneven connection. */
function play(script, { rtt, jitter, kit = 0, seconds = 3 }) {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const m = {
    mode: "deathmatch",
    gun: true,
    players: [fighter("a", "A", 0, kit), fighter("b", "B", 1, 0)],
  };
  start(m);
  m.intro = 0;
  m.map.boxes = [];
  const p = m.players[0];
  Object.assign(p, { x: 0, y: 0, z: 5, yaw: 0, pitch: 0 });
  const inputs = new Map(),
    sent = new Map(),
    up = [],
    down = [],
    path = [],
    shots = [],
    starts = [],
    prediction = createPrediction(),
    trigger = newTrigger();
  let seen = structuredClone(p),
    body = structuredClone(p),
    seq = 0,
    pressed = -1,
    last = -1,
    clock = 0,
    ticks = 0,
    error = 0,
    before = {},
    lastUp = 0,
    lastDown = 0;
  for (let t = 0; t < seconds; t += FRAME) {
    const drive = { x: 0, z: 0, run: false, jump: false, aim: false, ...script(t) };
    const press = drive.press && !before.press ? drive.press : {};
    before = drive;
    const tapped = Object.keys(press).length > 0;
    if (tapped || t - last >= 0.05 - 1e-6) {
      last = t;
      sent.set(++seq, t * 1000);
      if (tapped) pressed = seq;
      lastUp = Math.max(lastUp, t + rtt / 2 + random() * jitter);
      up.push({ at: lastUp, seq, drive, press });
    }
    for (; clock <= t; clock += DT) {
      while (up[0]?.at <= clock) {
        const u = up.shift();
        const kept = inputs.get("a")?.press ?? {};
        inputs.set("a", {
          yaw: 0,
          pitch: 0,
          ...u.drive,
          seq: u.seq,
          ticks: 8,
          press: { ...kept, ...u.press },
        });
      }
      tick(m, inputs);
      if (++ticks % 2) continue;
      lastDown = Math.max(lastDown, clock + rtt / 2 + random() * jitter);
      down.push({ at: lastDown, p: structuredClone(p) });
    }
    while (down[0]?.at <= t) {
      seen = down.shift().p;
      const next = structuredClone(seen);
      prediction.replay(next, m.map, sent.get(seen.ack));
      error += body.z - next.z;
      body = next;
    }
    const cooldown = body.moveCD;
    prediction.advance(
      body,
      { ...drive, press, yaw: 0, at: t * 1000, dt: FRAME, seq: pressed },
      m.map,
    );
    if (body.moveCD > cooldown) starts.push(t);
    error *= Math.exp(-FRAME * 12);
    path.push(body.z + error);
    if (press.swap) swapTrigger(trigger, t * 1000, seen.slot);
    if (pullTrigger(trigger, t * 1000, seen, seen.reload <= 0 && (!!drive.fire || !!press.fire)))
      shots.push(t);
  }
  return { path, shots, starts, p, trigger };
}
const links = [
  { rtt: 0.03, jitter: 0.005 },
  { rtt: 0.08, jitter: 0.02 },
  { rtt: 0.15, jitter: 0.04 },
];

test("running into a slide or dash never pulls the player back, and starts it once", () => {
  for (const link of links)
    for (const move of ["slide", "dash"]) {
      const { path, starts } = play(
        (t) => ({
          z: t > 0.4 ? 1 : 0,
          run: true,
          ...(t > 1.2 && t < 1.3 && { press: { [move]: true } }),
        }),
        link,
      );
      const back = path.filter((z, i) => i && z > path[i - 1] + 0.005).length;
      assert.equal(back, 0, move + " at " + link.rtt);
      assert.equal(starts.length, 1, move + " at " + link.rtt);
    }
});

test("stopping and turning round follow the stick through a slow connection", () => {
  const limits = [0, 3, 10];
  links.forEach((link, k) => {
    const script = (t) =>
      t < 0.4
        ? {}
        : t < 1
          ? { z: 1, run: true }
          : t < 1.4
            ? {}
            : t < 2
              ? { z: 1 }
              : t < 2.6
                ? { z: -1 }
                : {};
    const { path } = play(script, link);
    let wrong = 0;
    path.forEach((z, i) => {
      const t = i * FRAME,
        step = i ? z - path[i - 1] : 0;
      // Leave the braking itself out, then no frame may move against the stick.
      if ((t > 0.45 && t < 1) || (t > 1.45 && t < 2)) wrong += step > 0.005;
      if (t > 2.15 && t < 2.6) wrong += step < -0.005;
    });
    assert.ok(wrong <= limits[k], wrong + " frames at " + link.rtt);
  });
});

test("held fire keeps the relay's rhythm and never shows a bullet that was not fired", () => {
  for (const link of links)
    for (const kit of [0, 1]) {
      const { shots, p } = play((t) => ({ fire: t > 0.5 }), { ...link, kit, seconds: 3 });
      const real = Math.ceil(weapons[kit].delay / DT - 1e-6) * DT;
      const gaps = shots.slice(1).map((t, i) => t - shots[i]);
      for (const gap of gaps)
        assert.ok(Math.abs(gap - real) < 0.018, gap + " for " + real + " at " + link.rtt);
      // What is still on the way back from the relay may be ahead, nothing more.
      const flight = Math.ceil((link.rtt / 2 + link.jitter + DT * 2) / real) + 1;
      assert.ok(Math.abs(shots.length - p.fired) <= flight, shots.length + " / " + p.fired);
    }
});

test("an emptied magazine shows exactly its bullets, and a swap adds none", () => {
  for (const link of links) {
    const empty = play((t) => ({ fire: t > 0.2 && t < 4.5 }), { ...link, kit: 1, seconds: 4.6 });
    assert.equal(empty.shots.length, 36, "at " + link.rtt);
    const swap = play(
      (t) => ({
        fire: t < 1 || (t > 1.6 && t < 1.65),
        ...(t > 1.1 && t < 1.2 && { press: { swap: true } }),
      }),
      { ...link, kit: 0, seconds: 3 },
    );
    assert.equal(swap.shots.length, swap.p.fired, "swap at " + link.rtt);
  }
});

test("two quick swaps return to the first gun without holding its fire", () => {
  const trigger = newTrigger();
  const gun = { slot: 0, kit: 0, fired: 0, ammo: [30, 12] };
  swapTrigger(trigger, 1000, 0);
  swapTrigger(trigger, 1050, 0);
  assert.equal(pullTrigger(trigger, 1100, gun, true), false);
  assert.equal(pullTrigger(trigger, 1255, gun, true), true);
});

test("a player who stops sending input does not pile up frames to replay", () => {
  const map = { wall: 40, depth: 40, boxes: [], points: [] };
  const m = { mode: "deathmatch", gun: true, players: [fighter("a", "A", 0, 0)] };
  start(m);
  const p = { ...m.players[0], ack: 1, held: 8, y: 0 };
  const prediction = createPrediction();
  let reads = 0;
  const idle = {
    get x() {
      reads++;
      return 0;
    },
    z: 0,
    run: false,
    jump: false,
    aim: false,
    yaw: 0,
    press: {},
    dt: FRAME,
    seq: -1,
  };
  for (let f = 0; f < 600; f++)
    prediction.advance(
      { ...p },
      Object.defineProperty(Object.create(idle), "at", { value: f * FRAME * 1000 }),
      map,
    );
  reads = 0;
  prediction.replay({ ...p }, map, 0);
  assert.equal(reads, 0);
});

test("a finger slows down on a visible opponent only", () => {
  const m = {
    mode: "deathmatch",
    gun: true,
    players: [0, 1].map((i) => fighter("p" + i, "P", i, 0)),
  };
  start(m);
  m.map = { ...m.map, boxes: [] };
  Object.assign(m.players[0], { x: 0, y: 0, z: 10 });
  Object.assign(m.players[1], { x: 0, y: 0, z: -10 });
  assert.ok(aimFriction(m, "p0", 0, -0.02) < 0.5);
  assert.equal(aimFriction(m, "p0", 0.4, 0), 1);
  m.map.boxes = [{ x: 0, z: 0, w: 4, d: 1, h: 4 }];
  assert.equal(aimFriction(m, "p0", 0, -0.02), 1, "not through a wall");
  m.map.boxes = [];
  m.players[1].team = 0;
  assert.equal(aimFriction(m, "p0", 0, -0.02), 1, "not on a mate");
});
