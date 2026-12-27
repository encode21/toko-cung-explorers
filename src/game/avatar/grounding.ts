import { gangGroundAt } from "../gang/ground.ts";
import { inBeach, beachFloorY, surfSink, waterAt } from "@/game/swimming/model";
import { VISITOR_PARKING } from "../world/jakarta.ts";
import { STORE, WAREHOUSE } from "@/game/world/layout";
import { CIVIC_TERRACES } from "@/game/world/civic-layout";
import { MOSQUE } from "@/game/world/mosque-layout";
import {
  contains,
  SIDEWALKS,
  PEDESTRIAN,
  PARKING,
  ROADS,
  DRIVEWAYS,
  GREEN,
} from "@/game/world/outdoor-layout";

/** Match visual paving or the beach seabed without moving the canonical physics/network root. */
export function avatarSurfaceY(p: { x: number; z: number }) {
  const gang = gangGroundAt(p.x, p.z);
  if (gang) return gang.y;
  if (contains(MOSQUE.bounds, p)) return MOSQUE.plinthTop;
  for (const terrace of CIVIC_TERRACES) if (contains(terrace.bounds, p)) return terrace.top;
  const water = waterAt(p.x, p.z);
  if (water) return water.floor;
  if (inBeach(p.x, p.z)) return beachFloorY(p.x, p.z);
  if (contains(STORE, p) || contains(WAREHOUSE, p)) return 0.05;
  if (SIDEWALKS.some((b) => contains(b, p))) return 0.085;
  if (PEDESTRIAN.some((b) => contains(b, p))) return 0.057;
  if (DRIVEWAYS.some((b) => contains(b, p))) return 0.0495;
  if (ROADS.some((b) => contains(b, p))) return 0.042;
  if (PARKING.some((b) => contains(b, p))) return 0.044;
  if (VISITOR_PARKING.some((lot) => contains(lot.bounds, p))) return 0.05;
  if (GREEN.some((b) => contains(b, p))) return 0.033;
  return -0.03;
}
/** Vertical offset that puts a grounded avatar's feet on the paving, or into the surf. */
export function avatarGroundOffset(p: { x: number; y: number; z: number }) {
  return Math.max(0, avatarSurfaceY(p) - p.y) - surfSink(p.x, p.y, p.z);
}
