import { DT, clamp, ground, rayMap, weapons } from "./arena-world.mjs";

// A bot only produces the same inputs a player sends. Movement, ammo and hits stay in combat.mjs.
const REACTION = 0.38;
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

export function think(m, p, b) {
  b.t += DT;
  const foes = m.players.filter((v) => v.team === 1 - p.team && v.hp > 0 && !v.offline);
  const eye = { x: p.x, y: p.y + 1.42, z: p.z };
  const far = (v) => Math.hypot(v.x - p.x, v.y - p.y, v.z - p.z);
  const sight = (v) => {
    const d = Math.max(0.1, Math.hypot(v.x - eye.x, v.y + 0.92 - eye.y, v.z - eye.z));
    const dir = { x: (v.x - eye.x) / d, y: (v.y + 0.92 - eye.y) / d, z: (v.z - eye.z) / d };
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
  const objective =
    m.mode === "capture" && !(Math.hypot(p.x, p.z) < 2.6 && p.y < 1) ? { x: 0, y: 0, z: 0 } : null;
  const go = objective ?? foe;
  let heading = null;
  if (objective) heading = steer(m, p, b, 0, 0);
  else if (m.mode !== "capture" && foe && (!visible || far(foe) > reach))
    heading = steer(m, p, b, foe.x, foe.z);
  else if (visible || m.mode === "capture") {
    // Keep moving under fire: around the zone while holding it, else around the opponent.
    const way = Math.sin(b.t * 1.3) > 0 ? 1.5 : -1.5;
    if (m.mode === "capture")
      heading = steer(m, p, b, Math.sin(b.t * 1.7) * 2.2, Math.cos(b.t * 1.7) * 2.2);
    else {
      const a = Math.atan2(foe.x - p.x, p.z - foe.z) + way;
      heading = steer(m, p, b, p.x + Math.sin(a) * 4, p.z - Math.cos(a) * 4);
    }
  }

  if (visible) {
    const wobble = 0.03 + 0.09 * Math.exp(-b.seen * 1.4) + Math.min(0.03, visible.speed * 0.0025);
    const flat = Math.hypot(visible.x - p.x, visible.z - p.z);
    const yaw = Math.atan2(visible.x - p.x, p.z - visible.z) + Math.sin(b.t * 3.1) * wobble;
    const pitch = Math.atan2(visible.y + 0.92 - eye.y, flat) + Math.sin(b.t * 4.3) * wobble * 0.6;
    b.yaw = turn(b.yaw, yaw, 5 * DT);
    b.pitch = turn(b.pitch, pitch, 4 * DT);
  } else {
    if (heading !== null) b.yaw = turn(b.yaw, heading, 5 * DT);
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
  const onTarget =
    visible && Math.abs(Math.sin(b.yaw - Math.atan2(visible.x - p.x, p.z - visible.z))) < 0.16;
  const fire =
    !!onTarget && b.seen > REACTION && far(visible) < w.range && Math.sin(b.t * 5) > -0.35;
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
    pitch: clamp(b.pitch, -1.42, 1.42),
    run: !visible,
    jump: b.fly > 0,
    fire,
    aim: true,
  };
}
