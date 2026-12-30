import { fields } from "./arena-maps.mjs";
export { fields, gunMaps, playable } from "./arena-maps.mjs";
// Metres, Y up. The renderer and authoritative simulation share the same solid bounds.
// spread is the hip-fire cone in radians. head multiplies damage. kick lifts the aim per shot.
// pace scales the carrier's speed: light guns run, heavy ones trudge.
export const weapons = [
  {
    name: "Assault Rifle",
    ammo: 30,
    damage: 19,
    delay: 0.135,
    reload: 1.55,
    range: 62,
    tint: "#f08637",
    spread: 0.024,
    head: 1.6,
    kick: 0.0075,
    pace: 1,
  },
  {
    name: "SMG",
    ammo: 36,
    damage: 13,
    delay: 0.085,
    reload: 1.2,
    range: 29,
    tint: "#2ec7ae",
    spread: 0.034,
    head: 1.5,
    kick: 0.0048,
    pace: 1.05,
  },
  {
    name: "Shotgun",
    ammo: 6,
    damage: 13,
    pellets: 8,
    delay: 0.88,
    reload: 2,
    range: 18,
    tint: "#fb5340",
    spread: 0.062,
    head: 1,
    kick: 0.03,
    pace: 1,
  },
  {
    name: "Sniper",
    ammo: 5,
    damage: 95,
    delay: 1.35,
    reload: 2.2,
    range: 78,
    tint: "#7ea985",
    spread: 0.055,
    head: 2,
    kick: 0.034,
    pace: 0.92,
  },
  {
    name: "Pistol",
    ammo: 12,
    damage: 23,
    delay: 0.29,
    reload: 1,
    range: 35,
    tint: "#bccde1",
    spread: 0.014,
    head: 1.7,
    kick: 0.012,
    pace: 1.08,
  },
];
// First five entries follow the sword roles. The last one restores the player's look.
export const dungeonOutfits = [
  "Kesatria Surya",
  "Penyihir Bulan",
  "Benteng Embun",
  "Bayang Gerhana",
  "Penjaga Fajar",
  "Kostum sendiri",
];
export const outfits = [
  "Garuda Elite",
  "Shadow Recon",
  "Cyber Rush",
  "Komando Nusantara",
  "Barong Inferno",
];
export const eyeHeight = (p) => 1.42 - 0.7 * p.crouch - 0.08 * Math.abs(p.lean);
/** How far the head is out to the right, in metres. A wall beside it stops the lean. */
export function leanOf(p, map) {
  if (Math.abs(p.lean) < 0.01) return 0;
  const side = Math.sign(p.lean);
  const dir = { x: Math.cos(p.yaw) * side, y: 0, z: Math.sin(p.yaw) * side };
  let room = rayMap(map, { x: p.x, y: p.y + eyeHeight(p), z: p.z }, dir);
  for (const [k, edge] of [
    ["x", map.wall],
    ["z", map.depth],
  ])
    if (Math.abs(dir[k]) > 1e-6)
      room = Math.min(room, (edge - p[k] * Math.sign(dir[k])) / Math.abs(dir[k]));
  return side * clamp(Math.abs(p.lean) * 0.55, 0, Math.max(0, room - 0.12));
}
/** Use the same cone for the reticle and the relay. Standing still or crouching keeps it tight. */
export function spreadOf(w, p, aim, map) {
  const base = w.pellets ? (aim ? 0.72 : 1) : aim ? 0.4 * p.bloom : 0.5 + 0.8 * p.bloom;
  const slide = p.slide * 2 * (aim ? 0.12 : 0.32);
  // Pellets already spread. A slide has its own penalty.
  const loose =
    w.pellets || p.slide > 0 ? 0 : p.vy ? (map.air ? 1 : 1.6) : clamp((p.speed - 1.5) / 6.5, 0, 1);
  const duck = p.slide > 0 || p.vy ? 1 : 1 - 0.3 * p.crouch;
  return w.spread * (base + slide + loose * (aim ? 0.35 : 0.9)) * duck;
}
/** Boots carry this far at a run. Walking and crouching stay silent. */
export const loud = (p) => p.speed > 6.8 && !p.vy && !p.slide;
/** Thrown from the hand, bounces, then bursts. Walls shield. */
export const grenade = { fuse: 1.7, radius: 5.5, damage: 90, cooldown: 9 };
/** `grow` is how long the cloud takes to fill its radius. */
export const smoke = { fuse: 1.3, radius: 3.6, last: 12, grow: 1.1, cooldown: 20 };
/** In seconds. Power caps at full, but the arm waits for the trigger to come up. */
export const toss = { draw: 0.45, swing: 0.5, release: 0.28, full: 1.2 };
/** Swings on the same clock as a throw. `back` is a stab from behind. */
export const knife = { draw: 0.25, reach: 2.3, damage: 55, back: 120, pace: 1.12 };
/** Whether a smoke cloud hides `to` from `from`. */
export const smoked = (clouds, from, to) =>
  clouds.some((c) => {
    const r = smoke.radius * Math.min(1, (smoke.last - c.ttl) / smoke.grow, c.ttl / 1.5) * 0.9;
    const x = to.x - from.x,
      y = to.y - from.y,
      z = to.z - from.z;
    const at = { x: c.x - from.x, y: c.y + 1.1 - from.y, z: c.z - from.z };
    const k = clamp((at.x * x + at.y * y + at.z * z) / (x * x + y * y + z * z || 1), 0, 1);
    return Math.hypot(at.x - x * k, at.y - y * k, at.z - z * k) < r;
  });
/** Longest chat message in the arena. */
export const chatLimit = 120;
export const botLevels = ["Mudah", "Normal", "Sulit"];
export const huntLevels = [
  {
    name: "Mudah",
    health: 0.8,
    damage: 0.75,
    tempo: 0.9,
    crowd: [0.12, 0.12],
    armor: 0.7,
    extra: 0,
  },
  {
    name: "Normal",
    health: 1.5,
    damage: 1.25,
    tempo: 1.1,
    crowd: [0.12, 0.12],
    armor: 0.7,
    extra: 0,
  },
  {
    name: "Sulit",
    health: 1.65,
    damage: 1.5,
    tempo: 1.25,
    crowd: [0.6, 0.38],
    armor: 0.85,
    extra: 1,
  },
];
/** How close to stand to a fallen mate, and how long, to bring them back. */
export const rescue = { range: 1.8, time: 3.5, hp: 40 };
export const swordCooldown = [5, 8, 24];
export const riseTicks = (boss) => (boss ? 75 : 48);
export const guardians = [
  "Genderuwo",
  "Buto Ijo",
  "Raksasa Kaldera",
  "Resi Embun",
  "Batara Gerhana",
  "Pemanah Bara",
  "Dukun Kaldera",
];
export const kalderaAwards = [
  "Penjaga Gerbang",
  "Pelintas Lava",
  "Penakluk Buto Ijo",
  "Penakluk Raksasa Kaldera",
  "Penakluk Resi Embun",
  "Penakluk Batara Gerhana",
];
export const swords = [
  {
    name: "Inferno",
    role: "Fighter",
    style: "Tebasan lebar yang kuat",
    damage: [40, 18, 78],
    raid: [84, 60, 210],
    radius: 6,
    ultimate: "Letusan api dan jalur bara",
    color: "#ffce39",
    skills: ["Flame Slash", "Burning Trail", "Caldera Nova"],
    guide: [
      "Terjang lalu dua tebasan api",
      "Menembus musuh dan membakar jalurnya",
      "Angkat musuh, tebas di udara, lalu hantam",
    ],
    detail: "Tebasan lebar · Jalur api",
  },
  {
    name: "Thunder",
    role: "Mage",
    style: "Petir jarak jauh, sambaran ketiga melompat ke musuh lain",
    damage: [33, 24, 72],
    raid: [66, 54, 208],
    radius: 8,
    ultimate: "Badai petir menyambar semua lawan",
    color: "#ffcf32",
    skills: ["Lightning Dash", "Chain Lightning", "Tempest Crown"],
    guide: [
      "Melesat jadi kilat dan menyambar jalurnya",
      "Petir jarak jauh yang melompat ke 4 musuh",
      "Badai menyambar semua musuh 4 kali",
    ],
    detail: "Terjang · Petir berantai",
  },
  {
    name: "Frost",
    role: "Tanker",
    style: "Pukulan berat yang cepat menjatuhkan musuh",
    damage: [28, 14, 62],
    raid: [44, 26, 120],
    radius: 6,
    ultimate: "Duri es memperlambat lawan dan melindungi tim",
    color: "#49e8ff",
    skills: ["Frozen Strike", "Ice Shield", "Glacier Bastion"],
    guide: [
      "Membekukan musuh, bos hanya melambat",
      "Perisai tim, memancing musuh ke arahmu",
      "Hantam, lindungi tim, dan pancing musuh",
    ],
    detail: "Perlambat · Perisai es",
  },
  {
    name: "Abyss",
    role: "Assassin",
    style: "Tusukan cepat, 70% lebih sakit dari belakang",
    damage: [26, 19, 66],
    raid: [86, 78, 204],
    radius: 5.5,
    ultimate: "Pusaran menarik lawan dan menyerap HP",
    color: "#bb77ff",
    skills: ["Life Steal", "Shadow Step", "Midnight Vortex"],
    guide: [
      "Tiga tusukan yang menyerap HP",
      "Muncul di belakang lalu menikam",
      "Sedot musuh, tebas, dan serap HP",
    ],
    detail: "Serap HP · Langkah bayangan",
  },
  {
    name: "Celestial",
    role: "Support",
    style: "Cahaya jarak jauh, memulihkan teman terluka",
    damage: [12, 25, 54],
    raid: [12, 48, 54],
    radius: 7,
    ultimate: "Cahaya melukai lawan dan memulihkan tim",
    color: "#fff3ac",
    skills: ["Healing Light", "Holy Wave", "Solar Sanctuary"],
    guide: [
      "Memulihkan tim, menghapus efek lambat",
      "Gelombang cahaya yang mendorong musuh",
      "Lingkaran suci: pulih dan perisai",
    ],
    // In the dungeon these two replace the damage of skill 1 and the Ultimate.
    mend: [{ radius: 8, heal: 22 }, null, { radius: 7, heal: 30, shield: 25, ttl: 6 }],
    detail: "Pulihkan HP · Dorong musuh",
  },
];
// Two different elements landing on one guardian. kits point into swords.
export const blends = [
  { name: "Ledakan Uap", kits: [0, 2], detail: "Meledak ke sekitar" },
  { name: "Badai Beku", kits: [1, 2], detail: "Memperlambat dan menggoyahkan" },
  { name: "Gerhana", kits: [3, 4], detail: "Memulihkan tim di dekatnya" },
];
export const modes = {
  capture: "Capture Point",
  deathmatch: "Deathmatch",
  elimination: "Elimination",
  bomb: "Pasang Bom",
  best: "Best of 3",
  life: "Satu nyawa",
  duel: "Deathmatch",
  hunt: "Dungeon",
};
export const stages = [
  "Gerbang Kuno",
  "Jembatan Lava",
  "Balairung Buto Ijo",
  "Singgasana Kaldera",
  "Takhta Embun",
  "Takhta Gerhana",
];
export const goal = {
  capture: 100,
  deathmatch: 20,
  elimination: 3,
  bomb: 5,
  best: 2,
  life: 1,
  duel: 5,
  hunt: 4,
};
/** Bigger teams score faster, so a deathmatch needs a higher target. */
export const goalOf = (m) =>
  m.mode === "deathmatch" ? Math.max(goal.deathmatch, 10 * (m.size ?? 1)) : goal[m.mode];
/** Earned with a single kill in a gun match. The first one that applies is shown the largest. */
export const badges = {
  mega: { name: "Mega Kill", detail: "5 eliminasi beruntun" },
  ultra: { name: "Ultra Kill", detail: "4 eliminasi beruntun" },
  unstoppable: { name: "Unstoppable", detail: "10 eliminasi tanpa tumbang" },
  triple: { name: "Triple Kill", detail: "3 eliminasi beruntun" },
  chainhead: { name: "Chain Headshot", detail: "Headshot berturut-turut" },
  mass: { name: "Mass Kill", detail: "Satu serangan, dua lawan" },
  double: { name: "Double Kill", detail: "2 eliminasi beruntun" },
  killer: { name: "Chain Killer", detail: "5 eliminasi tanpa tumbang" },
  first: { name: "First Blood", detail: "Eliminasi pertama" },
  stopper: { name: "Chain Stopper", detail: "Menghentikan rentetan lawan" },
  revenge: { name: "Revenge", detail: "Membalas penumbangmu" },
  long: { name: "Long Shot", detail: "Dari jarak 40 m lebih" },
  head: { name: "Headshot", detail: "Tepat di kepala" },
};
export const gunModes = ["capture", "deathmatch", "elimination", "bomb"];
export const gunTeamSize = 5;
export const gunSpectators = 2;
export const duelModes = ["best", "life", "duel"];
export const DT = 1 / 30;
/** Capture zones and bomb sites share this radius. Seconds for the bomb mode. */
export const ZONE = 3.8;
/** Seconds per round in elimination, per match in the other two. Draws cannot stretch elimination past its last round. */
export const timeLimits = { capture: 480, deathmatch: 480, elimination: 90 };
export const eliminationRounds = 7;
export const bombTimes = { round: 180, plant: 3, defuse: 5, fuse: 30, reach: 9 };
/** What holding the use key does here. Only the attacker who carries the bomb can plant it. The client freezes its own prediction by the same rule. */
export function usable(m, p) {
  if (m.mode !== "bomb" || p.hp <= 0 || p.y > 0.3) return null;
  if (p.team === m.attack)
    return m.pack?.by === p.id && m.points.some((s) => distance(s, p) < ZONE) ? "plant" : null;
  return m.bomb && distance(m.bomb, p) < 2 ? "defuse" : null;
}
/** A little over one stair, see arena-maps.mjs. */
export const STAIR = 0.42;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
// Lateral waypoints, from the gate back to the spawn. The offset eases into each turn.
const trails = [
  { length: 76, width: 5.5, x: [0, -9, -4, 10, 0] },
  { length: 96, width: 4.7, x: [0, -11, 6, -9, 10, 0] },
  { length: 112, width: 6, x: [0, 8, 14, 14, 0, -13, -13, 0] },
  { length: 136, width: 5.5, x: [0, 11, -6, 10, 0, -14, 3, -9, 0] },
];
export function bounds(gun, size, stage, dungeon = false, field = "") {
  if (gun && Object.hasOwn(fields, field)) return fields[field];
  const wall = gun ? 28 + size * 4 : dungeon ? [16, 8, 18, 20][stage] : 12;
  const depth = dungeon && stage === 1 ? 18 : wall;
  const boxes = [];
  function box(x, z, w, d, h, kind) {
    boxes.push({ x, z, w, d, h, kind });
  }
  if (gun) {
    for (const s of [-1, 1]) {
      box(0, (wall - 2.5) * s, 10, 5, 9, "launch");
      box(s * (wall - 5), -s * (wall - 8), 7, 7, 12.5, "tower");
      box(-s * 9, s * (wall - 6), 6, 8, 5, "roof");
      box(-s * 6.8, s * 12, 4.8, 5, 7.5, "roof");
      box(10 * s, -3 * s, 6, 10, 6.6, "roof");
      box(6 * s, 4 * s, 2.4, 5, 2.6, "freight");
      box(2 * s, -9 * s, 5, 2.4, 2.55, "freight");
      box(-10 * s, -11 * s, 3, 3, 1.3, "crate");
      box(13 * s, 10 * s, 4, 2.4, 2.6, "freight");
      if (size >= 2) box(17 * s, 5 * s, 3, 7, 3, "freight");
      if (size >= 3) box(21 * s, -9 * s, 6, 12, 6, "roof");
      if (size >= 4) {
        box(-22 * s, (wall - 16) * s, 6, 4, 3, "freight");
        box(25 * s, 12 * s, 5, 6, 5, "roof");
      }
      // Mirrored side lanes. Leave the wall route open behind each objective.
      box((wall - 5) * s, 8 * s, 3, 8, 2.6, "freight");
      box((wall - 4.5) * s, -5.5 * s, 3, 3, 1.3, "crate");
      box((wall - 11) * s, -12 * s, 7, 4, 4.5, "roof");
      box(14 * s, (wall - 12) * s, 8, 3, 2.6, "freight");
      box(9 * s, (wall - 9) * s, 3, 3, 1.3, "crate");
      box(5.8 * s, -1.6 * s, 1.5, 1.5, 11, "mast");
    }
  } else if (stage !== 1) {
    const inset = dungeon ? 3 : 5;
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        box((wall - inset) * x, (depth - inset - 1) * z, 1.45, 1.45, 4.8, "pillar");
  }
  // On the halfway line, so neither team starts closer to any of them.
  const side = wall - 9;
  const points = gun
    ? [
        { id: "A", x: -side, z: 0 },
        { id: "B", x: 0, z: 0 },
        { id: "C", x: side, z: 0 },
      ]
    : [];
  const trail = dungeon ? { ...trails[stage], phase: "guards" } : undefined;
  return { wall, depth, boxes, points, trail, air: gun };
}

// The rocky path extends from the south gate. Keep its centreline identical in the mesh and prediction.
export function trailX(map, z) {
  const { x, length } = map.trail;
  const t = clamp((z - map.depth) / length, 0, 1) * (x.length - 1);
  const i = Math.min(Math.floor(t), x.length - 2);
  return x[i] + (x[i + 1] - x[i]) * (0.5 - 0.5 * Math.cos((t - i) * Math.PI));
}

// Slab intersection. Used for both shots and grapple anchors.
export function rayBox(origin, dir, box) {
  let near = 0,
    far = Infinity;
  for (const [k, c, r] of [
    ["x", box.x, box.w / 2],
    ["y", (box.h + (box.from ?? 0)) / 2, (box.h - (box.from ?? 0)) / 2],
    ["z", box.z, box.d / 2],
  ]) {
    const d = dir[k],
      v = c - origin[k];
    if (Math.abs(d) < 1e-6) {
      if (Math.abs(v) > r) return Infinity;
      continue;
    }
    const a = (v - r) / d,
      b = (v + r) / d;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return Infinity;
  }
  return near;
}
export function rayMap(map, origin, dir, contact) {
  let hit = Infinity;
  for (const b of map.boxes) {
    const at = rayBox(origin, dir, b);
    if (at >= hit) continue;
    hit = at;
    if (contact) contact.box = b;
  }
  return hit;
}
/** Indices always refer to the original Red Rock mesh, even after several collapses. */
export function breached(broken) {
  const base = fields.redrock;
  const gone = new Set(broken);
  return { ...base, boxes: base.boxes.filter((_, i) => !gone.has(i)) };
}
// A box with `from` hangs in the air, so there is room to walk below it.
const TALL = 1.7;
export const below = (y, b) => !!b.from && y < Math.min(b.from, b.h - 1.2);
/** The lowest bridge or gallery right above, as a height. */
export function roofOf(a, map) {
  let roof = Infinity;
  for (const b of map.boxes)
    if (below(a.y, b) && Math.abs(a.x - b.x) < b.w / 2 + 0.2 && Math.abs(a.z - b.z) < b.d / 2 + 0.2)
      roof = Math.min(roof, b.from);
  return roof;
}
/** `step` is how high a face the body simply walks up. */
export function moveBody(a, map, dx, dz, step = 0) {
  const r = a.radius || 0.39;
  const { trail, depth } = map;
  for (const axis of ["x", "z"]) {
    const old = a[axis];
    // Some bends extend past the chamber walls, especially on the narrow lava bridge.
    const onTrail = trail && a.z > depth - r;
    const edge = (axis === "x" ? map.wall : depth) - r;
    a[axis] =
      axis === "x" && onTrail ? old + dx : clamp(old + (axis === "x" ? dx : dz), -edge, edge);
    if (trail && axis === "z") {
      // Once inside, fight on the platform. Allies still on the path can always follow.
      if (onTrail || (trail.phase === "open" && Math.abs(a.x) <= trail.width - r)) {
        const gate = trail.phase === "guards" ? depth + r : -depth + r;
        a.z = clamp(old + dz, gate, depth + trail.length - r);
        if (a.z > depth - r) {
          const center = trailX(map, a.z);
          a.x = clamp(a.x, center - trail.width + r, center + trail.width - r);
        }
      }
    }
    for (const b of map.boxes) {
      if (!trail && a.y >= b.h - step - 0.001) continue;
      if (b.from && a.y + (a.hp === undefined ? 0.1 : TALL) <= b.from + 0.001) continue;
      if (Math.abs(a.x - b.x) < b.w / 2 + r && Math.abs(a.z - b.z) < b.d / 2 + r) {
        // Rest against the face at any frame rate. Someone already inside must not jump across.
        const face = (axis === "x" ? b.w : b.d) / 2 + r;
        const from = old - b[axis];
        a[axis] = Math.abs(from) < face ? old : b[axis] + Math.sign(from) * (face + 1e-4);
      }
    }
  }
}
export function ground(a, map) {
  let h = 0;
  for (const b of map.boxes)
    if (
      !below(a.y, b) &&
      Math.abs(a.x - b.x) < b.w / 2 + 0.385 &&
      Math.abs(a.z - b.z) < b.d / 2 + 0.385
    )
      h = Math.max(h, b.h);
  return h;
}

// Outward normal of a wall close enough to slide along or jump off.
export function wallNear(a, map) {
  const reach = 0.39 + 0.12;
  if (a.x > map.wall - reach) return { x: -1, z: 0 };
  if (a.x < reach - map.wall) return { x: 1, z: 0 };
  if (a.z > map.depth - reach) return { x: 0, z: -1 };
  if (a.z < reach - map.depth) return { x: 0, z: 1 };
  for (const b of map.boxes) {
    const dx = a.x - b.x,
      dz = a.z - b.z;
    const gx = Math.abs(dx) - b.w / 2,
      gz = Math.abs(dz) - b.d / 2;
    if (below(a.y, b) || a.y > b.h - 0.5 || gx > reach || gz > reach) continue;
    return gx > gz ? { x: Math.sign(dx), z: 0 } : { x: 0, z: Math.sign(dz) };
  }
  return null;
}

// Keep the same short input windows in local prediction and in the relay.
export function beginMove(p, i, press, map, gun) {
  const grounded = p.y <= ground(p, map) + 0.001 && p.vy <= 0;
  if (gun && press.jump) p.jumpBuffer = 0.12;
  if (gun && press.slide) p.slideBuffer = 0.12;
  if (p.moveCD > 0 || !(press.dash || (p.slideBuffer > 0 && grounded))) return;
  p.slideBuffer = 0;
  const a = p.yaw + Math.atan2(i.x, i.z || (!i.x ? 1 : 0));
  p.dx = Math.sin(a);
  p.dz = -Math.cos(a);
  p.hook = null;
  // An air dash cancels the fall, so it also works as a brake and a change of direction.
  if (gun && press.dash) p.vy = Math.max(0, p.vy);
  p.dash = press.dash ? 0.17 : 0;
  p.slide = press.dash ? 0 : 0.5;
  if (p.slide) {
    p.slideStick = a - p.yaw;
    p.slideTurn = 0;
  }
  p.moveCD = press.dash ? 1.25 : 0.9;
}

export function motion(p, i, map, gun, dt) {
  const grounded = p.y <= ground(p, map) + 0.001 && p.vy <= 0;
  if (grounded) p.grace = 0.1;
  if (gun && p.jumpBuffer > 0 && p.grace > 0 && !p.hook) {
    p.vy = 8.5;
    p.jumpBuffer = p.grace = p.slide = 0;
  }
  const wall = gun && map.air && !grounded ? wallNear(p, map) : null;
  if (gun && p.jumpBuffer > 0 && p.hook) {
    p.vy = Math.min(14, Math.max(0, p.vy) + 5);
    p.jumpBuffer = 0;
    p.hook = null;
  } else if (wall && p.jumpBuffer > 0) {
    const into = Math.min(0, p.vx * wall.x + p.vz * wall.z);
    p.vx += wall.x * (8 - into);
    p.vz += wall.z * (8 - into);
    p.vy = 8.5;
    p.jumpBuffer = p.dash = 0;
  }
  const sn = Math.sin(p.yaw),
    cs = Math.cos(p.yaw);
  if (gun) {
    p.ads = !!i.aim && p.reload <= 0 && !p.hold;
    p.crouch += (Number(p.slide > 0 || !!i.crouch) - p.crouch) * (1 - Math.exp(-dt * 19));
    // Peeking belongs to the maps fought on foot.
    const lean = !map.air && grounded && p.slide <= 0 && p.dash <= 0 ? (i.lean ?? 0) : 0;
    p.lean += (lean - p.lean) * (1 - Math.exp(-dt * 14));
  }
  const pace = !gun ? 1 : p.hold === 3 ? knife.pace : weapons[p.slot ? 4 : p.kit].pace;
  const careful = gun && (i.crouch ? 3 : p.ads || i.lean ? 4 : 0);
  const [run, walk] = gun ? [8.4, 5.8] : [10.4, 6.8];
  const stride = pace * (careful || (i.run && !(gun && p.reload > 0) ? run : walk));
  const speed =
    // A blade commits the body: slower while it swings, slower still while it charges.
    (stride * (p.slow > 0 ? 0.45 : 1) * (gun ? 1 : p.charge > 0 ? 0.32 : p.swing > 0 ? 0.5 : 1)) /
    Math.max(1, Math.hypot(i.x, i.z));
  const tx = (i.x * cs + i.z * sn) * speed,
    tz = (i.x * sn - i.z * cs) * speed;
  let dx = 0,
    dz = 0,
    dy = 0;
  if (p.hook) {
    const h = p.hook,
      d = Math.max(0.01, Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z));
    // The line bends existing momentum towards the anchor. Steering swings it sideways.
    const gain = 1 - Math.exp(-6 * dt),
      pull = 25 / d;
    p.vx += ((h.x - p.x) * pull + tx * 0.6 - p.vx) * gain;
    p.vz += ((h.z - p.z) * pull + tz * 0.6 - p.vz) * gain;
    p.vy += ((h.y - p.y) * pull - p.vy) * gain;
    dx = p.vx * dt;
    dz = p.vz * dt;
    dy = p.vy * dt;
    if (d < 1.8) p.vy = Math.max(p.vy, 5);
    if (d < 1.8 || p.pull <= dt) p.hook = null;
  } else {
    const burst = Math.min(dt, Math.max(p.dash, p.slide));
    if (burst > 0) {
      const startX = p.dx,
        startZ = p.dz;
      // Steer relative to the stick at takeoff. Looking around never steers the slide.
      if (p.slide > 0 && Math.hypot(i.x, i.z) > 0.15) {
        const angle = Math.atan2(i.x, i.z) - p.slideStick;
        const target = clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -1.22, 1.22);
        const turn = (target - p.slideTurn) * (1 - Math.exp(-10 * burst));
        p.slideTurn += turn;
        const x = p.dx,
          c = Math.cos(turn),
          s = Math.sin(turn);
        p.dx = x * c - p.dz * s;
        p.dz = x * s + p.dz * c;
      }
      const pace = p.dash > 0 ? 22 : 6.5 + 13 * (p.slide - burst / 2);
      dx = (startX + p.dx) * 0.5 * pace * burst;
      dz = (startZ + p.dz) * 0.5 * pace * burst;
      const carry = p.slide > 0 ? 6.5 + 13 * (p.slide - burst) : gun ? 15 : 10.4;
      p.vx = p.dx * carry;
      p.vz = p.dz * carry;
    }
    // Integrate exponential acceleration over the entire frame, including the end of a dash.
    const t = dt - burst;
    const against = tx * p.vx + tz * p.vz < 0;
    let rate = !grounded ? 12 : !tx && !tz ? 30 : against ? 36 : 24;
    // Speed earned from a slide, dash, wall or grapple fades slowly instead of snapping to a run.
    if (gun && Math.hypot(p.vx, p.vz) > Math.hypot(tx, tz) + 0.2) {
      if (!grounded) rate = !tx && !tz ? 0.8 : against ? 5 : 1.6;
      else if ((tx || tz) && !against) rate = p.ads || p.reload > 0 ? 11 : 5;
    }
    const gain = 1 - Math.exp(-rate * t);
    dx += tx * t + ((p.vx - tx) * gain) / rate;
    dz += tz * t + ((p.vz - tz) * gain) / rate;
    p.vx += (tx - p.vx) * gain;
    p.vz += (tz - p.vz) * gain;
    if (gun) {
      const jet = map.air && i.jump && p.fuel > 0 && !grounded;
      const fall = p.vy - 24 * dt;
      let next = Math.max(-23, jet ? Math.max(fall, Math.min(10, p.vy + 30 * dt)) : fall);
      if (wall && tx * wall.x + tz * wall.z < 0) next = Math.max(next, -3);
      dy = ((p.vy + next) * dt) / 2;
      p.vy = next;
      if (jet) p.fuel = Math.max(0, p.fuel - 40 * dt);
    }
  }
  if (!gun && p.lunge > 0) {
    const step = 7 * Math.min(dt, p.lunge);
    // The body may face a foe beside the camera.
    const face = p.face ?? p.yaw;
    dx += Math.sin(face) * step;
    dz -= Math.cos(face) * step;
    p.lunge = Math.max(0, p.lunge - dt);
  }
  // Dungeon leaps use the same ballistic arc in prediction and on the relay.
  if (map.trail && (p.vy || p.y > 0)) {
    dy = (p.vy - 16 * dt) * dt;
    p.vy -= 32 * dt;
  }
  const ox = p.x,
    oz = p.z;
  moveBody(p, map, dx, dz, gun && grounded ? STAIR : 0);
  if (p.x === ox && dx) p.vx = 0;
  if (p.z === oz && dz) p.vz = 0;
  p.speed = Math.hypot(p.x - ox, p.z - oz) / dt;
  const floor = ground(p, map);
  // Stay on the stairs going down as well, instead of falling off every step.
  const settle = gun && grounded && p.vy <= 0 && p.y - floor < STAIR;
  p.y = settle ? floor : clamp(p.y + dy, floor, 23);
  const roof = roofOf(p, map);
  if (p.y + TALL > roof) {
    p.y = Math.max(floor, roof - TALL);
    p.vy = Math.min(p.vy, 0);
  }
  if (p.y >= 23) p.vy = Math.min(p.vy, 0);
  if (p.y <= floor) {
    p.vy = 0;
    if (!i.jump) p.fuel = Math.min(100, p.fuel + dt * 32);
  }
  for (const key of ["dash", "slide", "moveCD", "pull", "grace", "jumpBuffer", "slideBuffer"])
    p[key] = Math.max(0, p[key] - dt);
}
