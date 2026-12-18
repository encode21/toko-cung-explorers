import type { OutdoorPart } from "../world/OutdoorBatch";
import { BAY_FRONT, BAY_WIDTH, SHUTTER_HEIGHT, bayPlan } from "./home-bay.ts";

const deep = "#19343a",
  pine = "#21565a",
  oak = "#985a38",
  cream = "#ffedc8",
  gold = "#ffbf55";

/** Coordinates relative to the garage centreline, +Z towards the lane. */
export function bayParts(level: number, paint: string, roofColor: string) {
  const { back, depth, center, roof, spaces } = bayPlan(level);
  const f = BAY_FRONT,
    w = BAY_WIDTH,
    h = SHUTTER_HEIGHT;
  const items: OutdoorPart[] = [],
    lights: OutdoorPart[] = [];
  const add = (color: string, p: OutdoorPart["p"], s: OutdoorPart["s"], rz = 0) =>
    items.push({ p, s, color, rz });
  const lamp = (p: OutdoorPart["p"], s: OutdoorPart["s"]) =>
    lights.push({ color: "#fff3cd", p, s });
  const trim = level === 3 ? oak : pine;
  // Flush threshold and inset pavers leading up to the sidewalk.
  add("#bcb7aa", [0, 0.017, (12.6 + back) / 2], [w, 0.04, 12.6 - back]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++)
      add(
        i % 2 ? "#968e83" : "#a49d92",
        [side * 0.97, 0.04, f + 0.62 + i * 1.04],
        [0.87, 0.013, 0.98],
      );
    add(cream, [side * 2.18, 0.052, 8.8], [0.1, 0.034, 7.6]);
  }
  // Paneled walls, low protective band and continuous ceiling.
  add("#dbe2d7", [0, roof / 2, back + 0.1], [w, roof, 0.2]);
  add("#aab6af", [0, roof - 0.1, center], [w, 0.2, depth]);
  add(
    level === 3 ? roofColor : deep,
    [0, roof + 0.06, center + 0.12],
    [w + 0.065, 0.14, depth + 0.44],
  );
  add("#788686", [0, 0.04, center], [w - 0.2, 0.026, depth]);
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - 0.09);
    add(paint, [x, roof / 2, center], [0.18, roof, depth]);
    add("#dde0d7", [side * 2.1, 1.95, center], [0.05, 3.9, depth - 0.4]);
    add(pine, [side * 2.065, 0.46, center], [0.035, 0.91, depth - 0.45]);
    add(gold, [side * 2.06, 0.94, center], [0.04, 0.07, depth - 0.46]);
    for (let z = back + 0.5; z < f; z += 2.04) {
      add("#b4bfb8", [side * 2.06, 2.36, z], [0.04, 2.73, 0.055]);
      if (level === 5 && z + 1.34 < f) {
        add(deep, [side * 2.04, 3.02, z + 0.7], [0.035, 0.84, 1.28]);
        add("#70929a", [side * 2.02, 3.02, z + 0.7], [0.03, 0.72, 1.16]);
        add(cream, [side * 2.0, 3.02, z + 0.7], [0.02, 0.75, 0.042]);
      }
    }
    add(trim, [side * 2.1, roof / 2, f - 0.01], [0.4, roof, 0.32]);
    add(deep, [side * 2.1, 0.38, f + 0.03], [0.42, 0.76, 0.38]);
    for (let i = 0; i < 3; i++)
      add(gold, [side * 2.1, 0.18 + i * 0.21, f + 0.23], [0.28, 0.083, 0.026], side * 0.42);
    add(cream, [side * 2.26, 2.1, f + 0.16], [0.055, 2.68, 0.04]);
    add(deep, [side * 2.1, 2.98, f + 0.18], [0.18, 0.54, 0.07]);
    // Lighting strips lead the eye into the garage.
    add(deep, [side * 1.45, roof - 0.24, center], [0.23, 0.08, depth - 0.4]);
    for (const z of spaces) lamp([side * 1.45, roof - 0.286, z], [0.135, 0.02, 6.46]);
  }
  // Rear garden elevation with high-set glass for light above the workbench.
  add(trim, [0, 0.26, back - 0.015], [w, 0.52, 0.06]);
  add(cream, [0, roof - 0.19, back - 0.024], [w, 0.18, 0.1]);
  add(trim, [0, 2.78, back - 0.07], [3.7, 1.12, 0.13]);
  for (const x of [-1.16, 0, 1.16]) {
    add("#527780", [x, 2.78, back - 0.16], [1.09, 0.95, 0.055]);
    add(cream, [x, 3.01, back - 0.193], [1.1, 0.052, 0.024]);
  }
  add(oak, [0, 2.2, back - 0.18], [3.9, 0.105, 0.4]);
  // A wooden header for the first bay, deep fascia and stepped parapet for the later houses.
  add(trim, [0, (h + roof) / 2, f], [w, roof - h, 0.37]);
  add(deep, [0, roof, f + 0.25], [w + 0.075, 0.14, 0.81]);
  add(level === 5 ? gold : cream, [0, roof - 0.054, f + 0.663], [w + 0.08, 0.048, 0.042]);
  add(deep, [0, h + 0.057, f + 0.18], [4.0, 0.12, 0.12]);
  if (level >= 4) {
    add(cream, [0, roof + 0.24, f - 0.25], [w, 0.38, 0.32]);
    add(trim, [0, roof + 0.465, f - 0.25], [w, 0.085, 0.39]);
    for (let i = -9; i <= 9; i++) add(oak, [i * 0.23, roof + 0.24, f - 0.064], [0.12, 0.36, 0.07]);
  }
  for (const z of spaces) {
    add("#47595d", [0, 0.056, z], [2.85, 0.015, 6.7]);
    for (const side of [-1, 1]) {
      add(cream, [side * 1.37, 0.066, z], [0.066, 0.008, 6.67]);
      add(gold, [side * 1.15, 0.066, z + 3.28], [0.42, 0.008, 0.092]);
      add(deep, [side * 0.87, 0.074, z], [0.45, 0.016, 6.26]);
    }
  }
  // Tool drawers, framed pegboard and a row of spanners at the back.
  add(deep, [0, 0.55, back + 0.39], [3.48, 1.1, 0.48]);
  for (const x of [-1.12, 0, 1.12])
    for (let i = 0; i < 4; i++) {
      add(level === 3 ? oak : pine, [x, 0.19 + i * 0.24, back + 0.65], [1.04, 0.21, 0.045]);
      add(cream, [x, 0.24 + i * 0.24, back + 0.685], [0.58, 0.029, 0.025]);
    }
  add(oak, [0, 1.13, back + 0.45], [3.56, 0.08, 0.62]);
  add(deep, [0, 1.96, back + 0.26], [3.32, 1.31, 0.1]);
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.24;
    add(i % 3 ? "#c4d5d3" : gold, [x, 2, back + 0.36], [0.055, 0.52 + (i + 6) * 0.021, 0.075]);
    add(i % 3 ? cream : "#ed7439", [x, 2.26 + (i + 6) * 0.01, back + 0.36], [0.155, 0.13, 0.07]);
  }
  lamp([0, 2.69, back + 0.42], [3.36, 0.05, 0.12]);
  return { items, lights };
}

export const slats: OutdoorPart[] = [
  { color: "#60787c", p: [0, -SHUTTER_HEIGHT / 2, 0], s: [3.84, SHUTTER_HEIGHT, 0.09] },
  ...Array.from({ length: 17 }, (_, i): OutdoorPart => ({
    color: "#a9bcbb",
    p: [0, -0.1 - i * 0.2, 0.061],
    s: [3.83, 0.178, 0.035],
  })),
  ...[-1.16, 0, 1.16].flatMap((x): OutdoorPart[] => [
    { color: deep, p: [x, -1.39, 0.09], s: [1.06, 0.47, 0.04] },
    { color: "#486875", p: [x, -1.39, 0.12], s: [0.96, 0.354, 0.035] },
    { color: "#99cbd5", p: [x, -1.29, 0.15], s: [0.87, 0.037, 0.02] },
  ]),
  { color: deep, p: [0, -3.447, 0.08], s: [3.84, 0.19, 0.1] },
  { color: gold, p: [0, -3.39, 0.14], s: [3.82, 0.035, 0.03] },
];
export const signals: OutdoorPart[] = [-2.1, 2.1].map((x) => ({
  color: "#ffffff",
  p: [x, 2.98, BAY_FRONT + 0.23],
  s: [0.09, 0.43, 0.05],
}));
