/** @jsxImportSource @/game/jsx */
import type { ReactNode } from "react";
import { DoubleSide, MeshStandardMaterial } from "three";
import { JET_SKIS, type SkiIndex } from "./jet-ski-docks";
import { jetSkiGeometry } from "./jet-ski-model";
const hullMaterial = new MeshStandardMaterial({
  vertexColors: true,
  side: DoubleSide,
  roughness: 0.39,
  metalness: 0.17,
});
const hulls: ReturnType<typeof jetSkiGeometry>[] = [];

export function JetSkiHull({ index }: { index: SkiIndex }) {
  return (
    <mesh
      geometry={(hulls[index] ??= jetSkiGeometry(JET_SKIS[index].accent))}
      castShadow
      receiveShadow
      material={hullMaterial}
      dispose={null}
    />
  );
}

export function JetSkiMount({ index, children }: { index: SkiIndex; children: ReactNode }) {
  return (
    <>
      <JetSkiHull index={index} />
      <group position={[0, 0.65, -0.22]}>{children}</group>
    </>
  );
}
