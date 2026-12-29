import type { OutdoorPart } from "../world/OutdoorBatch";
import {
  CEILING,
  CINEMA,
  CINEMA_SEATS,
  FOYER_SEATS,
  DOOR_WIDTH,
  PARTITION_X,
  SCREEN,
  STUDIO_DOORS,
  STUDIOS,
  STUDIO_X,
} from "./layout.ts";
import { counterSolids } from "./cinema-counters.ts";

const dark = "#221f24",
  rail = "#151316",
  ivory = "#ede1cc",
  red = "#ad1725",
  gold = "#d5a059";
const { w, d } = CINEMA.block,
  front = d / 2,
  edge = w / 2 - 0.3;
const box = (
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  color: string,
): OutdoorPart => ({
  p: [x, y, z],
  s: [width, height, depth],
  color,
});

// Floors.solid becomes Rapier volumes in JakartaBuildings. Keep small trim, glass
// leaves and lights out of that list so cameras and players can pass through doorways.
export function cinemaFloor() {
  const shell: OutdoorPart[] = [],
    trim: OutdoorPart[] = [],
    lights: OutdoorPart[] = [],
    round: OutdoorPart[] = [],
    beams: OutdoorPart[] = [],
    cushions: OutdoorPart[] = [];
  const solid: OutdoorPart[] = [...counterSolids];
  const structure = (...parts: OutdoorPart[]) => {
    solid.push(...parts);
    shell.push(...parts);
  };
  const accent = "#ffdfae",
    wall = "#eadacc";
  const f = front,
    h = CEILING;
  structure(
    box(0, -0.051, 0, w, 0.142, d, "#bbafa6"),
    box(0, h - 0.14, 0, w, 0.28, d, dark),
    box(0, h / 2, -f + 0.15, w, h, 0.3, dark),
    box(0, (h + 3.75) / 2, f - 0.16, w, h - 3.75, 0.32, wall),
  );
  for (const s of STUDIOS) {
    const x = s * STUDIO_X;
    const span = w / 2 - 2.4;
    structure(
      box(s * (edge + 0.15), h / 2, 0, 0.3, h, d, dark),
      box(s * (2.4 + span / 2), 1.875, f - 0.16, span, 3.75, 0.32, wall),
      box(x, h / 2, 1.965, 6.97, h, 0.27, dark),
      box(s * 2.54, h / 2, 1.965, 0.3, h, 0.27, rail),
    );
    // Two separate openings per studio, front and rear. Both work in either direction.
    const post = s * PARTITION_X,
      [back, nearScreen] = STUDIO_DOORS;
    let start = -f + 0.3;
    for (const z of [nearScreen, back]) {
      const end = z - DOOR_WIDTH / 2;
      structure(
        box(post, h / 2, (start + end) / 2, 0.24, h, end - start, dark),
        box(post, (h + 2.73) / 2, z, 0.24, h - 2.73, DOOR_WIDTH, dark),
      );
      for (const t of STUDIOS) trim.push(box(post, 1.42, z + t * 1.13, 0.38, 2.84, 0.12, rail));
      trim.push(box(post, 2.8, z, 0.38, 0.14, 2.37, rail));
      start = z + DOOR_WIDTH / 2;
    }
    structure(box(post, h / 2, (start + 1.9) / 2, 0.24, h, 1.9 - start, dark));
    // Fluted panels between the inspection desk and the second entrance.
    for (let k = 0; k < 30; k++)
      trim.push(
        box(
          s * 2.365,
          2.74,
          -3.31 - k * 0.221,
          0.087 + (k % 2) * 0.045,
          5.46,
          0.21,
          k % 2 ? "#d4c4b2" : "#f2e4d1",
        ),
      );
    trim.push(
      box(s * 2.33, 5.51, -6.52, 0.24, 0.21, 6.83, rail),
      box(s * 2.32, 0.13, -6.52, 0.22, 0.2, 6.83, dark),
    );
    for (let j = 0; j < 7; j++)
      lights.push(box(s * 2.18, 5.66, -3.56 - j * 0.98, 0.14, 0.15, 0.16, accent));
    // Double reading lamp between the two rows of waiting benches.
    const lamp = s * 2.01;
    round.push(
      box(lamp, 0.064, -6.58, 0.48, 0.08, 0.48, rail),
      box(lamp, 1.029, -6.58, 0.06, 2, 0.06, rail),
    );
    trim.push(box(lamp, 2.01, -6.58, 0.08, 0.08, 0.86, rail));
    for (const t of STUDIOS) {
      const z = -6.58 + t * 0.37;
      round.push(box(lamp, 1.93, z, 0.289, 0.21, 0.289, rail));
      lights.push(box(lamp, 1.82, z, 0.241, 0.058, 0.241, accent));
    }
    solid.push(box(lamp, 0.88, -6.58, 0.26, 1.76, 0.26, rail));
    // Tall steel portal to the studios.
    for (let i = 0; i < 3; i++)
      trim.push(box(s * (1.49 + i * 0.48), 3.13, 2.19, 0.064, 6.25, 0.1, rail));
    for (const y of [0.1, 1.46, 2.95, 4.46, 6.22])
      trim.push(box(s * 1.99, y, 2.19, 1.08, 0.087, 0.11, rail));
    structure(box(s * 1.98, 0.76, 2.16, 1.03, 1.45, 0.1, "#c8b89f"));
    // Tiered chair bases leave every cross aisle level with the centre path.
    trim.push(
      box(x, 0.036, -5.9, 6.92, 0.03, 15.43, "#29242d"),
      box(x, SCREEN.y, SCREEN.z - 0.14, 6.62, 4, 0.23, "#100f13"),
      box(x, 0.22, -13.03, 6.79, 0.36, 1.18, rail),
      box(x, 6.75, -5.91, 6.9, 0.26, 15.4, "#26232a"),
      box(x, 3.94, 1.741, 1.62, 0.81, 0.138, "#13121a"),
      box(x, 3.94, 1.663, 1.48, 0.66, 0.04, "#37333e"),
      box(x, 3.94, 1.637, 0.67, 0.44, 0.04, rail),
      box(x, 5.32, -13.13, 6.55, 0.07, 0.11, "#524050"),
      box(x, 1.39, -13.13, 6.55, 0.05, 0.11, "#524050"),
    );
    lights.push(box(x, 3.94, 1.61, 0.25, 0.16, 0.055, "#ffebce"));
    for (let i = -2; i <= 2; i++)
      trim.push(box(x + i * 1.36, 3.34, 1.8, 1.33, 6.53, 0.055, i % 2 ? "#3a323c" : "#302d35"));
    for (let i = 1; i <= 4; i++) trim.push(box(x, i * 1.3, 1.769, 6.87, 0.026, 0.02, rail));
    solid.push(box(x, 2.7, -13.24, 6.87, 5.4, 0.82, rail));
    for (const t of STUDIOS) {
      const a = x + t * 3.407;
      for (let j = 0; j < 9; j++) {
        const z = 1 - j * 1.63;
        if (t === -s && STUDIO_DOORS.some((door) => Math.abs(z - door) < 1.9)) continue;
        trim.push(box(a, 3.34, z, 0.09, 6.53, 1.59, j % 2 ? "#413b46" : "#39353f"));
        for (let i = 1; i <= 4; i++)
          trim.push(box(a - t * 0.047, i * 1.3, z, 0.012, 0.026, 1.61, "#211e25"));
        if (j % 2 && j !== 1 && j !== 7) {
          trim.push({ ...box(a - t * 0.134, 3.19, z, 0.24, 0.55, 0.44, "#16151a"), rz: t * 0.15 });
          round.push({
            ...box(a - t * 0.258, 3.16, z, 0.285, 0.043, 0.285, "#292831"),
            rz: Math.PI / 2,
          });
        }
        trim.push(box(a - t * 0.34, 5.96, z, 0.64, 0.07, 0.1, rail), {
          ...box(a - t * 0.63, 5.84, z, 0.25, 0.31, 0.25, "#191921"),
          rz: -0.32 * t,
        });
        beams.push({ ...box(a - t * 1.056, 4.52, z, 1.04, 2.44, 1.04, "#fff3e2"), rz: -0.32 * t });
        lights.push(box(a - t * 0.67, 5.68, z, 0.19, 0.045, 0.17, "#f7dfba"));
      }
      for (let j = 0; j < 6; j++) {
        const z = 0.11 - j * 2.13;
        lights.push(box(x + t * 0.65, 6.58, z, 0.145, 0.045, 0.26, "#ebe6df"));
        lights.push(box(x + t * 0.526, 0.058, z, 0.046, 0.008, 0.48, "#ffe0a5"));
      }
    }
    // Vertical architectural rhythm continues across the public foyer.
    for (const z of [2.32, 8.0, 13.41]) {
      if (s === 1 && z === 8) continue;
      trim.push(
        box(s * (edge - 0.13), 3.35, z, 0.28, 6.7, 0.5, "#928677"),
        box(s * (edge - 0.17), 0.38, z, 0.36, 0.72, 0.61, ivory),
        box(s * (edge - 0.19), 0.76, z, 0.38, 0.08, 0.66, rail),
      );
    }
    trim.push(
      box(s * 9.34, 5.66, 7.8, 0.49, 0.42, 11.65, dark),
      box(s * 9.38, 6.39, 7.8, 0.4, 1.05, 11.65, "#948e89"),
      box(s * 2.29, 6.4, -5.92, 0.3, 0.89, 15.56, "#90857a"),
      box(s * 2.18, 5.92, -5.92, 0.4, 0.16, 15.56, dark),
    );
    for (let i = 0; i < 15; i++)
      lights.push(box(s * 9.03, 5.68, 2.65 + i * 0.74, 0.1, 0.102, 0.102, "#ffc476"));
    for (const z of [4.16, 8.19, 12.26]) {
      const tx = s * 4.65;
      trim.push(box(tx, 6.63, z, 5.66, 0.18, 0.17, rail));
      for (let i = -2; i <= 2; i++) {
        round.push(box(tx + i, 6.37, z, 0.24, 0.4, 0.24, rail));
        lights.push(box(tx + i, 6.16, z, 0.15, 0.047, 0.15, accent));
      }
    }
  }
  // Aisle lighting and the black steel entrance arch.
  trim.push(
    box(0, h - 0.313, 7.83, w - 0.6, 0.06, 11.61, "#635e5a"),
    box(0, h - 0.313, -5.81, 4.85, 0.06, 15.68, "#4c4645"),
    box(0, 4.42, 2.154, 3.82, 0.718, 0.319, rail),
    box(0, 4.42, f - 0.379, 3.46, 0.71, 0.14, rail),
    box(0, 5.53, 2.22, w - 0.6, 0.51, 0.55, rail),
    box(0, 6.35, 2.16, w - 0.6, 1.16, 0.2, "#a39b93"),
    box(0, 5.61, 13.39, w - 0.56, 0.45, 0.47, dark),
    box(0, 4.78, 13.54, w - 0.53, 1.22, 0.16, "#a39282"),
  );
  for (const s of STUDIOS) trim.push(box(s * 1.11, 5.01, 2.15, 0.052, 0.56, 0.052, rail));
  for (const z of [1.6, -2.5, -6.6, -10.7]) {
    trim.push(box(0, 6.67, z, 4.82, 0.16, 0.21, rail));
    for (const x of [-1.1, 0, 1.1]) {
      round.push(box(x, 6.42, z, 0.23, 0.4, 0.23, dark));
      lights.push(box(x, 6.2, z, 0.13, 0.044, 0.13, accent));
    }
  }
  for (const seat of CINEMA_SEATS) {
    const x = seat.position[0] - CINEMA.block.x,
      z = seat.position[2] - CINEMA.block.z;
    const y = seat.seatHeight;
    solid.push(box(x, (y + 0.9) / 2, z, 1.082, y + 0.81, 0.89, dark));
    trim.push(
      box(x, (y - 0.17) / 2, z, 1.08, y - 0.18, 0.89, "#1c1922"),
      box(x, y - 0.15, z, 1.03, 0.13, 0.84, "#2e2028"),
    );
    cushions.push(
      box(x, y - 0.064, z - 0.06, 0.92, 0.185, 0.8, "#ba2d3e"),
      { ...box(x, y + 0.43, z + 0.365, 0.98, 1.2, 0.218, "#451d2a"), rx: 0.098 },
      { ...box(x, y + 0.473, z + 0.288, 0.875, 0.973, 0.2, "#a62836"), rx: 0.098 },
      box(x, y + 0.89, z + 0.33, 0.855, 0.29, 0.212, "#c13a46"),
    );
    for (const s of STUDIOS) {
      cushions.push(
        box(x + s * 0.489, y + 0.041, z - 0.02, 0.135, 0.384, 0.82, "#40202a"),
        box(x + s * 0.489, y + 0.263, z - 0.036, 0.152, 0.098, 0.8, "#822733"),
      );
      round.push(box(x + s * 0.489, y + 0.318, z - 0.317, 0.109, 0.015, 0.109, rail));
    }
  }
  // Café table, a raised red photo platform, and working waiting seats.
  const table = box(-6.71, 0.8, 7.72, 1.07, 0.096, 4.29, "#fcf4e9");
  cushions.push(table);
  solid.push(box(-6.71, 0.424, 7.72, 1.07, 0.83, 4.29, dark));
  for (const s of STUDIOS)
    for (const t of STUDIOS)
      trim.push(box(-6.71 + s * 0.438, 0.396, 7.72 + t * 2, 0.09, 0.76, 0.09, rail));
  for (const seat of FOYER_SEATS) {
    const x = seat.position[0] - CINEMA.block.x,
      z = seat.position[2] - CINEMA.block.z;
    const size = seat.id.startsWith("foyer-table-") ? 0.62 : 1;
    solid.push(box(x, 0.264, z, 0.52, 0.46, size, dark));
    cushions.push(box(x, 0.43, z, 0.58, 0.125, size, ivory));
    if (size < 1)
      cushions.push(box(x - Math.sin(seat.yaw) * 0.29, 0.708, z, 0.104, 0.62, 0.595, ivory));
    for (const s of STUDIOS)
      for (const t of STUDIOS)
        trim.push(box(x + s * 0.212, 0.2, z + t * size * 0.365, 0.046, 0.38, 0.052, rail));
  }
  trim.push(box(-6.06, 0.12, 12.42, 5.25, 0.207, 2.28, "#841021"));
  solid.push(box(-6.06, 0.82, 12.42, 5.25, 1.61, 2.28, dark));
  for (const x of [-7.67, -6.06, -4.45]) {
    trim.push({ ...box(x, 0.29, 11.523, 0.339, 0.138, 0.209, rail), rx: 0.23 });
    lights.push({ ...box(x, 0.317, 11.418, 0.248, 0.064, 0.028, accent), rx: 0.23 });
  }
  trim.push(
    box(-6.06, 0.091, 11.086, 5.23, 0.124, 0.39, red),
    box(-6.06, 2.024, 13.29, 5.37, 3.61, 0.24, dark),
  );
  for (const s of STUDIOS) {
    round.push(
      box(-6.06 + s * 2.74, 1.69, 12.17, 0.078, 3.33, 0.078, gold),
      box(-6.06 + s * 2.74, 0.078, 12.17, 0.52, 0.106, 0.52, dark),
    );
    trim.push({
      ...box(-6.06 + s * 2.74, 3.37, 12.17, 0.54, 0.46, 0.27, "#22212a"),
      ry: s * 0.35,
    });
    lights.push({
      ...box(-6.06 + s * 2.691, 3.37, 12.034, 0.38, 0.32, 0.07, accent),
      ry: s * 0.35,
    });
  }
  return { solid, shell, trim, lights, round, cushions, beams };
}
