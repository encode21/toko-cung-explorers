import { DECK_Y, SERIBU_DOCK, SERIBU_SEA, SX } from "./model.ts";

// Along the seaward face of the crosswalk, opposite the three smaller boats.
export const SERIBU_YACHT = {
  boarding: [SX - 25.5, DECK_Y, -61],
  spawn: SERIBU_DOCK.spawn,
  radius: 1.55,
  position: [SX - 28, SERIBU_SEA, -65],
  yaw: Math.PI / 2,
} as const;

// The 18.56 × 3.78 m hull lies along X. Leave room for the line as well as the float.
export function nearSeribuYacht(x: number, z: number, padding = 0) {
  const [cx, , cz] = SERIBU_YACHT.position;
  return Math.abs(x - cx) < 9.9 + padding && Math.abs(z - cz) < 2.45 + padding;
}
