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

export const VILLAS = [
  { x: -102, z: 24, deluxe: true },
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
  ...VILLAS.map(({ x, z, deluxe }) => [x, z, deluxe ? 14 : 12, deluxe ? 17 : 12]),
].map(([x, z, width, depth]) => ({ x: SX + x!, z: z!, width: width!, depth: depth! }));

export const SERIBU_BOATS = [-45, -29, -22].map((x, i) => ({
  x: SX + x,
  z: -52,
  accent: ["#ef7778", "#16a093", "#e4a227"][i]!,
}));
export const LOBBY = { x: 5, z: 12, yaw: -1.07 };
export const BAR = { x: -27, z: 42, yaw: Math.PI };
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
