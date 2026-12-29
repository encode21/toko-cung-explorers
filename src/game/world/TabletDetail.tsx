/** @jsxImportSource @/game/jsx */
import { Detailed } from "@react-three/drei";
import { useMemo, type ReactNode } from "react";
import { MOBILE_TABLET } from "../engine/quality";
import { PendingBody } from "../assets/StyledBatch";
import { vehicleParts, type VehicleKind } from "../assets/vehicles";

// Keep both visual levels mounted. Interactions and colliders stay outside the switch.
export function TabletDetail({
  children,
  distance,
  far,
}: {
  children: ReactNode;
  distance: number;
  far?: ReactNode;
}) {
  if (!MOBILE_TABLET) return <>{children}</>;
  return (
    <Detailed distances={[0, distance]} hysteresis={0.12}>
      <group>{children}</group>
      <group>{far}</group>
    </Detailed>
  );
}

function DistantVehicle({ model, color }: { model: VehicleKind; color: string }) {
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
  return <PendingBody items={parts} />;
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
    <TabletDetail distance={28} far={<DistantVehicle model={model} color={color} />}>
      {children}
    </TabletDetail>
  );
}
