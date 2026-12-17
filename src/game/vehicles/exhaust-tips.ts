import type { VehicleKind } from "./definitions";

export type ExhaustTip = {
  x: number;
  y: number;
  z: number;
  radius: number;
  /** Radians above the rearward axis (local -Z). */
  up?: number;
};

// Outlet centers and opening radii in meters, relative to the moving body shell.
export const EXHAUST_TIPS: Readonly<Partial<Record<VehicleKind, readonly ExhaustTip[]>>> = {
  sedan: [
    { x: -0.14, y: 0.329, z: -2.69, radius: 0.046 },
    { x: -0.001, y: 0.329, z: -2.691, radius: 0.058 },
    { x: 0.138, y: 0.329, z: -2.69, radius: 0.046 },
  ],
  // Both R34 outlets are on the same side.
  sport: [
    { x: 0.404, y: 0.445, z: -2.531, radius: 0.044 },
    { x: 0.527, y: 0.445, z: -2.531, radius: 0.044 },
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
  convertible: [
    { x: -0.69, y: 0.372, z: -2.269, radius: 0.027 },
    { x: 0.69, y: 0.372, z: -2.269, radius: 0.027 },
  ],
};
