import { Matrix4, Object3D, type Group } from "three";

// Only for render groups. Hidden levels get a full update on their first visible frame.
export function updateVisible(this: Group, force?: boolean) {
  if (this.visible) Object3D.prototype.updateMatrixWorld.call(this, force);
}

// Rapier can leave a non-identity local transform under rotated stations.
const expectedWorld = new Matrix4();
export const fixedCityBounds = {
  type: "fixed",
  colliders: false,
  visible: false,
  updateMatrixWorld(this: Object3D) {
    if (
      !this.matrixAutoUpdate &&
      !this.matrixWorldNeedsUpdate &&
      this.parent &&
      expectedWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix).equals(this.matrixWorld)
    )
      return;
    Object3D.prototype.updateMatrixWorld.call(this, true);
    this.matrixAutoUpdate = false;
  },
} as const;
