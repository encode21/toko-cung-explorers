import {
  DT,
  ZONE,
  clamp,
  distance,
  ground,
  leanOf,
  loud,
  rayMap,
  usable,
  weapons,
} from "./arena-world.mjs";
import { nextStep } from "./routes.mjs";

// A bot only produces the same inputs a player sends. Movement, ammo and hits stay in combat.mjs.
// Easy, normal, hard. react: seconds before the first shot. sway: aim error in radians, plus extra
// while a target is new. turn: how fast it swings round. rest: how long it lets go of the trigger.
const skill = [
  { react: 1.15, sway: 0.1, extra: 0.2, settle: 0.5, turn: 2.2, rest: 0.45, nade: 0 },
  { react: 0.7, sway: 0.056, extra: 0.13, settle: 0.9, turn: 3.4, rest: 0.05, nade: 14 },
  { react: 0.38, sway: 0.03, extra: 0.09, settle: 1.4, turn: 5, rest: -0.35, nade: 9 },
];
const turn = (from, to, limit) =>
  from + clamp(Math.atan2(Math.sin(to - from), Math.cos(to - from)), -limit, limit);

export function newBrain(yaw) {
  return {
    yaw,
    pitch: 0,
    seen: 0,
    target: null,
    stuck: 0,
    fly: 0,
    side: 1,
    dir: 0,
    hold: 0,
    near: Infinity,
    idle: 0,
    goal: "",
    rethink: 0,
    nade: 5 + Math.random() * 6,
    t: Math.random() * 9,
  };
}

/** Head for a point. Once a wall forces a detour, keep to it long enough to clear the corner. */
function steer(m, p, b, x, z) {
  const open = (a) => {
    const dir = { x: Math.sin(a), y: 0, z: -Math.cos(a) };
    if (
      Math.abs(p.x + dir.x * 1.5) > m.map.wall - 0.5 ||
      Math.abs(p.z + dir.z * 1.5) > m.map.depth - 0.5
    )
      return 0;
    return Math.min(3, rayMap(m.map, { x: p.x, y: p.y + 0.4, z: p.z }, dir));
  };
  b.hold -= DT;
  if (b.hold > 0 && open(b.dir) > 1.2) return b.dir;
  const straight = Math.atan2(x - p.x, p.z - z);
  b.hold = 0;
  b.dir = straight;
  if (open(straight) >= Math.min(3, Math.hypot(x - p.x, z - p.z))) return straight;
  let room = -1;
  for (const by of [0.6, 1.1, 1.6, -0.6, -1.1, -1.6, 2.3, -2.3]) {
    const a = straight + by * b.side;
    const free = open(a);
    if (free <= room) continue;
    room = free;
    b.dir = a;
    if (free >= 3) break;
  }
  b.hold = 0.9;
  return b.dir;
}

/** Without a jet there is no going over, so follow the streets and stairs. */
function walk(m, p, b, x, z) {
  const to = !m.map.air && b.hold <= 0 && nextStep(m.map, p, { x, z });
  return to && distance(to, p) > 0.1 ? Math.atan2(to.x - p.x, p.z - to.z) : steer(m, p, b, x, z);
}

/** Where the mode wants this bot: a zone to take or hold, a site, or the bomb itself. */
function duty(m, p, b) {
  const mates = m.players.filter((v) => v.team === p.team && v.hp > 0);
  const rank = mates.indexOf(p);
  if (m.mode === "capture") {
    b.rethink -= DT;
    let zone = m.points.find((z) => z.id === b.goal);
    // Stay until it is taken, then look for the next one.
    if (!zone || (b.rethink <= 0 && zone.team === p.team && !zone.on[1 - p.team])) {
      b.rethink = 3;
      const cost = (z) =>
        distance(z, p) +
        (z.team === p.team && !z.on[1 - p.team] ? 40 : 0) +
        18 * mates.filter((v) => v !== p && distance(v, z) < ZONE).length +
        // Spread out at the start instead of racing for the same zone.
        (b.goal ? 0 : 30 * Math.abs(m.points.indexOf(z) - ((rank + m.round + p.team) % 3)));
      zone = m.points.reduce((x, z) => (cost(z) < cost(x) ? z : x));
      b.goal = zone.id;
    }
    return { x: zone.x, z: zone.z, r: 2.6 };
  }
  if (m.mode !== "bomb") return null;
  if (m.bomb) return { x: m.bomb.x, z: m.bomb.z, r: p.team === m.attack ? 5 : 1.5 };
  let site = m.points[(rank + (p.team === m.attack ? m.round >> 1 : 0)) % 2];
  // Defenders help each other: everyone runs to the site that attackers are closing in on.
  if (p.team !== m.attack) {
    const near = (z) =>
      m.players.filter((v) => v.team === m.attack && v.hp > 0 && distance(v, z) < 17).length;
    const [a, b] = m.points.map(near);
    if (a !== b) site = m.points[a > b ? 0 : 1];
  }
  return { x: site.x, z: site.z, r: 2.6 };
}

export function think(m, p, b) {
  b.t += DT;
  const s = skill[m.level ?? 2];
  const foes = m.players.filter((v) => v.team === 1 - p.team && v.hp > 0 && !v.offline);
  const eye = { x: p.x, y: p.y + 1.42, z: p.z };
  const far = (v) => Math.hypot(v.x - p.x, v.y - p.y, v.z - p.z);
  // A peeking body shows its head and shoulders beside the cover.
  const body = (v) => {
    const out = v.lean ? leanOf(v, m.map) : 0;
    return {
      x: v.x + Math.cos(v.yaw) * out,
      y: v.y + (out ? 1.3 - v.crouch * 0.4 : 0.92),
      z: v.z + Math.sin(v.yaw) * out,
    };
  };
  const sight = (v) => {
    const t = body(v);
    const d = Math.max(0.1, Math.hypot(t.x - eye.x, t.y - eye.y, t.z - eye.z));
    const dir = { x: (t.x - eye.x) / d, y: (t.y - eye.y) / d, z: (t.z - eye.z) / d };
    return rayMap(m.map, eye, dir) >= d;
  };
  foes.sort((a, c) => far(a) - far(c));
  const visible = foes.find(sight);
  const foe = visible ?? foes[0];
  // Reacting to a new face takes a moment, and aim settles the longer it stays in view.
  if (visible?.id !== b.target) b.seen = 0;
  b.target = visible?.id ?? null;
  if (visible) b.seen += DT;

  const w = weapons[p.slot ? 4 : p.kit];
  const press = {};
  const reach = Math.min(w.range * 0.55, 17);
  const post = duty(m, p, b);
  const objective = post && !(distance(post, p) < post.r && p.y < 1) ? { ...post, y: 0 } : null;
  const job = usable(m, p);
  // Finish the bomb unless someone is in view. With the fuse nearly out there is no choice.
  const use = !!job && (!visible || (job === "defuse" && m.bomb.ttl < 9));
  const go = objective ?? foe;
  let heading = null;
  if (use) b.fly = b.stuck = 0;
  else if (objective) heading = walk(m, p, b, post.x, post.z);
  else if (!post && foe && (!visible || far(foe) > reach)) heading = walk(m, p, b, foe.x, foe.z);
  else if (visible || post) {
    // Keep moving under fire: around the zone while holding it, else around the opponent.
    const way = Math.sin(b.t * 1.3) > 0 ? 1.5 : -1.5;
    if (post) {
      const r = post.r * 0.85;
      heading = steer(m, p, b, post.x + Math.sin(b.t * 1.7) * r, post.z + Math.cos(b.t * 1.7) * r);
    } else {
      const a = Math.atan2(foe.x - p.x, p.z - foe.z) + way;
      heading = steer(m, p, b, p.x + Math.sin(a) * 4, p.z - Math.cos(a) * 4);
    }
  }

  if (visible) {
    const wobble =
      s.sway + s.extra * Math.exp(-b.seen * s.settle) + Math.min(0.03, visible.speed * 0.0025);
    const t = body(visible);
    const flat = Math.hypot(t.x - p.x, t.z - p.z);
    const yaw = Math.atan2(t.x - p.x, p.z - t.z) + Math.sin(b.t * 3.1) * wobble;
    const pitch = Math.atan2(t.y - eye.y, flat) + Math.sin(b.t * 4.3) * wobble * 0.6;
    b.yaw = turn(b.yaw, yaw, s.turn * DT);
    b.pitch = turn(b.pitch, pitch, s.turn * 0.8 * DT);
  } else {
    // Running boots give a position away. The easy bot does not listen.
    const heard = !m.map.air && s.nade > 0 && foes.find((v) => loud(v) && far(v) < 15);
    const look = heard ? Math.atan2(heard.x - p.x, p.z - heard.z) : heading;
    if (look !== null) b.yaw = turn(b.yaw, look, 5 * DT);
    b.pitch = turn(b.pitch, 0, 3 * DT);
  }

  // Climb when blocked or when the goal is well above. Jets only light in the air.
  const grounded = p.y <= ground(p, m.map) + 0.01;
  b.stuck = heading !== null && p.speed < 1.5 ? b.stuck + DT : 0;
  // Walking in circles counts as stuck too: after a while without getting closer, go over.
  const gap =
    go && heading !== null && !(visible && !objective) ? Math.hypot(go.x - p.x, go.z - p.z) : 0;
  if (!gap || gap < b.near - 1) {
    b.near = gap || Infinity;
    b.idle = 0;
  } else if ((b.idle += DT) > 3) {
    b.near = gap;
    b.idle = b.hold = 0;
    b.fly = 1.8;
  }
  if (b.stuck > 0.45) {
    b.fly = 0.9;
    b.stuck = 0;
    b.side *= -1;
    b.hold = 0;
  } else if (go && go.y > p.y + 2.5 && Math.hypot(go.x - p.x, go.z - p.z) < 13 && p.fuel > 70)
    b.fly = 1.3;
  b.fly = Math.max(0, b.fly - DT);
  if (b.fly > 0 && grounded) press.jump = true;
  if (p.flash > 0 && p.moveCD <= 0 && Math.sin(b.t * 7) > 0.2) press.dash = true;

  if (!visible && p.ammo[p.slot] < w.ammo * 0.5 && p.reload <= 0) press.reload = true;
  const seen = visible && body(visible);
  const onTarget =
    seen && Math.abs(Math.sin(b.yaw - Math.atan2(seen.x - p.x, p.z - seen.z))) < 0.16;
  const fire =
    !!onTarget && b.seen > s.react && far(visible) < w.range && Math.sin(b.t * 5) > s.rest;
  // Lob a grenade at someone it has watched for a moment. 19 m/s against a fall of 18 m/s².
  let pitch = clamp(b.pitch, -1.42, 1.42);
  b.nade -= DT;
  const gap2 = visible ? distance(visible, p) : 0;
  if (s.nade && b.nade <= 0 && !use && onTarget && b.seen > 0.9 && gap2 > 7 && gap2 < 18) {
    b.nade = s.nade * (1 + Math.random());
    press.nade = true;
    pitch = Math.asin(Math.min(1, (18 * gap2) / 361)) / 2 - 0.12;
  }
  let x = 0,
    z = 0;
  if (heading !== null) {
    x = Math.sin(heading - b.yaw);
    z = Math.cos(heading - b.yaw);
  }
  return {
    seq: 0,
    press,
    ticks: 1,
    x,
    z,
    yaw: b.yaw,
    pitch,
    run: !visible,
    jump: b.fly > 0,
    use,
    fire: fire && !press.nade,
    aim: true,
  };
}
