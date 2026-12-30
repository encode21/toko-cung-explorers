import {
  badges,
  DT,
  bounds,
  breached,
  fields,
  trailX,
  distance,
  goalOf,
  beginMove,
  motion,
  ground,
  moveBody,
  rayMap,
  swords,
  guardians,
  riseTicks,
  huntLevels,
  rescue,
  swordCooldown,
  weapons,
  spreadOf,
  eyeHeight,
  leanOf,
  clamp,
  grenade,
  knife,
  smoke,
  toss,
  blends,
  bombTimes,
  timeLimits,
  eliminationRounds,
  usable,
  ZONE,
} from "./arena-world.mjs";
import { openRoutes } from "./routes.mjs";

// Tap to chain the first three. Hold and release for a charged blow.
const cuts = {
  cut: { power: 18, range: 2.5, angle: 0.17, hit: 0.1, time: 0.42, lunge: 0.07, weight: 1 },
  cut2: { power: 20, range: 2.6, angle: 0.1, hit: 0.1, time: 0.44, lunge: 0.07, weight: 1 },
  cut3: { power: 34, range: 3, angle: -0.1, hit: 0.2, time: 0.72, lunge: 0.16, weight: 1.5 },
  heavy1: { power: 42, range: 3.1, angle: 0.3, hit: 0.17, time: 0.74, lunge: 0.12, weight: 1.7 },
  heavy2: { power: 60, range: 3.4, angle: 0.2, hit: 0.2, time: 0.86, lunge: 0.16, weight: 2 },
};
const combo = ["cut", "cut2", "cut3"];
// How each dungeon role fights between skills. `shot` reaches one foe from afar, `back` rewards
// striking from behind, `mend` heals the most wounded mate.
const styles = [
  { power: 1.1, time: 1, weight: 1 },
  { power: 1, time: 1.06, weight: 0.6, shot: 9 },
  { power: 0.9, time: 1.14, weight: 1.7 },
  { power: 0.72, time: 0.7, weight: 0.7, back: 1.7 },
  { power: 0.66, time: 1, weight: 0.6, shot: 8, mend: 3 },
];
const styled = (m, p) => (m.mode === "hunt" ? styles[p.kit] : undefined);
const skillKeys = ["", "one", "two", "ultimate"];
/** Seconds a pressed skill waits. Longer than a parry, so guarding never eats it. */
const BUFFER = 0.5;

export function fighter(id, name, team, kit) {
  return { id, name, team, kit, offline: 0, waiting: false, kills: 0 };
}
function spawn(m, p) {
  const team = m.players.filter((a) => a.team === p.team && !a.waiting);
  // In a house the attackers always start at the far base, so both teams get to play each side.
  const base = m.map.spawns?.[p.team === m.attack ? 1 : 0];
  const s = (base ? base.z > 0 : p.team === 0) ? 1 : -1;
  Object.assign(p, {
    // Mirrored like the maps, so both teams line up the same way.
    x: (base?.x ?? 0) + (m.gun ? s : 1) * (team.indexOf(p) - (team.length - 1) / 2) * 2.1,
    y: m.map.air ? 9 : 0,
    z: base?.z ?? s * (m.map.depth + (m.map.trail?.length ?? 0) - 2),
    yaw: s > 0 ? 0 : Math.PI,
    pitch: m.map.air ? -0.29 : 0,
    hp: 100,
    max: 100,
    speed: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    grace: 0,
    jumpBuffer: 0,
    slideBuffer: 0,
    dx: 0,
    dz: 0,
    slot: 0,
    ammo: [weapons[p.kit]?.ammo ?? 0, 12],
    fuel: 100,
    ack: -1,
    held: 0,
    shield: m.mode === "hunt" && p.kit === 2 ? 25 : 0,
    reload: 0,
    attack: 0,
    stow: 0,
    slide: 0,
    crouch: 0,
    lean: 0,
    ads: false,
    fired: 0,
    dash: 0,
    hook: null,
    pull: 0,
    hookCD: 0,
    parry: 0,
    guardCD: 0,
    moveCD: 0,
    cd1: 0,
    cd2: 0,
    cd3: 0,
    cast: null,
    face: null,
    rescue: 0,
    respawn: 0,
    fellAt: undefined,
    immune: 1,
    slow: 0,
    fire: 0,
    trail: 0,
    flash: 0,
    pose: "",
    swing: 0,
    swingMax: 1,
    strike: 0,
    lunge: 0,
    combo: 0,
    comboT: 0,
    queued: 0,
    want: 0,
    wantT: 0,
    charge: 0,
    focus: 0,
    bloom: 0,
    nadeCD: 2,
    smokeCD: 2,
    // 1 holds a grenade, 2 a smoke, 3 a knife. `draw` and `throw` count down.
    hold: 0,
    draw: 0,
    throw: 0,
    use: 0,
    killer: "",
    wounds: [],
    calm: 0,
    // Streaks last one life.
    life: 0,
    headRun: 0,
    multi: 0,
    multiAt: 0,
    burst: 0,
  });
}
/** A gunner is judged by what was on their screen, at most this many steps ago. */
const REWIND = 6;
/** Match -> where everyone stood after the latest steps. Kept out of the match, which is sent to clients. */
const past = new WeakMap();
/** Partial damage stays on the relay. Only completed breaches travel in snapshots. */
const coverDamage = new WeakMap();
function remember(m) {
  const log = past.get(m) ?? [];
  const at = new Map();
  for (const { id, hp, x, y, z, yaw, crouch, lean } of m.players)
    if (hp > 0) at.set(id, { x, y, z, yaw, crouch, lean });
  log.push({ tick: m.roundTick, at });
  if (log.length > REWIND + 1) log.shift();
  past.set(m, log);
}
/** Where `t` stood at that step, between two of them if needed. Missing history means now. */
/** Held input keeps moving on, so what its owner sees moves with it. */
const seenAt = (m, p, i) => Math.max(m.roundTick - REWIND, (i.view ?? Infinity) + p.held - 1);
function poseAt(m, t, tick) {
  if (tick >= m.roundTick) return t;
  const log = past.get(m) ?? [];
  const on = (n) => log.find((v) => v.tick === n)?.at.get(t.id);
  const a = on(Math.floor(tick)),
    b = on(Math.ceil(tick));
  if (!a || !b) return t;
  const by = tick - Math.floor(tick);
  const mix = (k) => a[k] + (b[k] - a[k]) * by;
  return { ...b, x: mix("x"), y: mix("y"), z: mix("z"), crouch: mix("crouch"), lean: mix("lean") };
}
function emit(m, kind, p, x = p.x, y = p.y, z = p.z) {
  m.effects.push({ id: ++m.serial, kind, actor: p.id, x, y, z, age: 0 });
}
function round(m) {
  m.round++;
  m.roundTick = 0;
  past.delete(m);
  delete m.broken;
  if (m.field === "redrock") coverDamage.set(m, new Map());
  else coverDamage.delete(m);
  // The two optional challenges start directly in the throne room.
  m.map = bounds(m.gun, m.size, Math.min(m.stage, 3), m.mode === "hunt", m.field);
  m.nades = [];
  m.smokes = [];
  m.bomb = m.pack = null;
  // Teams take turns. Blue defends first.
  m.attack = m.round % 2;
  m.clock = timeLimits[m.mode] ?? bombTimes.round;
  m.why = "";
  const [a, , c] = m.map.points;
  // fill runs from -100 (red) to 100 (blue). team is the owner.
  m.points =
    m.mode === "capture"
      ? m.map.points.map((p) => ({ ...p, team: -1, fill: 0, on: [0, 0] }))
      : m.mode === "bomb"
        ? [a, { ...c, id: "B" }]
        : [];
  m.bots = [];
  m.effects = [];
  m.zones = [];
  // The first round of a gun match also hides behind the loading screen.
  m.intro = m.mode === "hunt" ? 0 : m.gun && m.round === 1 ? 5 : 2;
  m.breakTime = 0;
  m.phase = "play";
  for (const p of m.players) if (p.team >= 0 && !p.waiting) spawn(m, p);
  if (m.mode === "bomb") {
    // One attacker at random starts with the bomb.
    const all = m.players.filter((p) => p.team === m.attack && !p.waiting);
    const here = all.filter((p) => !p.offline);
    const from = here.length ? here : all;
    const p = from[Math.floor(Math.random() * from.length)];
    if (p) m.pack = { by: p.id, from: "", wait: 0, x: p.x, y: p.y, z: p.z };
  }
  if (m.mode !== "hunt") return;
  const { depth, trail } = m.map;
  if (m.stage >= 4) {
    trail.phase = "fight";
    for (const p of m.players) p.z = 8;
    m.pickups = [-8, 8].map((x) => ({ x, z: 0 }));
    return encounter(m);
  }
  m.pickups = [0.55, 0.085].map((t, i) => {
    const z = depth + trail.length * t;
    return { x: trailX(m.map, z) + (i ? -1.9 : 2.3), z };
  });
  encounter(m);
}
function enemy(m, type, x, z, power, boss = false) {
  const guards = m.map.trail.phase === "guards";
  const n = m.players.filter((p) => !p.waiting).length;
  const id = (guards ? "guard-" : "mob-") + m.stage + "-" + m.bots.length;
  const hp = Math.round(power * (1 + 0.85 * (n - 1)) * huntLevels[m.level ?? 1].health);
  const radius = boss ? 1.35 : type === 1 ? 0.85 : 0.62;
  m.bots.push({
    id,
    type,
    x,
    z,
    y: 0,
    hp,
    max: hp,
    boss,
    rise: riseTicks(boss),
    radius,
    name: guardians[type],
    team: 1,
    slow: 0,
    frozen: 0,
    immune: 0,
    enraged: false,
    flash: 0,
    speed: 0,
    attack: 0.5 + m.bots.length * 0.4,
    yaw: Math.PI,
    wind: 0,
    windMax: 1,
    vx: 0,
    vz: 0,
    side: m.bots.length % 2 ? -1 : 1,
    turn: 0,
    stagger: 0,
    poise: Math.round((boss ? 90 + 70 * type : 48) * (1 + 0.42 * (n - 1))),
    down: 0,
    swing: 0,
    pose: "",
  });
}
// Who waits on the path and in the hall of each stage. Type 5 shoots, type 6 heals the others.
const lineups = [
  [0, 5, 0],
  [1, 0, 5, 6],
  [0, 6, 5, 1],
  [5, 1, 6, 0],
];
function encounter(m) {
  const { depth, trail } = m.map;
  const n = m.players.filter((p) => !p.waiting).length;
  const { extra } = huntLevels[m.level ?? 1];
  // Another attempt meets them in other places, but every player of a room sees the same.
  let seed = (m.game ?? 1) * 7919 + m.round * 104729 + m.stage * 31;
  for (const c of String(m.id)) seed = (seed * 31 + c.charCodeAt(0)) % 2147483647;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lineup = lineups[Math.min(m.stage, 3)];
  const first = Math.floor(roll() * lineup.length);
  const type = (i) => lineup[(i + first) % lineup.length];
  const near = (spread) => (roll() - 0.5) * spread;
  if (trail.phase === "guards") {
    const count = [2, 3, 3, 4][m.stage] + Math.floor(n / 2) + extra * (n > 2 ? 2 : 1);
    for (let i = 0; i < count; i++) {
      const z = depth + trail.length * (0.78 - (0.61 * i) / (count - 1)) + near(1.4);
      enemy(m, type(i), trailX(m.map, z) + (i % 2 ? 1.4 : -1.4) + near(0.8), z, 65);
    }
    return;
  }
  if (m.stage >= 4) return enemy(m, m.stage - 1, 0, -3, m.stage === 4 ? 1700 : 1900, true);
  if (m.stage === 3) enemy(m, 2, 0, -5, 1050, true);
  if (m.stage === 2) enemy(m, 1, 0, -5, 520, true);
  const count = [2, 2, 1, 0][m.stage] + n - 1 + extra * (n > 2 ? 2 : 1);
  for (let j = 0; j < count; j++)
    enemy(m, type(j), ((j % 3) - 1) * 3.4 + near(1.4), -1 - 4 * Math.floor(j / 3) + near(1.2), 65);
}
/** Halfway down, a boss shrugs everything off, throws the heroes back and calls for help. */
function enrage(m, b, heroes) {
  b.enraged = true;
  b.immune = 1.5;
  b.down = b.stagger = b.frozen = b.wind = b.swing = b.speed = b.vx = b.vz = 0;
  b.attack = 0.5;
  b.pose = "roar";
  emit(m, "roar", b);
  for (const p of heroes) {
    const d = distance(p, b);
    if (d > 6 || p.dash > 0) continue;
    p.cast = null;
    for (let i = 0; i < 6; i++)
      moveBody(p, m.map, ((p.x - b.x) / (d || 1)) * 0.5, ((p.z - b.z) / (d || 1)) * 0.5);
  }
  const helpers = Math.min(
    4,
    (m.level ?? 1) + Math.floor(m.players.filter((p) => !p.waiting).length / 3),
  );
  for (let i = 0; i < helpers; i++)
    enemy(m, i % 2 ? 6 : 5, (i % 2 ? 1 : -1) * (4 + (i > 1 ? 1.5 : 0)), b.z > 0 ? -5 : 4, 50);
}
function resetContributions(m) {
  m.podium = null;
  m.blood = false;
  for (const p of m.players) {
    p.kills = p.dealt = p.healed = p.objectives = 0;
    if (m.gun)
      Object.assign(p, { deaths: 0, assists: 0, heads: 0, best: 0, badges: {}, nemesis: "" });
  }
}
export function retry(m) {
  resetContributions(m);
  m.score[0] = m.stage;
  for (const p of m.players) p.waiting = false;
  m.winner = null;
  m.reason = "";
  round(m);
}
export function start(m) {
  // A group may go straight to a boss its host has opened.
  m.stage = (m.mode === "hunt" && m.from) || 0;
  m.score = [m.stage, 0];
  m.round = 0;
  m.winner = null;
  m.serial = 0;
  m.reason = "";
  m.size = m.players.filter((p) => p.team === 0).length;
  resetContributions(m);
  round(m);
}
export function finish(m, winner, reason = "") {
  m.phase = "done";
  m.winner = winner;
  m.reason = reason;
  m.pause = 0;
  if (!m.gun && !(m.mode === "hunt" && winner === 0)) return;
  // Freeze the lineup before anyone leaves. MVP first, prefer humans on ties.
  const score = (p) =>
    p.dealt + p.kills * 50 + p.healed * 1.5 + p.objectives * 150 + (p.assists ?? 0) * 25;
  m.podium = m.players
    .filter((p) => p.team === winner && p.team >= 0 && !p.waiting)
    .map(
      ({
        id,
        name,
        connection,
        outfit,
        kit,
        kills,
        dealt = 0,
        healed = 0,
        objectives = 0,
        bot,
        badges,
      }) => ({ id, name, connection, outfit, kit, kills, dealt, healed, objectives, bot, badges }),
    )
    .sort((a, b) => score(b) - score(a) || Number(!!a.bot) - Number(!!b.bot));
}
function point(m, team, why) {
  if (++m.score[team] >= goalOf(m)) finish(m, team, why);
}
function endRound(m, team, why = "") {
  point(m, team, why);
  m.why = why;
  if (m.phase !== "done") m.breakTime = 3;
}
// Fill a guardian's balance gauge. A full gauge drops it and opens it to extra damage.
function unbalance(m, b, amount) {
  if (!b.poise || b.down > 0 || b.hp <= 0) return;
  b.stagger = Math.min(b.poise, b.stagger + amount);
  if (b.stagger < b.poise) return;
  b.down = b.boss ? 4 : 2.2;
  b.wind = b.swing = b.speed = b.vx = b.vz = 0;
  emit(m, "stagger", b);
}
// A skill leaves its element on a guardian for 4 seconds. A matching one sets off a blend and uses up both.
function infuse(m, p, b) {
  if (m.mode !== "hunt" || b.hp <= 0) return;
  b.brand ??= swords.map(() => 0);
  b.brand[p.kit] = m.roundTick + Math.round(4 / DT);
  const i = blends.findIndex(
    ({ kits }) => kits.includes(p.kit) && kits.every((k) => b.brand[k] > m.roundTick),
  );
  if (i < 0) return;
  // Spend the marks of a whole pack, or one sweep would set off a blend per guardian.
  for (const v of m.bots)
    if (v.brand && distance(b, v) < 5) for (const k of blends[i].kits) v.brand[k] = 0;
  emit(m, "blend", p, b.x, 0, b.z);
  m.effects.at(-1).blend = i;
  if (i === 0) {
    for (const v of m.bots)
      if (v === b || (distance(b, v) < 3.5 + v.radius && visible(m, b, v))) hurt(m, p, v, 45, 0);
  } else if (i === 1) {
    b.slow = 3;
    unbalance(m, b, 60);
    hurt(m, p, b, 30, 0);
  } else {
    hurt(m, p, b, 30, 0);
    for (const v of m.players) {
      if (v.waiting || v.offline || v.hp <= 0 || v.hp >= v.max || distance(b, v) > 9) continue;
      const amount = Math.min(15, v.max - v.hp);
      v.hp += amount;
      emit(m, "heal", v, v.x, 1.7, v.z);
      m.effects.at(-1).amount = amount;
    }
  }
}
/** Books a gun kill for everyone involved and returns the badges it earned. */
function credit(m, p, a, head) {
  a.deaths++;
  const help = new Map();
  for (const w of a.wounds)
    if (w.by !== p.id && w.team !== a.team) help.set(w.by, (help.get(w.by) ?? 0) + w.amount);
  for (const v of m.players) if ((help.get(v.id) ?? 0) >= 30) v.assists++;
  // Taking down a mate, or yourself, earns nothing.
  if (p.team === a.team) return [];
  a.nemesis = p.id;
  p.burst = p.burst && p.multiAt === m.roundTick ? p.burst + 1 : 1;
  p.multi = p.multi && m.roundTick - p.multiAt <= 5 / DT ? p.multi + 1 : 1;
  p.multiAt = m.roundTick;
  p.life++;
  p.best = Math.max(p.best, p.life);
  p.headRun = head ? p.headRun + 1 : 0;
  if (head) p.heads++;
  const earned = {
    mega: p.multi >= 5,
    ultra: p.multi === 4,
    unstoppable: p.life === 10,
    triple: p.multi === 3,
    chainhead: p.headRun >= 2,
    mass: p.burst === 2,
    double: p.multi === 2,
    killer: p.life === 5,
    first: !m.blood,
    stopper: a.life >= 3,
    revenge: p.nemesis === a.id,
    long: distance(p, a) >= 40,
    head: head && p.headRun < 2,
  };
  m.blood = true;
  if (earned.revenge) p.nemesis = "";
  const list = Object.keys(badges).filter((k) => earned[k]);
  for (const k of list) p.badges[k] = (p.badges[k] ?? 0) + 1;
  return list;
}
function hurt(m, p, a, amount, weight = 1, head = false, kit = p.slot ? 4 : p.kit) {
  // Dropping the connection does not save anyone in a team match, which plays on.
  if (!a || a.hp <= 0 || a.rise > 0 || a.immune > 0 || (a.offline && !m.gun)) return 0;
  if (a.dash > 0) {
    // Slipping a real blow at the last moment opens a counter. Hazards do not count.
    if (!m.gun && weight && p.id && !a.focus) {
      a.focus = 1.8;
      emit(m, "evade", a);
    }
    return 0;
  }
  // Hazards carry no weight. There is no blow to turn aside.
  if (a.parry > 0 && weight) {
    p.slow = 1;
    a.focus = 1.8;
    unbalance(m, p, 45);
    emit(m, m.mode === "hunt" ? "deflect" : "parry", a);
    return 0;
  }
  if (a.down > 0) amount = Math.round(amount * 1.5);
  // A skill or a heavy blow breaks the healer's chant.
  if (a.pose === "mend" && a.wind > 0 && (p.cast || weight >= 1.5)) {
    a.wind = 0;
    a.attack = 2.5;
    emit(m, "stagger", a);
  }
  // Drawing every blow only works for a body that can take them.
  if (m.mode === "hunt" && a.team === 0 && a.kit === 2)
    amount = Math.round(amount * huntLevels[m.level ?? 1].armor);
  const absorbed = Math.min(a.shield || 0, amount);
  if (absorbed) a.shield -= absorbed;
  const damage = Math.min(a.hp, amount - absorbed);
  const friendly = !!m.gun && p.team === a.team;
  a.hp -= damage;
  if (damage && !friendly && (m.gun || (m.mode === "hunt" && a.team === 1)) && p.kit !== undefined)
    p.dealt = (p.dealt ?? 0) + damage;
  if (m.mode === "hunt" && a.team === 0) {
    emit(m, damage ? "wound" : "block", a, a.x, a.y + 1, a.z);
    Object.assign(m.effects.at(-1), { amount: damage || absorbed, big: !!p.boss });
  }
  if (damage && !friendly && p.id && p.kit !== undefined) {
    m.effects.push({
      id: ++m.serial,
      kind: "damage",
      actor: p.id,
      ...(m.mode === "hunt" && { to: a.id }),
      ...(!m.gun &&
        weight &&
        ((cuts[p.pose] && !styled(m, p)?.shot) ||
          (p.pose === "skill1" && (m.mode !== "hunt" || p.kit === 0 || p.kit === 3))) && {
          blade: true,
        }),
      age: 0,
      x: a.x + 0.48,
      y: a.y + (a.boss ? 3.25 : 1.8),
      z: a.z,
      amount: damage,
      big: weight > 1 || a.down > 0 || head,
    });
  }
  if (m.gun && damage) {
    a.calm = 0;
    // What the fallen player reads next to the replay.
    let wound = a.wounds.find((w) => w.by === p.id && w.kit === kit);
    if (!wound)
      a.wounds.push(
        (wound = { by: p.id, team: p.team, kit, hits: 0, heads: 0, amount: 0, far: 0 }),
      );
    wound.hits++;
    if (head) wound.heads++;
    wound.amount += damage;
    wound.far = Math.round(distance(p, a));
  }
  if (damage && m.mode === "hunt" && a.team === 1) {
    // Recoil only animates the mesh. Floor damage should not repeatedly launch a monster.
    a.recoilYaw = weight ? Math.atan2(a.x - p.x, a.z - p.z) : undefined;
  }
  if (damage || m.mode !== "hunt") a.flash = 0.16;
  unbalance(m, a, damage * weight);
  if (a.hp <= 0) {
    if (m.mode === "hunt" && a.team === 0) a.fellAt = m.roundTick;
    if (!friendly) p.kills = (p.kills || 0) + 1;
    emit(m, "out", a);
    Object.assign(m.effects.at(-1), {
      by: p.id,
      head,
      ...(m.gun && { kit, badges: credit(m, p, a, head) }),
    });
    a.killer = p.id ?? "";
    a.speed = 0;
    if (m.mode === "deathmatch" || m.mode === "duel") point(m, friendly ? 1 - a.team : p.team);
    if (["capture", "deathmatch", "duel"].includes(m.mode))
      // Long enough for the replay. A person can skip the second half.
      a.respawn = m.gun && !a.bot ? 5 : 2.5;
  }
  return damage;
}
/** A knife strikes on press. A grenade charges until an explicit release, never on input timeout. */
function lob(m, p, i, press) {
  // Another choice cuts a swing short. A throw always ends.
  if (p.hold === 3 && (press.one || press.two || press.swap || press.nade || press.smoke))
    p.throw = 0;
  if (p.throw > 0) {
    // A quick tap during the draw waits for the pin to come out.
    if (p.draw > 0) {
      p.draw = Math.max(0, p.draw - DT);
      return true;
    }
    const before = p.throw;
    p.throw = Math.max(0, p.throw - DT);
    if (before > toss.release && p.throw <= toss.release)
      p.hold === 3 ? stab(m, p, i) : release(m, p);
    if (!p.throw && p.hold !== 3) {
      p.hold = 0;
      p.attack = Math.max(p.attack, 0.25);
    }
    return true;
  }
  const pick =
    press.nade && p.nadeCD <= 0 ? 1 : press.smoke && p.smokeCD <= 0 ? 2 : press.knife ? 3 : 0;
  if (pick && pick !== p.hold) {
    p.charge = 0;
    p.hold = pick;
    p.draw = pick === 3 ? knife.draw : toss.draw;
    p.reload = 0;
    if (pick !== 3) emit(m, "pin", p);
  } else if (
    p.hold &&
    ((pick && pick !== 3) || press.swap || press.reload || press.one || press.two)
  ) {
    // Changed their mind: put it away. A number also picks the gun.
    p.hold = p.charge = 0;
    p.attack = Math.max(p.attack, 0.25);
    return !press.one && !press.two;
  }
  // The grapple needs a free hand, and must not wait for the throw.
  if (p.hold && press.hook) p.hold = p.charge = 0;
  if (!p.hold) return false;
  p.draw = Math.max(0, p.draw - DT);
  if (p.hold === 3) {
    if (p.draw > 0 || (!i.fire && !press.fire)) return true;
    emit(m, "throw", p);
  } else if (p.bot) {
    if (p.draw > 0 || !i.fire) return true;
    p.charge = toss.full;
  } else if (!press.lob || (!press.fire && !p.charge)) {
    p.charge = i.fire && (press.fire || p.charge) ? Math.min(toss.full, p.charge + DT) : 0;
    return true;
  }
  p.throw = toss.swing;
  p.immune = 0;
  return true;
}
/** The nearest foe in front of the blade. */
function stab(m, p, i) {
  const from = eye(m, p),
    tick = seenAt(m, p, i);
  let best = null,
    near = knife.reach;
  for (const t of m.players) {
    if (t.hp <= 0 || t.team !== 1 - p.team) continue;
    const at = poseAt(m, t, tick);
    const x = at.x - p.x,
      z = at.z - p.z,
      d = Math.hypot(x, z);
    if (d > near || Math.abs(at.y - p.y) > 1.3) continue;
    if (d > 0.5 && x * Math.sin(p.yaw) - z * Math.cos(p.yaw) < 0.6 * d) continue;
    const y = at.y + 0.92 - from.y,
      long = Math.max(0.01, Math.hypot(at.x - from.x, y, at.z - from.z));
    const dir = { x: (at.x - from.x) / long, y: y / long, z: (at.z - from.z) / long };
    if (rayMap(m.map, from, dir) < long) continue;
    near = d;
    best = [t, d > 0.01 && (x * Math.sin(t.yaw) - z * Math.cos(t.yaw)) / d > 0.4];
  }
  if (!best) {
    // Nobody there: the blade marks whatever stands in front of it.
    const dir = dirOf(p),
      far = rayMap(m.map, from, dir);
    if (far <= knife.reach)
      emit(m, "scratch", p, from.x + dir.x * far, from.y + dir.y * far, from.z + dir.z * far);
    return;
  }
  if (!hurt(m, p, best[0], best[1] ? knife.back : knife.damage, 1, false, 7)) return;
  emit(m, "stab", p);
  m.effects.at(-1).to = best[0].id;
}
function release(m, p) {
  const cloud = p.hold === 2;
  const speed = 6 + 13 * (p.charge / toss.full);
  p.charge = 0;
  if (cloud) p.smokeCD = smoke.cooldown;
  else p.nadeCD = grenade.cooldown;
  p.immune = 0;
  const d = dirOf({ yaw: p.yaw, pitch: Math.min(1.4, p.pitch + 0.12) }),
    from = eye(m, p);
  m.nades.push({
    id: ++m.serial,
    by: p.id,
    team: p.team,
    ...from,
    vx: d.x * speed + p.vx * 0.4,
    vy: d.y * speed,
    vz: d.z * speed + p.vz * 0.4,
    ttl: cloud ? smoke.fuse : grenade.fuse,
    smoke: cloud,
    radius: 0.14,
  });
  emit(m, "throw", p);
}
function splash(m, target, source, amount) {
  emit(m, "splash", target, target.x, target.y + eyeHeight(target) * 0.68, target.z);
  const hit = m.effects.at(-1);
  hit.amount = amount;
  hit.yaw = Math.atan2(target.x - source.x, target.z - source.z);
}
function grenadePower(d) {
  return grenade.damage * (1 - 0.8 * clamp((d - 1.3) / (grenade.radius - 1.3), 0, 1));
}
function burst(m, n) {
  m.effects.push({ id: ++m.serial, kind: "boom", actor: n.by, x: n.x, y: n.y, z: n.z, age: 0 });
  const p = m.players.find((v) => v.id === n.by);
  if (!p) return;
  const o = { x: n.x, y: n.y + 0.25, z: n.z };
  for (const t of m.players) {
    // Everyone in range, mates and the thrower too.
    if (t.team < 0 || t.waiting || t.hp <= 0) continue;
    const d = Math.max(0.01, Math.hypot(t.x - o.x, t.y + 0.92 - o.y, t.z - o.z));
    if (d > grenade.radius) continue;
    const dir = { x: (t.x - o.x) / d, y: (t.y + 0.92 - o.y) / d, z: (t.z - o.z) / d };
    if (rayMap(m.map, o, dir) < d) continue;
    const damage = hurt(m, p, t, Math.round(grenadePower(d)), 1.2, false, 5);
    if (damage) splash(m, t, o, damage);
    if (m.phase === "done") return;
  }
}
function fly(m) {
  for (const n of m.nades) {
    n.ttl -= DT;
    n.vy -= 18 * DT;
    const { x, z } = n;
    moveBody(n, m.map, n.vx * DT, n.vz * DT);
    // Anything short of the full step was a wall.
    if (Math.abs(n.x - x - n.vx * DT) > 1e-6) n.vx *= -0.45;
    if (Math.abs(n.z - z - n.vz * DT) > 1e-6) n.vz *= -0.45;
    const was = n.y;
    n.y += n.vy * DT;
    let floor = 0;
    for (const b of m.map.boxes) {
      if (Math.abs(n.x - b.x) >= b.w / 2 + 0.13 || Math.abs(n.z - b.z) >= b.d / 2 + 0.13) continue;
      if (!b.from || was >= b.from) floor = Math.max(floor, b.h);
      else if (n.y > b.from - 0.12) {
        n.y = b.from - 0.12;
        n.vy *= -0.4;
      }
    }
    if (n.y < floor + 0.12) {
      n.y = floor + 0.12;
      n.vy = Math.abs(n.vy) > 2 ? Math.abs(n.vy) * 0.38 : 0;
      n.vx *= 0.72;
      n.vz *= 0.72;
    }
  }
  const spent = m.nades.filter((n) => n.ttl <= 0);
  m.nades = m.nades.filter((n) => n.ttl > 0);
  for (const n of spent) {
    if (m.phase === "done") break;
    if (!n.smoke) {
      burst(m, n);
      // Cover still shields everyone from the blast that destroys it.
      if (m.field === "redrock") blastCover(m, n);
      continue;
    }
    const { x, z } = n,
      y = ground(n, m.map);
    m.smokes.push({ id: ++m.serial, x, y, z, ttl: smoke.last });
    emit(m, "smoke", { id: n.by }, x, y, z);
  }
  for (const c of m.smokes) c.ttl -= DT;
  m.smokes = m.smokes.filter((c) => c.ttl > 0);
}
/** Three zones. Standing alone in one fills it, passing through neutral if the other team owns it. */
function capture(m, alive) {
  for (const z of m.points) {
    const inside = alive.filter((p) => p.y < 1 && distance(z, p) <= ZONE);
    z.on = [0, 1].map((t) => inside.filter((p) => p.team === t).length);
    const lone = z.on[0] && z.on[1] ? 0 : z.on[0] - z.on[1];
    if (lone) {
      const pace = (100 / 6) * (1 + 0.5 * (Math.abs(lone) - 1));
      z.fill = clamp(z.fill + Math.sign(lone) * pace * DT, -100, 100);
    } else if (!z.on[0]) {
      // Left alone, it settles back to its owner or to neutral.
      const home = [100, -100][z.team] ?? 0;
      z.fill += clamp(home - z.fill, -8 * DT, 8 * DT);
    }
    const before = z.team;
    if (z.fill >= 99.999) z.team = 0;
    else if (z.fill <= -99.999) z.team = 1;
    else if ((z.team === 0 && z.fill <= 0) || (z.team === 1 && z.fill >= 0)) z.team = -1;
    if (z.team !== before && z.team >= 0) {
      for (const p of inside) if (p.team === z.team) p.objectives++;
      emit(m, "taken", inside.find((p) => p.team === z.team) ?? { id: "" }, z.x, 0.1, z.z);
    }
    if (z.team >= 0) m.score[z.team] = Math.min(100, m.score[z.team] + 0.4 * DT);
  }
  const top = m.score[0] >= m.score[1] ? 0 : 1;
  if (m.score[top] >= 100) finish(m, top);
}
/** Returns true while the fighter is busy with the bomb: no moving, no shooting. */
function handle(m, p, i) {
  const job = i.use ? usable(m, p) : null;
  if (!job) {
    p.use = 0;
    return false;
  }
  p.use += DT;
  p.immune = 0;
  if (p.use < bombTimes[job]) return true;
  p.use = 0;
  p.objectives++;
  if (job === "plant") {
    m.pack = null;
    m.bomb = { x: p.x, y: 0, z: p.z, ttl: bombTimes.fuse };
    emit(m, "planted", p);
  } else {
    emit(m, "defused", p);
    endRound(m, p.team, "Bom dijinakkan");
  }
  return true;
}
/** Hand the bomb to a mate close by, or put it down for someone to fetch. */
function give(m, p) {
  const { pack } = m;
  if (pack?.by !== p.id) return;
  const mate = m.players
    .filter((v) => v !== p && v.team === p.team && v.hp > 0 && !v.waiting && !v.offline)
    .filter((v) => distance(v, p) < 3.5 && Math.abs(v.y - p.y) < 1.5)
    .filter((v) => {
      // Not through a wall.
      const way = { x: v.x - p.x, y: v.y - p.y, z: v.z - p.z };
      return rayMap(m.map, { x: p.x, y: p.y + 1.4, z: p.z }, way) > 1;
    })
    .sort((a, b) => distance(a, p) - distance(b, p))[0];
  Object.assign(pack, { by: mate?.id ?? "", from: p.id, wait: 2 });
  if (!mate) pack.y = ground(p, m.map);
}
/** The bomb goes where its carrier goes, and drops when the carrier falls or leaves. */
function carry(m, alive) {
  const { pack } = m;
  if (!pack) return;
  pack.wait = Math.max(0, pack.wait - DT);
  const own = alive.find((p) => p.id === pack.by && !p.offline);
  if (own) return void Object.assign(pack, { x: own.x, y: own.y, z: own.z });
  if (pack.by) Object.assign(pack, { by: "", from: "", y: ground(pack, m.map) });
  const next = alive.find(
    (p) =>
      p.team === m.attack &&
      !p.offline &&
      !(pack.wait > 0 && p.id === pack.from) &&
      distance(p, pack) < 1.3 &&
      Math.abs(p.y - pack.y) < 1.2,
  );
  if (next) pack.by = next.id;
}
function bombRound(m, alive) {
  carry(m, alive);
  const { attack } = m,
    left = (t) => alive.some((p) => p.team === t);
  if (m.bomb) {
    m.bomb.ttl -= DT;
    if (m.bomb.ttl <= 0) {
      const { x, z } = m.bomb;
      m.effects.push({ id: ++m.serial, kind: "blast", actor: "", x, y: 0.3, z, age: 0 });
      for (const p of alive)
        if (Math.hypot(p.x - x, p.y, p.z - z) < bombTimes.reach) {
          splash(m, p, m.bomb, p.hp);
          p.hp = p.speed = 0;
          p.deaths++;
          emit(m, "out", p);
        }
      m.bomb = null;
      return endRound(m, attack, "Bom meledak");
    }
  } else m.clock -= DT;
  if (!left(1 - attack)) endRound(m, attack, "Tim bertahan tumbang");
  else if (!m.bomb && !left(attack)) endRound(m, 1 - attack, "Tim penyerang tumbang");
  else if (!m.bomb && m.clock <= 0) endRound(m, 1 - attack, "Waktu habis");
}
/** Out of time. The better score or the healthier team wins, otherwise nobody does. */
const lead = (a, b) => (a === b ? -1 : a > b ? 0 : 1);
const ahead = (m) => lead(...m.score.map(Math.floor));
function timeUp(m, alive) {
  if (!timeLimits[m.mode] || (m.clock -= DT) > 0) return;
  if (m.mode !== "elimination") return finish(m, ahead(m), "Waktu habis");
  const sum = (t, of) => alive.reduce((n, p) => n + (p.team === t ? of(p) : 0), 0);
  const left = lead(
    sum(0, () => 1),
    sum(1, () => 1),
  );
  const team =
    left < 0
      ? lead(
          sum(0, (p) => p.hp),
          sum(1, (p) => p.hp),
        )
      : left;
  if (team >= 0) endRound(m, team, "Waktu habis");
  else {
    m.why = "Waktu habis, seri";
    m.breakTime = 3;
  }
}
const dirOf = (p) => ({
  x: Math.sin(p.yaw) * Math.cos(p.pitch),
  y: Math.sin(p.pitch),
  z: -Math.cos(p.yaw) * Math.cos(p.pitch),
});
const eye = (m, p) => {
  const out = leanOf(p, m.map);
  return {
    x: p.x + Math.cos(p.yaw) * out,
    y: p.y + eyeHeight(p),
    z: p.z + Math.sin(p.yaw) * out,
  };
};
function gun(m, p, i, press) {
  const slot = press.one ? 0 : press.two ? 1 : press.swap ? 1 - p.slot : p.slot;
  if (slot !== p.slot) {
    p.slot = slot;
    p.reload = 0;
    // Each gun keeps its own delay, so the pistol is ready while the sniper still cycles.
    [p.attack, p.stow] = [Math.max(p.stow, 0.2), p.attack];
  }
  const w = weapons[p.slot ? 4 : p.kit];
  if (press.hook && m.map.air && p.hookCD <= 0) {
    const d = dirOf(p),
      a = eye(m, p),
      h = rayMap(m.map, a, d);
    if (h <= 38) {
      const x = a.x + d.x * (h + 0.42),
        z = a.z + d.z * (h + 0.42);
      p.hook = { x, y: Math.max(a.y + d.y * h + 1.4, ground({ x, z }, m.map) + 1.8), z };
      p.pull = 1.35;
      p.hookCD = 2.2;
      emit(m, "hook", p, p.hook.x, p.hook.y, p.hook.z);
    }
  }
  if (p.reload > 0) {
    p.reload -= DT;
    if (p.reload <= 0) p.ammo[p.slot] = w.ammo;
    return;
  }
  if ((press.reload || !p.ammo[p.slot]) && p.ammo[p.slot] < w.ammo) {
    p.reload = w.reload;
    emit(m, "reload", p);
    return;
  }
  if ((!i.fire && !press.fire) || p.attack > 0) return;
  p.ammo[p.slot]--;
  p.fired++;
  p.attack = w.delay;
  p.immune = 0;
  p.swing = 0.12;
  p.pose = "fire";
  const a = eye(m, p);
  const cone = spreadOf(w, p, i.aim, m.map);
  p.bloom = Math.min(1, p.bloom + 0.25);
  const tick = seenAt(m, p, i);
  const foes = m.players
    .filter((t) => t.hp > 0 && t.team === 1 - p.team)
    .map((t) => [t, poseAt(m, t, tick)]);
  const hits = new Map(),
    ends = [];
  for (let n = w.pellets ?? 1; n--;) {
    const shot = trace(m, p, w, a, cone, foes);
    ends.push(shot);
    if (!shot.target) continue;
    const sum = hits.get(shot.target) ?? { amount: 0, head: false };
    sum.amount += Math.round(w.damage * (shot.head ? w.head : 1));
    sum.head ||= shot.head && w.head > 1;
    hits.set(shot.target, sum);
  }
  // Every pellet in a shot sees the same cover.
  if (m.field === "redrock") damageCover(m, ends, w.damage);
  let to = null,
    head = false;
  for (const [t, sum] of hits)
    if (hurt(m, p, t, sum.amount, 1, sum.head)) {
      to = t.id;
      head = sum.head;
    }
  const round2 = (v) => Math.round(v * 100) / 100;
  emit(m, to ? "hit" : "shot", p, ends[0].x, ends[0].y, ends[0].z);
  Object.assign(m.effects.at(-1), {
    to,
    head,
    // Where every bullet stopped, and whether it stopped in a fighter.
    ends: ends.map((e) => [round2(e.x), round2(e.y), round2(e.z), e.target ? 1 : 0]),
  });
}
const breakable = (b) => b.kind === "masonry" || b.kind === "pier" || b.kind === "lintel";
function blastCover(m, n) {
  const hits = [];
  for (const cover of m.map.boxes) {
    if (!breakable(cover)) continue;
    // Measure to the closest face, even for long walls and suspended beams.
    const x = clamp(n.x, cover.x - cover.w / 2, cover.x + cover.w / 2) - n.x;
    const y = clamp(n.y, cover.from ?? 0, cover.h) - n.y;
    const z = clamp(n.z, cover.z - cover.d / 2, cover.z + cover.d / 2) - n.z;
    const d2 = x * x + y * y + z * z;
    if (d2 > grenade.radius ** 2) continue;
    // The unnormalised ray reaches the face at t = 1. Anything nearer blocks it.
    if (d2 && rayMap(m.map, n, { x, y, z }) < 1 - 1e-6) continue;
    hits.push({ cover, power: Math.round(1.6 * grenadePower(Math.sqrt(d2))) });
  }
  if (hits.length) damageCover(m, hits);
}
function damageCover(m, ends, damage) {
  const totals = coverDamage.get(m);
  const fallen = new Set();
  for (const { cover, power = damage } of ends) {
    if (!cover || !breakable(cover)) continue;
    const amount = (totals.get(cover) ?? 0) + power;
    totals.set(cover, amount);
    if (amount >= (cover.kind === "pier" ? 133 : 76)) fallen.add(cover);
  }
  if (!fallen.size) return;
  // A corner pier also brings down the spans resting on it.
  for (const b of fallen) {
    if (b.kind !== "pier") continue;
    for (const beam of m.map.boxes)
      if (
        beam.kind === "lintel" &&
        beam.from <= b.h &&
        Math.abs(b.x - beam.x) <= (b.w + beam.w) / 2 + 0.01 &&
        Math.abs(b.z - beam.z) <= (b.d + beam.d) / 2 + 0.01
      )
        fallen.add(beam);
  }
  m.broken ??= [];
  for (const b of fallen) m.broken.push(fields.redrock.boxes.indexOf(b));
  const map = breached(m.broken);
  openRoutes(m.map, map, fallen);
  m.map = map;
  if (m.pack && !m.pack.by) m.pack.y = ground(m.pack, map);
}
function trace(m, p, w, a, cone, foes) {
  const r = cone * Math.sqrt(Math.random()),
    turn = Math.random() * Math.PI * 2;
  const d = dirOf({
    yaw: p.yaw + (Math.cos(turn) * r) / Math.max(0.3, Math.cos(p.pitch)),
    pitch: p.pitch + Math.sin(turn) * r,
  });
  const contact = m.field === "redrock" ? {} : undefined;
  let best = Math.min(w.range, rayMap(m.map, a, d, contact)),
    target = null,
    head = false;
  for (const [who, t] of foes) {
    const x = t.x - a.x,
      y = t.y + 0.92 - t.crouch * 0.34 - a.y,
      z = t.z - a.z;
    const along = x * d.x + z * d.z + y * d.y;
    if (along <= 0 || along >= best) continue;
    // The body bends at the hips, so only what is above them moves out.
    const out = t.lean ? leanOf(t, m.map) * clamp((a.y + d.y * along - t.y) / 1.3, 0, 1) : 0;
    const off = Math.hypot(
      x + Math.cos(t.yaw) * out - d.x * along,
      z + Math.sin(t.yaw) * out - d.z * along,
    );
    if (off < 0.52 && Math.abs(y - d.y * along) < 0.95 - t.crouch * 0.3) {
      best = along;
      target = who;
      head = off < 0.38 && a.y + d.y * along - t.y > 1.2 - 0.45 * t.crouch;
    }
  }
  const cover = !target && best < w.range ? contact?.box : undefined;
  return { target, head, cover, x: a.x + best * d.x, y: a.y + best * d.y, z: a.z + best * d.z };
}
function visible(m, p, a) {
  const dist = Math.max(0.01, distance(p, a));
  return (
    rayMap(
      m.map,
      { x: p.x, y: 1, z: p.z },
      { x: (a.x - p.x) / dist, y: 0, z: (a.z - p.z) / dist },
    ) >= dist
  );
}
function protect(m, p, radius, heal, shield, cleanse = false) {
  for (const ally of m.players) {
    if (
      ally.team !== p.team ||
      ally.hp <= 0 ||
      ally.waiting ||
      ally.offline ||
      distance(ally, p) > radius
    )
      continue;
    ally.shield = Math.max(ally.shield, shield);
    if (cleanse) ally.slow = 0;
    const amount = Math.min(ally.max - ally.hp, heal);
    if (amount <= 0) continue;
    ally.hp += amount;
    if (ally !== p) p.healed = (p.healed ?? 0) + amount;
    emit(m, "heal", ally, ally.x, 1.7, ally.z);
    m.effects.at(-1).amount = amount;
  }
}

// What each dungeon role does on every frame of a cast, at 30 Hz. time also covers the recovery.
const moves = [
  // Fighter: close in, cut, burn the ground.
  [
    {
      time: 24,
      step(c, f) {
        if (f === 0) {
          c.dash(c.gap(2.6));
          c.pose("cut2", 11);
        }
        if (f === 5) c.sweep(3.8, c.part(0.4), -0.1);
        if (f === 11) c.pose("skill1", 13);
        if (f === 15) c.sweep(4.2, c.rest(0.4), -0.1);
      },
    },
    {
      time: 24,
      step(c, f) {
        if (f === 0) {
          c.dash(5.5);
          c.p.trail = 2.6;
          c.pose("rush", 9);
        }
        if (f === 9) {
          c.pose("skill2", 13);
          c.line(5.5, 2.2, c.part(1));
        }
      },
    },
    {
      time: 47,
      step(c, f) {
        const slice = c.part(1 / 6);
        if (f === 0) {
          c.dash(c.gap(4.1));
          c.pose("rush", 6);
        }
        if (f === 6) {
          c.pose("whirl", 8);
          c.sweep(6, slice, -1.1);
        }
        if (f === 14) {
          c.pose("launch", 11);
          c.p.vy = 16 * 24 * DT;
          c.sweep(6, slice, -1.1, (a) => {
            if (a.boss || !a.hp) return;
            a.wind = a.speed = a.swing = a.vx = a.vz = 0;
            a.air = 24;
            a.vy = c.p.vy;
          });
        }
        if (f === 25) {
          c.pose("skycut", 7);
          c.sweep(6, slice, -1.1);
        }
        if (f === 32) c.pose("plunge", 6);
        if (f !== 38) return;
        c.pose("skill3", 9);
        c.p.trail = 4;
        c.sweep(6, c.power - slice * 3, -1.1, null, 2);
      },
    },
  ],
  // Mage: slip away, then strike from far.
  [
    {
      time: 20,
      step(c, f) {
        if (f === 0) {
          c.dash(4.6);
          c.pose("rush", 8);
        }
        if (f !== 8) return;
        c.pose("skill1", 12);
        c.line(4.6, 1.7, c.power, (a) => c.emit("bolt", a));
      },
    },
    {
      time: 24,
      step(c, f) {
        if (f === 0) c.pose("chant", 10);
        if (f !== 10) return;
        c.pose("skill2", 14);
        c.chain(4, 10, c.power);
      },
    },
    {
      time: 46,
      step(c, f) {
        if (f === 0) c.pose("chant", 12);
        if (f === 12) c.pose("skill3", 32);
        if (f === 14 || f === 21 || f === 28 || f === 35)
          c.sweep(8, c.power / 4, -1.1, (a) => c.emit("bolt", a), 2);
      },
    },
  ],
  // Tanker: hold the front and draw the blows.
  [
    {
      time: 26,
      step(c, f) {
        if (f === 0) c.pose("brace", 9);
        if (f === 9) c.pose("skill1", 13);
        c.wave(f - 9, c.power, (a) => {
          a.slow = 2.4;
          if (a.boss || a.hp <= 0) return;
          a.frozen = 1.2;
          a.wind = a.swing = a.speed = a.vx = a.vz = 0;
        });
      },
    },
    {
      time: 22,
      step(c, f) {
        if (f === 0) c.pose("brace", 6);
        if (f !== 6) return;
        c.pose("skill2", 16);
        protect(c.m, c.p, 5, 0, 35);
        c.taunt(9);
        c.sweep(4, c.power, -1.1);
      },
    },
    {
      time: 32,
      step(c, f) {
        if (f === 0) {
          c.p.vy = 7;
          c.pose("vault", 11);
        }
        if (f === 11) c.pose("plunge", 4);
        if (f !== 15) return;
        c.pose("skill3", 14);
        protect(c.m, c.p, 6, 0, 50);
        c.taunt(9);
        c.sweep(6, c.power, -1.1, (a) => (a.slow = 4), 2);
      },
    },
  ],
  // Assassin: reach one target, bleed it, leave.
  [
    {
      time: 18,
      step(c, f) {
        const drain = (_, dealt) => (c.p.hp = Math.min(c.p.max, c.p.hp + Math.min(4, dealt)));
        if (f === 0) {
          c.dash(c.gap(3));
          c.pose("cut", 5);
        }
        if (f === 4) c.sweep(3.2, c.part(0.3), 0.1, drain);
        if (f === 5) c.pose("cut2", 5);
        if (f === 8) c.sweep(3.2, c.part(0.3), 0.1, drain);
        if (f === 10) c.pose("skill1", 8);
        if (f === 12) c.sweep(3.2, c.power - 2 * c.part(0.3), 0.1, drain);
      },
    },
    {
      time: 26,
      step(c, f) {
        if (f === 0) {
          const { target, travel } = c.behind(8.5);
          c.cast.to = target?.id;
          c.cast.land = Math.ceil(travel / 22 / DT) + 1;
          c.dash(travel, target);
          c.pose("vanish", c.cast.land);
        }
        if (f !== c.cast.land) return;
        c.pose("skill2", 10);
        // The marked one is struck from behind, whichever way the camera looks.
        const target = c.foes.find((a) => a.id === c.cast.to);
        if (target && distance(c.p, target) < 4) {
          if (c.strike(target, c.power)) c.p.focus = 0;
        } else c.sweep(2.6, c.power, -1.1);
      },
    },
    {
      time: 40,
      step(c, f) {
        const slice = c.part(1 / 6);
        if (f === 0) c.pose("chant", 9);
        if (f < 27) c.pull(7.5);
        if (f === 9 || f === 15 || f === 21) {
          c.pose("whirl", 6);
          c.sweep(5.5, slice, -1.1);
        }
        if (f !== 28) return;
        c.pose("skill3", 11);
        c.sweep(
          5.5,
          c.power - slice * 3,
          -1.1,
          (_, dealt) => {
            c.p.hp = Math.min(c.p.max, c.p.hp + Math.min(14, dealt));
          },
          2,
        );
      },
    },
  ],
  // Support: the first skill and the Ultimate only help the team.
  [
    {
      time: 20,
      step(c, f) {
        if (f === 0) c.pose("chant", 8);
        if (f !== 8) return;
        c.pose("skill1", 12);
        protect(c.m, c.p, c.sword.mend[0].radius, c.sword.mend[0].heal, 0, true);
      },
    },
    {
      time: 26,
      step(c, f) {
        if (f === 0) c.pose("chant", 8);
        if (f === 8) c.pose("skill2", 14);
        c.wave(f - 8, c.power, (a) => {
          if (a.boss) return;
          for (let n = 0; n < 8; n++) moveBody(a, c.m.map, c.fx * 0.45, c.fz * 0.45);
        });
      },
    },
    {
      time: 30,
      step(c, f) {
        if (f === 0) c.pose("chant", 14);
        if (f !== 14) return;
        const { radius, heal, shield, ttl } = c.sword.mend[2];
        c.pose("skill3", 16);
        protect(c.m, c.p, radius, heal, shield, true);
        c.m.zones.push({ x: c.p.x, z: c.p.z, owner: c.p.id, ttl, r: radius });
      },
    },
  ],
];

function dungeonCast(m, p, foes, sweep, chain) {
  const cast = p.cast;
  const sword = swords[p.kit];
  const power = sword.raid[cast.skill - 1];
  const fx = Math.sin(cast.yaw),
    fz = -Math.cos(cast.yaw);
  const ahead = (a) => (a.x - p.x) * fx + (a.z - p.z) * fz;
  const part = (share) => Math.floor(power * share);
  function strike(a, amount, extra) {
    const dealt = hurt(m, p, a, Math.round(amount * (p.focus > 0 ? 1.35 : 1)));
    if (!dealt) return false;
    infuse(m, p, a);
    extra?.(a, dealt);
    return true;
  }
  const c = {
    m,
    p,
    foes,
    sword,
    cast,
    power,
    fx,
    fz,
    sweep,
    chain,
    strike,
    part,
    rest: (share) => power - part(share),
    emit: (kind, a) => emit(m, kind, p, a.x, 1, a.z),
    pose(name, frames) {
      p.pose = name;
      p.swing = p.swingMax = frames * DT;
      emit(m, name, p);
    },
    dash(travel, target) {
      const d = target ? distance(p, target) : 0;
      p.dx = d ? (target.x - p.x) / d : fx;
      p.dz = d ? (target.z - p.z) / d : fz;
      p.dash = Math.max(0, travel) / 22;
    },
    /** How far to run before bumping into someone in front. */
    gap(travel) {
      for (const a of foes) {
        const d = distance(a, p);
        if (ahead(a) >= d * 0.72) travel = Math.min(travel, d - a.radius - 1);
      }
      return travel;
    },
    /** The nearest foe in front, and the way through it to its back. */
    behind(range) {
      const target = foes
        .filter((a) => distance(p, a) < range && ahead(a) >= 0.3 * distance(p, a))
        .filter((a) => visible(m, p, a))
        .sort((a, b) => distance(p, a) - distance(p, b))[0];
      return { target, travel: target ? distance(p, target) + target.radius + 1.1 : 4 };
    },
    /** Everyone along the path just travelled. */
    line(length, width, amount, extra) {
      let hit = false;
      // A wall may have cut the run short.
      const back = Math.min(length, distance(p, cast));
      for (const a of foes) {
        const along = clamp(ahead(a), -back, 1.2);
        const from = { x: p.x + fx * along, z: p.z + fz * along };
        if (distance(from, a) <= width + a.radius && visible(m, p, a))
          hit = strike(a, amount, extra) || hit;
      }
      if (hit) p.focus = 0;
    },
    /** Three bursts along the original aim. Each foe is hit once, and walls stop it. */
    wave(f, amount, extra) {
      if (f !== 0 && f !== 4 && f !== 8) return;
      if (!f) Object.assign(cast, { x: p.x, z: p.z, hit: [] });
      const reach = 1.45 + f * 0.72;
      const center = { x: cast.x + fx * reach, z: cast.z + fz * reach };
      if (visible(m, cast, center)) {
        emit(m, "rift", p, center.x, 0, center.z);
        for (const a of foes)
          if (
            !cast.hit.includes(a.id) &&
            distance(center, a) <= 2.05 + a.radius &&
            visible(m, cast, a) &&
            strike(a, amount, extra)
          )
            cast.hit.push(a.id);
      }
      if (f === 8 && cast.hit.length) p.focus = 0;
    },
    /** Guardians in reach leave the others alone for four seconds, a boss for two. */
    taunt(range) {
      for (const a of foes)
        if (distance(p, a) < range + a.radius && visible(m, p, a))
          a.taunt = { id: p.id, until: m.roundTick + Math.round((a.boss ? 2 : 4) / DT) };
    },
    pull(range) {
      for (const a of foes) {
        const d = distance(a, p);
        if (!a.boss && d > 1.6 && d < range && visible(m, p, a))
          moveBody(a, m.map, (p.x - a.x) * 0.08, (p.z - a.z) * 0.08);
      }
    },
  };
  const move = moves[p.kit][cast.skill - 1];
  move.step(c, cast.frame);
  if (++cast.frame >= move.time) p.cast = null;
}

function blade(m, p, i, press) {
  if (press.parry && p.guardCD <= 0) {
    p.parry = 0.46;
    p.charge = p.strike = p.queued = 0;
    p.guardCD = 2;
    emit(m, "parry", p);
  }
  const foes = (m.mode === "hunt" ? m.bots : m.players).filter(
    (a) => a.hp > 0 && !a.rise && a.team !== p.team && a.team >= 0 && !a.waiting,
  );
  const style = styled(m, p);
  // The body keeps facing its foe for the whole swing, wherever the camera looks.
  const heading = style && p.swing > 0 ? (p.face ?? p.yaw) : p.yaw;
  let fx = Math.sin(heading),
    fz = -Math.cos(heading);
  /** Turn towards the locked foe, or the best one near the middle of the view. */
  function face(reach) {
    p.face = p.yaw;
    let best = Infinity,
      pick;
    for (const a of foes) {
      const d = distance(p, a);
      const cos = ((a.x - p.x) * Math.sin(p.yaw) - (a.z - p.z) * Math.cos(p.yaw)) / (d || 1);
      if (d - (a.radius || 0.4) > reach || (cos < 0.2 && d > 4) || !visible(m, p, a)) continue;
      const score = a.id === i.target ? -1 : d + 5 * (1 - cos);
      if (score < best) [best, pick] = [score, a];
    }
    if (pick) p.face = Math.atan2(pick.x - p.x, p.z - pick.z);
    fx = Math.sin(p.face);
    fz = -Math.cos(p.face);
    return pick;
  }
  function shoot(c) {
    const target = face(style.shot);
    if (!target) return;
    const boost = p.focus > 0 ? 1.35 : 1;
    emit(m, "shot", p, target.x, target.y + (target.boss ? 2 : 1.2), target.z);
    if (!hurt(m, p, target, Math.round(c.power * style.power * boost), c.weight * style.weight))
      return;
    p.focus = 0;
    if (style.mend) return tend(target);
    // The third bolt jumps on to a neighbour.
    const next =
      p.pose === "cut3" &&
      foes.find(
        (a) => a !== target && a.hp > 0 && distance(a, target) < 4.5 && visible(m, target, a),
      );
    if (!next) return;
    emit(m, "bolt", p, next.x, 1, next.z);
    hurt(m, p, next, Math.round(c.power * style.power * 0.6), 0.6);
  }
  function tend(from) {
    const mate = m.players
      .filter((a) => a.hp > 0 && a.hp < a.max && !a.waiting && !a.offline && distance(a, p) < 10)
      .sort((a, b) => a.hp - b.hp)[0];
    if (!mate) return;
    const amount = Math.min(style.mend, mate.max - mate.hp);
    mate.hp += amount;
    if (mate !== p) p.healed = (p.healed ?? 0) + amount;
    emit(m, "heal", mate, mate.x, 1.7, mate.z);
    Object.assign(m.effects.at(-1), { amount, big: false });
  }
  const behind = (a) => {
    const d = distance(p, a) || 1;
    return ((p.x - a.x) * Math.sin(a.yaw) - (p.z - a.z) * Math.cos(a.yaw)) / d < -0.25;
  };
  function sweep(range, power, angle, extra, weight = 1) {
    const boost = p.focus > 0 ? 1.35 : 1;
    for (const a of foes) {
      const d = distance(p, a);
      if (
        d > range + (a.radius || 0.4) ||
        (a.x - p.x) * fx + (a.z - p.z) * fz < angle * d ||
        !visible(m, p, a)
      )
        continue;
      const stab = style?.back && !p.cast && behind(a);
      const blow = power * boost * (stab ? style.back : 1);
      const amount = hurt(m, p, a, Math.round(blow), stab ? Math.max(1.5, weight) : weight);
      if (!amount) continue;
      p.focus = 0;
      if (p.pose.startsWith("skill")) infuse(m, p, a);
      extra?.(a, amount);
    }
  }
  function swing(pose) {
    const c = cuts[pose];
    p.attack = p.swing = p.swingMax = c.time * (style?.time ?? 1);
    p.strike = c.hit;
    if (style) face(style.shot ?? 3.6);
    // Step up to a foe in front, never through it.
    p.lunge = style?.shot ? 0 : c.lunge;
    for (const a of foes) {
      const d = distance(p, a);
      if (d > 4.5 || (a.x - p.x) * fx + (a.z - p.z) * fz < 0.5 * d) continue;
      p.lunge = Math.min(p.lunge, Math.max(0, (d - (a.radius || 0.4) - 0.75) / 7));
    }
    p.immune = p.queued = p.charge = 0;
    p.pose = pose;
    emit(m, pose, p);
  }
  function chain(hops, reach, power) {
    const left = [...foes];
    const boost = m.mode === "hunt" && p.focus > 0 ? 1.35 : 1;
    let next = p;
    for (let n = 0; n < hops; n++) {
      const origin = next;
      next = left
        .filter((a) => distance(origin, a) < (n ? 7 : reach) && visible(m, origin, a))
        .sort((a, b) => distance(origin, a) - distance(origin, b))[0];
      if (!next) break;
      left.splice(left.indexOf(next), 1);
      if (hurt(m, p, next, Math.round(power * boost))) {
        if (boost > 1) p.focus = 0;
        infuse(m, p, next);
      }
      emit(m, "bolt", p, next.x, 1, next.z);
    }
  }
  // Remember a skill for a moment, so pressing it during a cut, a dodge or another skill still counts.
  const asked = [3, 1, 2].find((k) => press[skillKeys[k]] && p["cd" + k] <= BUFFER);
  if (asked) {
    p.want = asked;
    p.wantT = BUFFER;
  }
  if (p.cast) {
    // Many casts dash by themselves. A full timer means the player dodged on this step.
    if (press.dash && p.moveCD === 1.25) {
      p.cast = null;
      p.pose = "";
      p.swing = p.wantT = 0;
      p.attack = p.dash;
    } else dungeonCast(m, p, foes, sweep, chain);
    return;
  }
  const skill = p.wantT > 0 && p["cd" + p.want] <= 0 ? p.want : 0;
  // A skill outranks a plain cut: drop the swing and cast at once.
  if (skill && cuts[p.pose]) p.attack = p.strike = 0;
  // A dodge drops the current swing, so it is always a way out.
  if (p.dash > 0 && !p.pose.startsWith("skill")) {
    p.strike = p.charge = p.swing = 0;
    p.attack = Math.min(p.attack, p.dash);
  }
  if (p.strike > 0) {
    p.strike -= DT;
    if (p.strike < 0.001) {
      p.strike = 0;
      const c = cuts[p.pose];
      if (style?.shot) shoot(c);
      else
        sweep(
          c.range,
          c.power * (style?.power ?? 1),
          c.angle,
          null,
          c.weight * (style?.weight ?? 1),
        );
      if (m.phase === "done") return;
    }
  }
  if (press.fire) p.queued = 0.3;
  if (p.attack > 0 || p.parry > 0) return;
  if (!skill) {
    if (p.charge > 0) {
      if (i.fire && p.charge < 1.7) p.charge += DT;
      else if (p.charge >= 0.45) swing(p.charge >= 1.1 ? "heavy2" : "heavy1");
      else p.charge = 0;
    } else if (p.queued > 0) {
      p.combo = p.comboT > 0 ? (p.combo + 1) % 3 : 0;
      swing(combo[p.combo]);
      p.comboT = p.attack + 0.45;
    } else if (i.fire && p.dash <= 0) p.charge = DT;
    return;
  }
  p.strike = p.charge = p.comboT = p.queued = p.wantT = 0;
  p["cd" + skill] = swordCooldown[skill - 1];
  p.immune = 0;
  if (m.mode === "hunt") {
    face(9);
    p.cast = { skill, frame: 0, yaw: p.face, x: p.x, z: p.z };
    p.attack = moves[p.kit][skill - 1].time * DT;
    dungeonCast(m, p, foes, sweep, chain);
    return;
  }
  p.attack = p.swing = p.swingMax = skill === 3 ? 1 : skill === 2 ? 0.72 : 0.58;
  p.pose = "skill" + skill;
  emit(m, p.pose, p);
  release(skill, swords[p.kit].damage[skill - 1]);
  function release(skill, power) {
    const sword = swords[p.kit];
    if (skill === 3) {
      sweep(
        sword.radius,
        power,
        -1.1,
        (a, dealt) => {
          if (p.kit === 1) emit(m, "bolt", p, a.x, 1, a.z);
          if (p.kit === 2) a.slow = 4;
          if (p.kit === 3) {
            p.hp = Math.min(p.max, p.hp + Math.min(14, dealt));
            if (!a.boss)
              for (let n = 0; n < 8 && distance(a, p) > 1.6; n++)
                moveBody(a, m.map, (p.x - a.x) * 0.15, (p.z - a.z) * 0.15);
          }
        },
        2,
      );
      if (p.kit === 0) p.trail = 4;
      if (p.kit === 2) protect(m, p, sword.radius, 0, 50);
      if (p.kit === 4) protect(m, p, sword.radius, 45, 0);
    } else if (skill === 1) {
      if (p.kit === 0) sweep(4, power, -0.4);
      if (p.kit === 1) {
        sweep(5, power, 0.65);
        p.dash = 0.18;
        p.dx = fx;
        p.dz = fz;
      }
      if (p.kit === 2) sweep(4.2, power, 0.16, (a) => (a.slow = 2.4));
      if (p.kit === 3)
        sweep(3.6, power, 0.25, (_, amt) => (p.hp = Math.min(100, p.hp + Math.min(12, amt))));
      if (p.kit === 4) {
        protect(m, p, 4, 28, 0);
        sweep(3, power, -1.1);
      }
    } else {
      if (p.kit === 0) {
        sweep(2.6, power, -1.1);
        p.trail = 2.6;
      }
      if (p.kit === 1) chain(3, 7, power);
      if (p.kit === 2) {
        protect(m, p, 3, 0, 35);
        sweep(3, power, -1.1);
      }
      if (p.kit === 3) {
        sweep(6, power, 0.8);
        p.dash = 0.28;
        p.dx = fx;
        p.dz = fz;
      }
      if (p.kit === 4)
        sweep(5.5, power, -1.1, (a) => {
          for (let n = 0; n < 8; n++)
            moveBody(
              a,
              m.map,
              ((a.x - p.x) / Math.max(0.1, distance(a, p))) * 0.45,
              ((a.z - p.z) / Math.max(0.1, distance(a, p))) * 0.45,
            );
        });
    }
  }
}
// Additional impact centers are locked with the first mark, even if the target dodges.
function windup(b, target, rage, d, fx, fz) {
  b.aim = { x: target.x, z: target.z };
  b.marks = [];
  b.turn++;
  b.area = b.boss ? (rage ? 3.25 : 2.7) : 1.85;
  if (b.type === 5) {
    // The arrow flies on through the mark, so step aside instead of back.
    b.pose = "shoot";
    b.windMax = 1;
    b.area = 0.95;
    for (let far = 1.6; far < 12; far += 1.6)
      if (Math.abs(far - d) > 0.8) b.marks.push({ x: b.x + fx * far, z: b.z + fz * far });
  } else if (b.type === 6) {
    b.pose = "throw";
    b.windMax = 1.1;
    b.area = 1.6;
  } else if (b.type === 0) {
    b.pose = "claw";
    b.windMax = 0.8;
  } else if (b.type === 3 || (b.type === 4 && b.turn % 2 === 1)) {
    // Ice closes a ring around the target. The eclipse leaves diagonal escape lanes.
    const ice = b.type === 3;
    b.pose = ice ? "throw" : "slam";
    b.windMax = rage ? 0.96 : 1.24;
    b.area = ice ? 1.7 : 2;
    const count = ice ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const angle = (i * 2 * Math.PI) / count + (ice ? b.turn * 0.48 : 0);
      b.marks.push({ x: target.x + Math.cos(angle) * 4, z: target.z + Math.sin(angle) * 4 });
    }
  } else if (b.type === 1) {
    b.pose = "throw";
    b.windMax = rage ? 0.8 : 0.96;
    if (b.boss && b.turn % 2 === 0) {
      b.windMax += 0.22;
      b.area = rage ? 2.25 : 2;
      for (const offset of [-3.6, 3.6])
        b.marks.push({ x: target.x - fz * offset, z: target.z + fx * offset });
    }
  } else if (b.turn % 3 === 0 && d < b.radius + 3) {
    b.pose = "spin";
    b.windMax = rage ? 0.86 : 1.08;
    b.area = b.radius + 2.9;
    b.aim = { x: b.x, z: b.z };
  } else if (d > b.radius + 2.6 || b.turn % 2 === 0) {
    b.pose = "fissure";
    b.windMax = rage ? 0.84 : 1.12;
    b.area = rage ? 2.25 : 1.9;
    // Continue through the marked spot so stepping sideways is safer than retreating.
    for (let offset = 2.8; offset < d - 1.6; offset += 2.8)
      b.marks.push({ x: target.x - fx * offset, z: target.z - fz * offset });
    b.marks.push({ x: target.x + fx * 2.8, z: target.z + fz * 2.8 });
  } else {
    b.pose = "slam";
    b.windMax = rage ? 0.68 : 0.92;
  }
  b.wind = b.windMax;
}
/** The healer would rather mend a wounded guardian than fight. */
function chant(m, b) {
  if (b.type !== 6 || !m.bots.some((v) => wounded(b, v))) return false;
  Object.assign(b, { pose: "mend", windMax: 1.9, wind: 1.9, area: 0, marks: [] });
  b.aim = { x: b.x, z: b.z };
  b.turn++;
  emit(m, "wind", b);
  return true;
}
const wounded = (b, v) =>
  v !== b && v.hp > 0 && !v.rise && v.hp < v.max * 0.85 && distance(b, v) < 11;
function monster(m, b, heroes) {
  if (b.hp <= 0 || !heroes.length) return;
  if (b.rise > 0) {
    if (b.rise === riseTicks(b.boss)) {
      if (m.map.trail.phase === "guards" && heroes.every((p) => distance(p, b) > 18)) return;
      emit(m, "emerge", b);
    }
    b.rise--;
    return;
  }
  for (const k of ["attack", "slow", "flash", "swing", "immune"]) b[k] = Math.max(0, b[k] - DT);
  if (b.boss && !b.enraged && b.hp < b.max / 2) enrage(m, b, heroes);
  if (b.immune > 0) return;
  if (b.air > 0) {
    b.y += (b.vy - 16 * DT) * DT;
    b.vy -= 32 * DT;
    if (--b.air === 0) b.y = b.vy = 0;
    return;
  }
  if (b.down > 0) {
    b.down = Math.max(0, b.down - DT);
    if (!b.down) b.stagger = 0;
    return;
  }
  if (b.frozen > 0) {
    b.frozen = Math.max(0, b.frozen - DT);
    return;
  }
  b.stagger = Math.max(0, b.stagger - 3 * DT);
  const nearest = heroes.reduce((t, v) => (distance(v, b) < distance(t, b) ? v : t));
  // An archer looks past the front line, for whoever stands furthest within its reach.
  const back =
    b.type === 5 &&
    heroes
      .filter((v) => distance(v, b) <= 10 && visible(m, b, v))
      .sort((t, v) => distance(v, b) - distance(t, b))[0];
  const a =
    (b.taunt?.until > m.roundTick && heroes.find((v) => v.id === b.taunt.id && v.hp > 0)) ||
    back ||
    nearest;
  if (m.map.trail.phase === "guards" && !b.awake) {
    if (b.hp === b.max && distance(nearest, b) > 10) return;
    b.awake = true;
  }
  const rage = b.boss && b.hp < b.max / 2;
  const { damage, tempo, crowd } = huntLevels[m.level ?? 1];
  // A group shares the blows and can lift each other up, so each one lands harder.
  const blow =
    damage * (1 + crowd[Number(m.stage >= 4)] * (m.players.filter((p) => !p.waiting).length - 1));
  const ranged = [1, 3, 5, 6].includes(b.type);
  const reach = ranged ? 10 : b.type >= 2 ? 12 : b.radius + 2.6;
  const target = b.wind > 0 ? b.aim : a;
  const d = distance(target, b) || 0.01;
  const fx = (target.x - b.x) / d,
    fz = (target.z - b.z) / d;
  const spinning = b.wind > 0 && b.pose === "spin";
  const angle = spinning ? 0 : Math.atan2(fx, -fz) - b.yaw;
  b.yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-14 * DT));
  const clear = visible(m, b, target);
  let forward = 0,
    strafe = 0;
  if (b.wind > 0) {
    b.wind = Math.max(0, b.wind - DT);
    // Commit to the marked spot. A dodge after the warning must still work.
    if ((b.pose === "claw" || b.pose === "slam") && b.wind < 0.2 && clear)
      forward = clamp((d - b.radius - 0.55) / DT, 0, rage ? 17 : 13);
    if (!b.wind) {
      b.swing = 0.42;
      b.attack = (rage ? 0.72 : 1.08) / tempo;
      b.side *= -1;
      if (b.pose === "mend") {
        b.attack = 3;
        for (const v of m.bots) {
          if (!wounded(b, v)) continue;
          const amount = Math.min(v.max - v.hp, Math.round(v.max * (v.boss ? 0.04 : 0.3)));
          v.hp += amount;
          emit(m, "mend", v, v.x, v.boss ? 3.2 : 2, v.z);
          m.effects.at(-1).amount = amount;
        }
        return;
      }
      const centers = [b.aim, ...b.marks];
      for (const t of heroes)
        if (clear && centers.some((v) => distance(v, t) < b.area) && visible(m, b, t))
          hurt(m, b, t, Math.round((b.boss ? 29 + Math.max(0, b.type - 2) * 4 : 14) * blow));
      emit(m, "slam", b, b.aim.x, 0, b.aim.z);
    }
  } else if (b.attack <= 0 && chant(m, b)) {
    b.speed = 0;
  } else if (d <= reach && clear && b.attack <= 0) {
    emit(m, "wind", b);
    windup(b, a, rage, d, fx, fz);
    // Enraged, every other blow also marks the rest of the group, or where a lone hero is heading.
    if (rage && b.turn % 2) {
      if (heroes.length === 1) b.marks.push({ x: a.x + a.vx * 0.7, z: a.z + a.vz * 0.7 });
      for (const v of heroes) if (v !== a) b.marks.push({ x: v.x, z: v.z });
    }
    b.wind = b.windMax /= tempo;
  } else if (b.swing < 0.22) {
    const pace = (rage ? 6 : b.type === 1 ? 3.8 : b.boss ? 5.2 : 4.6) * (b.slow > 0 ? 0.35 : 1);
    if (!clear || d > reach) forward = pace;
    else {
      forward = clamp(
        (d - (b.type === 5 ? 8.5 : ranged ? 6.5 : b.radius + 1.55)) * 2,
        -pace * 0.72,
        pace * 0.72,
      );
      strafe = b.side * pace * (ranged ? 0.66 : 0.39);
    }
  }
  let vx = fx * forward - fz * strafe,
    vz = fz * forward + fx * strafe;
  for (const other of m.bots) {
    if (other === b || other.hp <= 0 || other.rise) continue;
    const gap = distance(b, other);
    const overlap = b.radius + other.radius + 0.36 - gap;
    if (overlap > 0) {
      vx += (gap ? (b.x - other.x) / gap : b.side) * overlap * 4;
      vz += (gap ? (b.z - other.z) / gap : 0) * overlap * 4;
    }
  }
  const gain = 1 - Math.exp(-(b.wind > 0 || b.swing > 0 ? 35 : 13) * DT);
  b.vx += (vx - b.vx) * gain;
  b.vz += (vz - b.vz) * gain;
  const ox = b.x,
    oz = b.z;
  moveBody(b, m.map, b.vx * DT, b.vz * DT);
  if (!b.wind && forward > 0 && Math.hypot(b.x - ox, b.z - oz) < Math.hypot(b.vx, b.vz) * DT * 0.45)
    moveBody(b, m.map, -fz * forward * b.side * DT, fx * forward * b.side * DT);
  b.vx = (b.x - ox) / DT;
  b.vz = (b.z - oz) / DT;
  b.speed = Math.hypot(b.vx, b.vz);
}
function dungeon(m, alive) {
  const { trail, depth } = m.map;
  for (const p of alive) {
    if (p.hp >= p.max) continue;
    const i = m.pickups.findIndex((orb) => distance(orb, p) < 1.35);
    if (i < 0) continue;
    m.pickups.splice(i, 1);
    const amount = Math.min(30, p.max - p.hp);
    p.hp += amount;
    emit(m, "heal", p, p.x, 1.7, p.z);
    m.effects.at(-1).amount = amount;
  }
  if (trail.phase === "open" && alive.some((p) => p.z <= depth - 0.39)) {
    trail.phase = "fight";
    m.bots = [];
    encounter(m);
  }
  for (const p of m.players) {
    if (p.hp > 0 || p.waiting || p.offline) continue;
    // Standing by is enough, but not while fighting. A Support works twice as fast.
    const helpers = alive.filter(
      (a) => a.hp > 0 && a.swing <= 0 && a.dash <= 0 && distance(a, p) < rescue.range,
    );
    const pace = helpers.length ? (helpers.some((a) => a.kit === 4) ? 2 : 1) : -0.5;
    p.rescue = clamp(p.rescue + (pace * DT) / rescue.time, 0, 1);
    if (p.rescue < 1) continue;
    for (const a of helpers) a.healed = (a.healed ?? 0) + Math.round(rescue.hp / helpers.length);
    Object.assign(p, { hp: rescue.hp, immune: 2, rescue: 0, fellAt: undefined, cast: null });
    Object.assign(p, { pose: "", killer: "", y: 0, vy: 0, vx: 0, vz: 0, shield: 0 });
    for (const k of ["swing", "attack", "strike", "charge", "queued", "wantT", "parry", "dash"])
      p[k] = 0;
    for (const k of ["slow", "flash", "lunge", "trail", "focus"]) p[k] = 0;
    emit(m, "revive", p);
  }
  for (const b of m.bots) monster(m, b, alive);
  if (m.stage === 1 && trail.phase === "fight" && m.roundTick % 30 === 0)
    for (const p of alive)
      if (Math.abs(p.z) < 2 && Math.abs(p.x) < 2) hurt(m, { team: 1 }, p, 15, 0);
  if (!m.players.some((p) => !p.waiting && p.hp > 0)) return finish(m, 1, "Kelompok tumbang");
  if (m.bots.some((b) => b.hp > 0)) return;
  if (trail.phase === "guards") trail.phase = "open";
  else if (trail.phase === "fight") {
    point(m, 0);
    trail.phase = "exit";
  }
  if (
    trail.phase === "exit" &&
    m.phase !== "done" &&
    alive.some((p) => p.hp > 0 && Math.abs(p.x) < 2.5 && p.z < -depth + 1.9)
  )
    m.breakTime = 1;
}

export function tick(m, inputs) {
  if (m.phase !== "play" || m.pause > 0) return;
  if (m.intro > 0) {
    m.intro = Math.max(0, m.intro - DT);
    return;
  }
  m.effects = m.effects.filter((e) => (e.age += DT) < 0.34);
  m.zones = m.zones.filter((z) => (z.ttl -= DT) > 0);
  if (m.breakTime > 0) {
    for (const p of m.players) {
      if (p.team < 0 || p.waiting) continue;
      p.speed = p.vx = p.vy = p.vz = 0;
      p.charge = p.strike = 0;
      for (const k of ["swing", "flash", "slide", "dash", "parry"]) p[k] = Math.max(0, p[k] - DT);
    }
    m.breakTime -= DT;
    if (m.breakTime <= 0) {
      if (m.mode === "hunt") {
        m.stage++;
        for (const p of m.players) p.waiting = false;
      }
      if (m.mode === "elimination" && m.round >= eliminationRounds)
        return finish(m, ahead(m), "Ronde terakhir selesai");
      round(m);
    }
    return;
  }
  // Take turns going first, or one team would win every exchange that lands on the same step.
  const order = m.gun && m.roundTick % 2 ? [...m.players].reverse() : m.players;
  for (const p of order) {
    if (p.team < 0 || p.waiting) continue;
    if (p.offline) {
      p.immune = Math.max(0, p.immune - DT);
      continue;
    }
    if (p.hp <= 0) {
      inputs.delete(p.id);
      if (p.respawn > 0 && (p.respawn -= DT) <= 0) spawn(m, p);
      continue;
    }
    p.bloom = Math.max(0, p.bloom - 1.2 * DT);
    // Out of the fight for a while, a gunner recovers. Modes with one life per round stay strict.
    if (m.gun) p.calm += DT;
    if (m.gun && (m.mode === "capture" || m.mode === "deathmatch")) {
      if (p.calm > 5 && p.hp < p.max && m.roundTick % 2 === 0 && ++p.hp === p.max) p.wounds = [];
    }
    for (const k of [
      "attack",
      "stow",
      "guardCD",
      "parry",
      "hookCD",
      "slow",
      "trail",
      "flash",
      "immune",
      "swing",
      "cd1",
      "cd2",
      "cd3",
      "comboT",
      "queued",
      "focus",
      "nadeCD",
      "smokeCD",
    ])
      p[k] = Math.max(0, p[k] - DT);
    // A skill pressed during a cast waits for it to end.
    if (!p.cast) p.wantT = Math.max(0, p.wantT - DT);
    const i = inputs.get(p.id);
    const active = i && i.ticks-- > 0;
    let cmd = active ? i : { x: 0, z: 0 },
      press = active ? i.press : {};
    if (active) {
      // How many steps this input has driven, so the client knows where to resume its prediction.
      p.held = p.ack === i.seq ? p.held + 1 : 1;
      p.ack = i.seq;
      p.yaw = i.yaw;
      p.pitch = i.pitch;
      i.press = {};
    } else if (i) inputs.delete(p.id);
    if (press.give) give(m, p);
    if (m.mode === "bomb" && handle(m, p, cmd)) {
      cmd = { x: 0, z: 0 };
      press = {};
    }
    if (m.phase === "done") return;
    if (m.breakTime > 0) break;
    beginMove(p, cmd, press, m.map, m.gun);
    if (m.gun) {
      if (!lob(m, p, cmd, press)) gun(m, p, cmd, press);
    } else blade(m, p, cmd, press);
    if (m.phase === "done") return;
    motion(p, cmd, m.map, m.gun, DT);
    if (p.face != null && p.swing <= 0 && !p.cast) p.face = null;
    if (p.trail > 0 && m.roundTick % 6 === 0) m.zones.push({ x: p.x, z: p.z, owner: p.id, ttl: 2 });
  }
  if (m.breakTime > 0) return;
  m.roundTick = (m.roundTick || 0) + 1;
  if (m.gun) remember(m);
  fly(m);
  if (m.phase === "done") return;
  // A dropped gunner still stands on the field, so the round is not lost before the body falls.
  const alive = m.players.filter(
    (p) => p.team >= 0 && !p.waiting && p.hp > 0 && (m.gun || !p.offline),
  );
  if (m.mode === "capture") {
    capture(m, alive);
  } else if (m.mode === "bomb") {
    bombRound(m, alive);
  } else if (m.mode === "hunt") {
    dungeon(m, alive);
  } else if (m.mode !== "duel" && m.mode !== "deathmatch") {
    const team = alive[0]?.team;
    if (alive.every((p) => p.team === team)) {
      if (team != null) endRound(m, team);
      else m.breakTime = 3;
    }
  }
  if (m.phase === "play" && m.breakTime <= 0) timeUp(m, alive);
  if (m.roundTick % 12 === 0) {
    // Zones with a radius are sanctuaries. The rest is fire.
    for (const a of alive) {
      const z = m.zones.find((z) => z.r && distance(a, z) < z.r);
      // The same step may just have killed this hero.
      const amount = z && a.hp > 0 ? Math.min(3, a.max - a.hp) : 0;
      if (amount <= 0) continue;
      a.hp += amount;
      const owner = m.players.find((p) => p.id === z.owner);
      if (owner && owner !== a) owner.healed = (owner.healed ?? 0) + amount;
      emit(m, "heal", a, a.x, 1.7, a.z);
      Object.assign(m.effects.at(-1), { amount, big: false });
    }
    for (const a of [...m.bots, ...alive]) {
      const z = m.zones.find((z) => !z.r && z.owner !== a.id && distance(a, z) < 1.55);
      const owner = z && m.players.find((p) => p.id === z.owner);
      if (owner && owner.team !== a.team && m.phase === "play" && !m.breakTime)
        if (hurt(m, owner, a, 10, 0)) infuse(m, owner, a);
    }
  }
}
