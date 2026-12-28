// Local metres are shared by the minimap, the world map and the physical island.
// The server mirrors this coastline and the pier footprints in WorldSeribu.
export const SX = -1500;
export const SZ = 0;
export const SERIBU_SEA = -1.2;
export const POOL_Y = 0;
export const DECK_Y = 0.2;
export const SERIBU_DOCK = {
  boarding: [SX - 35, DECK_Y, -52],
  spawn: [SX - 34, 1.08, -48.5],
} as const;

export function inSeribu(x: number, z: number) {
  return Math.abs(x - SX) <= 155 && Math.abs(z - SZ) <= 155;
}

export type Oval = readonly [number, number, number, number];
export const ISLANDS: readonly Oval[] = [
  [-25, 24, 48, 34],
  [5, 14, 40, 35],
  [24, -15, 31, 45],
  [-26, -105, 16, 9],
];
export const LAGOONS: readonly Oval[] = [
  [-36, 23, 12, 10],
  [-24, 21, 12, 8],
  [-17, 25, 7, 7],
  [24, -22, 8, 14],
];
function distance(x: number, z: number, ovals: readonly Oval[]) {
  let d = Infinity;
  for (const [cx, cz, rx, rz] of ovals)
    d = Math.min(d, (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz));
  return d;
}
export const shoreDistance = (x: number, z: number) => distance(x - SX, z - SZ, ISLANDS);
export const lagoonDistance = (x: number, z: number) => distance(x - SX, z - SZ, LAGOONS);
export function seribuFloorY(x: number, z: number) {
  const pool = lagoonDistance(x, z);
  if (pool < 0) return Math.max(-1.65, DECK_Y + pool * 0.58);
  return Math.min(DECK_Y, Math.max(-5, SERIBU_SEA - shoreDistance(x, z) * 0.28));
}

// The east edge of the larger deck still meets the west pier at local X = -95.
export const SUITE = { span: 21, deck: 24, entryX: 5.8, upperY: 4.2 } as const;
export const VILLAS = [
  { x: -95 - SUITE.deck / 2, z: 24 + SUITE.entryX, deluxe: true },
  ...[-75, -93].flatMap((z) => [11, 37].map((x) => ({ x, z, deluxe: false }))),
];
export const SERIBU_DECKS = [
  [-34, -47, 5, 22],
  [-34, -60, 31, 4],
  [-12, -38, 39, 4],
  [24, -74, 3.6, 42],
  [24, -75, 14, 3.6],
  [24, -93, 14, 3.6],
  [-80, 24, 30, 3.6],
  ...VILLAS.map(({ x, z, deluxe }) => [x, z, deluxe ? SUITE.deck : 12, deluxe ? SUITE.deck : 12]),
].map(([x, z, width, depth]) => ({ x: SX + x!, z: z!, width: width!, depth: depth! }));

// The suite is turned 90° so local +Z points towards the sea on world +X.
export const SUITE_POOL = { x: -1.25, width: 4.4, start: 3.15, end: 12 } as const;
const suite = VILLAS[0]!;
const minX = SX + suite.x + SUITE_POOL.start,
  maxX = SX + suite.x + SUITE_POOL.end,
  minZ = suite.z - SUITE_POOL.x - SUITE_POOL.width / 2,
  maxZ = minZ + SUITE_POOL.width;

// Keep the whole platform off limits for fishing, but leave a cut-out for water and physics.
export const SERIBU_DECK_PANELS = SERIBU_DECKS.flatMap((d) => {
  if (d.x !== SX + suite.x || d.z !== suite.z) return [d];
  const x0 = d.x - d.width / 2,
    z0 = d.z - d.depth / 2,
    z1 = d.z + d.depth / 2;
  return [
    { x: (x0 + minX) / 2, z: d.z, width: minX - x0, depth: d.depth },
    { x: (minX + maxX) / 2, z: (z0 + minZ) / 2, width: maxX - minX, depth: minZ - z0 },
    { x: (minX + maxX) / 2, z: (maxZ + z1) / 2, width: maxX - minX, depth: z1 - maxZ },
  ];
});

// All four slopes let a swimmer walk out. Keep the tiled floor above the ocean.
const slope = 1.55,
  bottom = SERIBU_SEA + 0.12;
function rim(inset: number, y: number) {
  const x0 = minX + inset,
    x1 = maxX - inset,
    z0 = minZ + inset,
    z1 = maxZ - inset;
  return [x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0];
}
const walls = [0, 1, 2, 3].flatMap((a) => {
  const b = (a + 1) % 4;
  // First the sloping face, then the vertical outside wall exposed to the sea.
  return [a, b, b + 4, a, b + 4, a + 4, a, a + 8, b + 8, a, b + 8, b];
});
export const SUITE_BASIN = {
  minX,
  maxX,
  minZ,
  maxZ,
  surface: DECK_Y - 0.12,
  bottom,
  vertices: new Float32Array([
    ...rim(0, DECK_Y),
    ...rim(slope, bottom),
    ...rim(0, SERIBU_SEA - 1.5),
  ]),
  indices: new Uint32Array([4, 5, 6, 4, 6, 7, ...walls]),
};
export function suitePoolWater(x: number, z: number) {
  const inset = Math.min(x - minX, maxX - x, z - minZ, maxZ - z);
  if (inset < 0) return null;
  const floor = DECK_Y - (DECK_Y - bottom) * Math.min(1, inset / slope);
  const depth = SUITE_BASIN.surface - floor;
  return depth > 0 ? { surface: SUITE_BASIN.surface, floor, depth } : null;
}

export const SERIBU_BOATS = [-45, -29, -22].map((x, i) => ({
  x: SX + x,
  z: -52,
  accent: ["#ff6d90", "#193759", "#54d7bf"][i]!,
}));
export const LOBBY = { x: 5, z: 12, yaw: -1.07 };
export const BAR = { x: -27, z: 42, yaw: Math.PI };

export function resortPoint(
  b: typeof BAR,
  x: number,
  z: number,
  floor = 0,
): [number, number, number] {
  const c = Math.cos(b.yaw),
    s = Math.sin(b.yaw);
  return [SX + b.x + c * x + s * z, DECK_Y + floor, SZ + b.z + c * z - s * x];
}

export const PATHS: readonly (readonly [number, number][])[] = [
  [
    [-66, 24],
    [-57, 24],
    [-53, 13],
    [-44, 7],
    [-29, 6],
    [-15, 6],
    [2, 12],
    [18, 19],
    [30, 8],
    [40, -9],
    [39, -30],
    [30, -45],
    [24, -54],
  ],
  [
    [-57, 24],
    [-53, 34],
    [-43, 39],
    [-29, 37],
    [-11, 36],
    [7, 29],
    [18, 19],
  ],
  [
    [7, -38],
    [14, -38],
    [11, -26],
    [7, -9],
    [5, 12],
  ],
  [
    [-29, 6],
    [-18, -2],
    [7, -9],
  ],
  [
    [30, -45],
    [14, -38],
  ],
];

export const TACKLE_HUT = { x: -40, z: 3.5 };
export const SERIBU_COUNTER = [SX + TACKLE_HUT.x, DECK_Y, TACKLE_HUT.z - 2.8] as const;
export const SERIBU_VENDOR = {
  position: [SX + TACKLE_HUT.x, 0.77, TACKLE_HUT.z - 0.6],
  yaw: Math.PI,
};
