import type { CityArchitecture } from "@/game/world/city-architecture";
import type { OutdoorPart } from "@/game/world/OutdoorBatch";
import type { GangHouse } from "@/game/gang/model";
import { WARUNG_AGEN_ANNEX } from "@/game/warung/storefront";
import { BAY_WIDTH } from "../garasi/home-bay";
import { GARAGE_X, houseLevel } from "./model";

// The rear wall stays aligned to the path, even when the shop moves to a city lot.
const wings = [
  { width: 7.4, height: 3.35 },
  { width: 9, height: 3.95 },
  { width: 10, height: 5.9 },
  { width: WARUNG_AGEN_ANNEX.width, height: 6.25 },
  { width: 13, height: 6.6 },
];
export const rearWidth = (level: number) => (wings[level - 1] ?? wings[0]!).width;
export const rearHeight = (level: number) => (wings[level - 1] ?? wings[0]!).height;

// Shared by the lower sills and the flower planters in Yard.
export const windowOffset = (level: number) => rearWidth(level) / 4 + 0.37;

export function addHomestead(parts: CityArchitecture, house: GangHouse) {
  const level = houseLevel(house);
  const onSite = house.warung?.lot === null;
  const side = house.number % 2 ? -1 : 1;
  const wall = house.style.paint.color;
  const roof = house.style.roof.color;
  const cream = "#ffedc8",
    wood = "#70432b",
    sill = "#aa6842",
    teal = "#21565a";
  const frame = level > 2 ? teal : wood;
  const trim = (color: string, p: OutdoorPart["p"], s: OutdoorPart["s"], rx = 0, rz = 0) =>
    parts.trim.push({ color, p, s, rx, rz });
  const width = rearWidth(level);
  const height = rearHeight(level);
  const back = onSite && level === 5 ? -7.5 : -6.5;
  const depth = 12 + back;
  const center = -12 + depth / 2;
  if (onSite && level === 4) {
    // Build on the existing Agen warehouse without overlapping its side walls.
    const annex = WARUNG_AGEN_ANNEX;
    const edge = annex.z - annex.depth / 2;
    parts.masonry.push(
      {
        color: wall,
        p: [0, height / 2, (edge - 12) / 2],
        s: [width, height, 12 + edge],
      },
      {
        color: wall,
        p: [0, (height + annex.height) / 2, annex.z],
        s: [width, height - annex.height, annex.depth],
      },
    );
  } else {
    parts.masonry.push({
      color: wall,
      p: [0, height / 2, center],
      s: [width, height, depth],
    });
  }
  trim(frame, [0, 0.21, -12.04], [width, 0.42, 0.1]);
  trim(cream, [0, height - 0.16, -12.04], [width, 0.21, 0.1]);

  if (level === 1 || level === 4) {
    // The cottage and the taller Agen loft both have a garden-facing tiled gable.
    const rise = level === 1 ? 1.26 : 1.5;
    const run = width / 2 + 0.35;
    for (let i = 0; i < 8; i++)
      parts.masonry.push({
        color: wall,
        p: [0, height + (rise * (i + 0.5)) / 8, center],
        s: [width * (1 - (i + 0.5) / 8), rise / 8, depth],
      });
    for (const s of [-1, 1]) {
      const angle = -s * Math.atan2(rise, run);
      const span = Math.hypot(run, rise);
      trim(
        roof,
        [(s * run) / 2, height + rise / 2, center - 0.18],
        [span + 0.08, 0.2, depth + 0.6],
        0,
        angle,
      );
      trim(cream, [(s * run) / 2, height + rise / 2, -12.48], [span + 0.14, 0.19, 0.09], 0, angle);
    }
    trim(roof, [0, height + rise + 0.06, center - 0.21], [0.21, 0.15, depth + 0.64]);
    for (let i = 0; i < 3; i++)
      trim(frame, [0, height + 0.23 + i * 0.17, -12.06], [1.66 - i * 0.4, 0.1, 0.13]);
  } else if (level === 2) {
    // A broad tiled lean-to shelters the expanded veranda.
    const angle = -0.19;
    const rise = -depth * Math.tan(angle);
    trim(roof, [0, height + rise / 2, center], [width + 0.62, 0.21, depth + 1.05], angle);
    for (let i = -11; i <= 11; i++)
      trim(roof, [i * 0.42, height + rise / 2 + 0.12, center], [0.065, 0.08, depth + 1.05], angle);
    trim(wood, [0, height - 0.09, -12.47], [width + 0.6, 0.18, 0.15]);
    for (let i = 0; i < 6; i++) {
      const span = (depth * (5.5 - i)) / 6;
      parts.masonry.push({
        color: wall,
        p: [0, height + (rise * (i + 0.5)) / 6, back - span / 2],
        s: [width, rise / 6, span],
      });
    }
  } else {
    // Deep horizontal sunshades match the flat roof profiles of the modern stores.
    const reach = level === 5 ? 1.85 : 0.7;
    trim(roof, [0, height + 0.13, center - reach / 2], [width + 0.56, 0.25, depth + reach + 0.18]);
    trim(cream, [0, height, -12 - reach], [width + 0.61, 0.19, 0.22]);
    trim(teal, [0, height + 0.21, -12 - reach], [width + 0.61, 0.23, 0.22]);
    if (level === 5)
      for (const x of [-width / 2 + 0.25, width / 2 - 0.25])
        trim(cream, [x, height / 2, -13.4], [0.36, height, 0.38]);
  }

  // Veranda. Upper levels turn the porch roof into a balcony.
  const porch = level === 1 ? 3.7 : width;
  const flat = level >= 3;
  const balcony = level >= 4;
  trim(flat ? frame : roof, [0, 3.05, -12.81], [porch + 0.34, 0.18, 2.05], flat ? 0 : -0.17);
  trim(cream, [0, flat ? 2.94 : 2.81, -13.8], [porch + 0.36, 0.2, 0.15]);
  trim("#c5af95", [0, 0.07, -12.86], [width + 0.15, 0.14, 1.8]);
  trim("#decbb2", [0, 0.045, -13.86], [2.35, 0.09, 0.38]);
  trim(frame, [0, 1.4, -12.1], [1.91, 2.8, 0.2]);
  trim(sill, [0, 1.37, -12.23], [1.6, 2.47, 0.1]);
  for (const x of [-0.34, 0.34]) {
    trim(wood, [x, 0.79, -12.29], [0.56, 0.91, 0.04]);
    trim("#995e3d", [x, 0.79, -12.32], [0.49, 0.84, 0.03]);
    trim(level < 3 ? wood : "#456d73", [x, 1.9, -12.29], [0.56, 0.95, 0.04]);
  }
  trim("#fad05b", [-0.63, 1.31, -12.36], [0.21, 0.09, 0.13]);
  for (const sign of [-1, 1]) {
    const x = sign * windowOffset(level);
    const post = sign * (porch / 2 - 0.3);
    trim(frame, [post, 1.47, -13.49], [0.17, 2.94, 0.17]);
    trim(cream, [post, 0.31, -13.49], [0.32, 0.62, 0.32]);
    trim(sill, [post - sign * 0.24, 2.53, -13.49], [0.11, 0.82, 0.12], 0, sign * 0.75);

    const span = width / 2 - 1.97;
    for (const y of balcony ? [1.64, 4.69] : [1.64]) {
      trim(cream, [x, y, -12.09], [span + 0.2, 1.68, 0.15]);
      parts.glazing.push({
        color: "#528189",
        p: [x, y, -12.18],
        s: [span, 1.48, 0.065],
      });
      trim(cream, [x, y, -12.24], [0.07, 1.55, 0.07]);
      trim(cream, [x, y + 0.32, -12.24], [span + 0.08, 0.065, 0.07]);
      trim(frame, [x, y - 0.84, -12.22], [span + 0.34, 0.11, 0.37]);
    }
    if (level === 2 || level === 4)
      for (const s of [-1, 1])
        trim(teal, [x + s * (span / 2 + 0.27), 1.64, -12.17], [0.31, 1.62, 0.1]);
    // Side windows light the rooms along the path. Keep the connector unobstructed.
    if (sign !== side || level < 4)
      for (const y of balcony ? [1.63, level === 4 ? 4.18 : 4.42] : [1.63]) {
        trim(frame, [sign * (width / 2 + 0.045), y, center], [0.1, 1.57, 2.48]);
        parts.glazing.push({
          color: "#528189",
          p: [sign * (width / 2 + 0.11), y, center],
          s: [0.05, 1.4, 2.29],
        });
        trim(cream, [sign * (width / 2 + 0.15), y, center], [0.06, 1.47, 0.07]);
        trim(cream, [sign * (width / 2 + 0.23), y + 0.8, center], [0.55, 0.1, 2.69]);
      }
  }
  if (level === 3) {
    // The high-ceilinged level-three room gets a clerestory before the loft unlocks.
    trim(frame, [0, 4.66, -12.11], [width - 1.12, 1.45, 0.19]);
    for (let i = -2; i <= 2; i++)
      parts.glazing.push({ color: "#588d95", p: [i * 1.74, 4.66, -12.22], s: [1.63, 1.21, 0.07] });
    trim(cream, [0, 4.49, -12.29], [width - 1.17, 0.07, 0.11]);
  }
  if (balcony) {
    trim(frame, [0, 4.35, -12.16], [1.86, 2.46, 0.18]);
    for (const s of [-1, 1]) {
      parts.glazing.push({
        color: "#426872",
        p: [s * 0.43, 4.35, -12.28],
        s: [0.78, 2.29, 0.08],
      });
      trim(frame, [s * (width / 2 - 0.14), 4.09, -12.92], [0.11, 0.1, 1.7]);
    }
    trim(frame, [0, 4.09, -13.77], [width - 0.16, 0.12, 0.14]);
    trim(cream, [0, 3.29, -13.77], [width - 0.16, 0.13, 0.1]);
    const rails = level === 5 ? 6 : 18;
    for (let i = 0; i <= rails; i++)
      trim(frame, [(width - 0.28) * (i / rails - 0.5), 3.62, -13.77], [0.08, 1.02, 0.08]);
    if (level === 5) {
      parts.glazing.push({
        color: "#75a8af",
        p: [0, 3.66, -13.77],
        s: [width - 0.29, 0.7, 0.045],
      });
      for (let i = 0; i < 7; i++)
        trim(sill, [side * (4.31 + 0.25 * i), 4.77, -13.58], [0.12, 3.3, 0.13]);
    }
  }
  if (flat) {
    // Covered passage joins the two roofs above the side lane, outside both wall volumes.
    const inner = level === 5 && onSite ? 7 : 5;
    const span = GARAGE_X - BAY_WIDTH / 2 - inner;
    const mid = side * (inner + span / 2);
    trim(roof, [mid, 3.58, -0.7], [span + 0.02, 0.18, 9.9]);
    trim(teal, [mid, 3.43, 4.22], [span + 0.03, 0.25, 0.15]);
    trim(cream, [mid, 3.62, 4.25], [span + 0.03, 0.12, 0.14]);
  }

  for (let i = 0; i < 23; i++)
    trim(i % 2 ? "#ccbda1" : "#c4b298", [-side * 8.1, 0.018, 8 - i * 1.02], [1.23, 0.04, 0.83]);
  // Turn behind the veranda to meet the central stepping stones before the first beds.
  for (let i = 1; i <= 7; i++)
    trim(i % 2 ? "#ccbda1" : "#c4b298", [-side * i, 0.018, -14.6], [0.83, 0.04, 0.88]);
}
