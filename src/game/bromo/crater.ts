import { CatmullRomCurve3, Vector3 } from "three";
import { elevation, routes, type Point } from "./model.ts";
import { JUMP_SPEED, RUN_SPEED, WORLD_GRAVITY } from "../player/movement.ts";
import { PLAYER_VISUAL_DROP } from "../world/street-props.ts";
import type { OutdoorPart } from "../world/OutdoorBatch";

type Station = { x: number; y: number; z: number };
const run = Math.hypot(18, 66);
export const stairYaw = Math.atan2(-18, 66);
const edge = 2.2;

// At 30 Hz the capsule can clear the next landing by 20 cm in a single
// stride. Keep its previous uphill speed supported, below jump takeoff.
export const CRATER_SUPPORT_MARGIN = 0.25;
const maxGrade = 0.66;
export const CRATER_RISE_LIMIT = RUN_SPEED * maxGrade + 0.45;
// Protect the whole capsule in a downhill jump. If the top edge touches
// its rounded foot, repeated sideways input can push it up and over the rail.
const guardHeight = (grade: number) =>
  (JUMP_SPEED + RUN_SPEED * grade) ** 2 / (-2 * WORLD_GRAVITY) +
  CRATER_SUPPORT_MARGIN +
  2 * PLAYER_VISUAL_DROP;

/** Match the support tangent on every flight and level off at each landing.
 * The short apron has a steeper crossfall than the steps themselves. */
export function craterStairVelocity(normal: Station, move: { x: number; z: number }) {
  const rise = -(move.x * normal.x + move.z * normal.z) / normal.y;
  return Math.min(rise, CRATER_RISE_LIMIT);
}

const at = (d: number, side: number, y?: number): Station => {
  const x = -5428 + (66 * side - 18 * d) / run,
    z = -5783 + (18 * side + 66 * d) / run;
  return { x, z, y: y ?? elevation(x, z) };
};

// Metres uphill, finished level, number of treads to reach it. The flights clear
// the higher shoulder of each DEM triangle. A single slab spans each rest.
const profile = [
  [0, 749.97, 0],
  [11, 756.09, 40],
  [11.8, 756.09, 1],
  [24.5, 764.41, 48],
  [25.25, 764.41, 1],
  [37, 772.12, 44],
  [37.7, 772.12, 1],
  [45.3, 777.1, 29],
  [46.2, 777.1, 1],
  [54, 779.8, 23],
  [55.4, 779.8, 1],
  [62, 782, 16],
  [63.4, 782, 1],
  [65.5, 782.34, 4],
  [run, 782.34, 1],
] as const;

function rimPath() {
  // +Z faces the vent here. Preserve the full lookout on both sides of the
  // summit, then follow the crest around the other three sides of the bowl.
  const crest: Point[] = [
    [-5470, -5706],
    [-5448, -5711.5],
    ...routes.walk.filter(([x, z]) => x >= -5438 && z > -5720).map(([x, z]): Point => [x, z + 5]),
    [-5198, -5620],
    [-5179, -5585],
    [-5166, -5541],
    [-5156, -5496],
    [-5140, -5450],
    [-5139, -5350],
    [-5144, -5245],
    [-5183, -5180],
    [-5240, -5130],
    [-5310, -5108],
    [-5410, -5116],
    [-5520, -5130],
    [-5610, -5146],
    [-5690, -5184],
    [-5740, -5252],
    [-5736, -5329],
    [-5722, -5394],
    [-5722, -5450],
    [-5714, -5505],
    [-5693, -5554],
    [-5667, -5597],
    [-5628, -5627],
    [-5589, -5658],
    [-5547, -5682],
    [-5501, -5695],
  ];
  const curve = new CatmullRomCurve3(
    crest.map(([x, z]) => new Vector3(x, 0, z)),
    true,
  );
  curve.arcLengthDivisions = 1200;
  return curve
    .getSpacedPoints(Math.ceil(curve.getLength() / 2.6))
    .map(({ x, z }) => ({ x, z, y: elevation(x, z) }));
}

/** One continuous surface per path. Never connect separate rails across an entrance. */
function strips<P>(
  paths: readonly (readonly P[])[],
  section: (p: P, path: readonly P[]) => Station[],
) {
  const vertices: number[] = [],
    indices: number[] = [];
  for (const path of paths) {
    path.forEach((p, i) => {
      const k = vertices.length / 3;
      for (const v of section(p, path)) vertices.push(v.x, v.y, v.z);
      if (i) indices.push(k - 2, k, k + 1, k - 2, k + 1, k - 1);
    });
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

export function craterTrail() {
  const steps: OutdoorPart[] = [];
  const flights: {
    bottom: [number, number, number];
    top: [number, number, number];
    width: number;
    count: number;
  }[] = [];
  const stations: { d: number; y: number }[] = [{ d: 0, y: profile[0][1] }];
  for (let i = 1; i < profile.length; i++) {
    const [a, low] = profile[i - 1]!,
      [b, high, count] = profile[i]!;
    const tread = (b - a) / count,
      rise = (high - low) / count;
    if (high > low)
      flights.push({ bottom: [0, low, a], top: [0, high, b], width: edge * 2, count });
    for (let j = 0; j < count; j++) {
      const top = low + rise * (j + 1),
        d = a + tread * j;
      steps.push({
        p: [0, top - 0.94, d + tread / 2],
        s: [edge * 2, 1.88, tread + 0.004],
        color: count === 1 ? "#8e8477" : ["#a69d90", "#b0a798", "#a49a8e", "#aaa093"][j % 4]!,
      });
      // The front lip remains pale where passing feet sweep ash off the edge.
      steps.push({ p: [0, top - 0.014, d], s: [edge * 2, 0.036, 0.046], color: "#c9beaa" });
    }
    // Cast-in-place stringers tie the post bases together on the incline.
    const length = Math.hypot(b - a, high - low);
    for (const x of [-edge, 0, edge]) {
      steps.push({
        p: [x, (high + low) / 2 - 0.04, (a + b) / 2],
        s: [0.24, 0.43, length + 0.08],
        rx: -Math.atan2(high - low, b - a),
        color: "#766e60",
      });
    }
    const spans = Math.ceil((b - a) / 2.1);
    for (let j = 1; j <= spans; j++)
      stations.push({ d: a + ((b - a) * j) / spans, y: low + ((high - low) * j) / spans });
  }
  const rails = [-edge, 0, edge].map((side) => stations.map(({ d, y }) => at(d, side, y)));
  const rim = rimPath();
  rails.push(rim);
  const barriers = strips(rails, (p, path) => [
    { ...p, y: p.y - 2.2 },
    { ...p, y: p.y + guardHeight(path === rim ? 0 : maxGrade) },
  ]);
  // Walk on a smooth ramp through the tread noses. Taper both ends into
  // the actual ground, including the crossfall at the foot of the stairs.
  const deck = [
    [-1.7, undefined],
    ...profile.map(([d, y]) => [d, y] as const),
    [run + 1.6, undefined],
  ] as const;
  const ramp = strips([deck], ([d, y]) => [-edge, edge].map((s) => at(d, s, y)));
  // Short aprons blend the end slabs into the slope. Use just the two end
  // quads of the ramp so no smooth surface shows through the treads.
  const aprons = ramp.indices.slice(0, 12);
  aprons.set(ramp.indices.slice(-6), 6);
  return { steps, rails, barriers, ramp, aprons, flights };
}

// Cylinders run along local Y. Solve the two rotations in OutdoorBatch's XYZ
// order so the rails end at the posts even where the ground twists.
export function railing(path: Station[], rim: boolean) {
  const posts: OutdoorPart[] = [],
    bars: OutdoorPart[] = [];
  path.forEach(({ x, z, y }, i) => {
    const next = path[i + 1];
    if (!next && rim) return;
    const prev = path[i - 1] ?? path[i]!;
    const yaw = Math.atan2((next?.x ?? x) - prev.x, (next?.z ?? z) - prev.z);
    const width = rim ? 0.22 : 0.2;
    const stone = ["#a19886", "#948977", "#b2a694", "#978e7d"][i % 4]!;
    const stripe = rim ? "#ead6a4" : "#ecb82c";
    posts.push(
      { p: [x, y + 0.46, z], s: [width, 1.54, width], ry: yaw, color: stone },
      { p: [x, y + 0.09, z], s: [width + 0.1, 0.46, width + 0.1], ry: yaw, color: "#625c54" },
      { p: [x, y + 1.22, z], s: [width + 0.05, 0.135, width + 0.05], ry: yaw, color: stripe },
    );
    if (!next) return;
    const dx = next.x - x,
      dz = next.z - z,
      dy = next.y - y;
    for (const h of [0.53, 0.86, 1.18]) {
      const diameter = h > 1 ? 0.095 : 0.068;
      bars.push({
        p: [x + dx / 2, y + dy / 2 + h, z + dz / 2],
        s: [diameter, Math.hypot(dx, dy, dz), diameter],
        rx: Math.atan2(dz, dy),
        rz: -Math.atan2(dx, Math.hypot(dy, dz)),
        color: h > 1 ? (rim ? "#c8b492" : stripe) : rim ? "#696158" : "#b5862e",
      });
    }
  });
  return { posts, bars };
}

// Outcrops on the crater side of the fence, then progressively finer scree
// along the stair footings. Always leave the walking lanes and lookout clear.
export function volcanicRocks(rim: Station[]) {
  const rocks: OutdoorPart[] = [];
  let seed = 4567;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const scatter = (x: number, z: number, size: number) => {
    const color = ["#5e554e", "#675c52", "#77695f", "#57514e"][Math.floor(random() * 4)]!;
    rocks.push({
      p: [x, elevation(x, z) - size * 0.1, z],
      s: [size * (0.8 + random()), size * (0.6 + random() * 0.7), size * (0.7 + random() * 0.6)],
      ry: random() * Math.PI,
      rx: random() - 0.5,
      color,
    });
  };
  rim.forEach((p, i) => {
    if (!i) return;
    const a = rim[i - 1]!;
    const yaw = Math.atan2(p.x - a.x, p.z - a.z);
    const count = random() < 0.19 ? 4 : random() < 0.45 ? 1 : 0;
    for (let j = 0; j < count; j++) {
      const size = 0.18 + random() ** 3 * (j ? 3.8 : 0.68);
      const setback = 0.4 + size * 1.4 + random() * (j ? 16 : 0.9);
      scatter(p.x - Math.cos(yaw) * setback, p.z + Math.sin(yaw) * setback, size);
    }
  });
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 400; i++) {
      const distance = 0.2 + 37 * random() ** 3;
      const size = 0.09 + Math.min(2.1, distance * 0.43) * random() ** 2;
      const p = at(-5 + random() * 69, sign * (edge + distance));
      scatter(p.x, p.z, size);
    }
  }
  return rocks;
}
