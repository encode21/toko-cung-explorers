import { Object3D, type Group } from "three";

// Only for render groups. Hidden levels get a full update on their first visible frame.
export function updateVisible(this: Group, force?: boolean) {
  if (this.visible) Object3D.prototype.updateMatrixWorld.call(this, force);
}

// These bodies contain only fixed colliders at the local origin. Rapier owns the
// physics. Revisit the Three hierarchy only when its parent moves or it remounts.
export const fixedCityBounds = {
  type: "fixed",
  colliders: false,
  visible: false,
  updateMatrixWorld(this: Object3D) {
    if (
      !this.matrixAutoUpdate &&
      !this.matrixWorldNeedsUpdate &&
      this.parent?.matrixWorld.equals(this.matrixWorld)
    )
      return;
    Object3D.prototype.updateMatrixWorld.call(this, true);
    this.matrixAutoUpdate = false;
  },
} as const;
