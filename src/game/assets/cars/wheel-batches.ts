import { InstancedMesh, Matrix4, type Mesh, type Object3D } from "three";
import { isVehicleMesh } from "./rims";

/** Only share identical parts in one car. Rotors spin with wheels, calipers only steer. */
export function batchWheels(pivots: Object3D[]) {
  const groups = new Map<string, { mesh: Mesh; pivot: Object3D; offset: Matrix4 }[]>();
  for (const pivot of pivots) {
    if (!pivot.parent) continue;
    pivot.traverseVisible((mesh) => {
      if (
        !isVehicleMesh(mesh) ||
        Array.isArray(mesh.material) ||
        mesh.morphTargetInfluences ||
        mesh.name.endsWith("-rubber") ||
        mesh.name === "wheel-blur" ||
        (mesh as InstancedMesh).isInstancedMesh
      )
        return;
      const key = [
        pivot.parent!.id,
        mesh.geometry.id,
        mesh.material.uuid,
        mesh.castShadow,
        mesh.receiveShadow,
      ].join("/");
      const offset = new Matrix4();
      for (let part: Object3D = mesh; part !== pivot; part = part.parent!) {
        if (part.matrixAutoUpdate) part.updateMatrix();
        offset.premultiply(part.matrix);
      }
      if (offset.determinant() < 0) return;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push({ mesh, pivot, offset });
    });
  }

  const batches = [...groups.values()]
    .filter((parts) => parts.length > 1)
    .map((parts) => {
      const { mesh, pivot } = parts[0]!;
      const batch = new InstancedMesh(mesh.geometry, mesh.material, parts.length);
      batch.name = "gt-wheel-batch";
      batch.castShadow = mesh.castShadow;
      batch.receiveShadow = mesh.receiveShadow;
      pivot.parent!.add(batch);
      for (const part of parts) part.mesh.visible = false;
      return { batch, parts };
    });
  const matrix = new Matrix4();
  function update() {
    if (!batches.length) return;
    for (const pivot of pivots) pivot.updateMatrix();
    for (const { batch, parts } of batches) {
      for (let i = 0; i < parts.length; i++) {
        const { pivot, offset } = parts[i]!;
        batch.setMatrixAt(i, matrix.multiplyMatrices(pivot.matrix, offset));
      }
      batch.instanceMatrix.needsUpdate = true;
    }
  }
  update();
  for (const { batch } of batches) {
    batch.computeBoundingSphere();
    // Allow for suspension travel and steering without rebuilding the bounds each frame.
    batch.boundingSphere!.radius += 1;
  }
  return {
    update,
    dispose() {
      for (const { batch, parts } of batches) {
        batch.removeFromParent();
        batch.dispose();
        for (const part of parts) part.mesh.visible = true;
      }
    },
  };
}
