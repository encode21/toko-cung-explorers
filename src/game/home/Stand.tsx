/** @jsxImportSource @/game/jsx */
import { StyledBatch, StyledGeometry } from "@/game/assets/StyledBatch";
import { DisplayBeams, LampGlow } from "./LampGlow";
import { standModels } from "./stand-models";

export function Stand({ itemId, powered }: { itemId: string; powered: boolean }) {
  const { windows, solid, light } = standModels[itemId]!;
  const active = powered && light;
  return (
    <group name="HomeVehicleStand">
      <StyledBatch items={active ? active.body : solid} />
      {active && <LampGlow fixture={active} />}
      {active && !windows.length && <DisplayBeams light={active} />}
      {!!windows.length && (
        <mesh>
          <StyledGeometry items={windows} />
          <meshStandardMaterial
            vertexColors
            roughness={0.18}
            transparent
            opacity={itemId === "etalasemobil04" ? 0.21 : 0.11}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}
