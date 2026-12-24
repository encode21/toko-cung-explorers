import type { OutdoorPart } from "./OutdoorBatch.tsx";
import { MERDEKA, MONAS } from "./jakarta.ts";
import { fixture, type Lamp } from "./roadside.ts";

/** Half size of the paved court around the monument, whose own plinth reaches 30 m. */
const COURT = 40;
const edgeX = (MERDEKA.maxX - MERDEKA.minX) / 2 - 12,
  edgeZ = (MERDEKA.maxZ - MERDEKA.minZ) / 2 - 12;

/** Four straight avenues and four diagonals, each from the court out to the pavement. */
const WALKS = [
  ...[-1, 1].flatMap((s) => [
    { from: [0, s * COURT], to: [0, s * edgeZ], width: 10 },
    { from: [s * COURT, 0], to: [s * edgeX, 0], width: 10 },
  ]),
  ...[-1, 1].flatMap((sx) =>
    [-1, 1].map((sz) => ({
      from: [sx * COURT, sz * COURT],
      to: [sx * edgeX, sz * edgeZ],
      width: 6,
    })),
  ),
].map(({ from: [ax, az], to: [bx, bz], width }) => {
  const length = Math.hypot(bx! - ax!, bz! - az!);
  return {
    x: MONAS.x + ax!,
    z: MONAS.z + az!,
    dx: (bx! - ax!) / length,
    dz: (bz! - az!) / length,
    length,
    width,
  };
});

/** True within `gap` metres of the court or a walk. */
export function onMerdekaWalk(x: number, z: number, gap: number) {
  if (Math.max(Math.abs(x - MONAS.x), Math.abs(z - MONAS.z)) < COURT + gap) return true;
  return WALKS.some((w) => {
    const t = Math.max(0, Math.min(w.length, (x - w.x) * w.dx + (z - w.z) * w.dz));
    return Math.hypot(x - w.x - w.dx * t, z - w.z - w.dz * t) < w.width / 2 + gap;
  });
}

const tones = ["#d4cdb9", "#c9c1ac"];
/** Large flags over darker joints. Nearly flush, because the ground collider stays flat. */
export const MERDEKA_PAVING: OutdoorPart[] = [
  { p: [MONAS.x, -0.044, MONAS.z], s: [2 * COURT + 0.6, 0.05, 2 * COURT + 0.6], color: "#8f8a80" },
];
for (let i = 0; i < 16; i++)
  for (let j = 0; j < 16; j++) {
    const x = (i - 7.5) * 5,
      z = (j - 7.5) * 5;
    // The plinth covers the middle.
    if (Math.max(Math.abs(x), Math.abs(z)) < 27) continue;
    MERDEKA_PAVING.push({
      p: [MONAS.x + x, -0.022, MONAS.z + z],
      s: [4.92, 0.04, 4.92],
      color: tones[(i + j) % 2]!,
    });
  }
for (const { x, z, dx, dz, length, width } of WALKS) {
  const ry = Math.atan2(dx, dz);
  MERDEKA_PAVING.push({
    p: [x + (dx * length) / 2, -0.046, z + (dz * length) / 2],
    s: [width + 0.6, 0.05, length],
    ry,
    color: "#8f8a80",
  });
  const rows = Math.round(length / 5),
    pitch = length / rows;
  for (let i = 0; i < rows; i++)
    for (const side of [-1, 1]) {
      const along = (i + 0.5) * pitch,
        off = (side * width) / 4;
      MERDEKA_PAVING.push({
        p: [x + dx * along + dz * off, -0.022, z + dz * along - dx * off],
        s: [width / 2 - 0.08, 0.04, pitch - 0.08],
        ry,
        color: tones[(i + (side > 0 ? 1 : 0)) % 2]!,
      });
    }
}

/** Trees along the avenues leave the long sightlines to Monas open. */
export const MERDEKA_TREES: OutdoorPart[] = [-1, 1].flatMap((side) =>
  Array.from({ length: 13 }, (_, i) => (i - 6) * 19)
    .filter((d) => Math.abs(d) > 38)
    .flatMap((d) =>
      [
        [side * 16, d],
        [d, side * 16],
      ].map(([dx, dz]): OutdoorPart => ({
        p: [MONAS.x + dx!, -0.04, MONAS.z + dz!],
        s: [1.65, 1.8, 1.65],
        ry: d,
        color: "#a2bd82",
      })),
    ),
);

/** Garden lamps on alternating sides of every walk. */
export const MERDEKA_LAMPS: Lamp[] = WALKS.flatMap(({ x, z, dx, dz, length, width }) =>
  Array.from({ length: Math.floor(length / 13) }, (_, i): Lamp => {
    const off = (i % 2 ? 1 : -1) * (width / 2 + 0.7),
      along = 5 + i * 13;
    const px = x + dx * along + dz * off,
      pz = z + dz * along - dx * off;
    return {
      base: fixture("lamp", px, 0, pz),
      parts: [
        { p: [px, 2.3, pz], s: [0.12, 4.6, 0.12], color: "#344444" },
        { p: [px, 4.72, pz], s: [0.74, 0.12, 0.74], color: "#344444" },
        { p: [px, 4.52, pz], s: [0.46, 0.28, 0.46], color: "#fff0cf" },
      ],
      heads: 1,
      pool: { size: 13, slope: [0, 0], tint: "#d8d8d8" },
    };
  }),
);
