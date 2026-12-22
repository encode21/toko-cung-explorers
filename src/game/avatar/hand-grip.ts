import { Mesh, type Object3D, type Vector3 } from "three";

/** Resolve the palm, including live animation, wardrobe scale and player heading. */
export function readParachuteGrip(
  character: Object3D,
  side: "Left" | "Right",
  space: Object3D,
  out: Vector3,
) {
  const palm = character.getObjectByName(`${side}Wrist_skin`);
  if (palm instanceof Mesh) {
    if (!palm.geometry.boundingBox) palm.geometry.computeBoundingBox();
    palm.geometry.boundingBox!.getCenter(out);
    palm.localToWorld(out);
  } else {
    // The light crowd rig keeps only the wrist bone.
    const hand =
      character.getObjectByName(`${side}Hand`) ?? character.getObjectByName(`${side}Wrist`);
    if (!hand) return false;
    // Base-avatar hand geometry is centred 4 cm below the wrist joint.
    hand.localToWorld(out.set(0, -0.04, 0.007));
  }
  space.worldToLocal(out);
  return Number.isFinite(out.x) && Number.isFinite(out.y) && Number.isFinite(out.z);
}
