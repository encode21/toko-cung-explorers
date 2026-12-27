/** @jsxImportSource @/game/jsx */
import { DoubleSide } from "three";
import { StyledBatch, StyledGeometry } from "@/game/assets/StyledBatch";
import { aquariums } from "./aquarium-models";
import type { HomeItem } from "./design";

export function Aquarium({ item }: { item: HomeItem }) {
  const { solid, water, lights, frozen } = aquariums[item.id]!;
  return (
    <group name="HomeAquarium">
      <StyledBatch items={solid} />
      {!!lights.length && (
        <mesh>
          <StyledGeometry items={lights} />
          <meshBasicMaterial vertexColors toneMapped={false} />
        </mesh>
      )}
      <mesh>
        <StyledGeometry items={water} />
        <meshStandardMaterial
          vertexColors
          side={DoubleSide}
          roughness={0.19}
          transparent
          opacity={frozen ? 0.32 : 0.185}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
