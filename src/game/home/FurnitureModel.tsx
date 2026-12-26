/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { DoubleSide } from "three";
import { bakeFurniture, FurnitureMesh, type FurnitureBuilder } from "./furniture-mesh";

// Assemble only the selected item. The opaque surfaces share one draw call.
export function FurnitureModel({ model }: { model: FurnitureBuilder }) {
  const geometry = useMemo(() => bakeFurniture(new FurnitureMesh(), model), [model]);
  return <FurnitureSurfaces {...geometry} />;
}

export function FurnitureSurfaces({ body, glass }: ReturnType<typeof bakeFurniture>) {
  useEffect(
    () => () => {
      body.dispose();
      glass?.dispose();
    },
    [body, glass],
  );
  return (
    <>
      <mesh geometry={body} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.82} side={DoubleSide} />
      </mesh>
      {glass && (
        <mesh geometry={glass}>
          <meshStandardMaterial
            vertexColors
            roughness={0.28}
            side={DoubleSide}
            transparent
            opacity={0.4}
            depthWrite={false}
          />
        </mesh>
      )}
    </>
  );
}
