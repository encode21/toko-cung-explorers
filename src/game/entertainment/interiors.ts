import type { OutdoorPart } from "../world/OutdoorBatch";
import { CABINETS, CEILING, CINEMA_SEATS, HALLS, LANES, SCREEN, type Hall } from "./layout.ts";

const accents = { arcade: "#58f3de", bowling: "#ffb54c", cinema: "#ffd99c" };
const walls = { arcade: "#2c264d", bowling: "#17384b", cinema: "#572130" };
const sides = [-1, 1];

// The street marquees share the same unlit batch as the cabinet lights.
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
  cinema: [
    "*********",
    "*.*.*.*.*",
    "*********",
    "**..+..**",
    "**..++.**",
    "**..+..**",
    "*********",
    "*.*.*.*.*",
    "*********",
  ],
};

function interior({ kind, block: b }: Hall) {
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
  const part = (
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: string,
  ): OutdoorPart => ({ p: [x, y, z], s: [width, height, depth], color });
  const dark = "#171e2b",
    brass = "#c69b5b";
  // Keep the full ground floor open between the street and the play area.
  solid.push(
    part(0, h / 2, -f + 0.15, w, h, 0.3, wall),
    part(0, h - 0.14, 0, w, 0.28, d, dark),
    part(0, 5.7, f - 0.16, w, 3, 0.32, wall),
    part(0, -0.04, 0.85, w, 0.12, d + 1.7, kind === "cinema" ? "#6e2536" : "#283444"),
  );
  trim.push(
    part(0, 4.15, f + 0.83, w + 0.36, 0.25, 1.88, dark),
    part(0, h, 0, w + 0.45, 0.32, d + 0.45, wall),
  );
  lights.push(part(0, 4.14, f + 1.79, w + 0.36, 0.08, 0.05, accent));
  for (const s of sides) {
    const side = s * (w / 2 - 0.15);
    const span = w / 2 - 2.45;
    solid.push(
      part(side, h / 2, 0, 0.3, h, d, wall),
      part(s * (2.45 + span / 2), 2.1, f - 0.16, span, 4.2, 0.32, wall),
    );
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
      part(s * 1.98, 0.03, f - 2, 0.12, 0.02, 7.3, brass),
    );
    lights.push(
      part(s * 2.43, 2.05, f + 0.44, 0.065, 4.1, 0.05, accent),
      part(center, 3.43, f + 0.27, span - 1.85, 0.08, 0.05, accent),
      part(side - s * 0.16, 1.1, 0, 0.04, 0.08, d - 0.5, accent),
    );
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
  } else if (kind === "cinema") {
    trim.push(part(0, SCREEN.y, SCREEN.z - 0.14, 11, 6.2, 0.25, dark));
    for (const s of sides) {
      for (let i = 0; i < 10; i++) {
        trim.push(
          part(
            s * (5.7 + i * 0.4),
            3.5,
            SCREEN.z + (i % 2) * 0.14,
            0.44,
            6.95,
            0.4,
            i % 2 ? "#a6273d" : "#791e30",
          ),
        );
      }
      lights.push(part(s * 1.55, 0.035, 1, 0.045, 0.015, 19, accent));
    }
    for (const seat of CINEMA_SEATS) {
      const x = seat.position[0] - b.x,
        z = seat.position[2] - b.z;
      solid.push(part(x, 0.25, z, 1.06, 0.46, 0.72, dark));
      cushions.push(
        part(x, 0.46, z, 1.02, 0.19, 0.83, "#d64542"),
        part(x, 0.9, z + 0.38, 1.06, 1.3, 0.29, "#b82e3d"),
      );
      for (const s of sides) cushions.push(part(x + s * 0.5, 0.6, z, 0.14, 0.25, 0.86, "#571a27"));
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
  return { solid, trim, cushions, round, lights, wall, accent };
}

export const FLOORS = HALLS.map((hall) => ({ hall, ...interior(hall) }));
