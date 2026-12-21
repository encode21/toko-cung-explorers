import type { VehicleKind } from "./definitions";
import { GSX_ROBOCAR, installedKit, isRx7Fortune, R34_BUMPER_BIT } from "./tuning";

export type ExhaustTip = {
  x: number;
  y: number;
  z: number;
  radius: number;
  /** Radians above the rearward axis (local -Z). */
  up?: number;
  /** Radians from local -Z toward +X for side exits. */
  yaw?: number;
};

// The procedural rear valance has two slotted outlets 6.9 cm behind the body.
function slotted(halfLength: number) {
  return [-0.69, 0.69].map((x) => ({ x, y: 0.372, z: -halfLength - 0.069, radius: 0.027 }));
}

// Outlet centers and opening radii in meters, relative to the moving body shell.
export const EXHAUST_TIPS: Readonly<Partial<Record<VehicleKind, readonly ExhaustTip[]>>> = {
  "sport-bike": [{ x: -0.129, y: 0.938, z: -0.858, radius: 0.02, up: 0.45 }],
  // Low underbelly outlets on either side of the Panigale rear tyre.
  "cung-eclipse": [-0.207, 0.207].map((x) => ({
    x,
    y: 0.282,
    z: -0.49,
    radius: 0.033,
    yaw: Math.sign(x) * 0.11,
  })),
  sedan: [
    { x: -0.14, y: 0.329, z: -2.69, radius: 0.046 },
    { x: -0.001, y: 0.329, z: -2.691, radius: 0.058 },
    { x: 0.138, y: 0.329, z: -2.69, radius: 0.046 },
  ],
  // The factory R34 has two outlets on the same side.
  sport: [
    { x: 0.404, y: 0.445, z: -2.531, radius: 0.044 },
    { x: 0.527, y: 0.445, z: -2.531, radius: 0.044 },
  ],
  "cung-supra": [{ x: 0.624, y: 0.371, z: -2.617, radius: 0.05 }],
  "cung-mini": [-0.064, 0.063].map((x) => ({ x, y: 0.348, z: -2.274, radius: 0.048 })),
  "cung-nsx": [
    { x: -0.7018, y: 0.2968, z: -2.652, radius: 0.046 },
    { x: 0.7018, y: 0.2968, z: -2.652, radius: 0.046 },
  ],
  "cung-eclipse-gsx": [
    { x: 0.5125, y: 0.356, z: -2.604, radius: 0.039 },
    { x: 0.5985, y: 0.356, z: -2.604, radius: 0.039 },
  ],
  "cung-rx7": [
    { x: -0.6515, y: 0.365, z: -2.471, radius: 0.035, up: 0.18 },
    { x: -0.5663, y: 0.365, z: -2.471, radius: 0.035, up: 0.18 },
  ],
  "cung-m4-csl": [
    { x: -0.433, y: 0.389, z: -2.618, radius: 0.043, up: 0.095 },
    { x: -0.304, y: 0.391, z: -2.627, radius: 0.043, up: 0.095 },
    { x: 0.302, y: 0.391, z: -2.627, radius: 0.043, up: 0.095 },
    { x: 0.431, y: 0.389, z: -2.618, radius: 0.043, up: 0.095 },
  ],
  "cung-velocity": [
    { x: -0.173, y: 0.927, z: -2.644, radius: 0.043, up: 0.434 },
    { x: -0.058, y: 0.927, z: -2.644, radius: 0.043, up: 0.434 },
    { x: 0.058, y: 0.927, z: -2.644, radius: 0.043, up: 0.434 },
    { x: 0.173, y: 0.927, z: -2.644, radius: 0.043, up: 0.434 },
  ],
  // The Innova and Alphard have one recessed, low outlet. The Mazda retains
  // its previous garage id even though the model now has two exhaust pipes.
  "family-mpv": [{ x: -0.61, y: 0.364, z: -2.605, radius: 0.033, up: -0.12 }],
  "luxury-van": [{ x: -0.792, y: 0.27, z: -2.646, radius: 0.032, up: -0.14 }],
  "baja-ev": [
    { x: -0.698, y: 0.317, z: -2.556, radius: 0.041 },
    { x: 0.698, y: 0.317, z: -2.556, radius: 0.041 },
  ],
  "cung-raptor": [
    { x: -0.751, y: 0.568, z: -2.779, radius: 0.06 },
    { x: 0.791, y: 0.568, z: -2.775, radius: 0.06 },
  ],
  // The Dawn's four tubes sit inside two chrome surrounds.
  "cung-imperial": [
    { x: -0.646, y: 0.395, z: -2.81, radius: 0.03 },
    { x: -0.53, y: 0.4, z: -2.81, radius: 0.03 },
    { x: 0.53, y: 0.4, z: -2.81, radius: 0.03 },
    { x: 0.646, y: 0.395, z: -2.81, radius: 0.03 },
  ],
  // The Engkel exhaust turns sideways ahead of the rear impact bar.
  truck: [{ x: -0.968, y: 0.314, z: -2.38, radius: 0.039, yaw: -Math.PI / 2 }],
  convertible: slotted(2.2),
  car: slotted(2.425),
  mpv: slotted(2.4),
  // Models without exposed pipe geometry vent just beneath the rear bumper.
  pickup: [{ x: -0.65, y: 0.249, z: -2.18, radius: 0.038 }],
  "double-cabin": [{ x: -0.71, y: 0.249, z: -2.78, radius: 0.04 }],
  angkot: [{ x: -0.61, y: 0.248, z: -2.354, radius: 0.039 }],
  van: [{ x: -0.69, y: 0.311, z: -2.154, radius: 0.039 }],
  jeepney: [{ x: -0.752, y: 0.322, z: -2.54, radius: 0.041 }],
  "bromo-jeep": [
    { x: 0.52, y: 0.44, z: -2.19, radius: 0.036 },
    { x: -0.52, y: 0.44, z: -2.19, radius: 0.036 },
  ],
  bajaj: [{ x: -0.439, y: 0.305, z: -1.61, radius: 0.029 }],
  viar: [{ x: -0.3, y: 0.343, z: -1.561, radius: 0.028 }],
};

// Centre of the V-Spec bore. Follow the pipe axis through its slanted rim.
const R34_VSPEC_TIPS: readonly ExhaustTip[] = [
  { x: 0.4906, y: 0.4667, z: -2.5611, radius: 0.057, up: 0.071, yaw: 0.108 },
];

const RX7_FORTUNE_TIPS: readonly ExhaustTip[] = [
  { x: -0.6346, y: 0.3831, z: -2.546, radius: 0.067 },
];

const ROBOCAR_TIPS: readonly ExhaustTip[] = [{ x: 0.5695, y: 0.319, z: -2.593, radius: 0.058 }];

export function exhaustTipsFor(kind: VehicleKind, bodyKit = 0) {
  if (installedKit(kind, bodyKit) === GSX_ROBOCAR) return ROBOCAR_TIPS;
  if (isRx7Fortune(kind, bodyKit)) return RX7_FORTUNE_TIPS;
  return kind === "sport" && (bodyKit & R34_BUMPER_BIT) !== 0 ? R34_VSPEC_TIPS : EXHAUST_TIPS[kind];
}
