/** @jsxImportSource @/game/jsx */
import { useLayoutEffect } from "react";
import { Mesh } from "three";
import { useSceneryModel } from "../engine/model-memory";
import { markSurfaces, modelOf, surfaceMaterial } from "./surface";

/**
 * The Blender model of a gun map, see art/arena/fields.py. Only the chosen one loads.
 * Hidden, it loads without joining the scene: there is one copy, and a lobby that unmounts
 * would otherwise pull it out of the match that just started.
 */
export function Field({
  id,
  size,
  visible = true,
}: {
  id: string;
  size: number;
  visible?: boolean;
}) {
  const { scene } = useSceneryModel(modelOf(id, size));
  useLayoutEffect(() => {
    const material = surfaceMaterial();
    scene.updateMatrixWorld(true);
    const meshes: [Mesh, Mesh["material"]][] = [];
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      meshes.push([o, o.material]);
      markSurfaces(o.geometry, o.matrixWorld, id, size);
      o.material = material;
      o.castShadow = o.receiveShadow = true;
    });
    return () => {
      for (const [mesh, original] of meshes) mesh.material = original;
      material.dispose();
    };
  }, [scene, id, size]);
  return visible ? <primitive object={scene} dispose={null} /> : null;
}
