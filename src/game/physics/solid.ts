import type { RapierRigidBody } from "@react-three/rapier";

/** Rapier shape queries still hit a disabled body at its last position, so its colliders also
 * become sensors: vehicle, bus and pedestrian queries exclude those. Same as setRideSolid. */
export function setSolid(rb: RapierRigidBody, solid: boolean) {
  if (rb.isEnabled() === solid) return;
  for (let i = 0; i < rb.numColliders(); i++) rb.collider(i).setSensor(!solid);
  rb.setEnabled(solid);
}
