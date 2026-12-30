/** @jsxImportSource @/game/jsx */
import { updateVisible } from "./visual-matrices";
import { Detailed } from "@react-three/drei";
import { useMemo, type ReactNode } from "react";
import { LOW_QUALITY, MOBILE_TABLET } from "../engine/quality";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import { StyledGeometry } from "../assets/StyledBatch";
import { vehicleParts, type VehicleKind } from "../assets/vehicles";

// Keep both visual levels mounted. Interactions and colliders stay outside the switch.
export function TabletDetail({
  children,
  distance,
  busyDistance = distance,
  phones = false,
  far,
}: {
  children: ReactNode;
  distance: number;
  busyDistance?: number;
  /** Also switch on phones, not only tablets. */
  phones?: boolean;
  far?: ReactNode;
}) {
  const range = useRenderBudget((s) => (MOBILE_TABLET && !s.sharp ? busyDistance : distance));
  if (!(phones ? LOW_QUALITY : MOBILE_TABLET) || !distance) return <>{children}</>;
  return (
    <Detailed autoUpdate={false} distances={[0, range]} hysteresis={0.12}>
      <group updateMatrixWorld={updateVisible}>{children}</group>
      <group updateMatrixWorld={updateVisible}>{far}</group>
    </Detailed>
  );
}

export function DistantVehicle({ model, color }: { model: VehicleKind; color: string }) {
  const parts = useMemo(
    () =>
      vehicleParts(model, color, false, true)
        .filter((part) => !part.detail && !part.simpleCockpit)
        .map((part) => {
          if (part.shape === "showroomTire") return { ...part, shape: "cylinder" as const };
          if (!part.shape || part.shape === "bevel") return { ...part, shape: "box" as const };
          return part;
        }),
    [model, color],
  );
  return (
    <mesh receiveShadow>
      <StyledGeometry items={parts} />
      <meshStandardMaterial vertexColors roughness={0.7} />
    </mesh>
  );
}

export function StaticVehicleDetail({
  model,
  color,
  children,
}: {
  model: VehicleKind;
  color: string;
  children: ReactNode;
}) {
  return (
    <TabletDetail phones distance={28} far={<DistantVehicle model={model} color={color} />}>
      {children}
    </TabletDetail>
  );
}
