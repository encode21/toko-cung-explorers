/** @jsxImportSource @/game/jsx */
import { pavingMaterial } from "./PavingMaterial";
import { useEffect, useMemo } from "react";
import { ShapeGeometry, ShapePath } from "three";
import { RigidBody } from "@react-three/rapier";
import type { Point } from "./outdoor-layout";

/** Triangulate the union outline once, including block holes. No overlapping asphalt quads. */
export function RoadSurface({
  contours,
  height,
  color,
  name,
  colliders = true,
  visible = true,
  sidewalk = false,
}: {
  contours: Point[][];
  height: number;
  color: string;
  name: string;
  colliders?: boolean;
  visible?: boolean;
  sidewalk?: boolean;
}) {
  const geometry = useMemo(() => {
    const path = new ShapePath();
    for (const loop of contours) {
      if (!loop.length) continue;
      path.moveTo(loop[0]!.x, -loop[0]!.z);
      for (const p of loop.slice(1)) path.lineTo(p.x, -p.z);
      path.lineTo(loop[0]!.x, -loop[0]!.z);
    }
    return new ShapeGeometry(path.toShapes()).rotateX(-Math.PI / 2);
  }, [contours]);
  const material = useMemo(
    () => pavingMaterial(color, name === "ConnectedSidewalks"),
    [color, name],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <RigidBody
      includeInvisible
      type="fixed"
      colliders={colliders ? "trimesh" : false}
      position-y={height}
      userData={{ sidewalk }}
    >
      {/* Roads extending beyond the coast remain solid above the ocean. */}
      <mesh visible={visible} name={name} geometry={geometry} material={material} receiveShadow />
    </RigidBody>
  );
}
