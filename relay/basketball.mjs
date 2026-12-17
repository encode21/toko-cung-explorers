// Hall Basket GBK: six athletes share the north half-court. Coordinates match
// the painted arc and the rim in BasketballArena. All decisions run at 30 Hz.
const hz = 30;
const hoop = { x: 0, z: -12.425 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const beyondArc = (p) => Math.abs(p.x) > 6.6 || dist(p, hoop) > 6.75;
const teamOf = (m, team) => m.players.filter((p) => p.team === team);
const nearest = (players, to) => players.reduce((a, b) => (dist(a, to) < dist(b, to) ? a : b));
const roll = (tick) => {
  const n = Math.sin(tick * 91.733 + 0.537) * 8357.16;
  return n - Math.floor(n);
};
export const basketActions = new Set([
  "shoot",
  "pass",
  "cross",
  "drive",
  "call",
  "screen",
  "steal",
  "guard",
  "block",
  "chase",
  "board",
  "box",
]);

function announce(m, event) {
  m.basket.event = event;
  m.basket.until = m.tick + 33;
}
function pose(p, stroke, ticks) {
  p.stroke = stroke;
  p.swing = ticks;
}
function dribble(m, p) {
  // Cross the ball low in front of the body before the opposite hand catches it.
  const transfer = p.stroke === "cross" ? 1 - p.dash / 4 : 1;
  const side = p.hand * transfer;
  const forward = p.dash ? 0.46 : 0.29;
  const t = (m.tick % 16) / 16;
  m.ball.x = p.x + side * Math.cos(p.yaw) * 0.36 + Math.sin(p.yaw) * forward;
  m.ball.z = p.z - side * Math.sin(p.yaw) * 0.36 + Math.cos(p.yaw) * forward;
  m.ball.y = 0.205 + 3.12 * t * (1 - t) * Math.abs(transfer);
}
function give(m, p) {
  const b = m.basket;
  if (p.team !== m.serve) {
    m.serve = p.team;
    b.clock = 24 * hz;
    b.clear = !beyondArc(p);
    for (const q of m.players) q.call = 0;
    b.passes = 0;
  }
  p.call = 0;
  m.carrier = m.players.indexOf(p);
  m.ready = m.tick;
  b.state = "live";
  b.flight = null;
  dribble(m, p);
}

function checkBall(m, attack) {
  m.serve = attack;
  m.pause = 0;
  m.basket = {
    state: "live",
    clear: false,
    clock: 24 * hz,
    passes: 0,
    flight: null,
    event: null,
    until: 0,
  };
  for (const p of m.players) {
    const offence = p.team === attack;
    const wing = [0, -1, 1][p.slot];
    Object.assign(p, {
      x: wing ? wing * (offence ? 4.95 : 3.7) : offence ? -0.45 : 0.45,
      z: (wing ? -7.15 : -4.35) - (offence ? 0 : 2.15),
      yaw: offence ? Math.PI : 0,
      cool: 0,
      hand: p.slot % 2 ? 1 : -1,
      dash: 0,
      press: 0,
      swing: 0,
      stroke: null,
      call: 0,
    });
  }
  give(m, m.players[attack * 3]);
}

export function startBasketball(m) {
  m.seconds = 180;
  checkBall(m, 0);
}

function whistle(m, event) {
  announce(m, event);
  m.basket.state = "reset";
  m.carrier = null;
  m.pause = 35;
}

function face(p, target) {
  p.yaw = Math.atan2(target.x - p.x, target.z - p.z);
}

function move(p, x, z, speed) {
  const length = Math.hypot(x, z);
  if (length < 0.08) return;
  const step = speed / (hz * Math.max(1, length));
  p.x += x * step;
  p.z += z * step;
  p.yaw = Math.atan2(x, z);
}

function separate(players) {
  for (const [i, a] of players.entries()) {
    for (let j = 0; j < i; j++) {
      const p = players[j];
      const d = dist(p, a);
      const screen = (q) => q.stroke === "screen" || q.stroke === "box";
      const gap = (screen(p) || screen(a) ? 1.03 : 0.71) - d;
      if (gap <= 0) continue;
      const x = d ? (a.x - p.x) / d : 1,
        z = d ? (a.z - p.z) / d : 0;
      const weight = screen(p) ? 1 : screen(a) ? 0 : 0.5;
      a.x += x * gap * weight;
      a.z += z * gap * weight;
      p.x -= x * gap * (1 - weight);
      p.z -= z * gap * (1 - weight);
    }
  }
  for (const p of players) {
    p.x = clamp(p.x, -7.08, 7.08);
    p.z = clamp(p.z, -13.48, -0.65);
  }
}

// Pass into the stick direction. Without a direction, favour a teammate
// asking for the ball or one who has lost their defender.
function passTarget(m, p, input) {
  const mates = m.players.filter((q) => q !== p && q.team === p.team);
  const defenders = teamOf(m, 1 - p.team);
  function value(q) {
    const dot = ((q.x - p.x) * input.x + (q.z - p.z) * input.z) / Math.max(0.1, dist(q, p));
    const space = Math.min(4, dist(q, nearest(defenders, q)));
    return dot * 5 + space + (q.call ? 4 : 0) - (m.basket.clear && !beyondArc(q) ? 3 : 0);
  }
  return value(mates[0]) >= value(mates[1]) ? mates[0] : mates[1];
}

function pass(m, p, input) {
  const q = passTarget(m, p, input);
  face(p, q);
  pose(p, "pass", 11);
  const frames = Math.max(6, Math.ceil((dist(p, q) * hz) / 17));
  m.basket.flight = { age: 0, frames, x: p.x, z: p.z, to: m.players.indexOf(q) };
  m.basket.state = "pass";
  m.basket.passes++;
  m.carrier = null;
  q.call = 0;
}

function advancePass(m) {
  const f = m.basket.flight;
  const q = m.players[f.to];
  const t = ++f.age / f.frames;
  Object.assign(m.ball, {
    x: f.x + (q.x - f.x) * t,
    z: f.z + (q.z - f.z) * t,
    y: 1.08 + 1.6 * t * (1 - t),
  });
  const defender = nearest(teamOf(m, 1 - m.serve), m.ball);
  if (t > 0.14 && dist(defender, m.ball) < (defender.stroke === "steal" ? 1.05 : 0.37)) {
    give(m, defender);
    announce(m, "intercept");
  } else if (t >= 1) give(m, q);
}

function shoot(m, p) {
  if (m.basket.clear) {
    announce(m, "clear");
    return;
  }
  const layup = dist(p, hoop) < 2.15;
  face(p, hoop);
  p.dash = 0;
  pose(p, layup ? "layup" : "shot", 22);
  m.basket.state = "gather";
}

function release(m, p) {
  const d = dist(p, hoop);
  const defenders = teamOf(m, 1 - p.team);
  const defender = nearest(defenders, p);
  const pressure = clamp((2.55 - dist(p, defender)) / 1.85, 0, 1);
  const contest = defenders.some((q) => q.stroke === "block" && dist(q, p) < 2.2);
  const three = beyondArc(p);
  const accuracy =
    (d < 2.15 ? 0.98 : three ? 0.65 : 0.85) -
    Math.max(0, d - 7) * 0.085 -
    pressure * 0.35 -
    (contest ? 0.32 : 0);
  const hit = roll(m.tick + p.slot * 31) < clamp(accuracy, 0.06, 0.99);
  const frames = Math.round(14 + Math.min(10, d) * 1.8);
  m.basket.flight = {
    age: 0,
    frames,
    x: m.ball.x,
    y: m.ball.y,
    z: m.ball.z,
    lift: 0.54 + d * 0.115,
    offset: hit ? 0 : roll(m.tick + 3) > 0.5 ? 0.27 : -0.27,
    points: three ? 3 : 2,
  };
  m.basket.state = "shot";
  m.carrier = null;
}

function loose(m, vx, vy, vz) {
  m.basket.state = "rebound";
  m.basket.flight = null;
  Object.assign(m.ball, { vx, vy, vz });
}

function advanceShot(m) {
  const f = m.basket.flight;
  const t = ++f.age / f.frames;
  const b = m.ball;
  b.x = f.x + (f.offset - f.x) * t;
  b.z = f.z + (hoop.z - f.z) * t;
  b.y = f.y + (3.05 - f.y) * t + f.lift * 4 * t * (1 - t);
  if (t < 0.35 && b.y < 2.92) {
    const blocker = m.players.find(
      (q) =>
        q.team !== m.serve &&
        q.stroke === "block" &&
        q.swing >= 5 &&
        q.swing <= 17 &&
        dist(q, b) < 1.05,
    );
    if (blocker) {
      loose(m, blocker.x < b.x ? 3 : -3, 0.6, 3.6);
      announce(m, "block");
      return;
    }
  }
  if (t < 1) return;
  if (f.offset) {
    loose(m, Math.sign(f.offset) * 2.5, 1.9, 2.8);
    announce(m, "miss");
  } else {
    m.score[m.serve] += f.points;
    whistle(m, f.points === 3 ? "three" : "two");
    if (m.score[m.serve] >= 11 || !m.seconds) m.phase = "finished";
  }
}

function rebound(m) {
  const b = m.ball;
  b.x += b.vx / hz;
  b.z += b.vz / hz;
  b.vy -= 9.81 / hz;
  b.y += b.vy / hz;
  if (b.y < 0.21) {
    b.y = 0.21;
    b.vy *= -0.57;
    b.vx *= 0.66;
    b.vz *= 0.66;
  }
  if (Math.abs(b.x) > 7.5 || b.z < -14 || b.z > 0) return whistle(m, "out");
  const reachable = m.players.filter((p) => {
    const jumping = p.stroke === "board" && p.swing >= 3 && p.swing <= 18;
    return b.y < (jumping ? 2.62 : 1.38) && dist(p, b) < (jumping ? 1.62 : 0.91);
  });
  if (!reachable.length) return;
  const winner = nearest(reachable, b);
  if (winner.team === m.serve) m.basket.clock = 14 * hz;
  give(m, winner);
  announce(m, "board");
}

// Off-ball players cut, space the wings and mark the matching opponent.
// A vacant slot (including a disconnect) is taken over on the next tick.
function bot(m, p, owner) {
  const b = m.basket;
  const age = m.tick - m.ready;
  const go = (q, action) => ({ x: q.x - p.x, z: q.z - p.z, action });
  if (b.state === "shot" || b.state === "rebound") {
    const ball = b.state === "shot" ? hoop : m.ball;
    if (b.state === "rebound" && m.ball.vy < 0 && m.ball.y < 3.05 && dist(p, ball) < 1.8)
      return go(ball, "board");
    return go({ x: ball.x + (p.slot - 1) * 0.7, z: ball.z + 0.65 });
  }
  if (m.serve !== p.team) {
    const mark = m.players[m.serve * 3 + p.slot];
    if (mark === owner && dist(p, mark) < 1.65 && !p.cool) {
      if (b.state === "gather" && mark.swing <= 18 && roll(m.ready + p.slot) < 0.33)
        return go(mark, "block");
      if (
        b.state === "live" &&
        age > 45 &&
        (m.tick + p.slot * 19) % 87 === 0 &&
        dist(p, mark) < 1.05
      )
        return go(mark, "steal");
    }
    const gap = mark === owner ? 1.42 : 1.16;
    const length = Math.max(1, dist(mark, hoop));
    return go({
      x: mark.x * (1 - gap / length) + (mark === owner ? 0.4 * Math.cos(m.tick / 33) : 0),
      z: mark.z + ((hoop.z - mark.z) * gap) / length,
    });
  }
  if (p !== owner) {
    if (b.state === "pass" && b.flight.to === m.players.indexOf(p)) return go(p);
    const wing = [0, -1, 1][p.slot];
    const cut = wing && (Math.floor(m.tick / 90) + p.slot) % 3 === 0;
    return go({
      x: wing * (cut ? 2.3 : 5.6),
      z: wing ? (cut ? -10.65 : -7.5 + 1.4 * Math.sin(m.tick / 40)) : -4.5,
    });
  }
  if (b.clear) return go({ x: p.x, z: -3.3 });
  const called = m.players.some((q) => q.team === p.team && q !== p && q.call);
  if (called && age > 7) return go(p, "pass");
  const side = p.x > 0 ? 1 : p.x < 0 ? -1 : m.ready % 2 ? 1 : -1;
  const range = dist(p, hoop);
  if (b.clock < 37 || (age > 28 && range < 2.2) || age > 103) return go(p, "shoot");
  if (age === 40 && b.passes === 0 && roll(m.ready + 8) < 0.69) return go(p, "pass");
  if (age > 37 && range > 6.75 && roll(m.ready + 5) < 0.32) return go(p, "shoot");
  if (age === 32 && !p.cool) return go({ x: -side, z: 0 }, "cross");
  return go({ x: side * (age < 33 ? 3.6 : 0.8), z: age < 33 ? -5.4 : -12 });
}

function act(m, p, input, owner) {
  const b = m.basket;
  const action = input.action;
  if (b.state === "shot" || b.state === "rebound") {
    if (action === "board" && !p.cool) {
      pose(p, "board", 21);
      p.cool = 23;
    } else if (action === "box" && !p.cool) pose(p, "box", 23);
  } else if (p === owner && b.state === "live") {
    if (action === "shoot") shoot(m, p);
    if (action === "pass") pass(m, p, input);
    if (action === "cross" && !p.cool) {
      p.hand *= -1;
      p.dash = 9;
      p.dx = Math.abs(input.x) > 0.2 ? Math.sign(input.x) : p.x > 0 ? -1 : 1;
      p.dz = -0.27;
      pose(p, "cross", 11);
      p.cool = 33;
    }
  } else if (p.team === m.serve && p !== owner) {
    if (action === "call") {
      p.call = 40;
      pose(p, "call", 22);
    } else if (action === "screen") pose(p, "screen", 31);
  } else if (p.team !== m.serve && !p.cool) {
    if (action === "block") {
      pose(p, "block", 21);
      p.cool = 26;
    } else if (action === "guard") pose(p, "guard", 28);
    else if (action === "steal") {
      pose(p, "steal", 13);
      p.cool = 32;
      if (
        owner &&
        b.state === "live" &&
        m.tick - m.ready > 7 &&
        !owner.dash &&
        dist(p, owner) < 1.24 &&
        dist(p, m.ball) < 1.48
      ) {
        give(m, p);
        announce(m, "steal");
      }
    }
  }
  if (p.cool) return;
  if (action === "drive" && p.team === m.serve && b.state === "live") {
    const aim = Math.hypot(input.x, input.z) > 0.2;
    p.dx = aim ? input.x : hoop.x - p.x;
    p.dz = aim ? input.z : hoop.z - p.z;
  } else if (action === "chase" && (p.team !== m.serve || !owner)) {
    p.dx = m.ball.x - p.x;
    p.dz = m.ball.z - p.z;
  } else return;
  p.dash = 10;
  p.cool = 35;
  pose(p, "dash", 10);
}

function players(m, inputs) {
  const b = m.basket;
  for (const p of m.players) {
    if (p.cool) p.cool--;
    if (p.call) p.call--;
    if (p.swing && !--p.swing) p.stroke = null;
    const owner = m.players[m.carrier];
    const input = p.id ? inputs.get(p.id) : bot(m, p, owner);
    const x = input?.x ?? 0,
      z = input?.z ?? 0;
    if (input?.action) {
      act(m, p, { x, z, action: input.action }, owner);
      input.action = null;
    }
    if (p === owner && b.state === "gather") continue;
    if (p.stroke === "guard" && owner && !x && !z) {
      move(p, owner.x - p.x, owner.z - p.z - 1.08, 5.7);
      face(p, owner);
    } else if (p.dash) {
      move(p, p.dx, p.dz, 9.2);
      p.dash--;
      if (p.stroke === "cross") face(p, hoop);
    } else {
      const anchored = p.stroke === "screen" || p.stroke === "box";
      const speed = anchored
        ? 0.9
        : p.stroke === "block"
          ? 2.2
          : p.id
            ? 5.3
            : p === owner
              ? 3.45
              : 4.15;
      move(p, x, z, speed);
      if (p !== owner && (!p.id || p.stroke === "guard" || Math.hypot(x, z) < 0.25))
        face(p, m.ball);
      if (p === owner && !x && !z) face(p, hoop);
    }
  }
  separate(m.players);
}

export function stepBasketball(m, inputs) {
  const b = m.basket;
  m.seconds = Math.max(0, Math.ceil((180 * hz - m.tick) / hz));
  if (m.pause) {
    if (!m.seconds) {
      m.phase = "finished";
      return;
    }
    for (const p of m.players) {
      const i = inputs.get(p.id);
      if (i) i.action = null;
    }
    if (b.event === "two" || b.event === "three") {
      const t = (36 - m.pause) / hz;
      m.ball.y = Math.max(0.21, 3.05 - t * 3.6 - 4.905 * t * t);
    }
    if (!--m.pause) checkBall(m, 1 - m.serve);
    return;
  }
  // Only a shot already in the air may beat the final buzzer.
  if (!m.seconds && b.state !== "shot") {
    m.phase = "finished";
    return;
  }
  if (b.event && b.until <= m.tick) b.event = null;
  if (b.state !== "shot" && b.state !== "rebound" && --b.clock <= 0) return whistle(m, "clock");
  players(m, inputs);
  const owner = m.players[m.carrier];
  if (b.state === "live") {
    if (b.clear && beyondArc(owner)) {
      b.clear = false;
      if (b.event === "clear") b.event = null;
    }
    dribble(m, owner);
  } else if (b.state === "gather") {
    const t = (22 - owner.swing) / 9;
    m.ball.x = owner.x + Math.sin(owner.yaw) * 0.34;
    m.ball.z = owner.z + Math.cos(owner.yaw) * 0.34;
    m.ball.y = 1.07 + 1.17 * t;
    if (owner.swing <= 13) release(m, owner);
  } else if (b.state === "pass") advancePass(m);
  else if (b.state === "shot") advanceShot(m);
  else if (b.state === "rebound") rebound(m);
}
