import type { AssetPart, Shape } from "@/game/assets/parts";
import { part } from "./decor-part";

export type Point = AssetPart["p"];
type Rotation = Pick<AssetPart, "rx" | "ry" | "rz">;
export type LampPart = AssetPart & { lit?: string };
export type Beam = {
  start: Point;
  pitch: number;
  yaw: number;
  length: number;
  radius: number;
  hue: number;
};
type LampEffects = {
  motion?: "disco" | "fire" | "prism";
  beams?: Beam[];
  /** Halo diameter for each separate bulb on a multi-light fixture. */
  bulbGlow?: number;
  power?: number;
  flame?: number;
};
export type Fixture = ReturnType<typeof fixture>;
export const warm = "#ffbb64",
  ivory = "#fff0cb",
  gold = "#e4aa51",
  coal = "#29293a",
  steel = "#a3b4c0",
  walnut = "#764031";
export const sides = [-1, 1],
  front = { rx: Math.PI / 2 };

// Keep housings under room lighting. Only the diffusers are replaced by a
// single vertex-coloured, unlit mesh when this particular unit is switched on.
export function fixture(source: Point, tint: string, parts: LampPart[], effects: LampEffects = {}) {
  return {
    source,
    tint,
    parts,
    effects,
    body: parts.filter((p) => !p.lit),
    glass: parts.filter((p) => p.lit).map((p) => ({ ...p, color: p.lit! })),
  };
}
export function glow(p: AssetPart, lit = "#fff3bc"): LampPart {
  return { ...p, lit };
}
export function shape(p: Point, s: Point, c: string, sh: Shape = "box", rotation?: Rotation) {
  return part(p, s, c, sh === "sphere" ? "plastic" : "paint", sh, rotation);
}
export function cyl(x: number, y: number, z: number, w: number, h: number, c: string, d = w) {
  return shape([x, y, z], [w, h, d], c, "cylinder");
}
export function orb(x: number, y: number, z: number, w: number, c: string, h = w, d = w) {
  return shape([x, y, z], [w, h, d], c, "sphere");
}
export function band(x: number, y: number, z: number, w: number, c: string, thickness = 0.28) {
  return shape([x, y, z], [w, w, thickness], c, "rim", front);
}
// Point a Y-aligned segment along the two endpoints using Three's XYZ order.
export function rod(a: Point, b: Point, r: number, c: string, sh: Shape = "cylinder") {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    z = b[2] - a[2];
  const len = Math.hypot(x, y, z);
  return shape([(b[0] + a[0]) / 2, (b[1] + a[1]) / 2, (b[2] + a[2]) / 2], [r, len, r], c, sh, {
    rx: Math.atan2(z, y),
    rz: -Math.atan2(x, Math.hypot(y, z)),
  });
}
export function path(points: Point[], r: number, c: string, sh: Shape = "cylinder") {
  return points.slice(1).map((b, i) => rod(points[i]!, b, r, c, sh));
}
export function circle(n: number) {
  return Array.from({ length: n }, (_, i) => (2 * Math.PI * i) / n);
}
export function star(x: number, y: number, z: number, r: number, c: string) {
  const points: Point[] = circle(5).map((a) => [
    x + Math.sin(2 * a) * r,
    y + Math.cos(2 * a) * r,
    z,
  ]);
  return path([...points, points[0]!], r * 0.064, c);
}
