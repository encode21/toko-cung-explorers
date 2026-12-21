import { interactionGroups, type RapierRigidBody } from "@react-three/rapier";
import { MathUtils } from "three";
import type { benchSitPose } from "../world/street-props";

const isolated = interactionGroups(1, []);
const outdoor = interactionGroups(1, [2]);

/** The controller restores walking contacts after moving the capsule to standPosition. */
export function settleSeat(
  body: RapierRigidBody,
  pose: ReturnType<typeof benchSitPose>,
  delta: number,
  isolatedRoom: boolean,
) {
  // Shop sofas and club hulls use Rapier's default groups, including group 2.
  // Leaving even that group active makes the solver push the avatar out every tick.
  body.collider(0).setCollisionGroups(isolatedRoom ? isolated : outdoor);
  const cur = body.translation();
  // At the house's world offset (x=9000), physics positions have roughly 1 mm precision.
  const settled =
    isolatedRoom &&
    Math.abs(cur.x - pose.x) + Math.abs(cur.y - pose.y) + Math.abs(cur.z - pose.z) < 0.006;
  const t = settled ? 1 : 1 - Math.exp(-16 * delta);
  body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  body.setTranslation(
    {
      x: MathUtils.lerp(cur.x, pose.x, t),
      y: MathUtils.lerp(cur.y, pose.y, t),
      z: MathUtils.lerp(cur.z, pose.z, t),
    },
    true,
  );
  return t;
}
