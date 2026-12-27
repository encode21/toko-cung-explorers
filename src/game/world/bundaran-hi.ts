import { SUDIRMAN_X } from "./semanggi.ts";

// Junction shared by Thamrin, Sudirman, Imam Bonjol and Kebon Kacang.
export const HI = {
  x: SUDIRMAN_X,
  z: -1000,
  pool: 8.9,
  surface: 0.43,
  island: 11.5,
  outer: 22.5,
} as const;
export const hiDistance = (x: number, z: number) => Math.hypot(x - HI.x, z - HI.z);
export function onHiRoad(p: { x: number; z: number }) {
  const r = hiDistance(p.x, p.z);
  return r >= HI.island && r <= HI.outer;
}
