import type { VehicleDefinition } from "./definitions";

export const MOTORCYCLES = {
  motorcycle: { id: "bebek", name: "Vespa LX 125", color: "#315c46" },
  scooter: { id: "matic", name: "PCX", color: "#992a37" },
  "sport-bike": { id: "touring", name: "Sport", color: "#29343e" },
  "cung-eclipse": { id: "cung-eclipse", name: "Ducati Panigale V4 R", color: "#cf1122" },
} as const;
export type MotorcycleModel = keyof typeof MOTORCYCLES;
export const isMotorcycle = (model: string): model is MotorcycleModel =>
  Object.hasOwn(MOTORCYCLES, model);
// The three-wheel cargo bike shares the artwork pipeline, but uses its own ride rules.
export const hasMotorcycleBody = (model: string): model is MotorcycleModel | "viar" =>
  model === "viar" || isMotorcycle(model);
export function motorcycleAsset(model: MotorcycleModel | "viar", lite: boolean) {
  const file = model === "motorcycle" ? "vespa-lx" : model === "cung-eclipse" ? "ducati-v4r" : null;
  return `/assets/vehicles/motorcycles/${file ? file + (lite ? "-lite" : "") : model}.glb`;
}
export const motorThumbnail = (id: string) =>
  id === "bebek"
    ? "/assets/vehicles/dealer/vespa-lx.png"
    : ["matic", "touring"].includes(id)
      ? `/assets/vehicles/dealer/${id}.png`
      : undefined;

export function motorcycleDefinition(model: MotorcycleModel): VehicleDefinition {
  // The ownership ID predates the Panigale. Its GLB includes both wheel pivots.
  if (model === "cung-eclipse") {
    return {
      size: [0.88, 1.29, 2.35],
      roof: 0,
      collision: { half: [0.44, 0.62, 1.175], centerY: 0.76 },
      cabin: [-0.88, 0.5],
      wheelRadius: 0.36774,
      wheels: [
        [0, 0.36774, -0.80793],
        [0, 0.33039, 0.80793],
      ],
      headlights: { x: 0.13, y: 0.81, z: 0.8, round: false },
      seats: [
        {
          lean: 0.91,
          cushion: [0, 0.935, -0.115],
          door: [1.03, 0.93, -0.21],
          doorWidth: 0.7,
          foot: [0, 0.435, -0.19],
          grips: [
            [-0.312, 0.984, 0.343],
            [0.312, 0.984, 0.343],
          ],
        },
        {
          cushion: [0, 1.14, -0.77],
          door: [-1.03, 0.93, -0.77],
          doorWidth: 0.7,
          foot: [0, 0.65, -0.4],
          grips: [
            [-0.23, 1.26, -0.38],
            [0.23, 1.26, -0.38],
          ],
        },
      ],
    };
  }
  const sport = model === "sport-bike",
    maxi = model === "scooter";
  const radius = sport ? 0.34 : maxi ? 0.31 : 0.26;
  const axle = sport || maxi ? 0.87 : 0.744;
  const halfLength = model === "motorcycle" ? 1.06 : axle + radius;
  const seatY = sport ? 0.91 : maxi ? 0.87 : 0.96;
  return {
    size: [0.88, 1.53, 2 * halfLength],
    roof: 0,
    collision: { half: [0.44, 0.62, halfLength], centerY: 0.84 },
    cabin: [-0.85, 0.5],
    wheelRadius: radius,
    wheels: [
      [0, radius, -axle],
      [0, radius, axle],
    ],
    headlights: {
      x: model === "motorcycle" ? 0 : 0.18,
      y: model === "motorcycle" ? 1.22 : 1.02,
      z: model === "motorcycle" ? 0.58 : maxi ? 1.025 : 1.1,
      round: model === "motorcycle",
    },
    seats: [0.02, -0.64].map((z, i) => ({
      cushion: [0, seatY + (i === 1 ? 0.06 : 0), z],
      door: [i === 0 ? 1.03 : -1.03, 0.93, z],
      doorWidth: 0.7,
      foot: [0, model === "motorcycle" ? 0.45 : seatY - 0.45, z + 0.47],
      grips:
        model === "motorcycle" && i === 0
          ? [
              [-0.3, 1.19, 0.25],
              [0.3, 1.19, 0.25],
            ]
          : [
              [-0.22, seatY + 0.37, z + 0.22],
              [0.22, seatY + 0.37, z + 0.22],
            ],
    })),
  };
}
