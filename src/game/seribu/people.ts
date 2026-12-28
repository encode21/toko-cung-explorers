import type { GangResident } from "../gang/ambient.ts";
import { NPC_SCRIPTS } from "../npc/scripts.ts";
import { BAR, DECK_Y, LOBBY, SERIBU_DOCK, SX, SZ, resortPoint } from "./model.ts";

export const GRILL = { x: -29, z: 10.6, yaw: Math.PI };
export const COUNTER_STEP = 0.39;
export type IslandPerson = GangResident & { y: number; radius: number };

function staff(
  id: string,
  [x, y, z]: readonly [number, number, number],
  yaw: number,
  radius = 2.4,
): IslandPerson {
  return {
    id,
    avatar: NPC_SCRIPTS[id]!.avatar ?? id,
    y,
    radius,
    yaw,
    from: [x, z],
    to: [x, z],
    scale: 1,
    speed: 0,
    offset: 0,
    pause: 0,
    walk: "Walk",
    activity: "Idle",
  };
}

function visitor(
  id: string,
  from: [number, number],
  to: [number, number],
  offset: number,
): IslandPerson {
  const yaw = Math.atan2(to[0] - from[0], to[1] - from[1]);
  return {
    ...staff(id, [SX + from[0], DECK_Y, SZ + from[1]], yaw),
    to: [SX + to[0], SZ + to[1]],
    speed: 1.74,
    pause: 4.5,
    offset,
    activity: "UsePhone",
  };
}

// NPC roots and their moving actions use the same world coordinates. Keep the
// captain beside the arrival lane, and the counter staff behind the furniture.
const [dockX, , dockZ] = SERIBU_DOCK.spawn;
export const ISLAND_PEOPLE = [
  staff("seribu-captain", [dockX - 1.64, DECK_Y, dockZ + 1.5], 2.32),
  staff("seribu-bar", resortPoint(BAR, -0.61, -0.65, COUNTER_STEP + 0.02), BAR.yaw, 3.75),
  staff("seribu-grill", resortPoint(GRILL, 0, -0.86), GRILL.yaw),
  staff(
    "seribu-lobby",
    resortPoint(LOBBY, -7.76, 0, COUNTER_STEP + 0.02),
    LOBBY.yaw + Math.PI / 2,
    3.1,
  ),
  visitor("seribu-sail", [-26, -37.17], [-9, -37.17], 4),
  visitor("seribu-pool", [-38, 6.6], [-16, 6.6], 8),
  visitor("seribu-stroll", [-42, 38.34], [-32, 37.1], 1),
];
