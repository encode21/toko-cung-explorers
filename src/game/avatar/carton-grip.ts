import { Vector3, type Object3D } from "three";

export const CARTON_HEIGHT = 0.2;
const axis = new Vector3(1, 0, 0);

// Resolve the active rig again when a near Explorer switches to its lightweight skeleton.
export function createCartonGrip() {
  let left: Object3D | undefined, right: Object3D | undefined;
  const a = new Vector3(),
    b = new Vector3(),
    span = new Vector3();
  return (carton: Object3D) => {
    const actor = carton.parent;
    if (!actor) return false;
    let parent = left?.parent;
    while (parent && parent !== actor) parent = parent.parent;
    if (!parent) {
      left = actor.getObjectByName("LeftWrist") ?? actor.getObjectByName("LeftHand");
      right = actor.getObjectByName("RightWrist") ?? actor.getObjectByName("RightHand");
    }
    if (!left || !right) return false;
    actor.worldToLocal(left.localToWorld(a.set(0, -0.06, 0)));
    actor.worldToLocal(right.localToWorld(b.set(0, -0.06, 0)));
    // Do not show the parcel while the arms are still blending up from an idle pose.
    if (Math.min(a.z, b.z) < 0.14) return false;
    span.subVectors(b, a);
    carton.scale.x = Math.max(0.46, span.length() + 0.09);
    if (span.x < 0) span.negate();
    carton.quaternion.setFromUnitVectors(axis, span.normalize());
    carton.position.copy(a).lerp(b, 0.5);
    carton.position.y += 0.035;
    carton.position.z += 0.045;
    return true;
  };
}
