import { SX } from "./model.ts";

// Point out to sea from the outer edge, leaving the yacht's stern clear.
export const JET_SKIS = [
  { x: SX - 47, z: -64.32, accent: "#ffb412" },
  { x: SX - 41.8, z: -64.32, accent: "#ba36ff" },
] as const;

export type SkiIndex = 0 | 1;
export type ParkedSki = { index: SkiIndex; x: number; z: number; yaw: number };

export function nearSeribuJetSki(x: number, z: number, parked?: ParkedSki | null) {
  return JET_SKIS.some((ski, index) => {
    if (parked?.index !== index) return Math.abs(x - ski.x) < 0.98 && Math.abs(z - ski.z) < 2.1;
    const dx = x - parked.x,
      dz = z - parked.z;
    const sin = Math.sin(parked.yaw),
      cos = Math.cos(parked.yaw);
    return Math.abs(dx * cos - dz * sin) < 0.98 && Math.abs(dx * sin + dz * cos) < 2.1;
  });
}
