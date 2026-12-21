import { part } from "./decor-part";
import type { AssetPart } from "@/game/assets/parts";

// Use plain panels behind the fronts. Keep the rounded geometry for visible edges.
export const white = "#fff9ec",
  linen = "#eedabc",
  birch = "#edb87d",
  teak = "#a7603b",
  cocoa = "#63382c",
  gold = "#e8aa45",
  iron = "#2b3341",
  onyx = "#161e2b",
  lead = "#525e6c",
  sky = "#65bdeb",
  cobalt = "#2555bb",
  mint = "#6cd0b9",
  berry = "#dd3850",
  rose = "#ff609c",
  blush = "#ffcbda",
  sides = [-1, 1];

export function box(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  rz = 0,
) {
  return part([x, y, z], [w, h, d], c, "wood", "box", rz ? { rz } : undefined);
}
export function trim(x: number, y: number, z: number, w: number, h: number, d: number, c: string) {
  return part([x, y, z], [w, h, d], c);
}
export function round(x: number, y: number, z: number, w: number, h: number, d: number, c: string) {
  return part([x, y, z], [w, d, h], c, "paint", "cylinder", { rx: Math.PI / 2 });
}
export function jar(x: number, y: number, z: number, diameter: number, h: number, c: string) {
  return part([x, y + h / 2, z], [diameter, h, diameter], c, "plastic", "cylinder");
}
export function posts(x: number, z: number, h: number, c: string, t = 0.058, spread = 0) {
  const centerY = (h * Math.cos(spread) + t * Math.abs(Math.sin(spread))) / 2;
  return sides.flatMap((i) => sides.map((j) => box(i * x, centerY, j * z, t, h, t, c, spread * i)));
}
export function knob(x: number, y: number, z: number, c = gold) {
  return round(x, y, z, 0.054, 0.054, 0.038, c);
}
export function heart(x: number, y: number, z: number, r: number, c: string) {
  return [
    box(x, y - 0.06 * r, z, r * 0.6, r * 0.6, 0.015, c, Math.PI / 4),
    ...sides.map((i) => round(x + i * r * 0.212, y + 0.15 * r, z, r * 0.6, r * 0.6, 0.016, c)),
  ];
}
export function drawer(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  c: string,
  handle = gold,
) {
  return [
    box(x, y, z, w - 0.014, h - 0.015, 0.04, c),
    trim(x, y + h * 0.1, z + 0.034, Math.min(0.25, w * 0.37), 0.028, 0.035, handle),
  ];
}
// Thin bookends, spines with foil bands and a few short volumes break up the silhouette.
export function books(x: number, y: number, z: number, n: number, seed = 0, h = 0.265) {
  const colors = [berry, sky, white, "#378072", gold, iron, "#99bd52", "#a07695"];
  return Array.from({ length: n }, (_, i) => {
    const j = (i + seed) % colors.length,
      height = h * (1 - ((i * 7 + seed) % 5) * 0.048);
    const dx = x + (i - (n - 1) / 2) * 0.077;
    return [
      box(dx, y + height / 2, z, 0.073, height, 0.166, colors[j]!),
      box(
        dx,
        y + height * (j % 2 ? 0.23 : 0.78),
        z + 0.084,
        0.063,
        0.014,
        0.005,
        j === 2 ? teak : linen,
      ),
    ];
  }).flat();
}
export function pile(x: number, y: number, z: number, c = berry) {
  return [
    box(x, y + 0.03, z, 0.295, 0.06, 0.185, c),
    box(x, y + 0.03, z + 0.094, 0.27, 0.034, 0.005, white),
    box(x + 0.018, y + 0.086, z - 0.01, 0.252, 0.05, 0.16, sky),
    box(x + 0.018, y + 0.087, z + 0.071, 0.23, 0.026, 0.005, linen),
  ];
}
export function flowerPot(x: number, y: number, z: number, c = teak, flowers = false, scale = 1) {
  const pot = [jar(0, 0, 0, 0.161, 0.145, c), jar(0, 0.127, 0, 0.185, 0.033, c)];
  for (let i = -2; i <= 2; i++) {
    const dz = (i % 2) * 0.047,
      dx = 0.04 * i,
      high = 0.285 - Math.abs(i) * 0.027;
    pot.push(round(dx, high, dz, 0.087, high - 0.097, 0.063, i % 2 ? "#75b94f" : "#337958"));
    if (flowers && i % 2 === 0)
      pot.push(
        round(dx, high + 0.084, 0.034, 0.086, 0.086, 0.065, i ? rose : gold),
        round(dx, high + 0.084, 0.069, 0.035, 0.035, 0.01, white),
      );
  }
  return pot.map((p): AssetPart => ({
    ...p,
    p: [x + p.p[0] * scale, y + p.p[1] * scale, z + p.p[2] * scale],
    s: [p.s[0] * scale, p.s[1] * scale, p.s[2] * scale],
  }));
}
export function bottle(x: number, y: number, z: number, c: string, h = 0.183) {
  return [
    jar(x, y, z, 0.086, h * 0.7, c),
    jar(x, y + h * 0.7, z, 0.04, h * 0.3, gold),
    box(x, y + h * 0.37, z + 0.043, 0.047, h * 0.3, 0.005, linen),
  ];
}
export function clock(x: number, y: number, z: number) {
  return [
    trim(x, y + 0.025, z, 0.25, 0.05, 0.12, iron),
    round(x, y + 0.143, z, 0.25, 0.25, 0.092, iron),
    round(x, y + 0.143, z + 0.05, 0.214, 0.214, 0.011, white),
    box(x - 0.024, y + 0.164, z + 0.058, 0.075, 0.015, 0.009, iron, -0.7),
    box(x + 0.025, y + 0.174, z + 0.059, 0.086, 0.015, 0.009, iron, 0.89),
  ];
}
export function portico(w: number, base: number, depth: number, c: string) {
  const span = w / 2 - 0.045;
  return sides
    .flatMap((i) => [
      box(i * span, base / 2, 0, 0.085, base, depth, c),
      box(i * span, base - 0.04, 0, 0.11, 0.06, depth + 0.018, c),
    ])
    .concat(part([0, base, 0], [w, w, depth * 7.9], c, "wood", "arch"));
}
