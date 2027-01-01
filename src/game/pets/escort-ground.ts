import type { RapierContext } from "@react-three/rapier";
import type { EscortGround } from "./escort";

// Same collision mask as the player's feet. Ignore the owner, other players,
// trigger volumes and pet effects when choosing a lane.
export function escortGround({ world, rapier }: RapierContext): EscortGround {
  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
  const flags = rapier.QueryFilterFlags.ONLY_FIXED | rapier.QueryFilterFlags.EXCLUDE_SENSORS;
  const groups = 0x00020001;

  return (from, to, owner) => {
    const { origin, dir } = ray;
    origin.x = to[0];
    origin.y = to[1] + 0.42;
    origin.z = to[2];
    dir.x = dir.z = 0;
    dir.y = -1;
    const floor = world.castRayAndGetNormal(ray, 1.02, true, flags, groups);
    if (!floor || floor.normal.y < 0.7 || !floor.timeOfImpact) return null;
    const y = origin.y - floor.timeOfImpact;
    // The candidate must be reachable both along the pet's route and
    // across from its owner, so a parallel wall cannot separate the pair.
    origin.y = y + 0.48;
    dir.x = from[0] - origin.x;
    dir.y = from[1] - y;
    dir.z = from[2] - origin.z;
    if (world.castRay(ray, 1, true, flags, groups)) return null;
    if (owner !== from) {
      dir.x = owner[0] - origin.x;
      dir.y = owner[1] - y;
      dir.z = owner[2] - origin.z;
      if (world.castRay(ray, 1, true, flags, groups)) return null;
    }
    return y;
  };
}
