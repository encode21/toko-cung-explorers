import type { VehicleKind } from "./definitions.ts";
import { GSX_ROBOCAR, installedKit, isRx7Fortune, R34_BUMPER_BIT } from "./tuning.ts";

export type PlateMount = {
  position: [number, number, number];
  rotation: [number, number, number];
  width: number;
  height: number;
};

// Centre of the printed face in metres relative to the sprung body. The rear
// faces -Z, so the local +Z side of the same artwork reads correctly at both ends.
function face(y: number, z: number, width: number, height: number, tilt = 0): PlateMount {
  return { position: [0, y, z], rotation: [tilt, z < 0 ? Math.PI : 0, 0], width, height };
}

type Mounts = readonly [front: PlateMount, rear: PlateMount];
const skylineFront = face(0.624, 2.565, 0.52, 0.18);
// Measured on the actual bumper or recessed factory plate, including the
// lightweight shells. The Engkel box and open bed share the same rear bracket.
const stock = {
  "city-car": [face(0.375, 1.875, 0.65, 0.196, -0.17), face(0.481, -1.869, 0.56, 0.185, 0.04)],
  "cung-taycan": [face(0.58, 2.733, 0.55, 0.181, -0.04), face(0.776, -2.65, 0.55, 0.188, 0.28)],
  "baja-ev": [face(0.372, 2.67, 0.564, 0.19, 0.09), face(0.566, -2.667, 0.573, 0.193, 0.23)],
  "family-mpv": [face(0.65, 2.859, 0.63, 0.19), face(1.092, -2.816, 0.61, 0.19, 0.21)],
  "luxury-van": [face(0.566, 2.755, 0.468, 0.19), face(1.163, -2.705, 0.465, 0.191, 0.23)],
  sedan: [face(0.595, 2.768, 0.546, 0.183, 0.21), face(0.889, -2.637, 0.57, 0.186, 0.38)],
  sport: [skylineFront, face(0.641, -2.493, 0.438, 0.17, -0.02)],
  "cung-supra": [face(0.578, 2.67, 0.546, 0.18, -0.14), face(0.715, -2.606, 0.523, 0.19, 0.02)],
  "cung-nsx": [face(0.436, 2.725, 0.518, 0.176), face(0.507, -2.705, 0.45, 0.194, 0.11)],
  "cung-eclipse-gsx": [
    face(0.535, 2.626, 0.534, 0.182, -0.03),
    face(0.707, -2.587, 0.518, 0.198, 0.16),
  ],
  "cung-rx7": [face(0.548, 2.613, 0.472, 0.211), face(0.517, -2.561, 0.404, 0.188, 0.13)],
  "cung-mini": [face(0.585, 2.33, 0.638, 0.186), face(0.918, -2.181, 0.638, 0.192, 0.17)],
  "cung-imperial": [face(0.566, 2.966, 0.582, 0.184), face(0.958, -2.83, 0.598, 0.192, 0.31)],
  "cung-m4-csl": [face(0.54, 2.672, 0.58, 0.19, 0.11), face(0.909, -2.531, 0.555, 0.18, 0.28)],
  "cung-velocity": [face(0.487, 2.722, 0.52, 0.174, 0.26), face(0.608, -2.729, 0.55, 0.185, 0.28)],
  "cung-raptor": [face(0.684, 3.18, 0.572, 0.194, 0.05), face(0.584, -3.071, 0.498, 0.17)],
  pickup: [face(0.56, 2.206, 0.51, 0.17), face(0.56, -2.206, 0.51, 0.17)],
  truck: [face(0.502, 3.018, 0.503, 0.166), face(0.674, -2.915, 0.503, 0.166)],
} satisfies Partial<Record<VehicleKind, Mounts>>;
const vspec: Mounts = [skylineFront, face(0.625, -2.524, 0.392, 0.172, 0.19)];
const fortune: Mounts = [
  face(0.522, 2.641, 0.51, 0.18, -0.04),
  face(0.798, -2.562, 0.457, 0.154, 0.05),
];
const robocar: Mounts = [face(0.523, 2.632, 0.524, 0.18), face(0.641, -2.594, 0.512, 0.185, -0.15)];

export function plateMounts(model: string, bodyKit = 0): readonly PlateMount[] {
  if (model === "sport" && (bodyKit & R34_BUMPER_BIT) !== 0) return vspec;
  if (isRx7Fortune(model, bodyKit)) return fortune;
  if (installedKit(model, bodyKit) === GSX_ROBOCAR) return robocar;
  return Object.hasOwn(stock, model) ? stock[model as keyof typeof stock] : [];
}
