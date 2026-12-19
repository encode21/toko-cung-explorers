import { BRT_PLATFORM, BRT_STOPS, BRT_BRIDGE, stationPoint } from "./transjakarta.ts";
import { HALTE, JPO, MARKET_HALTE } from "./halte-jpo.ts";
import { lrtCeiling } from "./lrt-layout.ts";

type Point = { x: number; y: number; z: number };
/** Roof height for the close trailing camera; checking height keeps traffic under the JPO outdoors. */
export function halteCameraCeiling(
  p: Point,
  gangOrigin?: readonly number[],
  margin = 0,
): number | null {
  const foot = p.y - 0.83;
  if (gangOrigin) {
    return Math.abs(p.x - (gangOrigin[0]! - 5.5)) < 1.9 &&
      Math.abs(p.z - (gangOrigin[2]! - 7)) < 2.8 &&
      foot > -0.4 &&
      foot < 1.1
      ? 2.6
      : null;
  }
  const station = foot > 1 ? lrtCeiling(p.x, p.z, foot, margin) : null;
  if (station !== null) return station;
  const { height, z, halfDepth, stairStart } = BRT_BRIDGE;
  if (foot > -0.4 && foot < height + 1.1) {
    for (const stop of BRT_STOPS) {
      if (Math.abs(p.x - stop.board[0]) > 22 || Math.abs(p.z - stop.board[2]) > 22) continue;
      const { along, side, stairs } = stationPoint(stop, p.x, p.z);
      if (
        side < BRT_PLATFORM.width / 2 + margin &&
        along > -BRT_PLATFORM.length / 2 - margin &&
        along < BRT_PLATFORM.length / 2 + margin &&
        foot < BRT_PLATFORM.height + 1.1
      )
        return BRT_PLATFORM.roof;
      if (
        Math.abs(along - z) < halfDepth + margin &&
        side < stairs + 1.03 + margin &&
        Math.abs(foot - height) < 0.8
      )
        return height + 2.6;
      const center = side < 1.2 + margin;
      const start = center ? BRT_PLATFORM.length / 2 : stairStart;
      if (!center && Math.abs(side - stairs) > 1 + margin) continue;
      if (along < start - margin || along > z - halfDepth + margin) continue;
      const bottom = center ? BRT_PLATFORM.height : BRT_BRIDGE.floor;
      const floor = bottom + ((height - bottom) * (along - start)) / (z - halfDepth - start);
      if (Math.abs(foot - floor) < 0.85 + margin) return floor + 2.6;
    }
  }
  // Start the close view before the first step. Stairs are open air: a moving floor-relative
  // ceiling would yank the camera down at entry, especially beside the low halte roof.
  for (const [side, z] of [
    [1, JPO.southZ],
    [-1, JPO.northZ],
  ] as const) {
    const along = side * (p.x - JPO.x) - JPO.width / 2;
    const floor = Math.max(0, JPO.height * (1 - along / JPO.run));
    if (
      along >= -0.4 - margin &&
      along <= JPO.run + 2.5 + margin &&
      Math.abs(p.z - z) < JPO.width / 2 + 0.4 + margin &&
      Math.abs(foot - floor) < 0.7 + margin
    )
      return JPO.height + 2.55;
  }
  if (foot > -0.4 && foot < 1.1) {
    if (
      Math.abs(p.x - HALTE.x) < HALTE.width / 2 + 0.6 + margin &&
      Math.abs(p.z - HALTE.z) < HALTE.depth / 2 + 1.2 + margin
    )
      return 3.05;
    if (Math.abs(p.x - MARKET_HALTE.x) < 2.8 && Math.abs(p.z - MARKET_HALTE.z) < 1.9) return 2.6;
    if (Math.abs(p.x + 36.5) < 1.9 && Math.abs(p.z + 47) < 2.8) return 2.6;
  }
  if (
    Math.abs(p.x - JPO.x) < JPO.width / 2 + 0.5 + margin &&
    p.z > JPO.southZ - 1.2 - margin &&
    p.z < JPO.northZ + 1.2 + margin &&
    foot > JPO.height - 0.6 - margin &&
    foot < JPO.height + 1.2
  )
    return JPO.height + 2.55;
  return null;
}
