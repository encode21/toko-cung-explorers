/** @jsxImportSource @/game/jsx */
import { useOwnedInstancedMesh } from "@/game/engine/use-owned-instanced-mesh";
import { useLayoutEffect } from "react";
import { createBeveledBox } from "../assets/bevel-geometry";
import * as THREE from "three";
export type OutdoorPart = {
  p: [number, number, number];
  s: [number, number, number];
  color: string;
  brick?: boolean;
  ry?: number;
  rx?: number;
  rz?: number;
};
const bevel = createBeveledBox(0.035);
const defaultMaterial = new THREE.MeshStandardMaterial({ roughness: 0.82 });
const cube = new THREE.BoxGeometry(1, 1, 1);
const round = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
const foliage = new THREE.IcosahedronGeometry(0.5, 1);
export function OutdoorBatch({
  items,
  shape = "box",
  geometry,
  shadows = true,
  castShadow = shadows,
  material = defaultMaterial,
}: {
  items: OutdoorPart[];
  geometry?: THREE.BufferGeometry;
  shape?: "box" | "bevel" | "round" | "foliage";
  shadows?: boolean;
  /** Cast from plain boxes too, e.g. shells whose UVs require the un-bevelled cube. */
  castShadow?: boolean;
  material?: THREE.Material;
}) {
  const [mesh, attachMesh] = useOwnedInstancedMesh();
  useLayoutEffect(() => {
    const o = new THREE.Object3D(),
      c = new THREE.Color();
    items.forEach((it, i) => {
      o.position.set(...it.p);
      o.scale.set(...it.s);
      o.rotation.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0);
      o.updateMatrix();
      mesh.current!.setMatrixAt(i, o.matrix);
      mesh.current!.setColorAt(i, c.set(it.color));
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
    if (mesh.current!.instanceColor) mesh.current!.instanceColor.needsUpdate = true;
    mesh.current!.computeBoundingSphere();
  }, [items, mesh]);
  return (
    <instancedMesh
      ref={attachMesh}
      args={[
        geometry ??
          (shape === "round"
            ? round
            : shape === "foliage"
              ? foliage
              : shape === "bevel" || shadows
                ? bevel
                : cube),
        material,
        items.length,
      ]}
      castShadow={castShadow}
      receiveShadow
      dispose={null}
    />
  );
}
