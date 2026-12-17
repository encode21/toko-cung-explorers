/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { useLayoutEffect } from "react";
import { Matrix4, type Mesh } from "three";
import { LOW_QUALITY } from "@/game/engine/quality";
import { useOwnedInstancedMesh } from "@/game/engine/use-owned-instanced-mesh";

type ModelName =
  | "zoo-portal"
  | "grove"
  | "clubhouse"
  | "court-seats"
  | "padel-tower"
  | "dugout"
  | `gbk-${"istora" | "akuatik" | "madya"}-inside`
  | "gbk-interior"
  | "service-hall";
export type Placement = readonly [x: number, z: number, yaw?: number];
const origin: Placement[] = [[0, 0]];

// Each Blender export has a single vertex-coloured mesh. Preserve Meshopt's
// unquantizing transform even when repeating a model across all nine courts.
export function Landmarks({
  name,
  placements = origin,
}: {
  name: ModelName;
  placements?: readonly Placement[];
}) {
  const model = LOW_QUALITY ? name + "-lite" : name;
  const { scene } = useGLTF("/assets/world/" + model + ".glb");
  const source = scene.children[0] as Mesh;
  const [instances, attach] = useOwnedInstancedMesh();
  useLayoutEffect(() => {
    const batch = instances.current!;
    const transform = new Matrix4();
    source.updateMatrix();
    placements.forEach(([x, z, yaw = 0], i) => {
      batch.setMatrixAt(
        i,
        transform.makeRotationY(yaw).setPosition(x, 0, z).multiply(source.matrix),
      );
    });
    batch.instanceMatrix.needsUpdate = true;
    batch.computeBoundingSphere();
  }, [instances, placements, source]);
  return (
    <instancedMesh
      ref={attach}
      args={[source.geometry, source.material, placements.length]}
      dispose={null}
      receiveShadow
      castShadow={!LOW_QUALITY && name !== "gbk-interior"}
    />
  );
}
