/** All elevations are measured from the surface of the road at grade, in metres. */
export const GATSU_Z = -480;
export const SUDIRMAN_X = -160;
export const SEMANGGI = { x: SUDIRMAN_X, z: GATSU_Z } as const;
export const RAMP_WIDTH = 7;
export const BRIDGE_HALF_LENGTH = 140;
export const BRIDGE_HEIGHT = 7;
export const CARRIAGEWAY = 9.6;
const LANE = CARRIAGEWAY - 1.6;
const TANGENT = CARRIAGEWAY + RAMP_WIDTH / 2;
const RADIUS = 23;
const CENTRE = TANGENT + RADIUS;
const smooth = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
export const bridgeY = (dx: number) =>
  BRIDGE_HEIGHT * smooth((BRIDGE_HALF_LENGTH - Math.abs(dx)) / (BRIDGE_HALF_LENGTH - 38));

type Point = [number, number];
export interface Ramp {
  kind: "bridge" | "loop" | "slip" | "connector" | "ring";
  points: Point[];
  heights: number[];
  width: number;
}

function bridge(): Ramp {
  const points: Point[] = [],
    heights: number[] = [];
  for (let dx = -BRIDGE_HALF_LENGTH; dx <= BRIDGE_HALF_LENGTH; dx += 2) {
    points.push([SEMANGGI.x + dx, SEMANGGI.z]);
    heights.push(bridgeY(dx));
  }
  return { kind: "bridge", points, heights, width: CARRIAGEWAY * 2 };
}
export const SEMANGGI_BRIDGE = bridge();

/**
 * A leaf starts in the outer lane of Sudirman, turns 270 degrees, and merges
 * onto the level part of the viaduct. The slip road turns the other way.
 * Reverse the sampled direction on alternating leaves for left-hand traffic.
 */
function quadrant(sx: number, sz: number) {
  function path(kind: Ramp["kind"]) {
    const ramp: Ramp = { kind, points: [], heights: [], width: RAMP_WIDTH };
    const add = (u: number, v: number, h: number) => {
      ramp.points.push([SEMANGGI.x + sx * u, SEMANGGI.z + sz * v]);
      ramp.heights.push(h);
    };
    return { ramp, add };
  }
  const loop = path("loop");
  for (let i = 0; i < 12; ++i) {
    const t = i / 12;
    loop.add(LANE + (TANGENT - LANE) * smooth(t), 14 + (CENTRE - 14) * t, 0);
  }
  for (let i = 0; i <= 60; ++i) {
    const t = i / 60,
      a = t * 1.5 * Math.PI;
    loop.add(
      CENTRE - RADIUS * Math.cos(a),
      CENTRE + RADIUS * Math.sin(a),
      BRIDGE_HEIGHT * smooth(t),
    );
  }
  for (let i = 1; i <= 12; ++i) {
    const t = 1 - i / 12;
    loop.add(14 + (CENTRE - 14) * t, LANE + (TANGENT - LANE) * smooth(t), BRIDGE_HEIGHT);
  }

  // The two left turns beside the outer flyover cross underneath it.
  const slip = path("slip");
  const bezier = (t: number) =>
    LANE + 3 * (1 - t) * t * t * (106 - LANE) + t ** 3 * (BRIDGE_HALF_LENGTH - LANE);
  if (sx !== sz) {
    for (let i = 0; i <= 96; ++i) {
      const t = i / 96,
        u = bezier(t),
        v = bezier(1 - t);
      slip.add(u, v, bridgeY(u) * smooth((t - 0.54) / 0.29));
    }
  } else {
    // Two approaches tangent to a single circular viaduct. Each contains a
    // short shared sector between its on-ramp and off-ramp. No stacked faces.
    slip.ramp.kind = "connector";
    const angle = (JOIN_ANGLE * Math.PI) / 180;
    const u = RING_RADIUS * Math.cos(angle),
      v = RING_RADIUS * Math.sin(angle);
    const tangent = 10 / RING_RADIUS;
    const bends: [number, number, number][] = [];
    let travelled = 0;
    for (let i = 0; i <= 60; i++) {
      const t = i / 60,
        m = 1 - t;
      const x =
        m ** 3 * BRIDGE_HALF_LENGTH +
        3 * m * m * t * 120 +
        3 * m * t * t * (u + v * tangent) +
        t ** 3 * u;
      const z = (m ** 3 + 3 * m * m * t) * LANE + 3 * m * t * t * (v - u * tangent) + t ** 3 * v;
      const prev = bends.at(-1);
      if (prev) travelled += Math.hypot(prev[0] - x, prev[1] - z);
      bends.push([x, z, travelled]);
      // Separate from the adjacent lanes before rising, level out before
      // the two elevated decks overlap laterally at the fork.
      const h = RING_JOIN_HEIGHT * gradeEase((travelled - 9) / 51);
      // Smooth maximum over an 8 cm band avoids a kink where the grades split.
      const blend = travelled < 10 ? 0 : Math.max(0, 0.08 - Math.abs(bridgeY(x) - h));
      slip.add(x, z, Math.max(bridgeY(x), h) + (blend * blend) / 0.32);
    }
    for (let i = JOIN_ANGLE + 1; i < 90 - JOIN_ANGLE; i++) {
      const a = (i * Math.PI) / 180;
      slip.add(RING_RADIUS * Math.cos(a), RING_RADIUS * Math.sin(a), RING_JOIN_HEIGHT);
    }
    for (const [x, z, d] of bends.reverse())
      slip.add(z, x, RING_JOIN_HEIGHT * gradeEase((d - 14) / 47));
  }
  if (sx !== sz) {
    loop.ramp.points.reverse();
    loop.ramp.heights.reverse();
  }
  return [loop.ramp, slip.ramp];
}
const RING_RADIUS = 92;
const RING_JOIN_HEIGHT = 5.7;
const JOIN_ANGLE = 41;
// Rounded transitions at the toes and crests of near-constant grades.
function gradeEase(t: number) {
  const q = Math.max(0, Math.min(t, 1)),
    ease = 0.1;
  const value =
    q < ease
      ? (q * q) / (2 * ease)
      : q > 1 - ease
        ? 1 - ease - (1 - q) ** 2 / (2 * ease)
        : q - ease / 2;
  return value / (1 - ease);
}
function ringArc(side: number): Ramp {
  const points: Point[] = [],
    heights: number[] = [];
  for (let i = 90 - JOIN_ANGLE; i <= 180 + JOIN_ANGLE; ++i) {
    const a = (i * Math.PI) / 180;
    points.push([
      SEMANGGI.x + side * RING_RADIUS * Math.cos(a),
      SEMANGGI.z + side * RING_RADIUS * Math.sin(a),
    ]);
    // Clear the Gatsu deck even at its uphill edge, then ease back down.
    heights.push(RING_JOIN_HEIGHT + 3.85 * gradeEase((27 - Math.abs(i - 180)) / 22));
  }
  return { kind: "ring", width: RAMP_WIDTH, points, heights };
}
export const SEMANGGI_RAMPS = [
  ...[1, -1].flatMap((sx) => [1, -1].flatMap((sz) => quadrant(sx, sz))),
  ringArc(1),
  ringArc(-1),
];
export const SEMANGGI_ROUTES = [SEMANGGI_BRIDGE, ...SEMANGGI_RAMPS];

/** Follow the circular route through both tangent forks, from Gatsu to
 * Sudirman. These are continuous itineraries, not extra rendered decks. */
export const SEMANGGI_FLYOVERS = SEMANGGI_RAMPS.filter((r) => r.kind === "ring").map((arc) => {
  const connectors = SEMANGGI_RAMPS.filter((r) => r.kind === "connector");
  const join = ([x, z]: Point) => {
    for (const r of connectors) {
      const i = r.points.findIndex(([u, v]) => Math.hypot(x - u, z - v) < 0.001);
      if (i >= 0) return { r, i };
    }
    throw new Error("Disconnected Semanggi connector");
  };
  const a = join(arc.points[0]!),
    b = join(arc.points.at(-1)!);
  return {
    ...arc,
    points: [...a.r.points.slice(0, a.i), ...arc.points, ...b.r.points.slice(b.i + 1)],
    heights: [...a.r.heights.slice(0, a.i), ...arc.heights, ...b.r.heights.slice(b.i + 1)],
  };
});

// Bucket the actual segments, not just their endpoints. Nearest projected
// distance gives continuous height across segment boundaries and both axles.
const cell = (x: number, z: number) => Math.floor(x / 12) * 1024 + Math.floor(z / 12);
const segments = SEMANGGI_ROUTES.flatMap((r) =>
  r.points.slice(1).map(([x1, z1], i) => {
    const [x, z] = r.points[i]!,
      dx = x1 - x,
      dz = z1 - z;
    return {
      x,
      z,
      dx,
      dz,
      h: r.heights[i]!,
      dh: r.heights[i + 1]! - r.heights[i]!,
      len2: dx * dx + dz * dz,
      radius: r.width / 2,
      kind: r.kind,
    };
  }),
);
const grid = new Map<number, typeof segments>();
for (const s of segments) {
  const pad = 12;
  for (let i = Math.floor((s.x - pad) / 12); i <= Math.floor((s.x + pad) / 12); i++)
    for (let j = Math.floor((s.z - pad) / 12); j <= Math.floor((s.z + pad) / 12); j++) {
      const key = i * 1024 + j;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key)!.push(s);
    }
}
const projection = (s: (typeof segments)[number], x: number, z: number) =>
  Math.min(1, Math.max(0, ((x - s.x) * s.dx + (z - s.z) * s.dz) / s.len2));
const distance2 = (s: (typeof segments)[number], t: number, x: number, z: number) =>
  (x - s.x - s.dx * t) ** 2 + (z - s.z - s.dz * t) ** 2;

/** Current elevation is essential here. Drivers on Sudirman pass *under* Gatsu. */
export function rampHeightAt(x: number, z: number, y: number) {
  const nearby = grid.get(cell(x, z));
  if (!nearby) return null;
  let best: number | null = null,
    nearest = Infinity;
  for (const s of nearby) {
    const t = projection(s, x, z),
      d2 = distance2(s, t, x, z);
    if (d2 > s.radius ** 2 || d2 >= nearest) continue;
    const height = s.h + s.dh * t;
    if (Math.abs(height - y) > 1.1) continue;
    best = height;
    nearest = d2;
  }
  return best;
}
export const nearSemanggiRamp = (x: number, z: number, margin: number) =>
  (margin <= 9 ? grid.get(cell(x, z)) : segments)?.some(
    (s) => s.kind !== "bridge" && distance2(s, projection(s, x, z), x, z) < margin ** 2,
  ) ?? false;
