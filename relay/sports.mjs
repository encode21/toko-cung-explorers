import { footballActions, resetFootball, stepFootball } from "./football.mjs";
import { basketActions, startBasketball, stepBasketball } from "./basketball.mjs";
// Coordinates are court-local metres. Only input intent crosses from the browser.
const dt = 1 / 30;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const side = (t) => (t === 0 ? 1 : -1);
function runner(p, x, z, speed) {
  const scale = (speed * dt) / Math.max(1, Math.hypot(x, z));
  p.x += x * scale;
  p.z += z * scale;
  if (Math.hypot(x, z) > 0.12) p.yaw = Math.atan2(x, z);
}
function slot(p, m) {
  const s = side(p.team),
    i = p.slot;
  p.x = m.football ? [-6, 8, -4, 4, 0][i] : m.size === 1 ? 0 : i === 0 ? -2.5 : 2.5;
  p.z = s * (m.football ? [6, 12, 4, 4, 24][i] : m.length - 2);
  p.yaw = s === 1 ? Math.PI : 0;
  p.swing = 0;
  p.stroke = null;
  p.cool = 0;
  p.press = 0;
}
function reset(m, team) {
  m.carrier = null;
  m.serve = team;
  m.pause = 0;
  m.bounces = 0;
  m.last = 1 - team;
  for (const p of m.players) slot(p, m);
  m.ball = { x: 0, y: m.football ? 0.24 : 1, z: 0, vx: 0, vy: 0, vz: 0 };
  if (m.football) {
    resetFootball(m);
    const p = m.players.find((p) => p.team === team && p.slot === 2);
    p.x = 0;
    p.z = side(team);
    m.serve = -1;
  }
}
export function newMatch(venue, court, size) {
  const football = venue === "gbk";
  const basketball = venue === "basketball";
  const m = {
    venue,
    court,
    football,
    tennis: venue === "tennis",
    size: football ? 5 : basketball ? 3 : size,
    phase: "lobby",
    host: null,
    width: football ? 16 : basketball ? 7.5 : venue === "tennis" ? (size === 1 ? 4.12 : 5.49) : 5,
    length: football ? 25 : basketball ? 14 : venue === "tennis" ? 11.9 : 10,
    tick: 0,
    ready: 0,
    score: [0, 0],
    players: [],
    seconds: 300,
    point: null,
  };
  for (let team = 0; team < 2; team++)
    for (let i = 0; i < m.size; i++)
      m.players.push({ id: null, team, slot: i, keeper: football && i === 4 });
  reset(m, 0);
  if (basketball) startBasketball(m);
  return m;
}

function point(m, team) {
  m.score[team]++;
  m.point = team;
  if (m.score[team] >= (m.football ? 5 : 7)) {
    m.phase = "finished";
    return;
  }
  m.pause = 42;
}
function move(m, p, dx, dz, speed) {
  runner(p, dx, dz, speed);
  const x = m.football ? 15.7 : m.width + (m.tennis ? 1.5 : -0.32);
  p.x = clamp(p.x, -x, x);
  p.z = m.football
    ? clamp(p.z, -24.7, 24.7)
    : side(p.team) * clamp(side(p.team) * p.z, 0.5, m.length + (m.tennis ? 2 : -0.35));
}
function chase(m, p, x, z, speed) {
  move(m, p, x - p.x, z - p.z, speed);
}
function racket(m, inputs) {
  const b = m.ball;
  const serving = m.serve >= 0;
  const receiver = serving ? m.serve : 1 - m.last;
  const server = m.players.find((p) => p.team === receiver && p.slot === 0);
  if (serving)
    Object.assign(b, {
      x: clamp(server.x + side(receiver) * 0.62, -m.width + 0.22, m.width - 0.22),
      y: 1.1,
      z: server.z - side(receiver) * 0.46,
    });
  const nearest = m.players
    .filter((p) => p.team === receiver)
    .sort((a, c) => distance(a, b) - distance(c, b))[0];
  for (const p of m.players) {
    const i = inputs.get(p.id),
      s = side(p.team);
    if (p.id) move(m, p, i?.x ?? 0, i?.z ?? 0, 6.8);
    else if (!serving) {
      if (p === nearest)
        chase(m, p, b.x + b.vx * 0.19, s * Math.max(1.25, s * (b.z + b.vz * 0.19)), 4.9);
      else chase(m, p, m.size === 1 ? 0 : p.slot ? 2.6 : -2.6, s * (m.length - 3), 3.4);
    }
    if (p.team !== receiver || (serving && p !== server) || p.cool > 0) continue;
    const miss = Math.sin((m.rally ?? 0) * 31 + m.ready * 3 + p.slot * 7) > 0.77;
    const hit = p.id
      ? p.press > 0 || (serving && m.tick - m.ready >= 240)
      : serving
        ? m.tick - m.ready > 28
        : !miss && distance(p, b) < 1.38 && b.y < 1.97 && s * b.z > 0.4;
    if (!hit || (!serving && (s * b.z < 0 || distance(p, b) > 1.9 || b.y > 2.75))) continue;
    const smash = !serving && b.y > 1.3 && (p.id ? p.action === "power" : m.tick % 3 === 0);
    const aim = p.id ? (i?.x ?? 0) : Math.sin(m.tick * 0.073) * 0.94;
    const depth = p.id ? -s * (i?.z ?? 0) : 0;
    const targetZ = -s * m.length * (serving ? 0.52 : smash ? 0.83 : 0.72 + 0.17 * depth);
    const flight = clamp(Math.abs(targetZ - b.z) / (smash ? 17 : 12), 0.75, 1.65);
    b.vx = (aim * (m.width - 0.35) - b.x) / flight;
    b.vz = (targetZ - b.z) / flight;
    b.vy = (0.08 - b.y) / flight + 4.905 * flight;
    // Lift short returns enough to clear the net.
    const net = -b.z / b.vz;
    if (net > 0.01 && net < flight)
      b.vy = Math.min(9, Math.max(b.vy, (1.12 - b.y) / net + 4.905 * net));
    p.yaw = s > 0 ? Math.PI : 0;
    p.stroke = serving ? "serve" : smash ? "smash" : (b.x - p.x) * s >= 0 ? "forehand" : "backhand";
    p.swing = p.stroke === "backhand" ? -10 : 10;
    p.cool = 12;
    p.press = 0;
    m.rally = serving ? 1 : (m.rally ?? 0) + 1;
    m.last = p.team;
    m.bounces = 0;
    m.serve = -1;
    break;
  }
  if (m.serve >= 0) return;
  const oldZ = b.z;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  b.y += b.vy * dt - 4.905 * dt * dt;
  b.vy -= 9.81 * dt;
  if (oldZ * b.z <= 0 && b.y < 1) return point(m, 1 - m.last);
  if (b.y < 0.08) {
    if (b.z * side(m.last) > 0 && !m.bounces) return point(m, 1 - m.last);
    if (++m.bounces === 2) return point(m, m.last);
    b.y = 0.08;
    b.vy = -b.vy * 0.72;
  }
  for (const [axis, limit, vel] of [
    ["x", m.width, "vx"],
    ["z", m.length, "vz"],
  ]) {
    if (Math.abs(b[axis]) <= limit) continue;
    if (!m.bounces) return point(m, 1 - m.last);
    if (m.tennis) return point(m, m.last);
    b[axis] = Math.sign(b[axis]) * limit;
    b[vel] *= -0.74;
  }
}
export function step(m, inputs) {
  if (m.phase !== "playing") return;
  m.tick++;
  if (m.basket) return stepBasketball(m, inputs);
  if (m.football) {
    m.seconds = Math.ceil((9000 - m.tick) / 30);
    if (m.tick >= 9000) {
      m.phase = "finished";
      return;
    }
  }
  if (m.pause) {
    if (--m.pause === 0) {
      const next = m.football ? 1 - m.point : Math.floor((m.score[0] + m.score[1]) / 2) % 2;
      reset(m, next);
      m.ready = m.tick;
      m.point = null;
    }
    return;
  }
  for (const p of m.players) {
    if (p.swing) p.swing -= Math.sign(p.swing);
    if (p.cool) p.cool--;
    if (p.press) p.press--;
    const input = inputs.get(p.id);
    if (input?.action) {
      p.action = input.action;
      p.press = 7;
      input.action = null;
    }
  }
  if (m.football) {
    const goal = stepFootball(m, inputs, move);
    if (goal !== undefined) point(m, goal);
  } else racket(m, inputs);
}

// One court belongs to a single venue in a single channel. Spectators receive
// snapshots on their authenticated socket, never via arbitrary world broadcasts.
export function createSports(send) {
  const groups = new Map();
  const reply = (ws, payload) => send(ws, { t: "bc", event: "sports_state", payload });
  function snapshot(g, ws) {
    reply(ws, { venue: g.venue, matches: [...g.matches.values()] });
  }
  function leave(g, id) {
    g.inputs.delete(id);
    for (const [n, m] of g.matches) {
      const p = m.players.find((p) => p.id === id);
      if (!p) continue;
      p.id = null;
      p.press = 0;
      if (m.football) {
        p.call = 0;
        p.order = null;
      }
      const next = m.players.find((q) => q.id);
      if (!next) g.matches.delete(n);
      else if (m.host === id) m.host = next.id;
    }
  }
  function disconnect(ws) {
    const g = ws.sports;
    if (!g) return;
    ws.sports = null;
    const id = ws.session.connection;
    if (g.clients.get(id) !== ws) return;
    g.clients.delete(id);
    leave(g, id);
    if (!g.clients.size) groups.delete(g.key);
    else for (const peer of g.clients.values()) snapshot(g, peer);
  }
  function auth(ws, visit) {
    const id = ws.session.connection;
    if (ws.sports && ws.visitId === visit?.visitId) return;
    disconnect(ws);
    if (!visit?.courts || !id) return;
    const key = ws.session.channel + "/" + visit.venue;
    let g = groups.get(key);
    if (!g) {
      g = {
        key,
        venue: visit.venue,
        count: visit.courts,
        clients: new Map(),
        matches: new Map(),
        inputs: new Map(),
      };
      groups.set(key, g);
    }
    ws.sports = g;
    ws.visitId = visit.visitId;
    g.clients.set(id, ws);
    snapshot(g, ws);
  }
  function command(ws, d) {
    const g = ws.sports,
      id = ws.session.connection;
    if (!g || g.clients.get(id) !== ws || !d || ws.session.exp <= Date.now() / 1000) return;
    if (d.action === "state") return snapshot(g, ws);
    const own = [...g.matches.values()].find((m) => m.players.some((p) => p.id === id));
    const fail = (error) => reply(ws, { venue: g.venue, error });
    if (d.action === "tactic") {
      if (!own?.football || own.phase !== "playing" || ![-1, 0, 1].includes(d.mode)) return;
      const me = own.players.find((p) => p.id === id);
      own.tactics[me.team] = d.mode;
      return;
    }
    if (d.action === "input") {
      if (own?.phase !== "playing" || !Number.isFinite(d.x) || !Number.isFinite(d.z)) return;
      const valid = own.basket
        ? basketActions.has(d.hit)
        : own.football
          ? footballActions.has(d.hit)
          : ["hit", "power", "pass"].includes(d.hit);
      const hit = valid ? d.hit : g.inputs.get(id)?.action;
      g.inputs.set(id, { x: clamp(d.x, -1, 1), z: clamp(d.z, -1, 1), action: hit, at: Date.now() });
      return;
    }
    if (d.action === "leave") leave(g, id);
    else if (d.action === "start" || d.action === "replay") {
      if (!own || own.host !== id || own.phase !== (d.action === "start" ? "lobby" : "finished"))
        return;
      const m = newMatch(g.venue, own.court, own.size);
      m.host = id;
      m.phase = "playing";
      m.players.forEach((p, i) => {
        p.id = own.players[i].id;
        if (p.id) g.inputs.delete(p.id);
      });
      g.matches.set(m.court, m);
    } else if (d.action === "join" || d.action === "create" || d.action === "solo") {
      const n = d.court;
      if (own || !Number.isInteger(n) || n < 0 || n >= g.count || ![0, 1].includes(d.team))
        return fail("Pilih satu lapangan dan tim.");
      let m = g.matches.get(n);
      if (d.action !== "join") {
        if (m) return fail("Lapangan sudah dipakai.");
        if (![1, 2].includes(d.size) && !(g.venue === "basketball" && d.size === 3)) return;
        m = newMatch(g.venue, n, d.size);
        m.host = id;
        g.matches.set(n, m);
      }
      if (!m || m.phase !== "lobby") return fail("Ruang sudah ditutup.");
      const p = m.players.find((p) => p.team === d.team && !p.keeper && !p.id);
      if (!p) return fail("Tim penuh. Pilih tim lain.");
      p.id = id;
      if (d.action === "solo") m.phase = "playing";
    } else return;
    for (const peer of g.clients.values()) snapshot(g, peer);
  }
  let frame = 0;
  const timer = setInterval(() => {
    frame++;
    for (const g of groups.values()) {
      for (const [id, i] of g.inputs) if (Date.now() - i.at > 400) g.inputs.delete(id);
      let changed = false,
        finished = false;
      for (const m of g.matches.values())
        if (m.phase === "playing") {
          step(m, g.inputs);
          changed = true;
          finished ||= m.phase === "finished";
        }
      if (changed && (frame % 2 === 0 || finished))
        for (const ws of g.clients.values())
          if (finished || ws.bufferedAmount < 65536) snapshot(g, ws);
    }
  }, 1000 / 30);
  return { auth, disconnect, command, close: () => clearInterval(timer) };
}
