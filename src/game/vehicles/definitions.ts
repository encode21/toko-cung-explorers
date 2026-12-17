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
  "city-car",
  "family-mpv",
  "sedan",
  "luxury-van",
  "sport",
  "double-cabin",
  "baja-ev",
  "cung-velocity",
  "cung-imperial",
  "cung-eclipse",
  // Kendaraan niaga Cung Niaga, dipanggil dari Garasi setelah dibeli.
  "viar",
  "truck",
] as const;
export type VehicleKind = (typeof RIDE_MODELS)[number] | "van";
export interface VehicleSeatDefinition {
  cushion: Vec3;
  door: Vec3;
  hinge?: Vec3;
  /** A tilted hinge lets a dihedral door rise as it swings out. */
  hingeAxis?: Vec3;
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
  "city-car": "car",
  sedan: "car",
  "family-mpv": "mpv",
  "luxury-van": "van",
};
export const vehicleBase = (kind: VehicleKind) => GARASI_BASE[kind] ?? kind;
const SHOWROOM_CAR_SPECS = {
  "cung-velocity": {
    size: [2.14, 1.67, 5.52],
    wheelRadius: 0.39,
    track: 0.88,
    axles: [-1.74, 1.425],
    cushion: [0.375, 0.46, -0.005],
    cabin: [-0.76, 1.58],
    doorWidth: 1.67,
    lights: { x: 0.77, y: 0.75, z: 2.31, round: false },
  },
  "cung-imperial": {
    size: [2.18, 1.77, 4.84],
    wheelRadius: 0.41,
    track: 0.98,
    axles: [-1.51, 1.52],
    cushion: [0.5, 0.73, -0.16],
    cabin: [-1.1, 1.04],
    doorWidth: 1.45,
    lights: { x: 0.76, y: 0.88, z: 2.37, round: false },
  },
} satisfies Record<
  string,
  {
    size: Vec3;
    wheelRadius: number;
    track: number;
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
  return {
    size,
    roof: dihedral ? 1.64 : 0,
    collision: { half: [width / 2, (height - 0.22) / 2, length / 2], centerY: (height + 0.22) / 2 },
    cabin,
    wheels: [-1, 1].flatMap((side) => axles.map((axle): Vec3 => [side * track, wheelRadius, axle])),
    wheelRadius,
    headlights: lights,
    seats: [1, -1].map((side) => {
      const x = side * halfSeat;
      return {
        cushion: [x, y, z],
        door: [side * (width / 2 + 0.67), 0.93, z],
        hinge: dihedral
          ? [side * 0.963, 1.015, 0.986]
          : [side * (width / 2 - 0.055), 0, z + doorWidth / 2],
        ...(dihedral && { hingeAxis: [-side * 0.85, 0.5, 0.13] as Vec3 }),
        doorWidth,
        foot: [x, y - 0.45, z + 0.47],
        grips: [
          [x - 0.22, y + 0.37, z + 0.22],
          [x + 0.22, y + 0.37, z + 0.22],
        ],
      };
    }),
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
  if (model === "viar") return viarDefinition();
  if (isMotorcycle(model)) return motorcycleDefinition(model);
  if (model === "cung-velocity" || model === "cung-imperial") return showroomCarDefinition(model);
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
            ? 1.8
            : jeep
              ? 0.75 - Math.floor(i / 2) * 1.1
              : i < 2
                ? 0.54
                : -0.65;
      const y = bike ? 0.83 : truck ? 0.99 : 0.8;
      const doorWidth = truck ? 1.3 : 1.13;
      const hinge =
        !bike && !bajaj && !(jeep && i > 1)
          ? ([side * (width / 2 - 0.1), 0, z + doorWidth / 2] as Vec3)
          : undefined;
      return {
        cushion: [x, y, z],
        door: [side * (bike ? 0.85 : bajaj ? 1.3 : 1.65), 0.93, z],
        ...(hinge ? { hinge } : {}),
        doorWidth,
        foot: [x, bike ? 0.38 : truck ? 0.54 : 0.35, z + 0.47],
        grips: [
          [x - 0.22, y + 0.37, z + 0.22],
          [x + 0.22, y + 0.37, z + 0.22],
        ],
      };
    },
  );
  const height = bike ? 1.5 : truck ? 2.8 : roof + 0.08;
  const wheelRadius = bike ? 0.32 : bajaj ? 0.34 : 0.4;
  return {
    collision: { half: [width / 2, (height - 0.22) / 2, length / 2], centerY: (height + 0.22) / 2 },
    size: [width, height, length],
    roof,
    cabin: truck
      ? [1, 2.7]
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
            (truck ? [-1.8, 2.1] : [-1.4, 1.4]).map(
              (z) => [side * (width / 2 - 0.12), wheelRadius, jeep ? z * 1.24 : z] as Vec3,
            ),
          ),
    wheelRadius,
    headlights: {
      x: bike ? 0 : bajaj ? 0.48 : truck ? 0.87 : kind === "mpv" ? 0.67 : width * 0.34,
      y: bike ? 1.13 : bajaj ? 0.92 : truck ? 0.92 : kind === "mpv" ? 0.94 : 0.9,
      z: bike ? 0.87 : truck ? 3.055 : kind === "mpv" ? 2.204 : length / 2 - 0.06,
      round: bajaj || jeep,
    },
    seats,
  };
}
export const VEHICLE_DEFINITIONS = Object.fromEntries(
  ([...RIDE_MODELS, "van"] as const).map((k) => [k, definition(k)]),
) as Record<VehicleKind, VehicleDefinition>;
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
