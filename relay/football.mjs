// The relay runs at 30 Hz. A pass is a rolling ball, including when a bot answers a call.
export const footballActions = new Set([
  "pass",
  "power",
  "cut",
  "sprint",
  "call",
  "through",
  "guard",
  "press",
  "tackle",
]);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (n, limit) => Math.max(-limit, Math.min(n, limit));
const side = (p) => (p.team === 0 ? 1 : -1);

export function resetFootball(m) {
  m.tactics ??= [0, 0];
  m.passTo = m.passer = null;
  m.received = m.tick;
  for (const p of m.players) {
    p.call = p.skill = p.boost = p.sprint = p.orderTicks = 0;
    p.order = null;
  }
}

function control(m, p, input, team, move) {
  const b = m.ball,
    s = side(p);
  let { x = 0, z = 0 } = input ?? {};
  const owner = m.players[m.carrier];
  const action = p.press ? p.action : null;
  // Keep an early pass or shot queued until the incoming ball reaches this player.
  if ((action === "power" || action === "pass") && m.players[m.passTo] === p) p.press = 2;
  if (p.skill) p.skill--;
  if (p.boost) p.boost--;
  if (p.sprint) p.sprint--;
  if (p.call) p.call--;
  if (p.orderTicks && !--p.orderTicks) p.order = null;
  if (action && action !== "power" && action !== "pass") p.press = 0;
  if ((action === "call" || action === "through") && team === p.team && owner !== p) {
    p.call = 54;
    p.stroke = "call";
    p.swing = 10;
    p.order = action === "through" ? "through" : null;
    p.orderTicks = action === "through" ? 28 : 0;
  }
  if (action === "sprint" && !p.boost) {
    p.sprint = 22;
    p.boost = 75;
    p.order = null;
  }
  if (action === "cut" && owner === p && !p.skill) {
    // Cut across the leading foot towards the stick, or infield on a straight run.
    const lateral = x * Math.cos(p.yaw) - z * Math.sin(p.yaw);
    const turn = Math.abs(lateral) > 0.18 ? Math.sign(lateral) : p.x * s > 0 ? 1 : -1;
    p.cutYaw = p.yaw + turn * 1.05;
    p.stroke = "cut";
    p.swing = 10;
    p.skill = 36;
  }
  if (team !== p.team && (action === "guard" || action === "press")) {
    p.order = p.order === action ? null : action;
    p.orderTicks = 36;
  }
  if (action === "tackle" && team !== p.team && !p.skill && !p.cool) {
    p.order = null;
    p.skill = 32;
    p.stroke = "tackle";
    p.swing = 10;
    move(m, p, b.x - p.x, b.z - p.z, 10);
    if (dist(p, b) > 1.6) p.cool = 11;
    return;
  }
  if (p.order === "through" && team !== p.team) p.order = null;
  if (p.order !== "through" && team === p.team) p.order = null;
  let speed = p.sprint ? 10.25 : 7.5;
  if (owner === p && p.stroke === "cut" && p.swing) {
    x = Math.sin(p.cutYaw);
    z = Math.cos(p.cutYaw);
    speed = 9;
  } else if (p.order === "through") {
    z = -s;
    speed = 9;
  } else if (p.order === "guard" || p.order === "press") {
    const guard = p.order === "guard";
    x = b.x * (guard ? 0.85 : 1) - p.x;
    z = b.z + (guard ? s * 2 : 0) - p.z;
    if (guard) speed = 6.5;
  } else if (p.sprint && Math.hypot(x, z) < 0.1) {
    x = Math.sin(p.yaw);
    z = Math.cos(p.yaw);
  }
  move(m, p, x, z, speed);
  if (p.order === "guard") p.yaw = Math.atan2(b.x - p.x, b.z - p.z);
}

function support(m, p, anchor, move) {
  const s = side(p),
    tactic = m.tactics[p.team];
  const wing = p.slot % 2 ? 1 : -1;
  const back = p.slot < 2;
  // Stagger the two lines. After passing, run beyond the receiver for a return ball.
  const overlap = m.players[m.passer] === p;
  const nearby = wing * anchor.x >= 0;
  const depth = overlap ? 5 : back ? (nearby ? -1.5 : -6) : 6;
  const x = clamp(anchor.x * 0.45 + wing * (back ? 8.5 : 4.7), 13);
  const z = clamp(anchor.z - s * (depth + 2.5 * tactic), 21);
  move(m, p, x - p.x, z - p.z, overlap ? 5.8 : 5.3);
}

function passTarget(m, p, input) {
  const s = side(p),
    b = m.ball;
  let best = null,
    value = -Infinity;
  for (const q of m.players) {
    if (q === p || q.team !== p.team || q.keeper) continue;
    const d = dist(p, q);
    if (d < 1.4) continue;
    const lead = q.order === "through" ? Math.min(6, d * 0.55) : 0;
    const x = clamp(q.x, 15.7),
      z = clamp(q.z - s * lead, 23);
    const dx = x - b.x,
      dz = z - b.z;
    let space = 5,
      lane = 4;
    for (const rival of m.players) {
      if (rival.team === p.team) continue;
      const rx = rival.x - b.x,
        rz = rival.z - b.z;
      const t = Math.max(0, Math.min(1, (dx * rx + dz * rz) / Math.max(0.01, dx * dx + dz * dz)));
      lane = Math.min(lane, Math.hypot(rx - t * dx, rz - t * dz));
      space = Math.min(space, Math.hypot(rival.x - x, rival.z - z));
    }
    const requested = q.call && d < 24;
    if (!p.id && !p.keeper && !requested && (lane < 1.22 || d > 15 || q.cool > 8)) continue;
    const aim = input ? ((q.x - p.x) * input.x + (q.z - p.z) * input.z) / d : 0;
    const advance = s * (p.z - q.z);
    const score =
      aim * 11 +
      (requested ? (p.id ? 4 : 40) : !p.id && q.id ? 4.5 : 0) +
      space * 0.45 +
      lane * 0.9 +
      advance * (0.46 + 0.12 * m.tactics[p.team]) -
      Math.abs(d - 7) * 0.65 -
      (m.players[m.passer] === q ? 6 : 0);
    if (score > value) {
      value = score;
      best = { q, x, z, requested, advance };
    }
  }
  return best;
}

function touch(m, p, input, previous) {
  const b = m.ball,
    s = side(p);
  if (p !== previous) {
    m.received = m.tick;
    if (m.players[m.passer]?.team !== p.team) m.passer = null;
    m.passTo = null;
    p.call = 0;
    p.order = null;
  }
  m.carrier = m.players.indexOf(p);
  const age = m.tick - m.received;
  const shoot = p.id && p.press && p.action === "power";
  const pass = p.id && p.press && p.action === "pass";
  const rushed = m.players.some((q) => q.team !== p.team && dist(p, q) < 2.7);
  const think = !p.id && (p.keeper || age >= 6);
  const mate = pass || think ? passTarget(m, p, input) : null;
  const finish = think && !p.keeper && s * p.z < -12 && Math.abs(p.x) < 10 && !mate?.requested;
  const release =
    mate &&
    (pass ||
      p.keeper ||
      mate.requested ||
      rushed ||
      (age >= 12 && (mate.q.id || mate.advance > -2.5)) ||
      age >= 24);
  if (shoot || finish || release) {
    const target = shoot || finish ? null : mate;
    const tx = target ? target.x : p.id ? (input?.x ?? 0) * 3.7 : Math.sin(m.tick) * 3.65;
    const tz = target ? target.z : -s * 25;
    const speed = (target ? 17 : 24) / Math.max(0.1, Math.hypot(tx - b.x, tz - b.z));
    b.vx = (tx - b.x) * speed;
    b.vz = (tz - b.z) * speed;
    p.yaw = Math.atan2(b.vx, b.vz);
    p.cool = 13;
    p.stroke = p.keeper ? "save" : target ? "pass" : "shot";
    p.swing = 10;
    p.press = 0;
    m.passer = target ? m.carrier : null;
    m.passTo = target ? m.players.indexOf(target.q) : null;
    if (target) {
      target.q.call = 0;
      m.passUntil = m.tick + Math.ceil(dist(p, target) * 2.6) + 10;
    }
    m.carrier = null;
    return;
  }
  // A shorter touch while cutting gives a skilled dribbler room to evade a challenge.
  const moving = !p.id || p.sprint || Math.hypot(input?.x ?? 0, input?.z ?? 0) > 0.1;
  const foot =
    p.stroke === "cut" && p.swing ? 0.44 : moving ? 0.67 + 0.12 * Math.sin(m.tick * 0.57) : 0.68;
  const dx = p.x + Math.sin(p.yaw) * foot - b.x,
    dz = p.z + Math.cos(p.yaw) * foot - b.z;
  const speed = Math.min(30, 12 / Math.max(0.001, Math.hypot(dx, dz)));
  b.vx = dx * speed;
  b.vz = dz * speed;
}

export function stepFootball(m, inputs, move) {
  const b = m.ball,
    carrier = m.players[m.carrier];
  if (m.passTo !== null && m.tick >= m.passUntil) m.passTo = null;
  const recipient = m.players[m.passTo];
  const anchor = carrier ?? recipient;
  const pressers = [0, 1].map((t) =>
    m.players
      .filter((p) => p.team === t && !p.keeper && !p.id && !p.cool)
      .sort((a, c) => dist(a, b) - dist(c, b)),
  );
  // Keep the support triangle open rather than letting two runners occupy the same space.
  function steer(m, p, dx, dz, speed) {
    for (const q of m.players) {
      if (p === q) continue;
      const d = dist(p, q);
      if (d < 1.15) {
        const push = ((1.15 - d) * 2.5 * Math.max(1, Math.hypot(dx, dz))) / Math.max(d, 0.01);
        dx += (p.x - q.x) * push;
        dz += (p.z - q.z) * push;
      }
    }
    move(m, p, dx, dz, speed);
  }
  for (const p of m.players) {
    const s = side(p),
      tactic = m.tactics[p.team];
    if (p.id) control(m, p, inputs.get(p.id), anchor?.team, move);
    else if (p.keeper) move(m, p, clamp(b.x, 3.5) - p.x, s * 23.6 - p.z, 5.25);
    else if (p === carrier) move(m, p, -p.x * 0.075, -s, 5.8);
    else if (p === recipient) move(m, p, b.x + b.vx * 0.18 - p.x, b.z + b.vz * 0.18 - p.z, 5.8);
    else if (anchor?.team === p.team) support(m, p, anchor, steer);
    else if (pressers[p.team][0] === p || (tactic === 1 && pressers[p.team][1] === p)) {
      const offset = pressers[p.team][0] === p ? 0 : 1.7;
      let dx = b.x + b.vx * 0.12 - p.x,
        dz = b.z + b.vz * 0.12 + s * offset - p.z;
      // Press from a shoulder when catching up, not through the ball carrier.
      if (carrier) {
        const x = Math.sin(carrier.yaw),
          z = Math.cos(carrier.yaw);
        const rx = p.x - carrier.x,
          rz = p.z - carrier.z;
        if (rx * x + rz * z < 0.35) {
          const step = rx * z - rz * x < 0 ? -0.85 : 0.85;
          dx += z * step;
          dz -= x * step;
        }
      }
      move(m, p, dx, dz, 5.8);
    } else {
      const wing = p.slot % 2 ? 1 : -1;
      const x = wing * (p.slot < 2 ? 7 : 5) + b.x * 0.32;
      const z = clamp(0.55 * b.z + s * ((p.slot < 2 ? 9 : -4) - tactic * 4), 21);
      steer(m, p, x - p.x, z - p.z, 4.9);
    }
  }
  // A pass can always be cut out. An active tackle must be in range on contact.
  let owner = null,
    best = Infinity;
  for (const p of m.players) {
    const tackle = p.stroke === "tackle" && p.swing === 10;
    const d = dist(p, b);
    if (p.cool || d > (p.keeper ? 1.65 : tackle ? 1.6 : 1.15)) continue;
    if (carrier && carrier !== p && carrier.team === p.team) continue;
    const reach = d - (tackle ? 1.55 : p === carrier ? 0.18 : 0);
    if (reach < best) {
      owner = p;
      best = reach;
    }
  }
  if (carrier && owner && owner !== carrier) carrier.cool = 12;
  m.carrier = null;
  if (owner) touch(m, owner, inputs.get(owner.id), carrier);
  const team = (owner ?? recipient)?.team;
  for (const p of m.players) if (p.team !== team) p.call = 0;
  b.x += b.vx / 30;
  b.z += b.vz / 30;
  b.vx *= 0.986;
  b.vz *= 0.986;
  if (Math.abs(b.z) > 25 && Math.abs(b.x) < 4) return b.z < 0 ? 0 : 1;
  if (Math.abs(b.x) > 16) {
    b.vx *= -0.6;
    b.x = clamp(b.x, 16);
    m.passTo = null;
  }
  if (Math.abs(b.z) > 25) {
    b.vz *= -0.6;
    b.z = clamp(b.z, 25);
    m.passTo = null;
  }
}
