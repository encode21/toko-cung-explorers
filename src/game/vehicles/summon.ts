import type { RapierContext } from "@react-three/rapier";
import { boundaryDepth } from "./boundary.ts";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "./definitions.ts";
import type { Vec3 } from "../world/layout";

// Only the mounted driving scene knows which nearby spaces are clear.
export const summonSpace: { findYaw?: (model: VehicleKind) => number | null } = {};

/** Try both sides, then perpendicular and diagonal spaces. WorldVehicles uses
 * the same driver-door offset and only receives the chosen heading. */
export function findSummonYaw(
  { world, rapier }: Pick<RapierContext, "world" | "rapier">,
  model: VehicleKind,
  [px, , pz]: Vec3,
  heading: number,
  replacedRide: string | undefined,
  inGang: (x: number, z: number) => boolean,
  /** Height of open mountain ground. Its own collider does not block the space. */
  ground?: (x: number, z: number) => number,
) {
  const { seats, collision } = VEHICLE_DEFINITIONS[model];
  const [dx, , dz] = seats[0]!.door;
  const [w, h, l] = collision.half;
  const shape = new rapier.Cuboid(w + 0.08, h, l + 0.08);
  for (const turn of [0, 4, 2, -2, 1, -1, 3, -3]) {
    const angle = heading + (turn * Math.PI) / 4;
    const cos = Math.cos(angle),
      sin = Math.sin(angle);
    const yaw = Math.atan2(sin, cos);
    const x = px - dx * cos - dz * sin;
    const z = pz + dx * sin - dz * cos;
    if (boundaryDepth({ x, y: 0, z, yaw, speed: 0 }, collision.half, inGang) > 0) continue;
    const blocked = world.intersectionWithShape(
      { x, y: (ground?.(x, z) ?? 0) + collision.centerY, z },
      { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) },
      shape,
      rapier.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined,
      undefined,
      undefined,
      (collider) => {
        // The server removes the owner's old personal vehicle on a successful call.
        const data = collider.parent()?.userData as
          { rideId?: string; garageDisplay?: boolean; rampDeck?: boolean } | undefined;
        // The walk-in collection withdraws when the summoned ride takes the bay.
        if (data?.garageDisplay || (ground && data?.rampDeck)) return false;
        return !replacedRide || data?.rideId !== replacedRide;
      },
    );
    if (!blocked) return yaw;
  }
  return null;
}
