import type { OutdoorPart } from "../world/OutdoorBatch";

export type BarnPartId = "kunci" | "setir" | "aki" | "emblem" | "velg" | "turbo" | "knalpot";
type Point = [number, number, number];
export type BarnPart = {
  id: BarnPartId;
  name: string;
  found: boolean;
  /** Only sent while the part is still hidden. */
  at?: Point;
  hint?: string;
};
export type BarnData = {
  enabled: true;
  parts: BarnPart[];
  opened: boolean;
  barnHint: string;
};
export type BarnSnapshot = { enabled: false } | BarnData;

export const FOUND_CAR = "cung-eclipse-gsx";
/** Mirrors world-barn.barn on the server. The doors face +z. */
export const BARN = { x: -144, z: 304, width: 12, depth: 10, height: 4.4, door: 6.2 } as const;
export const BARN_DOOR: Point = [BARN.x, 0, BARN.z + BARN.depth / 2 + 0.6];

export const missing = (data: BarnData) => data.parts.filter((p) => !p.found);

/** What a resident has heard: another part per resident, and another one each game day. */
export function rumor(data: BarnData, npc: string, day: number): string | null {
  if (data.opened) return null;
  const left = missing(data);
  if (!left.length) return data.barnHint;
  let seed = day;
  for (const c of npc) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  const hint = left[seed % left.length]!.hint ?? "";
  return left.length === data.parts.length
    ? `Pernah dengar cerita mobil di gudang tua? Tujuh bagiannya tercecer di mana-mana. ${hint}`
    : hint;
}

export const takenMessage = (data: BarnData, id: BarnPartId) => {
  const left = missing(data).length;
  const name = data.parts.find((p) => p.id === id)!.name;
  return left
    ? `${name} ketemu! ${data.parts.length - left} dari ${data.parts.length} bagian.`
    : `${name} ketemu, semua bagian lengkap! ${data.barnHint}`;
};

export const lockedMessage = (data: BarnData) =>
  `Terkunci. Dari celah pintu terlihat mobil tua berdebu, kurang ${missing(data).length} bagian.`;

const RUST = ["#8d6048", "#7c5745", "#996c50", "#856656", "#74543f"];
const tint = (i: number) => RUST[(i * 7 + (i >> 2)) % RUST.length]!;

/** Corrugated walls and a gabled roof, relative to the middle of the floor. */
export function barnParts(): OutdoorPart[] {
  const { width, depth, height, door } = BARN;
  const parts: OutdoorPart[] = [
    { p: [0, -0.02, 0], s: [width, 0.06, depth], color: "#7d776d" },
    { p: [0, -0.02, depth / 2 + 1.7], s: [door + 0.6, 0.05, 3.4], color: "#8b857a" },
  ];
  const step = 0.5;
  const wall = (
    length: number,
    at: (along: number, out: number) => Point,
    ry: number,
    skip = 0,
  ) => {
    for (let i = 0; i < length / step; i++) {
      const along = (i + 0.5) * step - length / 2;
      const over = Math.abs(along) < skip / 2;
      const y = over ? 3.75 : height / 2;
      const [x, , z] = at(along, i % 2 ? 0.05 : 0);
      parts.push({
        p: [x, y, z],
        s: [step + 0.01, over ? height - 3.1 : height, 0.1],
        ry,
        color: tint(i + parts.length),
      });
    }
  };
  wall(width, (a, o) => [a, 0, depth / 2 + o], 0, door);
  wall(width, (a, o) => [a, 0, -depth / 2 - o], 0);
  for (const s of [-1, 1]) wall(depth, (a, o) => [s * (width / 2 + o), 0, a], Math.PI / 2);
  const rise = 1.9,
    half = width / 2 + 0.5,
    slope = Math.atan2(rise, half),
    run = Math.hypot(rise, half);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 11; i++)
      parts.push({
        p: [(s * half) / 2, height + rise / 2 + (i % 2 ? 0.06 : 0), i - 5],
        s: [run, 0.1, 1.02],
        rz: -s * slope,
        color: i % 4 === 1 ? "#6d5548" : i % 3 ? "#7b6e66" : "#867971",
      });
    // Stepped gable boards close the triangle under the roof.
    for (let i = 0; i < 6; i++) {
      const tall = rise * (1 - (i + 0.5) / 6.5);
      for (const x of i ? [-i, i] : [0])
        parts.push({
          p: [x, height + tall / 2 - 0.05, s * (depth / 2 - 0.02)],
          s: [1.01, tall, 0.1],
          color: tint(i + x + 9),
        });
    }
    // Rail and posts beside the doors.
    parts.push({
      p: [(s * (door + 0.3)) / 2, 1.6, depth / 2 + 0.08],
      s: [0.24, 3.2, 0.24],
      color: "#4d3b30",
    });
  }
  parts.push(
    { p: [0, 3.25, depth / 2 + 0.2], s: [width, 0.16, 0.12], color: "#3e3935" },
    { p: [-4.7, 0.5, 6.2], s: [1, 1, 1], ry: 0.3, color: "#8b6b45" },
    { p: [-4.55, 1.35, 6.15], s: [0.7, 0.7, 0.7], ry: -0.2, color: "#9b7a50" },
    { p: [4.9, 0.32, 6], s: [1.6, 0.16, 1.1], rx: 0.1, color: "#7a6346" },
    // Shelf and crates left behind inside.
    { p: [0, 1.2, -4.55], s: [7, 0.1, 0.6], color: "#66503c" },
    { p: [0, 2, -4.55], s: [7, 0.1, 0.6], color: "#66503c" },
    { p: [-2.4, 1.5, -4.5], s: [0.7, 0.5, 0.45], color: "#9b7a50" },
    { p: [1.6, 1.45, -4.5], s: [0.9, 0.4, 0.45], color: "#5f7280" },
    { p: [2.8, 2.25, -4.5], s: [0.5, 0.4, 0.4], color: "#a1523f" },
    { p: [-5, 0.45, -3], s: [0.9, 0.9, 0.9], ry: 0.4, color: "#8b6b45" },
  );
  return parts;
}
/** One sliding door leaf, hung from its middle. */
export function doorParts(side: number): OutdoorPart[] {
  const w = BARN.door / 2;
  const boards = Array.from({ length: 6 }, (_, i): OutdoorPart => ({
    p: [(i - 2.5) * (w / 6), 1.58, 0],
    s: [w / 6 - 0.02, 3.1, 0.09],
    color: ["#6e4d37", "#7a563d", "#654531"][(i + (side > 0 ? 1 : 0)) % 3]!,
  }));
  return boards.concat(
    [0.35, 2.8].map((y) => ({ p: [0, y, 0.07], s: [w - 0.1, 0.24, 0.07], color: "#57402f" })),
    { p: [0, 1.58, 0.07], s: [w * 1.18, 0.2, 0.06], rz: side * 0.66, color: "#57402f" },
    { p: [-side * (w / 2 - 0.2), 1.45, 0.14], s: [0.09, 0.5, 0.09], color: "#2f2c2a" },
  );
}
