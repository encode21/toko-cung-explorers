/** @jsxImportSource @/game/jsx */
import { useOwnedInstancedMesh } from "@/game/engine/use-owned-instanced-mesh";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { createBeveledBox } from "../assets/bevel-geometry";
import * as THREE from "three";
import { batchCuller, gridCells } from "./batch-culler";
export type OutdoorPart = {
  p: [number, number, number];
  s: [number, number, number];
  color: string;
  /** Original XZ centre and size for subdivisions of one textured plane. */
  frame?: [number, number, number, number];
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
  geometry?: THREE.BufferGeometry | undefined;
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

/** City-wide batch: still one draw call, but cells outside the view are not drawn. */
export function CulledOutdoorBatch({
  items,
  cell = 64,
  ...batch
}: Parameters<typeof OutdoorBatch>[0] & { cell?: number }) {
  const group = useRef<THREE.Group>(null);
  const cull = useRef<ReturnType<typeof batchCuller>>(null);
  const cells = useMemo(() => gridCells(items, cell), [items, cell]);
  const sorted = useMemo(() => cells.flat(), [cells]);
  const framed = useMemo(() => {
    if (!sorted[0]?.frame || !batch.geometry) return;
    const geometry = batch.geometry.clone();
    const frames = new Float32Array(sorted.length * 4);
    sorted.forEach((item, i) => frames.set(item.frame!, i * 4));
    geometry.setAttribute("instanceFrame", new THREE.InstancedBufferAttribute(frames, 4));
    return geometry;
  }, [sorted, batch.geometry]);
  useEffect(() => () => framed?.dispose(), [framed]);
  // Child layout effects run first, so the batch already holds every instance here.
  useLayoutEffect(() => {
    const mesh = group.current!.children[0] as THREE.InstancedMesh;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const { center, radius } = mesh.geometry.boundingSphere!;
    cull.current = batchCuller(mesh, cells, center.length() + radius);
  }, [cells, framed]);
  useFrame(({ camera }) => cull.current?.(camera));
  return (
    <group ref={group}>
      <OutdoorBatch items={sorted} {...batch} geometry={framed ?? batch.geometry} />
    </group>
  );
}
