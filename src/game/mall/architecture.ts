import { REGISTERS } from "./registers.ts";
import type { OutdoorPart } from "../world/OutdoorBatch";
import {
  CAFE_SEATS,
  CAFE_TABLES,
  displays,
  ESCALATORS,
  LEVEL as L,
  LOWER,
  MALL,
  SLOPE,
  UPPER,
} from "./layout.ts";

const tile = "#eee5d7",
  ink = "#283340",
  brass = "#cd9958",
  oak = "#986041",
  cream = "#fff4de",
  rose = "#ec9da2";
const sides = [-1, 1];
const leaves: OutdoorPart[] = [];
const shell: OutdoorPart[] = [],
  walls: OutdoorPart[] = [],
  boxes: OutdoorPart[] = [],
  round: OutdoorPart[] = [],
  lamps: OutdoorPart[] = [],
  glass: OutdoorPart[] = [],
  barriers: OutdoorPart[] = [];
const signs: { name: string; p: OutdoorPart["p"]; yaw: number; size: number; color: string }[] = [];
function part(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  rx = 0,
  ry = 0,
): OutdoorPart {
  return { p: [x, y, z], s: [w, h, d], color, rx, ry };
}
function wall(...args: Parameters<typeof part>) {
  const p = part(...args);
  shell.push(p);
  walls.push(p);
}
function block(...args: Parameters<typeof part>) {
  const p = part(...args);
  boxes.push(p);
  barriers.push(p);
}
function trim(...args: Parameters<typeof part>) {
  boxes.push(part(...args));
}
function disc(x: number, y: number, z: number, w: number, h: number, color: string) {
  round.push(part(x, y, z, w, h, w, color));
}
function sign(
  name: string,
  x: number,
  y: number,
  z: number,
  yaw: number,
  size: number,
  color = cream,
) {
  signs.push({ name, p: [x, y, z], yaw, size, color });
}

// Continuous exterior around the atrium. The two sides of the gallery join over both landings.
const { w, d, h } = MALL;
wall(0, -0.06, 0.9, w, 0.16, d + 1.8, tile);
wall(0, h - 0.16, 0, w, 0.32, d, "#f8ead5");
wall(0, h / 2, -20.85, w, h, 0.3, "#d8b999");
wall(0, (h + 4.1) / 2, 20.85, w, h - 4.1, 0.3, "#674542");
for (const s of sides) {
  wall(17.35 * s, h / 2, 0, 0.3, h, d, "#ead5bd");
  wall(10.25 * s, 2.05, 20.85, 14.5, 4.1, 0.3, "#69463e");
  wall(11.95 * s, L - 0.19, 0, 11.1, 0.38, 41.5, tile);
  wall(0, L - 0.19, 18.4 * s, 12.8, 0.38, 4.8, tile);
  // Street windows, glass transoms and a bronze porte-cochère.
  for (const y of [2.1, 8.1]) {
    trim(10.3 * s, y, 21.05, 13.5, 3.62, 0.14, "#356275");
    for (let i = 0; i < 7; i++) trim(s * (4.09 + i * 2.05), y, 21.17, 0.13, 3.78, 0.16, brass);
    trim(10.3 * s, y + 0.97, 21.18, 13.5, 0.09, 0.15, brass);
  }
  trim(3 * s, 2.1, 21.16, 0.24, 4.2, 0.48, ink);
  trim(3.5 * s, 2.05, 21.4, 0.74, 4.1, 0.12, "#93c4cf");
  for (let i = 0; i < 4; i++) trim((16.3 + i * 0.32) * s, h / 2, 21.29, 0.16, h, 0.58, brass);
  trim(s * 2.96, 2.03, 20.57, 0.16, 4.06, 0.28, brass);
}
trim(0, 4.18, 21.96, w + 0.15, 0.29, 2.22, ink);
trim(0, 5.14, 21.17, w, 1.58, 0.33, "#352932");
for (const s of sides) {
  trim(0, 10.97, s * 21, w + 0.42, 0.31, 0.5, brass);
  trim(17.5 * s, 10.97, 0, 0.42, 0.31, d, brass);
}
lamps.push(
  part(0, 4.14, 23.09, w, 0.08, 0.06, cream),
  part(0, 5.94, 21.38, w, 0.07, 0.04, "#ffd081"),
);
sign("C U N G   M A L L", 0, 5.16, 21.37, 0, 1.07);
sign("B L O K   M", 0, 8.3, 21.08, 0, 0.65);
sign("K E L U A R", 0, 4.55, 20.53, Math.PI, 0.53);
sign("C U N G   M A L L", 0, 8.7, 20.54, Math.PI, 0.68);

// Glass balustrades leave the escalator mouths open.
function rail(x: number, z: number, width: number, depth: number) {
  const p = part(x, L + 0.57, z, width, 1.14, depth, "#6495a9");
  glass.push(p);
  barriers.push(p);
  trim(x, L + 1.16, z, width + 0.04, 0.085, depth + 0.04, ink);
  trim(x, L - 0.05, z, width + 0.055, 0.31, depth + 0.055, ink);
  const n = Math.ceil(Math.max(width, depth) / 2);
  for (let i = 0; i <= n; i++)
    trim(
      x + (width > depth ? width * (i / n - 0.5) : 0),
      L + 0.54,
      z + (depth > width ? depth * (i / n - 0.5) : 0),
      0.055,
      1.16,
      0.055,
      ink,
    );
}
for (const s of sides) {
  rail(6.4 * s, 0, 0.11, 32);
  rail(0, 16 * s, 7.48, 0.11);
}
for (const { x, side, up } of ESCALATORS) {
  const z = (side * (LOWER + UPPER)) / 2,
    angle = -side * Math.atan(SLOPE),
    length = Math.hypot(L, UPPER - LOWER);
  // One smooth support plane; animated treads never change the collision surface.
  wall(x, L / 2 - 0.17, z, 2.47, 0.32, length + 0.18, "#39343b", angle);
  for (const s of sides) {
    const u = x + s * 1.22;
    block(u, L / 2 + 0.27, z, 0.19, 1.33, length, "#58444a", angle);
    trim(u, L / 2 + 1.1, z, 0.25, 0.13, length, ink, angle);
    trim(u, L / 2 + 0.97, z, 0.13, 0.74, length, "#87a3af", angle);
    trim(u, 0.57, side * (LOWER - 0.31), 0.23, 1.14, 0.87, ink);
    trim(u, L + 0.55, side * (UPPER + 0.31), 0.23, 1.15, 0.84, ink);
    lamps.push(part(u, 0.85, side * (LOWER - 0.76), 0.13, 0.13, 0.06, up ? "#66ffcb" : "#ff7764"));
  }
  trim(x, 0.035, side * (LOWER - 0.54), 2.2, 0.025, 1.1, ink);
  for (let i = 0; i < 5; i++)
    trim(
      x,
      0.055,
      side * (LOWER - 0.54 + (up ? 1 : -1) * (i - 2) * 0.12),
      1.08 - 0.19 * i,
      0.02,
      0.12,
      up ? "#7ce5c2" : "#ffc879",
    );
}
// Inlaid stone floor, central pool and skylight.
for (let i = -8; i <= 8; i++) trim(i * 2, 0.021, 0, 0.015, 0.002, d, "#d5caba");
for (let i = -10; i <= 10; i++) trim(0, 0.021, i * 2, w, 0.002, 0.015, "#d5caba");
for (const s of sides) {
  for (const x of [1.45, 1.88, 2]) trim(x * s, 0.028, 0, 0.065, 0.008, d, "#7c5144");
  for (let i = -10; i <= 10; i++)
    trim(1.69 * s, 0.032, i * 2, 0.18, 0.008, 0.18, ink, 0, Math.PI / 4);
  for (let j = 0; j < 3; j++)
    trim(
      0,
      0.03 + j * 0.004,
      s * 12,
      2.12 - 0.58 * j,
      0.006,
      2.12 - 0.58 * j,
      j === 1 ? cream : oak,
      0,
      Math.PI / 4,
    );
}
for (const [diam, y, color] of [
  [10.8, 0.04, "#b18772"],
  [10.55, 0.046, tile],
  [9.9, 0.052, oak],
  [9.75, 0.059, cream],
  [8.5, 0.065, "#ead8b9"],
] as const)
  disc(0, y, 0, diam, 0.012, color);
// A hollow pool lets players jump over the gold coping and stand in the water.
disc(0, 0.095, 0, 4.98, 0.048, "#45cdea");
for (let i = 0; i < 40; i++) {
  const angle = (i * Math.PI) / 20,
    x = 2.51 * Math.sin(angle),
    z = 2.51 * Math.cos(angle);
  block(x, 0.349, z, 0.413, 0.62, 0.29, oak, 0, angle);
  trim(x, 0.425, z, 0.431, 0.211, 0.335, cream, 0, angle);
  trim(x, 0.743, z, 0.421, 0.205, 0.41, i % 2 ? "#f7b750" : "#eb9d38", 0, angle);
  if (i % 5 === 0) disc(x * 1.84, 0.066, z * 1.84, 0.16, 0.012, oak);
}
lamps.push(part(0, 11.2, 0, 12.9, 0.1, 26, "#b4deeb"));
for (let i = -5; i <= 5; i++) trim(0, 11.07, i * 2.54, 13, 0.18, 0.11, cream);
for (let i = -3; i <= 3; i++) trim(i * 2.12, 11.06, 0, 0.13, 0.19, 26, cream);

// Each shop faces the atrium. A projecting fascia and changes in floor finish mark the threshold.
function boutique(
  s: number,
  y: number,
  z: number,
  span: number,
  name: string,
  color: string,
  floor: string,
  band: string,
) {
  const yaw = (-s * Math.PI) / 2;
  trim(s * 17.14, y + 2.49, z, 0.09, 4.97, span, color);
  trim(s * 13.42, y + 0.044, z, 7.56, 0.04, span, floor);
  trim(s * 13.42, y + 4.94, z, 7.56, 0.22, span, y === 0 ? ink : cream);
  trim(s * 9.55, y + 4.38, z, 0.35, 1.22, span, band);
  lamps.push(part(s * 9.33, y + 3.83, z, 0.06, 0.065, span, "#ffe6b9"));
  sign(name, s * 9.32, y + 4.43, z, yaw, 0.74);
  for (const edge of sides) {
    const v = z + edge * (span / 2 - 0.09);
    wall(s * 13.4, y + 2.45, v, 7.6, 4.9, 0.18, color);
    trim(s * 9.53, y + 1.96, v, 0.31, 3.92, 0.24, band);
    for (let n = 1; n <= 3; n++)
      trim(s * 9.53, y + 1.96, v - edge * n * 0.7, 0.09, 3.92, 0.055, band);
    const pane = part(s * 9.53, y + 1.95, v - edge * 1.05, 0.05, 3.9, 2, "#95bbc6");
    glass.push(pane);
    barriers.push(pane);
  }
  for (let i = 0; i < span / 2.1; i++) {
    const v = z - span / 2 + 1.05 + i * 2.1;
    lamps.push(part(s * 13.4, y + 4.79, v, 5.8, 0.065, 0.16, "#fff1d4"));
    trim(s * 17.04, y + 2.46, v, 0.11, 4.7, 0.08, band);
  }
  trim(s * 16.3, y + 0.11, z, 1.17, 0.16, span - 0.56, band);
}
boutique(-1, 0, 0, 19, "CUNG  SPORTS", "#36437a", "#b3bbcd", "#162543");
boutique(1, 0, 0, 19, "HARI  HARI", "#eddec9", "#d5bf98", "#956442");
boutique(-1, L, 0, 23, "SALON  MELATI", "#f7bdc8", "#f8ddd3", "#b36a77");
boutique(1, L, -6.8, 13.6, "BUSANA  PROFESI", "#3e5267", "#40516c", "#263846");
boutique(1, L, 6.8, 13.6, "PITA  &  AKSESORI", "#5e395c", "#d49bb1", "#a83069");
// Sports court, running stripes and warm oak shelving in the opposite shop.
for (const z of [-7.4, 0, 7.4]) trim(-12.8, 0.07, z, 5.9, 0.009, 0.075, cream);
for (const x of [-15.76, -9.88]) trim(x, 0.07, 0, 0.07, 0.009, 14.85, cream);
for (let i = 0; i < 11; i++) {
  trim(
    -16.97,
    2.26,
    2.39 - i * 0.6,
    0.06,
    5.42,
    0.29,
    i < 4 ? "#f66539" : i < 7 ? "#f99d2b" : "#618fe3",
    0.56,
  );
  trim(17, 0.37 + i * 0.39, 0, 0.09, 0.05, 18.9, oak);
}
sign("S P O R T S", -16.83, 3.39, 0, Math.PI / 2, 0.88);
sign("HARI  HARI", 16.88, 3.39, 0, -Math.PI / 2, 0.76, ink);
for (const side of sides) {
  for (let i = 0; i < 4; i++) {
    const z = side * (4 + i * 1.38);
    trim(16.91, 2.96, z, 0.47, 0.1, 1.37, oak);
    for (let k = 0; k < 4; k++)
      trim(
        16.88,
        3.07 + k * 0.13,
        z,
        0.43,
        0.12,
        1.06,
        [cream, rose, "#90bab9", "#b98c6c"][(i + k) % 4]!,
      );
  }
}
// Gilt mirrors and pendant bulbs in the salon.
for (let j = -3; j <= 3; j++) {
  const z = j * 3;
  trim(-16.99, L + 1.99, z, 0.085, 3.42, 2.59, brass);
  trim(-16.93, L + 1.99, z, 0.095, 3.28, 2.45, "#b6d5e2");
  for (const side of sides) {
    trim(-16.86, L + 2.76, z + side * 0.43, 0.05, 1.49, 0.08, "#dfedf1", -0.48);
    for (let i = 0; i < 5; i++)
      lamps.push(part(-16.86, L + 1.6 + i * 0.45, z + side * 1.23, 0.1, 0.13, 0.12, cream));
  }
  trim(-11.2, L + 4.31, z, 0.052, 1.29, 0.052, brass);
  lamps.push(part(-11.2, L + 3.68, z, 0.29, 0.29, 0.29, cream, 0, Math.PI / 4));
}
// Neon accessories, pinstriped workwear and jewellery showcases.
for (let i = 0; i < 9; i++) {
  trim(13.29, L + 0.072, -12.4 + i * 1.4, 6.26, 0.009, 0.056, "#c8ced8", 0, -0.26);
  trim(16.95, L + 2.25, -12.4 + i * 1.4, 0.21, 4.51, 0.21, "#1a2538");
  lamps.push(
    part(16.93, L + 2.42, 1.91 + i * 1.21, 0.08, 2.05, 0.093, i % 2 ? "#ff8bb3" : "#d69aff", 0.58),
  );
}
trim(-12.61, L + 0.08, 0, 1.75, 0.06, 11.8, rose);
trim(12.49, L + 0.093, -6.85, 1.81, 0.04, 6.3, ink);
disc(12.4, L + 0.08, 6.8, 5.3, 0.045, "#48263f");
disc(12.4, L + 0.111, 6.8, 5.08, 0.026, "#e16c9c");
for (let i = -2; i <= 2; i++) {
  trim(i * 1.6, L + 2.01, -20.32, 1.55, 3.87, 0.18, brass);
  trim(i * 1.6, L + 2.04, -20.2, 1.39, 3.61, 0.11, "#f7e4c3");
  lamps.push(part(i * 1.6, L + 3.78, -20.11, 1.34, 0.074, 0.06, cream));
}
trim(0, L + 2.8, -20.56, w - 0.5, 5.6, 0.14, "#c59667");
trim(0, L + 4.52, -20.3, 13, 1.43, 0.37, "#764734");
sign("P E R M A T A", 0, L + 4.52, -20.09, 0, 0.87);
for (const side of sides) {
  for (const z of [-14, 14]) {
    trim(side * 8, 0.039, z, 0.09, 0.016, 6, brass);
    lamps.push(part(side * 7.92, L - 0.45, z, 1.9, 0.065, 0.3, cream));
  }
  for (let i = 0; i < 4; i++) trim(side * (7 + i * 2.75), L + 2.5, -20.38, 0.14, 5, 0.26, brass);
}
for (const { x, y, z, stand } of displays) {
  if (y === L && z < -19) {
    trim(x, y + stand + 0.374, z - 0.155, 1.05, 0.83, 0.134, "#283041");
    trim(x, y + stand + 0.782, z - 0.155, 1.065, 0.038, 0.15, brass);
  }
  const raised = stand > 0.3;
  const base = part(
    x,
    y + stand / 2,
    z,
    raised ? 1.22 : 0.92,
    stand,
    raised ? 1.22 : 0.92,
    y === L ? rose : ink,
  );
  barriers.push(base);
  if (raised) {
    trim(x, y + stand / 2, z, 1.14, stand - 0.04, 1.14, y === L ? "#d89083" : oak);
    trim(x, y + stand - 0.055, z, 1.23, 0.1, 1.23, cream);
    trim(x, y + 0.14, z, 1.16, 0.07, 1.16, brass);
  } else round.push(base);
}
// A lit feature wall closes the ground floor behind the two rear escalators.
trim(0, 2.48, -20.55, 34.3, 4.94, 0.19, "#52383c");
for (const s of sides) {
  trim(10.31 * s, 2.33, -20.38, 10.89, 4.42, 0.21, "#395663");
  for (let i = 0; i < 19; i++) trim(s * (4.11 + i * 0.67), 2.56, -20.21, 0.093, 4.9, 0.18, brass);
  for (let i = 0; i < 3; i++)
    trim(s * (1.79 + i * 0.41), 2.78, -20.15, 0.21, 2.61 - i * 0.62, 0.12, brass);
}
trim(0, 2.78, -20.32, 3, 3, 0.14, brass);
trim(0, 2.78, -20.19, 2.86, 2.86, 0.14, ink);
sign("C", 0, 2.84, -20, 0, 2.42);
sign("C U N G   M A L L", 0, 0.8, -20.17, 0, 0.43);
for (const s of sides) {
  for (const z of [-15.4, -10, 10, 15.4]) {
    const x = s * 8;
    lamps.push(
      part(x, L - 0.22, z, 0.31, 0.12, 0.31, cream),
      part(x, 11.21, z, 0.37, 0.12, 0.37, cream),
    );
  }
  for (const h of [0, L]) {
    const x = 10.46 * s,
      z = h ? -18 : -16.21;
    disc(x, h + 0.45, z, 1.41, 0.88, "#d2a061");
    disc(x, h + 0.77, z, 1.49, 0.11, cream);
    barriers.push(part(x, h + 0.49, z, 1.23, 0.96, 1.23, ink));
    disc(x, h + 1.54, z, 0.132, 1.59, oak);
    for (let j = 0; j < 9; j++) {
      const angle = j * 2.4;
      const leaf = part(
        x + 0.48 * Math.sin(angle),
        h + 2.3 + j * 0.059,
        z + 0.48 * Math.cos(angle),
        0.48,
        0.23,
        1.69,
        j % 2 ? "#59a86d" : "#30785a",
      );
      leaf.ry = angle;
      leaf.rz = j * 0.49;
      leaves.push(leaf);
    }
  }
  // Tall windows on the front gallery.
  trim(s * 10.28, L + 2.98, 20.62, 12.04, 4.19, 0.13, "#85b6c7");
  for (let i = 0; i < 7; i++) trim(s * (4.27 + i * 2), L + 2.98, 20.5, 0.12, 4.32, 0.12, ink);
  trim(s * 10.28, L + 3.89, 20.5, 12.19, 0.1, 0.13, ink);
}
trim(10.31, 2.04, 20.62, 13.35, 3.68, 0.12, "#8ac2c7");
for (let i = 0; i < 9; i++) trim(3.67 + i * 1.66, 2.03, 20.5, 0.11, 3.75, 0.12, ink);
trim(10.31, 2.76, 20.5, 13.46, 0.09, 0.12, ink);

// The existing coffee counter also serves as Lia's register.
for (const [shop, { x, y, z, front, color }] of Object.entries(REGISTERS)) {
  if (shop === "cafe") continue;
  barriers.push(part(x, y + 0.49, z, 2.66, 0.9, 0.89, ink));
  barriers.push(part(x, y + 0.75, z - front * 0.78, 0.64, 1.44, 0.64, ink));
  trim(x, y + 0.14, z - front * 0.79, 1.18, 0.26, 0.73, ink);
  trim(x, y + 2.62, z - 0.39 * front, 2.02, 0.55, 0.16, color);
  for (const side of sides)
    trim(x + side * 0.75, y + 3.92, z - 0.39 * front, 0.043, 2.1, 0.043, brass);
  lamps.push(part(x, y + 2.35, z - 0.39 * front, 2, 0.038, 0.17, cream));
  sign("K A S I R", x, y + 2.62, z - 0.29 * front, front === 1 ? 0 : Math.PI, 0.26);
  trim(x, y + 0.52, z + front * 0.4, 2.56, 0.48, 0.04, color);
  trim(x, y + 0.24, z + front * 0.4, 2.56, 0.046, 0.04, brass);
}
// Café counter, espresso machines, pastry cases and dining sets.
block(-10.6, 0.17, 18.6, 2.2, 0.34, 1.41, oak);
block(-10.5, 0.59, 17.35, 12.5, 1.16, 1.02, oak);
trim(-10.5, 1.19, 17.35, 12.72, 0.11, 1.18, "#412d32");
block(-10.5, 0.57, 20, 12.7, 1.1, 1.06, "#624337");
trim(-10.5, 3.98, 16.45, 13.2, 1.06, 0.28, "#513736");
sign("K O P I   C U N G", -10.5, 4, 16.28, Math.PI, 0.65);
for (let i = 0; i < 24; i++) trim(-16.32 + i * 0.5, 0.6, 16.8, 0.043, 1, 0.07, brass);
for (const x of [-14, -7]) {
  trim(x, 1.62, 20, 2.45, 0.98, 0.83, ink);
  trim(x, 1.53, 19.54, 1.87, 0.52, 0.24, "#adbbba");
  trim(x, 2.78, 20.49, 4.43, 1.06, 0.14, "#243731");
  sign(x === -14 ? "KOPI  SUSU   •   LATTE" : "ROTI   •   KUE", x, 2.8, 20.39, Math.PI, 0.27);
  glass.push(part(x, 1.61, 17.39, 2.18, 0.79, 0.83, "#8bd2dd"));
  for (const side of sides) trim(x + side * 1.06, 1.62, 17.39, 0.05, 0.77, 0.84, ink);
  for (let j = 0; j < 2; j++) {
    trim(x, 1.35 + j * 0.36, 17.4, 2.1, 0.045, 0.8, ink);
    for (let k = -1; k <= 1; k++)
      disc(x + k * 0.58, 1.47 + j * 0.36, 17.4, 0.42, 0.19, j ? "#f0b75f" : "#b55c38");
  }
}
for (const x of [-15.8, -12.4, -8.6, -5.2]) {
  trim(x, 3.19, 17.25, 0.066, 1.76, 0.066, ink);
  disc(x, 2.41, 17.25, 0.51, 0.28, ink);
  lamps.push(part(x, 2.243, 17.25, 0.29, 0.11, 0.29, cream));
  for (let i = 0; i < 3; i++) {
    disc(x - 0.21 + i * 0.21, 1.39, 17.43, 0.189, 0.28, cream);
    disc(x - 0.21 + i * 0.21, 1.54, 17.43, 0.204, 0.05, ink);
  }
}
trim(-11.54, 1.46, 17.06, 0.77, 0.55, 0.16, ink);
lamps.push(part(-11.54, 1.46, 16.97, 0.67, 0.42, 0.04, "#5ac8ca"));
for (const { x, z } of CAFE_TABLES) {
  disc(x, 0.78, z, 1.52, 0.1, oak);
  disc(x, 0.4, z, 0.16, 0.8, ink);
  disc(x, 0.86, z, 0.34, 0.09, cream);
  barriers.push(part(x, 0.43, z, 1.25, 0.86, 1.25, ink));
}
for (const {
  position: [x, , z],
  yaw,
} of CAFE_SEATS) {
  const u = x - MALL.x,
    v = z - MALL.z;
  block(u, 0.27, v, 0.67, 0.48, 0.69, "#957050");
  trim(u - Math.sin(yaw) * 0.32, 0.72, v, 0.11, 0.96, 0.7, "#22635a");
}
export const architecture = { leaves, shell, walls, boxes, round, lamps, glass, barriers, signs };
