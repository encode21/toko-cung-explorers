import type { VehicleDefinition } from "./definitions";
import { vehicleGlbUrl } from "./glb-url.ts";

export const MOTORCYCLES = {
  motorcycle: { id: "bebek", name: "Waspada LX 125", color: "#315c46" },
  scooter: { id: "matic", name: "Pusing X", color: "#992a37" },
  "sport-bike": { id: "touring", name: "Trail MX", color: "#29343e" },
  "cung-eclipse": { id: "cung-eclipse", name: "Dukun Panigila V4", color: "#cf1122" },
} as const;
export type MotorcycleModel = keyof typeof MOTORCYCLES;
export const isMotorcycle = (model: string): model is MotorcycleModel =>
  Object.hasOwn(MOTORCYCLES, model);
// The three-wheel cargo bike shares the artwork pipeline, but uses its own ride rules.
export const hasMotorcycleBody = (model: string): model is MotorcycleModel | "viar" =>
  model === "viar" || isMotorcycle(model);
// These models carry their own tyres, spokes and wheel pivots.
export const hasIntegratedBikeWheels = (model: string) =>
  model === "sport-bike" || model === "cung-eclipse";

const bikeFiles = {
  motorcycle: "vespa-lx",
  "sport-bike": "trail-mx",
  "cung-eclipse": "ducati-v4r",
} as const;

export function motorcycleAsset(model: MotorcycleModel | "viar", lite: boolean) {
  const file =
    model === "scooter" || model === "viar" ? model : bikeFiles[model] + (lite ? "-lite" : "");
  return vehicleGlbUrl(`/assets/vehicles/motorcycles/${file}.glb`);
}

export function motorThumbnail(id: string) {
  if (id === "bebek") return `/assets/vehicles/dealer/${bikeFiles.motorcycle}.png`;
  if (id === "touring") return `/assets/vehicles/dealer/${bikeFiles["sport-bike"]}.png`;
  return id === "matic" ? "/assets/vehicles/dealer/matic.png" : undefined;
}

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
          sway: 0.2,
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
          lean: 0.55,
          sway: 0.1,
          cushion: [0, 1.14, -0.77],
          door: [-1.03, 0.93, -0.77],
          doorWidth: 0.7,
          foot: [0, 0.65, -0.4],
          grips: [
            [-0.19, 1.06, -0.1],
            [0.19, 1.06, -0.1],
          ],
        },
      ],
    };
  }
  // The touring tier keeps its network identity and both ojek seats.
  if (model === "sport-bike") {
    return {
      size: [0.92, 1.4, 2.37],
      roof: 0,
      collision: { half: [0.46, 0.59, 1.185], centerY: 0.81 },
      cabin: [-0.85, 0.5],
      wheelRadius: 0.36965,
      wheels: [
        [0, 0.36965, -0.8179],
        [0, 0.3827, 0.7997],
      ],
      headlights: { x: 0, y: 1.081, z: 0.519, round: false },
      seats: [
        {
          lean: 0.46,
          sway: -0.3,
          cushion: [0, 1.05, -0.085],
          door: [1.03, 0.93, -0.085],
          doorWidth: 0.7,
          foot: [0, 0.45, -0.22],
          grips: [
            [-0.356, 1.348, 0.235],
            [0.356, 1.348, 0.235],
          ],
        },
        {
          lean: 0.1,
          sway: -0.15,
          cushion: [0, 1.067, -0.637],
          door: [-1.03, 0.93, -0.637],
          doorWidth: 0.7,
          foot: [0, 0.56, -0.44],
          grips: [
            [-0.19, 1.17, -0.14],
            [0.19, 1.17, -0.14],
          ],
        },
      ],
    };
  }
  const maxi = model === "scooter";
  const radius = maxi ? 0.31 : 0.26;
  const axle = maxi ? 0.87 : 0.744;
  const halfLength = maxi ? axle + radius : 1.06;
  const seatY = maxi ? 0.87 : 0.96;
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
      z: maxi ? 1.025 : 0.58,
      round: model === "motorcycle",
    },
    seats: [0.02, -0.64].map((z, i) => ({
      cushion: [0, seatY + (i === 1 ? 0.06 : 0), z],
      door: [i === 0 ? 1.03 : -1.03, 0.93, z],
      doorWidth: 0.7,
      foot: [0, model === "motorcycle" ? 0.45 : seatY - 0.45, z + 0.47],
      grips:
        i === 1
          ? [
              [-0.19, seatY + 0.12, -0.16],
              [0.19, seatY + 0.12, -0.16],
            ]
          : model === "motorcycle"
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
