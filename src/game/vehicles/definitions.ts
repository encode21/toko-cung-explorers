import { GSX_ROBOCAR, installedKit, isRx7Fortune } from "./tuning.ts";
import type { Vec3 } from "../world/layout";
import { blueprintDefinition, carBlueprint } from "./blueprints.ts";
import { isMotorcycle, motorcycleDefinition } from "./motorcycles.ts";
export const RIDE_MODELS = [
  "car",
  "mpv",
  "pickup",
  "angkot",
  "motorcycle",
  "scooter",
  "sport-bike",
  "convertible",
  "bajaj",
  "jeepney",
  "bromo-jeep",
  "city-car",
  "family-mpv",
  "sedan",
  "luxury-van",
  "sport",
  "double-cabin",
  "baja-ev",
  "cung-velocity",
  "cung-raptor",
  "cung-m4-csl",
  "cung-supra",
  "cung-nsx",
  "cung-eclipse-gsx",
  "cung-rx7",
  "cung-taycan",
  "cung-mini",
  "cung-imperial",
  "cung-eclipse",
  // Kendaraan niaga Cung Niaga, dipanggil dari Garasi setelah dibeli.
  "viar",
  "truck",
] as const;
export type VehicleKind = (typeof RIDE_MODELS)[number] | "van";
export interface VehicleSeatDefinition {
  cushion: Vec3;
  /** Forward riding angle for low clip-on handlebars, in radians. */
  lean?: number;
  /** Rider's body roll per radian of motorcycle bank: positive hangs into the corner, negative
   *  stays upright while the bike tips underneath. */
  sway?: number;
  /** Live bank of the motorcycle in radians, filled in while riding. */
  bank?: number;
  /** Live driver/pillion contact in the moving chassis frame. */
  bike?: import("./motorcycle-fit").RidingContact;
  /** Bike passengers only, filled in while riding: how firmly they hold on to the rider (0-1).
   *  Their `grips` are the rider's sides. */
  hold?: number | undefined;
  door: Vec3;
  hinge?: Vec3;
  /** Override the vertical axis for dihedral or rear-hinged doors. */
  hingeAxis?: Vec3;
  /** A sliding panel first clears the body, then travels along the rail. */
  slide?: { x: number; z: number };
  /** Rear passengers in a two-door body use the front door on their side. */
  doorSeat?: number;
  doorWidth: number;
  foot: Vec3;
  grips: [Vec3, Vec3];
}
export interface VehicleDefinition {
  size: Vec3;
  roof: number;
  collision: { half: Vec3; centerY: number };
  cabin: [number, number];
  wheels: Vec3[];
  wheelRadius: number;
  headlights: { x: number; y: number; z: number; round: boolean };
  seats: VehicleSeatDefinition[];
}
/** Garasi (player-owned) cars reuse a base body's seats, doors and parts with their own proportions. */
const GARASI_BASE: Partial<Record<VehicleKind, VehicleKind>> = {
  "bromo-jeep": "jeepney",
  "city-car": "car",
  sedan: "car",
  "family-mpv": "mpv",
  "luxury-van": "van",
};
export const vehicleBase = (kind: VehicleKind) => GARASI_BASE[kind] ?? kind;
const SHOWROOM_CAR_SPECS = {
  "cung-velocity": {
    size: [2.32, 1.4035, 5.508],
    roof: 0,
    hinge: [0.94, 0.9, 1.135],
    grip: [0.19, 0.831, 0.485],
    wheelRadius: 0.4278,
    track: 1.0105,
    front: { track: 1.0192, radius: 0.4046 },
    axles: [-1.7715, 1.4331],
    cushion: [0.384, 0.46, 0.23],
    cabin: [-0.58, 1.38],
    doorWidth: 1.736,
    lights: { x: 0.886, y: 0.72, z: 2.094, round: false },
  },
  "cung-mini": {
    size: [2.086, 1.715, 4.651],
    roof: 1.658,
    hinge: [0.967, 0, 0.707],
    grip: [0.185, 0.95, 0.115],
    wheelRadius: 0.369475,
    track: 0.886535,
    axles: [-1.58346, 1.40195],
    cushion: [0.401, 0.528, -0.085],
    cabin: [-1.36, 1.06],
    doorWidth: 1.49,
    lights: { x: 0.756, y: 0.908, z: 1.966, round: true },
  },
  "cung-taycan": {
    size: [2.32, 1.586, 5.452],
    roof: 1.55,
    hinge: [1.039, 0, 0.9],
    grip: [0.17, 0.887, 0.472],
    wheelRadius: 0.4334,
    track: 0.94985,
    axles: [-1.565, 1.6409],
    cushion: [0.544, 0.47, 0.26],
    cabin: [-1.38, 1.17],
    doorWidth: 1.19,
    lights: { x: 0.8, y: 0.84, z: 2.277, round: false },
  },
  "cung-nsx": {
    size: [2.28, 1.419, 5.486],
    roof: 1.408,
    hinge: [1.023, 0, 0.98],
    grip: [0.158, 0.756, 0.396],
    wheelRadius: 0.39046,
    track: 0.98365,
    front: { track: 0.95494, radius: 0.36272 },
    axles: [-1.57462, 1.56475],
    cushion: [0.409, 0.33, 0.208],
    cabin: [-0.69, 1.015],
    doorWidth: 1.72,
    lights: { x: 0.712, y: 0.601, z: 2.24, round: false },
  },
  "cung-eclipse-gsx": {
    size: [2.22, 1.536, 5.25],
    roof: 1.49,
    hinge: [0.97, 0, 0.823],
    grip: [0.158, 0.815, 0.148],
    wheelRadius: 0.385,
    track: 0.895,
    front: { track: 0.899, radius: 0.383 },
    axles: [-1.5395, 1.4895],
    cushion: [0.437, 0.386, -0.045],
    cabin: [-0.93, 1.07],
    doorWidth: 1.56,
    lights: { x: 0.675, y: 0.69, z: 2.385, round: false },
  },
  "cung-rx7": {
    size: [2.135, 1.506, 5.209],
    roof: 1.47,
    hinge: [0.975, 0, 0.684],
    grip: [0.126, 0.8, 0.143],
    wheelRadius: 0.39446,
    track: 0.8875,
    front: { track: 0.8821, radius: 0.39446 },
    axles: [-1.35218, 1.62624],
    cushion: [0.438, 0.38, -0.055],
    cabin: [-0.92, 0.9],
    doorWidth: 1.55,
    lights: { x: 0.74, y: 0.62, z: 2.48, round: false },
  },
  "cung-supra": {
    size: [2.135, 1.503, 5.326],
    roof: 1.459,
    hinge: [0.985, 0, 0.742],
    grip: [0.172, 0.842, 0.13],
    wheelRadius: 0.3845,
    track: 0.90078,
    front: { track: 0.89488, radius: 0.3845 },
    axles: [-1.46662, 1.52928],
    cushion: [0.405, 0.378, -0.026],
    cabin: [-0.85, 0.895],
    doorWidth: 1.59,
    lights: { x: 0.685, y: 0.707, z: 2.463, round: false },
  },
  "cung-m4-csl": {
    size: [2.1, 1.676, 5.36],
    roof: 1.603,
    hinge: [0.974, 0, 0.883],
    grip: [0.22, 0.8, 0.125],
    wheelRadius: 0.411,
    track: 0.866,
    axles: [-1.478, 1.706],
    cushion: [0.42, 0.43, -0.095],
    cabin: [-0.64, 0.994],
    doorWidth: 1.57,
    lights: { x: 0.743, y: 0.77, z: 2.396, round: false },
  },
} satisfies Record<
  string,
  {
    size: Vec3;
    roof: number;
    hinge: Vec3;
    grip: Vec3;
    wheelRadius: number;
    track: number;
    front?: { track: number; radius: number };
    axles: [number, number];
    cushion: Vec3;
    cabin: [number, number];
    doorWidth: number;
    lights: VehicleDefinition["headlights"];
  }
>;

function showroomCarDefinition(model: keyof typeof SHOWROOM_CAR_SPECS): VehicleDefinition {
  const spec = SHOWROOM_CAR_SPECS[model];
  const { size, wheelRadius, track, axles, cabin, doorWidth, lights } = spec;
  const [width, height, length] = size;
  const [halfSeat, y, z] = spec.cushion;
  const dihedral = model === "cung-velocity";
  const [gripX, gripY, gripZ] = spec.grip;
  const front = "front" in spec ? spec.front : { track, radius: wheelRadius };
  const sides = model === "cung-nsx" || model === "cung-rx7" ? [-1, 1] : [1, -1];
  if (model === "cung-taycan" || model === "cung-mini") sides.push(1, -1);
  return {
    size,
    roof: spec.roof,
    collision: { half: [width / 2, (height - 0.22) / 2, length / 2], centerY: (height + 0.22) / 2 },
    cabin,
    wheels: [-1, 1].flatMap((side) => [
      [side * track, wheelRadius, axles[0]] as Vec3,
      [side * front.track, front.radius, axles[1]] as Vec3,
    ]),
    wheelRadius,
    headlights: lights,
    seats: sides.map((side, column): VehicleSeatDefinition => {
      if (column >= 2) {
        const mini = model === "cung-mini";
        const x = side * (mini ? 0.39 : 0.48);
        const rearY = mini ? 0.526 : 0.414;
        const rearZ = mini ? -1.019 : -0.816;
        return {
          cushion: [x, rearY, rearZ],
          door: [side * (width / 2 + 0.67), 0.93, mini ? z : rearZ],
          ...(mini ? { doorSeat: column - 2 } : { hinge: [side * 1.047, 0, -0.254] as Vec3 }),
          doorWidth: mini ? doorWidth : 1.12,
          foot: [x, rearY - 0.45, rearZ + 0.47],
          grips: [
            [x - 0.18, rearY + 0.35, rearZ + 0.27],
            [x + 0.18, rearY + 0.35, rearZ + 0.27],
          ],
        };
      }
      const x = side * halfSeat;
      return {
        cushion: [x, y, z],
        door: [side * (width / 2 + 0.67), 0.93, z],
        hinge: [side * spec.hinge[0], spec.hinge[1], spec.hinge[2]],
        ...(dihedral && { hingeAxis: [-side * 0.85, 0.5, 0.13] as Vec3 }),
        doorWidth,
        foot: [x, y - 0.45, z + 0.47],
        grips: [
          [x - gripX, gripY, gripZ],
          [x + gripX, gripY, gripZ],
        ],
      };
    }),
  };
}

// Both rows of the open-top Dawn share the two rear-hinged coach doors.
function dawnDefinition(): VehicleDefinition {
  return {
    size: [2.2, 1.666, 5.912],
    roof: 0,
    collision: { half: [1.1, 0.723, 2.956], centerY: 0.943 },
    cabin: [-1.34, 1.2],
    wheels: [-1, 1].flatMap((side) => [
      [side * 0.916, 0.414, -1.563] as Vec3,
      [side * 0.908, 0.416, 1.92] as Vec3,
    ]),
    wheelRadius: 0.416,
    headlights: { x: 0.69, y: 0.89, z: 2.68, round: false },
    seats: [0.18, -0.94].flatMap((z, row) =>
      [1, -1].map((side, column): VehicleSeatDefinition => {
        const x = side * (row ? 0.404 : 0.44);
        const y = row ? 0.598 : 0.54;
        return {
          cushion: [x, y, z],
          door: [side * 1.77, 0.93, 0.04],
          hinge: [side * 0.996, 1.102, -0.675],
          hingeAxis: [0, -1, 0],
          ...(row === 1 && { doorSeat: column }),
          doorWidth: 1.48,
          foot: [x, y - 0.45, z + 0.47],
          grips: [
            [x - 0.22, y + 0.37, z + 0.22],
            [x + 0.22, y + 0.37, z + 0.22],
          ],
        };
      }),
    ),
  };
}

// Four independent doors. The two spare wheels in the bed stay on the body.
function raptorDefinition(): VehicleDefinition {
  const radius = 0.496;
  return {
    size: [2.35, 2.35, 6.36],
    roof: 2.09,
    collision: { half: [1.175, 1.035, 3.18], centerY: 1.315 },
    cabin: [-1.01, 1.71],
    wheels: [-1, 1].flatMap((side) => [
      [side * 0.938, radius, -1.753] as Vec3,
      [side * 0.938, radius, 2.146] as Vec3,
    ]),
    wheelRadius: radius,
    headlights: { x: 0.81, y: 1.13, z: 2.82, round: false },
    seats: [0.53, -0.46].flatMap((z, row) =>
      [1, -1].map((side): VehicleSeatDefinition => {
        const x = side * 0.48;
        return {
          cushion: [x, 0.89, z],
          door: [side * 1.81, 0.93, z],
          hinge: [side * 1.019, 0, row === 0 ? 1.408 : 0.157],
          doorWidth: row === 0 ? 1.26 : 1.04,
          foot: [x, 0.44, z + 0.47],
          grips: [
            [x - 0.22, 1.26, z + 0.22],
            [x + 0.22, 1.26, z + 0.22],
          ],
        };
      }),
    ),
  };
}

// Doorless Rubicon. The last two passengers sit on the cargo floor behind the rear bench.
function rubiconDefinition(): VehicleDefinition {
  const radius = 0.457;
  return {
    size: [2.2, 1.99, 5.4],
    roof: 1.95,
    collision: { half: [1.1, 0.885, 2.7], centerY: 1.105 },
    cabin: [-2.1, 0.95],
    wheels: [-1, 1].flatMap((side) => [
      [side * 0.872, radius, -1.4015] as Vec3,
      [side * 0.872, radius, 1.9184] as Vec3,
    ]),
    wheelRadius: radius,
    headlights: { x: 0.537, y: 1.1, z: 2.36, round: true },
    seats: [
      [0.2, 0.875, 0.65],
      [-0.82, 0.875, 0.65],
      [-1.68, 0.86, 0.6],
    ].flatMap(([z, y, floor]: number[]) =>
      [1, -1].map((side): VehicleSeatDefinition => {
        const x = side * 0.42;
        return {
          cushion: [x, y!, z!],
          door: [side * 1.65, 0.93, z!],
          doorWidth: 0.95,
          foot: [x, floor!, z! + 0.47],
          grips: [
            [x - 0.15, 1.26, z! + 0.22],
            [x + 0.15, 1.26, z! + 0.22],
          ],
        };
      }),
    ),
  };
}

function viarDefinition(): VehicleDefinition {
  const width = 1.4,
    height = 1.62,
    length = 3.2,
    wheelRadius = 0.32;
  return {
    size: [width, height, length],
    roof: 0,
    collision: { half: [width / 2, (height - 0.2) / 2, length / 2], centerY: (height + 0.2) / 2 },
    cabin: [-0.2, 0.95],
    wheels: [
      [-0.58, wheelRadius, -0.95],
      [0.58, wheelRadius, -0.95],
      [0, wheelRadius, 1.15],
    ],
    wheelRadius,
    headlights: { x: 0, y: 1.02, z: 1.42, round: true },
    seats: [
      {
        cushion: [0, 0.84, 0.42],
        // Boarding probes a 0.3 m capsule at the door: keep it clear of the 0.7 m half-width body.
        door: [1.3, 0.9, 0.42],
        doorWidth: 0.75,
        foot: [0, 0.39, 0.85],
        grips: [
          [-0.24, 1.21, 0.64],
          [0.24, 1.21, 0.64],
        ],
      },
    ],
  };
}

function definition(model: VehicleKind): VehicleDefinition {
  if (model === "cung-raptor") return raptorDefinition();
  if (model === "bromo-jeep") return rubiconDefinition();
  if (model === "viar") return viarDefinition();
  if (isMotorcycle(model)) return motorcycleDefinition(model);
  if (model === "cung-imperial") return dawnDefinition();
  if (
    model === "cung-velocity" ||
    model === "cung-m4-csl" ||
    model === "cung-supra" ||
    model === "cung-nsx" ||
    model === "cung-eclipse-gsx" ||
    model === "cung-rx7" ||
    model === "cung-mini" ||
    model === "cung-taycan"
  )
    return showroomCarDefinition(model);
  const blueprint = carBlueprint(model);
  if (blueprint) return blueprintDefinition(blueprint);
  const kind = vehicleBase(model);
  const bike = kind === "motorcycle" || kind === "scooter";
  const truck = kind === "truck",
    bajaj = kind === "bajaj",
    jeep = kind === "jeepney";
  const tall = ["van", "mpv", "angkot"].includes(kind);
  const roof = bike
    ? 0
    : truck
      ? 2.32
      : jeep
        ? 2.2
        : bajaj
          ? 2.1
          : kind === "mpv"
            ? 2.04
            : tall
              ? 2.2
              : 2.06;
  const width = bike ? 0.72 : bajaj ? 1.74 : truck ? 2.3 : jeep ? 2.12 : 2.04;
  const length = bike ? 2.1 : bajaj ? 3.3 : jeep ? 5.15 : truck ? 6 : 4.4;
  const seats = Array.from(
    { length: bike || truck ? 2 : bajaj ? 3 : jeep ? 6 : 4 },
    (_, i): VehicleSeatDefinition => {
      const side = bajaj ? (i === 2 ? -1 : 1) : i % 2 === 0 ? 1 : -1;
      const x = bike || (bajaj && i === 0) ? 0 : side * (bajaj ? 0.43 : 0.49);
      const z = bike
        ? i === 0
          ? 0.02
          : -0.64
        : bajaj
          ? i === 0
            ? 0.5
            : -0.63
          : truck
            ? 1.94
            : jeep
              ? 0.75 - Math.floor(i / 2) * 1.1
              : i < 2
                ? 0.54
                : -0.65;
      const y = bike ? 0.83 : truck ? 1.08 : 0.8;
      const doorWidth = truck ? 1.36 : 1.13;
      const hinge =
        !bike && !bajaj && !(jeep && i > 1)
          ? ([side * (width / 2 - 0.1), 0, z + doorWidth / 2] as Vec3)
          : undefined;
      return {
        cushion: [x, y, z],
        door: [side * (bike ? 0.85 : bajaj ? 1.3 : 1.65), 0.93, z],
        ...(hinge ? { hinge } : {}),
        doorWidth,
        foot: [x, bike ? 0.38 : truck ? 0.63 : 0.35, z + 0.47],
        grips: [
          [x - 0.22, y + 0.37, z + 0.22],
          [x + 0.22, y + 0.37, z + 0.22],
        ],
      };
    },
  );
  const height = bike ? 1.5 : truck ? 3.2 : roof + 0.08;
  const wheelRadius = bike ? 0.32 : bajaj ? 0.34 : 0.4;
  return {
    collision: { half: [width / 2, (height - 0.22) / 2, length / 2], centerY: (height + 0.22) / 2 },
    size: [width, height, length],
    roof,
    cabin: truck
      ? [1.23, 2.75]
      : bajaj
        ? [-1.15, 0.95]
        : jeep
          ? [-2.05, 1.35]
          : kind === "pickup"
            ? [-1.12, 1.22]
            : tall
              ? [-1.55, 1.3]
              : [-1.3, 1.2],
    wheels: bike
      ? [
          [0, 0.32, -0.75],
          [0, 0.32, 0.76],
        ]
      : bajaj
        ? [
            [-0.73, 0.34, -0.94],
            [0.73, 0.34, -0.94],
            [0, 0.34, 1.29],
          ]
        : [-1, 1].flatMap((side) =>
            (truck ? [-1.57, 1.94] : [-1.4, 1.4]).map(
              (z) =>
                [
                  side * (truck ? 0.94 : width / 2 - 0.12),
                  wheelRadius,
                  jeep ? z * 1.24 : z,
                ] as Vec3,
            ),
          ),
    wheelRadius,
    headlights: {
      x: bike ? 0 : bajaj ? 0.48 : truck ? 0.83 : kind === "mpv" ? 0.67 : width * 0.34,
      y: bike ? 1.13 : bajaj ? 0.92 : truck ? 0.88 : kind === "mpv" ? 0.94 : 0.9,
      z: bike ? 0.87 : truck ? 2.998 : kind === "mpv" ? 2.204 : length / 2 - 0.06,
      round: bajaj || jeep,
    },
    seats,
  };
}
// Minimum sole height in metres above the wheel contact plane. Measured under
// both rows of the GLB shells, including the Fortune and Robocar undertrays.
const CABIN_FLOOR: Partial<Record<VehicleKind, number>> = {
  sedan: 0.24,
  sport: 0.31,
  "baja-ev": 0.23,
  "cung-velocity": 0.19,
  "cung-raptor": 0.58,
  "cung-m4-csl": 0.28,
  "cung-supra": 0.26,
  "cung-nsx": 0.16,
  "cung-eclipse-gsx": 0.21,
  "cung-rx7": 0.26,
  "cung-taycan": 0.26,
  "cung-mini": 0.25,
  "cung-imperial": 0.27,
};
export const VEHICLE_DEFINITIONS = Object.fromEntries(
  ([...RIDE_MODELS, "van"] as const).map((k) => {
    const spec = definition(k);
    const floor = CABIN_FLOOR[k];
    if (floor !== undefined) for (const seat of spec.seats) seat.foot[1] = floor;
    return [k, spec];
  }),
) as Record<VehicleKind, VehicleDefinition>;
// Visual rig of the single-piece Fortune shell. Physics, seats and ownership stay on the Spirit R.
const fortune: VehicleDefinition = {
  ...VEHICLE_DEFINITIONS["cung-rx7"],
  size: [2.38, 1.499, 5.239],
  wheels: [-1, 1].flatMap((side) => [
    [side * 0.987, 0.39446, -1.35] as Vec3,
    [side * 0.918, 0.39446, 1.535] as Vec3,
  ]),
  headlights: { x: 0.72, y: 0.705, z: 2.215, round: false },
};
const robocar: VehicleDefinition = {
  ...VEHICLE_DEFINITIONS["cung-eclipse-gsx"],
  size: [2.22, 1.55, 5.277],
  wheels: VEHICLE_DEFINITIONS["cung-eclipse-gsx"].wheels.map(([x, y, z]): Vec3 => [
    x,
    y,
    z < 0 ? -1.575 : z,
  ]),
};
export function visualDefinition(model: VehicleKind, bodyKit?: number) {
  if (installedKit(model, bodyKit) === GSX_ROBOCAR) return robocar;
  return isRx7Fortune(model, bodyKit) ? fortune : VEHICLE_DEFINITIONS[model];
}
export const VEHICLE_SIZE = Object.fromEntries(
  Object.entries(VEHICLE_DEFINITIONS).map(([k, v]) => [k, v.size]),
) as Record<VehicleKind, Vec3>;
/** Sit contact is .36 above the avatar root; physics root stays .83 above it. */
export const SEAT_ROOT_OFFSET = 0.83 - 0.36;
export type SeatMotion = { lift: number; roll: number; pitch?: number };

export function vehicleSeatAnchor(
  kind: VehicleKind,
  p: { x: number; y?: number; z: number; yaw: number },
  index = 0,
  visual: SeatMotion = { lift: 0, roll: 0 },
) {
  const [x, y, z] = VEHICLE_DEFINITIONS[kind].seats[index]!.cushion;
  const feet = y + SEAT_ROOT_OFFSET - 0.83;
  // Match the shell's roll and suspension, then pitch around the chassis before world yaw.
  const sx = x * Math.cos(visual.roll) - feet * Math.sin(visual.roll);
  const sy = x * Math.sin(visual.roll) + feet * Math.cos(visual.roll) + visual.lift;
  const pitch = visual.pitch ?? 0;
  const sz = sy * Math.sin(pitch) + z * Math.cos(pitch);
  return {
    x: p.x + sx * Math.cos(p.yaw) + sz * Math.sin(p.yaw),
    y: (p.y ?? 0) + sy * Math.cos(pitch) - z * Math.sin(pitch) + 0.83,
    z: p.z - sx * Math.sin(p.yaw) + sz * Math.cos(p.yaw),
    rx: pitch,
    ry: p.yaw,
    rz: visual.roll,
  };
}
