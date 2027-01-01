import { MathUtils } from "three";
import type { ExplorerAppearance } from "../../identity/explorer";

export const collections = [
  "basic-casual",
  "toko-cung-starter",
  "midnight-comet",
  "mampang-65",
  "bromo-sunrise",
] as const;
export type Collection = (typeof collections)[number];
export type Style = Collection | "neutral";
export type Slot = "top" | "bottom" | "footwear";
export type Point = [number, number, number];
type Surface = (u: number, v: number) => Point;
type Print = (u: number, v: number) => [number, number];
export const mix = MathUtils.lerp;
export const tau = Math.PI * 2;
export function designFor(look: Partial<Pick<ExplorerAppearance, Slot>>, slot: Slot) {
  if (look[slot] === "senja-" + slot) return "senja" as const;
  return collections.find((style) => look[slot] === style + "-" + slot);
}
// Source panels in pixels: scanline, left edge, right edge. Parameterise the
// circumference independently of the bind pose, so a print bends with its sleeve.
export function panel(rows: Point[], mirrored = false): Print {
  return (u, v) => {
    const y = mix(rows[0]![0], rows[rows.length - 1]![0], v);
    let i = 1;
    while (i < rows.length - 1 && y > rows[i]![0]) i++;
    const a = rows[i - 1]!,
      b = rows[i]!;
    const t = (y - a[0]) / (b[0] - a[0]);
    const x = Math.sin((u - 0.5) * Math.PI);
    return [mix(mix(a[1], b[1], t), mix(a[2], b[2], t), 0.5 + 0.5 * (mirrored ? -x : x)), y];
  };
}

// Half sections run from left to right when looking straight at either face.
// Values are [height, horizontal radius, depth, depth offset, centre X].
export type Section = [number, number, number, number?, number?];
export function shell(
  rows: Section[],
  face: number,
  shape?: (pt: Point, u: number, v: number) => Point,
): Surface {
  return (u, v) => {
    const y = mix(rows[0]![0], rows[rows.length - 1]![0], v);
    let i = 1;
    while (i < rows.length - 1 && y < rows[i]![0]) i++;
    const a = rows[i - 1]!,
      b = rows[i]!,
      t = (a[0] - y) / (a[0] - b[0]);
    const theta = (u - 0.5) * Math.PI;
    const point: Point = [
      mix(a[4] ?? 0, b[4] ?? 0, t) + face * Math.sin(theta) * mix(a[1], b[1], t),
      y,
      mix(a[3] ?? 0, b[3] ?? 0, t) + face * Math.cos(theta) * mix(a[2], b[2], t),
    ];
    return shape ? shape(point, u, v) : point;
  };
}

export interface ClothBuilder {
  grid(
    columns: number,
    rows: number,
    shape: Surface,
    paint: string | Print,
    side?: number,
    slot?: Slot,
    sleeve?: boolean,
  ): void;
}
