import { PLAYER_VISUAL_DROP, benchSitPose } from "../world/street-props.ts";
import { RESORT_BEDS } from "./beds.ts";
import { JET_SKI_PIER_Z } from "./jet-ski-ride.ts";
import { nearSeribuJetSki } from "./jet-ski-docks.ts";
import {
  DECK_Y,
  SERIBU_DECK_PANELS,
  SERIBU_DOCK,
  SERIBU_SEA,
  SUITE,
  SX,
  SZ,
  seribuFloorY,
  suitePoolWater,
} from "./model.ts";
import { SERIBU_SEATS } from "./seats.ts";
import { LOUNGERS } from "./sunbeds.ts";

type Position = [number, number, number];

/** A fresh visit restores the place, not seat ownership, sleeping, a dive or a rental. */
export function seribuResume(pos: Position | null): Position {
  if (!pos || pos.length !== 3 || !pos.every(Number.isFinite)) return [...SERIBU_DOCK.spawn];
  const [x, y, z] = pos;
  // Leave room for the capsule inside the boundary walls at ±153 m.
  if (
    Math.max(Math.abs(x - SX), Math.abs(z - SZ)) > 152.2 ||
    y < -5 ||
    y > DECK_Y + SUITE.upperY + 4
  )
    return [...SERIBU_DOCK.spawn];

  for (const seat of SERIBU_SEATS) {
    if (!seat.standPosition) continue;
    for (const rig of ["base", "explorer"] as const) {
      const p = benchSitPose(seat, rig);
      if (Math.hypot(p.x - x, p.y - y, p.z - z) < 0.09) {
        const [u, v, w] = seat.standPosition;
        return [u, v + PLAYER_VISUAL_DROP, w];
      }
    }
  }

  for (const bed of [...LOUNGERS, ...RESORT_BEDS.flatMap((b) => b.pillows)]) {
    const [cx, cy, cz] = bed.position;
    if (
      Math.hypot(cx - x, cz - z) < 0.55 &&
      Math.abs(y - cy - bed.dimensions.top - PLAYER_VISUAL_DROP) < 0.25 &&
      bed.access[0]
    ) {
      const [u, v, w] = bed.access[0];
      return [u, v + PLAYER_VISUAL_DROP, w];
    }
  }

  // Rental craft reappear in their original berths after a reconnect.
  if (nearSeribuJetSki(x, z)) return [x, DECK_Y + PLAYER_VISUAL_DROP, JET_SKI_PIER_Z];
  const deck = SERIBU_DECK_PANELS.some(
    (d) => Math.abs(x - d.x) <= d.width / 2 && Math.abs(z - d.z) <= d.depth / 2,
  );
  const pool = suitePoolWater(x, z);
  const floor = deck ? DECK_Y : (pool?.floor ?? seribuFloorY(x, z));
  return [x, Math.max(y, floor + PLAYER_VISUAL_DROP, SERIBU_SEA - 0.1), z];
}
