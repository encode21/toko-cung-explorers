import type { OutdoorPart } from "../world/OutdoorBatch";
import { CABINETS, CEILING, LANES } from "./layout.ts";
import { accents, walls, part, type PlayHall } from "./fronts.ts";
const sides = [-1, 1];
export function playFloor(hall: PlayHall) {
  const { kind, block: b } = hall;
  const w = b.w,
    d = b.d,
    f = d / 2,
    h = CEILING;
  const accent = accents[kind],
    wall = walls[kind];
  const solid: OutdoorPart[] = [],
    trim: OutdoorPart[] = [],
    lights: OutdoorPart[] = [],
    round: OutdoorPart[] = [],
    cushions: OutdoorPart[] = [];
  const dark = "#171e2b",
    brass = "#c69b5b";
  solid.push(
    part(0, h / 2, -f + 0.15, w, h, 0.3, wall),
    part(0, h - 0.14, 0, w, 0.28, d, dark),
    part(0, 5.7, f - 0.16, w, 3, 0.32, wall),
    part(0, -0.04, 0, w, 0.12, d, "#283444"),
  );
  for (const s of sides) {
    const side = s * (w / 2 - 0.15);
    const span = w / 2 - 2.45;
    solid.push(
      part(side, h / 2, 0, 0.3, h, d, wall),
      part(s * (2.45 + span / 2), 2.1, f - 0.16, span, 4.2, 0.32, wall),
    );
    trim.push(part(s * 1.98, 0.03, f - 2.83, 0.12, 0.02, 5.65, brass));
    lights.push(part(side - s * 0.16, 1.1, 0, 0.04, 0.08, d - 0.5, accent));
    for (let i = 0; i < 6; i++) {
      const z = ((i - 2.5) * (d - 2)) / 6;
      trim.push(part(side - s * 0.24, 3.5, z, 0.24, 6.9, 0.48, dark));
      lights.push(part(side - s * 0.38, 3.9, z, 0.035, 2.6, 0.16, accent));
    }
  }
  for (let i = -2; i <= 2; i++) {
    const z = (i * (d - 3)) / 5;
    trim.push(part(0, 6.8, z, w - 0.6, 0.23, 0.55, wall));
    lights.push(part(0, 6.67, z, w - 1.6, 0.035, 0.12, accent));
  }

  if (kind === "arcade") {
    for (const [i, { x, z }] of CABINETS.entries()) {
      const band = ["#fa6b60", "#26d6d3", "#e89939", "#be74fa", "#359fe4"][i % 5]!;
      solid.push(part(x, 1.19, z, 1.75, 2.34, 1.22, dark));
      trim.push(
        part(x, 1.73, z + 0.62, 1.56, 1.2, 0.08, "#14253a"),
        part(x, 2.58, z, 1.88, 0.48, 1.46, band),
        part(x, 1.02, z + 0.59, 1.88, 0.19, 0.84, band),
        part(x, 0.53, z + 0.63, 0.56, 0.52, 0.08, "#39516d"),
        part(x, 0.62, z + 0.68, 0.28, 0.06, 0.04, dark),
      );
      for (const s of sides) {
        trim.push(part(x + s * 0.87, 1.18, z, 0.095, 2.32, 1.52, band));
        lights.push(part(x + s * 0.87, 1.77, z + 0.77, 0.048, 1.26, 0.04, accent));
      }
      for (let j = 0; j < 9; j++) {
        const lit = j === (i * 7 + 4) % 9;
        (lit ? lights : trim).push(
          part(
            x + ((j % 3) - 1) * 0.4,
            2.09 - Math.floor(j / 3) * 0.35,
            z + 0.68,
            0.33,
            0.28,
            0.03,
            lit ? "#ffe35d" : "#3f5582",
          ),
        );
      }
      lights.push(part(x, 2.58, z + 0.74, 1.52, 0.15, 0.04, "#ffefac"));
      round.push(
        part(x - 0.48, 1.24, z + 0.83, 0.08, 0.28, 0.08, dark),
        part(x - 0.48, 1.4, z + 0.83, 0.2, 0.14, 0.2, "#f34139"),
      );
      for (let j = 0; j < 3; j++)
        round.push(
          part(
            x + 0.1 + j * 0.25,
            1.15,
            z + 0.8,
            0.17,
            0.08,
            0.17,
            ["#ff7943", "#ffe35d", accent][j]!,
          ),
        );
      trim.push(part(x, 0.032, z + 1.55, 2, 0.02, 1.15, band));
    }
    for (let j = 0; j < 11; j++) {
      const y = 0.5 + Math.abs(Math.cos(j * 2.4)) * 3.4;
      lights.push(
        part((j - 5) * 1.45, y / 2 + 0.2, -f + 0.4, 0.9, y, 0.12, j % 2 ? accent : "#fc797a"),
      );
    }
  } else {
    for (const { x } of LANES) {
      solid.push(part(x, 0.12, -3.4, 3.8, 0.2, 15.4, "#ad7345"));
      for (let j = 0; j < 18; j++) {
        trim.push(
          part(
            x + (j - 8.5) * 0.18,
            0.222,
            -3.4,
            0.177,
            0.008,
            15.4,
            ["#d99c5d", "#efbd80", "#daa66a"][j % 3]!,
          ),
        );
      }
      for (const s of sides) {
        trim.push(part(x + s * 1.77, 0.23, -3.4, 0.3, 0.03, 15.4, dark));
        lights.push(part(x + s * 1.96, 0.25, -3.4, 0.065, 0.08, 15.4, accent));
      }
      for (let j = -3; j <= 3; j++)
        trim.push(part(x + j * 0.35, 0.23, 0.8 + Math.abs(j) * 0.3, 0.08, 0.01, 0.18, dark));
      trim.push(
        part(x, 0.23, 3.75, 3.24, 0.015, 0.1, dark),
        part(x, 0.035, 5.6, 3.8, 0.02, 2.4, "#237388"),
      );
      solid.push(part(x, 1.38, -11.6, 4.92, 2.72, 0.84, dark));
      lights.push(part(x, 2.63, -11.16, 4.72, 0.09, 0.07, accent));
    }
  }
  return { hall, solid, trim, cushions, round, lights, wall, accent };
}
