import {
  DT,
  ZONE,
  clamp,
  distance,
  grenade,
  ground,
  leanOf,
  loud,
  rayMap,
  smoked,
  usable,
  weapons,
} from "./arena-world.mjs";
import { nextStep } from "./routes.mjs";

// A bot only produces the same inputs a player sends. Movement, ammo and hits stay in combat.mjs.
// Easy, normal, hard. react: seconds before the first shot. sway: aim error in radians, plus extra
// while a target is new. turn: how fast it swings round. rest: how long it lets go of the trigger.
// still: how often it stops to shoot instead of sidestepping. dodge: chance to dash when hit.
// cover: breaks away to reload or recover. slide: chance to slide into a fight. high: metres above the
// chest it aims. wary: turns to whoever hits it and runs from grenades.
const skill = [
  { react: 1.15, sway: 0.09, extra: 0.2, settle: 0.5, turn: 2.2, rest: 0.2, nade: 0, still: 0.35 },
  {
    react: 0.7,
    sway: 0.056,
    extra: 0.13,
    settle: 0.9,
    turn: 3.4,
    rest: 0.05,
    nade: 14,
    still: 0.25,
  },
  {
    react: 0.3,
    sway: 0.016,
    extra: 0.05,
    settle: 2.6,
    turn: 8,
    rest: -0.8,
    nade: 6,
    still: 0.05,
  },
].map((s, i) => ({
  ...s,
  run: i > 0,
  cover: i > 0,
  dodge: [0, 0.35, 0.7][i],
  high: [0, 0, 0.2][i],
  wary: i > 1,
  slide: [0, 0.2, 0.5][i],
}));
/** The distance each weapon likes to fight at. */
const reach = [18, 11, 5, 24, 14];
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
    lob: 0,
    t: Math.random() * 9,
    way: Math.random() < 0.5 ? 1 : -1,
    step: 1,
    swap: 0,
    move: yaw,
    spot: null,
    hide: null,
    hideT: 0,
    shy: 0,
    last: null,
    hit: 0,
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
function walk(m, p, b, x, z, y = 0) {
  const to = !m.map.air && b.hold <= 0 && nextStep(m.map, p, { x, y, z });
  return to && distance(to, p) > 0.1 ? Math.atan2(to.x - p.x, p.z - to.z) : steer(m, p, b, x, z);
}

/** The nearest spot a few steps away that `foe` cannot see, or null. */
function shelter(m, p, foe) {
  const from = { x: foe.x, y: foe.y + 1.42, z: foe.z };
  for (const far of [2.5, 4.5, 7])
    for (let i = 0; i < 10; i++) {
      const a = p.yaw + Math.PI + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 5);
      const dir = { x: Math.sin(a), y: 0, z: -Math.cos(a) };
      const to = { x: p.x + dir.x * far, z: p.z + dir.z * far };
      if (Math.abs(to.x) > m.map.wall - 1 || Math.abs(to.z) > m.map.depth - 1) continue;
      if (rayMap(m.map, { x: p.x, y: p.y + 0.5, z: p.z }, dir) < far + 0.5) continue;
      const t = { x: to.x - from.x, y: p.y + 1.1 - from.y, z: to.z - from.z };
      const d = Math.max(0.1, Math.hypot(t.x, t.y, t.z));
      if (rayMap(m.map, from, { x: t.x / d, y: t.y / d, z: t.z / d }) < d) return to;
    }
  return null;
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
  // Some bot has to fetch a dropped bomb: whichever is closest.
  if (p.team === m.attack && m.pack && !m.pack.by) {
    const near = mates
      .filter((v) => v.bot)
      .reduce((a, v) => (distance(v, m.pack) < distance(a, m.pack) ? v : a), p);
    if (near === p) return { x: m.pack.x, z: m.pack.z, r: 0.6 };
  }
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
  const foes = m.players.filter((v) => v.team === 1 - p.team && v.hp > 0);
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
    return rayMap(m.map, eye, dir) >= d && !smoked(m.smokes, eye, t);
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
  const want = reach[p.slot ? 4 : p.kit];
  const post = duty(m, p, b);
  const objective = post && !(distance(post, p) < post.r && p.y < 1) ? { ...post, y: 0 } : null;
  const job = usable(m, p);
  // Finish the bomb unless someone is in view. With the fuse nearly out there is no choice.
  const use = !!job && (!visible || (job === "defuse" && m.bomb.ttl < 9));
  const go = objective ?? foe;
  if (visible) b.last = { x: visible.x, z: visible.z, t: b.t };
  const fresh = b.last && b.t - b.last.t < 1.6;
  // Sidestep for an uneven while, then change side or stand for a few shots.
  // A spot from the previous zone or site is no use here.
  if (b.spot && (!post || distance(b.spot, post) > post.r)) b.spot = null;
  if ((b.swap -= DT) <= 0) {
    b.swap = 0.45 + Math.random() * 0.9;
    b.step *= -1;
    b.way = Math.random() < s.still ? 0 : b.step;
    const r = Math.random() * (post?.r ?? 0) * 0.8,
      a = Math.random() * Math.PI * 2;
    // Wander inside the zone while nobody is around, with pauses.
    if (post && (visible || !b.spot || Math.random() < 0.4))
      b.spot = { x: post.x + Math.sin(a) * r, z: post.z + Math.cos(a) * r };
  }
  // Break away to reload or to recover, for a moment and not over and over.
  b.shy -= DT;
  b.hideT -= DT;
  if (s.cover && visible && !use && b.shy <= 0 && (p.reload > 0 || p.hp < 35)) {
    b.hide = shelter(m, p, visible);
    b.hideT = p.reload > 0 ? p.reload + 0.3 : 2.5;
    b.shy = 7;
  }
  if (b.hideT <= 0) b.hide = null;
  // A hard bot gets out of the blast of any grenade, its own included.
  const nade =
    s.wary &&
    m.nades.find((n) => !n.smoke && n.ttl < grenade.fuse - 0.3 && far(n) < grenade.radius + 0.5);
  let heading = null;
  const toward = (to) => steer(m, p, b, to.x, to.z);
  if (nade)
    heading = toward({ x: p.x + (p.x - nade.x || 0.1) * 4, z: p.z + (p.z - nade.z || 0.1) * 4 });
  else if (use) b.fly = b.stuck = 0;
  else if (b.hide) heading = distance(b.hide, p) > 0.5 ? toward(b.hide) : null;
  else if (objective) heading = walk(m, p, b, post.x, post.z);
  else if (post) heading = b.spot && distance(b.spot, p) > 0.6 ? toward(b.spot) : null;
  else if (foe && (!visible || far(foe) > want * 1.6)) heading = walk(m, p, b, foe.x, foe.z, foe.y);
  else if (visible) {
    // Close in or back off towards the range this weapon likes, while stepping sideways.
    const gap = clamp((far(foe) - want) / 5, -1, 1);
    const push = Math.abs(gap) > 0.35 ? gap : 0;
    if (b.way || push) {
      const a = Math.atan2(foe.x - p.x, p.z - foe.z) + Math.atan2(b.way, push);
      heading = toward({ x: p.x + Math.sin(a) * 3, z: p.z - Math.cos(a) * 3 });
    }
  }
  if (heading !== null) {
    // Give mates some room, and turn like a body instead of snapping to a new course.
    let x = Math.sin(heading),
      z = -Math.cos(heading);
    for (const v of m.players) {
      const d = v !== p && v.team === p.team && v.hp > 0 ? distance(v, p) : 9;
      if (d < 1.7 && d > 0.01) {
        x += ((p.x - v.x) / d) * (1.7 - d) * 0.6;
        z += ((p.z - v.z) / d) * (1.7 - d) * 0.6;
      }
    }
    b.move = heading = turn(b.move, Math.atan2(x, -z), 13 * DT);
  }

  if (visible) {
    const wobble =
      s.sway + s.extra * Math.exp(-b.seen * s.settle) + Math.min(0.03, visible.speed * 0.0025);
    const t = body(visible);
    const flat = Math.hypot(t.x - p.x, t.z - p.z);
    const yaw = Math.atan2(t.x - p.x, p.z - t.z) + Math.sin(b.t * 3.1) * wobble;
    const pitch = Math.atan2(t.y + s.high - eye.y, flat) + Math.sin(b.t * 4.3) * wobble * 0.6;
    b.yaw = turn(b.yaw, yaw, s.turn * DT);
    b.pitch = turn(b.pitch, pitch, s.turn * 0.8 * DT);
  } else {
    // Running boots give a position away. The easy bot does not listen.
    const heard = !m.map.air && s.nade > 0 && foes.find((v) => loud(v) && far(v) < 15);
    // Keep the gun on the corner where someone just disappeared.
    const shot = s.wary && p.calm < 1 && foes.find((v) => v.id === p.wounds.at(-1)?.by);
    const watch = shot || heard || (fresh && b.last);
    const look = watch ? Math.atan2(watch.x - p.x, p.z - watch.z) : heading;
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
  // One roll per hit taken, and one when a fight starts at a run.
  if (p.flash > b.hit && Math.random() < s.dodge && heading !== null) press.dash = true;
  b.hit = p.flash;
  if (visible && b.seen <= DT * 1.5 && p.speed > 7 && Math.random() < s.slide) press.slide = true;

  if (!visible && p.ammo[p.slot] < w.ammo * 0.5 && p.reload <= 0) press.reload = true;
  const seen = visible && body(visible);
  const onTarget =
    seen && Math.abs(Math.sin(b.yaw - Math.atan2(seen.x - p.x, p.z - seen.z))) < 0.16;
  const fire =
    !!onTarget && b.seen > s.react && far(visible) < w.range && Math.sin(b.t * 5) > s.rest;
  // Lob a grenade at someone it has watched for a moment. 19 m/s against a fall of 18 m/s².
  // Hold that angle until it has left the hand.
  let pitch = clamp(b.pitch, -1.42, 1.42);
  b.nade -= DT;
  const gap2 = visible ? distance(visible, p) : 0;
  // The blast spares nobody, so never lob at someone a mate is close to.
  const clear =
    visible &&
    !m.players.some(
      (v) =>
        v !== p && v.team === p.team && v.hp > 0 && distance(v, visible) < grenade.radius + 1.5,
    );
  if (s.nade && b.nade <= 0 && !use && clear && onTarget && b.seen > 0.9 && gap2 > 7 && gap2 < 18) {
    b.nade = s.nade * (1 + Math.random());
    press.nade = true;
    b.lob = Math.asin(Math.min(1, (18 * gap2) / 361)) / 2 - 0.12;
  }
  if (p.hold) pitch = b.lob;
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
    run: s.run && (!visible || !!b.hide || !!nade),
    crouch: s.cover && !!visible && heading === null && !use && far(visible) > 9,
    jump: b.fly > 0,
    // Leave the bomb for a grenade, unless the bomb is about to go off itself.
    use: use && (!nade || (job === "defuse" && m.bomb.ttl < 9)),
    fire: !press.nade && (fire || p.hold > 0),
    // Aiming slows the legs, so only raise the sights for a target that is not right here.
    aim: !!visible && !b.hide && far(visible) > 6,
  };
}
