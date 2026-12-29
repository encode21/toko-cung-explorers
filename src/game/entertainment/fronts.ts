import type { OutdoorPart } from "../world/OutdoorBatch";
import { CEILING, type Hall } from "./layout.ts";

export type PlayHall = Exclude<Hall, { kind: "cinema" }>;

export const accents = { arcade: "#58f3de", bowling: "#ffb54c" };
export const walls = { arcade: "#2c264d", bowling: "#17384b" };
const sides = [-1, 1];

export const part = (
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  color: string,
): OutdoorPart => ({ p: [x, y, z], s: [width, height, depth], color });
const marquee = {
  arcade: [
    "....*....",
    "...***...",
    "...***...",
    "*********",
    ".*******.",
    "..*****..",
    "..*****..",
    ".***.***.",
    ".*.....*.",
  ],
  bowling: [
    "...***...",
    "...***...",
    "....*....",
    "...+++...",
    "...***...",
    "..*****..",
    "..*****..",
    "..*****..",
    "...***...",
  ],
};

export function playFront(hall: PlayHall) {
  const { kind, block: b } = hall,
    w = b.w,
    f = b.d / 2,
    h = CEILING;
  const wall = walls[kind],
    accent = accents[kind],
    dark = "#171e2b",
    brass = "#c69b5b";
  const trim: OutdoorPart[] = [],
    lights: OutdoorPart[] = [];
  trim.push(
    part(0, 0.018, f + 1.17, 4.64, 0.048, 2.34, wall),
    part(0, 4.15, f + 0.83, w + 0.36, 0.25, 1.88, dark),
    part(0, h, 0, w + 0.45, 0.32, b.d + 0.45, wall),
  );
  lights.push(part(0, 4.14, f + 1.79, w + 0.36, 0.08, 0.05, accent));
  for (const s of sides) {
    const span = w / 2 - 2.45;
    const center = s * (2.45 + span / 2);
    marquee[kind].forEach((row, j) => {
      [...row].forEach((pixel, i) => {
        if (pixel !== ".")
          lights.push(
            part(
              center + (i - 4) * 0.22,
              2.15 + (4 - j) * 0.22,
              f + 0.29,
              0.2,
              0.2,
              0.03,
              pixel === "+" ? "#fa7049" : kind === "arcade" ? "#ffd95d" : "#fff2d0",
            ),
          );
      });
    });
    for (const dir of sides) {
      for (let k = -1; k <= 1; k++) {
        const length = (span - 4.7) / 2 - 0.4 * Math.abs(k);
        lights.push(
          part(
            center + dir * (1.2 + length / 2),
            2.15 + k * 0.31,
            f + 0.29,
            length,
            0.09,
            0.03,
            accent,
          ),
        );
      }
    }
    // Fluted shopfront, warm soffit, recessed display windows and entry runners.
    for (let i = 0; i < Math.floor(span / 0.45); i++) {
      trim.push(part(s * (2.67 + i * 0.45), 2.04, f + 0.035, 0.15, 4.07, 0.12, brass));
    }
    trim.push(
      part(center, 2.15, f + 0.14, span - 1.65, 2.8, 0.14, dark),
      part(center, 2.15, f + 0.23, span - 1.95, 2.5, 0.05, "#325163"),
      part(s * 2.46, 2.06, f, 0.18, 4.12, 0.84, dark),
      part(s * 2.14, 0.047, f + 1.17, 0.06, 0.009, 2.34, accent),
    );
    lights.push(
      part(s * 2.43, 2.05, f + 0.44, 0.065, 4.1, 0.05, accent),
      part(center, 3.43, f + 0.27, span - 1.85, 0.08, 0.05, accent),
    );
  }
  return { trim, lights, wall, accent };
}
