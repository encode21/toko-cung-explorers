import roads from "./roads.json" with { type: "json" };

type Point = [number, number];
const sand = roads.sand as Point[];
const summit = roads.summit as Point[];
/** The unpaved drive: Jemplang to the crater, then west to where the asphalt starts. */
const paved = summit.findIndex(([x, z]) => Math.hypot(x + 7621, z + 7042) < 14);
export const path: Point[] = [...sand, ...summit.slice(1, paved)];

/** Places to pull over. `node` is a point of the sand road; `reach` stays free of obstacles. */
export const stops = {
  savana: { node: 456, side: 1, reach: 34 },
  kemah: { node: 720, side: 1, reach: 75 },
  berbisik: { node: 1060, side: -1, reach: 34 },
  lautan: { node: 1284, side: 1, reach: 34 },
} as const;
export type StopName = keyof typeof stops;
/** Metres along and away from the road at a stop, and the yaw that faces the road. */
export function spot(name: StopName, along: number, across: number): [number, number, number] {
  const { node, side } = stops[name];
  const [x, z] = sand[node]!,
    [a, b] = sand[node - 3]!,
    [p, q] = sand[node + 3]!;
  const yaw = Math.atan2(p - a, q - b);
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  return [
    x + along * s + side * across * c,
    z + along * c - side * across * s,
    yaw - (side * Math.PI) / 2,
  ];
}
export function atStop(x: number, z: number, margin = 0) {
  return Object.values(stops).some(
    ({ node, reach }) => Math.hypot(x - sand[node]![0], z - sand[node]![1]) < reach + margin,
  );
}

const kinds = {
  whoops: { length: 45, label: "JALUR KERITING" },
  soft: { length: 46, label: "PASIR DALAM" },
  hump: { length: 18, label: "GUNDUKAN" },
  rocks: { length: 40, label: "AWAS BATU" },
  cross: { length: 40, label: "JALUR MIRING" },
  wet: { length: 42, label: "JALUR LICIN" },
} as const;
export type Obstacle = {
  kind: keyof typeof kinds;
  label: string;
  length: number;
  /** Start of the section and its heading. */
  x: number;
  z: number;
  yaw: number;
};
/** One obstacle about every 130 m on straight road, clear of the stops and of both ends. */
export const obstacles: Obstacle[] = (() => {
  const order = Object.keys(kinds) as Obstacle["kind"][];
  const list: Obstacle[] = [];
  let free = 330,
    travelled = 0;
  const total = path.reduce(
    (a, p, i) => a + (i ? Math.hypot(p[0] - path[i - 1]![0], p[1] - path[i - 1]![1]) : 0),
    0,
  );
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i]!,
      [a, b] = path[i - 1]!;
    travelled += Math.hypot(x - a, z - b);
    if (travelled < free || total - travelled < 160) continue;
    const kind = order[(list.length * 5 + Math.floor(list.length / 6)) % 6]!;
    const { length, label } = kinds[kind];
    let end = i;
    while (end < path.length - 1 && Math.hypot(path[end]![0] - x, path[end]![1] - z) < length)
      end++;
    const yaw = Math.atan2(path[end]![0] - x, path[end]![1] - z);
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    const bend = path
      .slice(i, end)
      .some(([p, q]) => Math.abs((p - x) * c - (q - z) * s) > (kind === "rocks" ? 0.28 : 0.9));
    if (bend || atStop(x, z, 15) || atStop(x + s * length, z + c * length, 15)) continue;
    // The crater lot lies at the joint of the two roads.
    if (Math.hypot(x + 4930, z + 6410) < 130) continue;
    // This slope is steep enough without humps.
    if (Math.hypot(x + 5150, z + 6940) < 170) continue;
    list.push({ kind, label, length, x, z, yaw });
    free = travelled + 130;
  }
  return list;
})();

const CELL = 64;
const cells = new Map<string, Obstacle[]>();
const key = (x: number, z: number) => Math.floor(x / CELL) + "/" + Math.floor(z / CELL);
for (const o of obstacles) {
  const ids = new Set<string>();
  for (let u = -4; u <= o.length + 4; u += 4)
    for (const v of [-9, 0, 9])
      ids.add(
        key(
          o.x + u * Math.sin(o.yaw) + v * Math.cos(o.yaw),
          o.z + u * Math.cos(o.yaw) - v * Math.sin(o.yaw),
        ),
      );
  for (const id of ids) cells.set(id, [...(cells.get(id) ?? []), o]);
}
/** The obstacle here, with metres along it and to its left. */
function local(x: number, z: number) {
  for (const o of cells.get(key(x, z)) ?? []) {
    const s = Math.sin(o.yaw),
      c = Math.cos(o.yaw);
    const u = (x - o.x) * s + (z - o.z) * c,
      v = (x - o.x) * c - (z - o.z) * s;
    if (u > 0 && u < o.length && Math.abs(v) < 9) return { o, u, v };
  }
  return null;
}
/** Open ground beside the track: washboard or loose boulders, so leaving the lanes has a price. */
export type Verge = Omit<Obstacle, "kind" | "label"> & { kind: "waves" | "stones" };
const VERGE = { inner: 10, outer: 23, length: 48 };
export const verges: Verge[] = (() => {
  const list: Verge[] = [];
  const { length, outer } = VERGE;
  // Paved roads, the walk to the crater and its car park keep level shoulders.
  const others = [...(roads.malang as Point[]), ...(roads.cemoro as Point[])]
    .concat(roads.walk as Point[], summit.slice(paved))
    .concat([[-4930, -6410]]);
  let free = 130,
    travelled = 0;
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i]!,
      [a, b] = path[i - 1]!;
    travelled += Math.hypot(x - a, z - b);
    if (travelled < free) continue;
    const end = path.findIndex(([p, q], j) => j > i && Math.hypot(p - x, q - z) >= length);
    if (end < 0) break;
    const yaw = Math.atan2(path[end]![0] - x, path[end]![1] - z);
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    const mid: Point = [x + (s * length) / 2, z + (c * length) / 2];
    // Only the straight track itself may cross the patch.
    const crossed = path.some(([p, q]) => {
      const u = (p - x) * s + (q - z) * c,
        v = Math.abs((p - x) * c - (q - z) * s);
      return u > -8 && u < length + 8 && v > 1.6 && v < outer + 8;
    });
    if (
      crossed ||
      atStop(...mid, 50) ||
      others.some(([p, q]) => Math.hypot(p - mid[0], q - mid[1]) < 75)
    )
      continue;
    list.push({ kind: list.length % 2 ? "stones" : "waves", length, x, z, yaw });
    free = travelled + length + 14;
  }
  return list;
})();
const vergeCells = new Map<string, Verge[]>();
for (const o of verges)
  for (const id of new Set(
    Array.from({ length: 7 * 7 }, (_, k) => {
      const u = ((k % 7) * o.length) / 6,
        v = (Math.floor(k / 7) - 3) * 8;
      return key(
        o.x + u * Math.sin(o.yaw) + v * Math.cos(o.yaw),
        o.z + u * Math.cos(o.yaw) - v * Math.sin(o.yaw),
      );
    }),
  ))
    vergeCells.set(id, [...(vergeCells.get(id) ?? []), o]);
/** Height of the washboard beside the track. It starts clear of the lanes and marker posts. */
function washboard(x: number, z: number) {
  for (const o of vergeCells.get(key(x, z)) ?? []) {
    if (o.kind !== "waves") continue;
    const s = Math.sin(o.yaw),
      c = Math.cos(o.yaw);
    const u = (x - o.x) * s + (z - o.z) * c,
      v = Math.abs((x - o.x) * c - (z - o.z) * s);
    if (u <= 0 || u >= o.length || v <= VERGE.inner || v >= VERGE.outer) continue;
    const t = Math.min(1, (v - VERGE.inner) / 2.5, (VERGE.outer - v) / 4);
    return 0.42 * wave(u, 8) * t * t * (3 - 2 * t);
  }
  return 0;
}
/** Boulders beside the track: x, z and width. */
export const vergeStones = verges.flatMap((o, n) =>
  o.kind !== "stones"
    ? []
    : Array.from({ length: 14 }, (_, i) => {
        const u = 2 + i * 3.4,
          v = (i % 2 ? 1 : -1) * (11 + ((i * 5 + n * 3) % 11));
        return [
          o.x + u * Math.sin(o.yaw) + v * Math.cos(o.yaw),
          o.z + u * Math.cos(o.yaw) - v * Math.sin(o.yaw),
          0.8 + ((i * 7 + n) % 6) * 0.2,
        ] as const;
      }),
);
const wave = (u: number, length: number) => Math.sin((Math.PI * u) / length) ** 2;
/** 1 across the road, falling smoothly to 0 at the shoulders. */
const across = (v: number) => {
  const t = Math.min(1, Math.max(0, (8.5 - Math.abs(v)) / 3.5));
  return t * t * (3 - 2 * t);
};
/** Height added to the terrain by humps, in metres. */
export function bump(x: number, z: number) {
  const at = local(x, z);
  if (!at) return washboard(x, z);
  const { o, u, v } = at;
  if (o.kind === "hump") return 1.15 * wave(u, o.length) * across(v);
  if (o.kind === "whoops") return 0.5 * wave(u, 9) * across(v);
  // Mounds on alternate sides tip the car left and right.
  if (o.kind === "cross") {
    const side = Math.floor(u / 10) % 2 ? 1 : -1;
    return (
      0.75 *
      wave(u, 10) *
      Math.max(0, Math.cos(((v - side * 3.6) / 4) * (Math.PI / 2))) ** 2 *
      (Math.abs(v - side * 3.6) < 4 ? 1 : 0)
    );
  }
  return 0;
}
/** Loose or wet ground: how much it drags, and how much it pulls at the wheel. */
export function surface(x: number, z: number) {
  const at = local(x, z);
  if (!at || (at.o.kind !== "soft" && at.o.kind !== "wet")) return null;
  const depth = Math.min(1, at.u / 5, (at.o.length - at.u) / 5) * across(at.v);
  return at.o.kind === "soft"
    ? { drag: 0.55 * depth, pull: 0.2 * depth }
    : { drag: 0.12 * depth, pull: 0.5 * depth };
}
const FIELD = 8;
const field = (x: number, z: number) => Math.floor(x / FIELD) * 1e5 + Math.floor(z / FIELD);
const unpaved = new Set<number>();
for (const [x, z] of path)
  for (let i = -48; i <= 48; i += FIELD)
    for (let j = -48; j <= 48; j += FIELD) unpaved.add(field(x + i, z + j));
/**
 * How stony the ground is, 0 to 1. Bromo is mostly sand: stones lie in patches that run across
 * the track, most of them at the foot of Batok and Bromo and on the savanna descent.
 */
export function gravel(x: number, z: number) {
  // The post is swept: cars and players appear there at a fixed height.
  if (!unpaved.has(field(x, z)) || Math.hypot(x + 8500, z + 1800) < 75) return 0;
  const at = local(x, z);
  if (at?.o.kind === "rocks") return 1;
  const zone = Math.hypot(x + 5600, z + 6200) < 1500 ? 1 : z > -2650 ? 0.75 : 0.45;
  const n = Math.sin(x * 0.023 + 1.4 * Math.sin(z * 0.013)) + Math.sin(z * 0.027 - x * 0.009);
  const t = Math.min(1, Math.max(0, (n + 0.3) / 1.2));
  return zone * (0.06 + 0.94 * t * t * (3 - 2 * t)) * (at && surface(x, z) ? 0.3 : 1);
}
/** Small rocks of a section, metres along and to the left, and width. Cars roll over them. */
const small = [
  [8, -1.7, 0.5],
  [11, 1.2, 0.6],
  [15.5, 2.6, 0.45],
  [17, -1, 0.55],
  [20, 0.3, 0.7],
  [23.5, -2.3, 0.6],
  [25, 1.8, 0.5],
  [31, -0.6, 0.65],
  [33, 2, 0.45],
] as const;
export const bumpy = (o: Obstacle) =>
  o.kind === "hump" || o.kind === "whoops" || o.kind === "cross";
// Sample by world position so each axle rolls over the same small stones.
export function gravelLift(x: number, z: number, strength: number) {
  return 0.011 * strength * (2 + Math.sin(x * 7.1 + z * 2.3) + Math.sin(z * 5.3 - x * 3.7));
}
/** Lift over gravel and small rocks. Apart from `bump`, so that it tips the car but never launches it. */
export function stone(x: number, z: number) {
  const at = local(x, z);
  // Humps keep their smooth profile, or the chatter would throw cars off them.
  if ((at && bumpy(at.o)) || washboard(x, z)) return 0;
  // Centimetres of chatter: enough to shake a car on stones.
  let lift = gravelLift(x, z, gravel(x, z));
  if (at?.o.kind !== "rocks") return lift;
  for (const [u, v, w] of small) {
    const r = Math.hypot(at.u - u, at.v - v) / (w * 2.1);
    if (r < 1) lift = Math.max(lift, w * 0.36 * Math.cos((r * Math.PI) / 2) ** 2);
  }
  return lift;
}
/** Rocks beside and between the two lanes: x, z and width. */
export const rocks = obstacles.flatMap((o) =>
  o.kind !== "rocks"
    ? []
    : ([[4, 4.6, 1.9], [13, -4.4, 1.6], ...small, [28, 4.5, 1.7], [36, -4.7, 2]] as const).map(
        ([u, v, w]) =>
          [
            o.x + u * Math.sin(o.yaw) + v * Math.cos(o.yaw),
            o.z + u * Math.cos(o.yaw) - v * Math.sin(o.yaw),
            w,
          ] as const,
      ),
);
/** Large stones flanking the convoy lanes. Off-road wheel contact handles their height. */
export const boulders = rocks.filter(([, , w]) => w > 1);

/** Vertical speed and time off the ground of the car being driven. */
export type Hop = { vy: number; air: number; ground?: number; slope?: number };
const LIFT = 6;
/** Follows the ground, but a fast car leaves the crest of a hump and lands again. */
export function hop(state: Hop, y: number, ground: number, humps: boolean, dt: number) {
  const vy = state.vy - 9.8 * dt;
  // Climb rate over a tenth of a second: one frame across a kerb would read as a wall.
  const rise = dt > 0 ? (ground - (state.ground ?? ground)) / dt : 0;
  const was = state.slope ?? 0;
  const slope = (state.slope = was + (rise - was) * (1 - Math.exp(-10 * dt)));
  state.ground = ground;
  if ((humps || state.air > 0) && dt > 0 && y + vy * dt > ground + 1e-4) {
    state.vy = vy;
    state.air += dt;
    return { y: y + vy * dt, thud: 0 };
  }
  const climb = dt > 0 ? (ground - y) / dt : 0;
  const thud = state.air > 0.15 ? Math.max(0, slope - vy) : 0;
  // A landing leaves the car on the ground; only a climb throws it up again.
  state.vy = state.air > 0 ? 0 : Math.max(-LIFT, Math.min(LIFT, climb));
  state.air = 0;
  return { y: ground, thud };
}
