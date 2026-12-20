/** @jsxImportSource @/game/jsx */
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { DEFAULT_AVATAR, OUTFIT_UNIFORM } from "@/identity/avatar";
import { resolveAppearance } from "@/identity/cosmetics";
import { useProfile } from "@/identity/profile-store";
import { renderedVehicleMotion, rideTelemetry, useVehicleInput } from "../../vehicles/runtime";
import { attachSteeringWheel, COLUMNS } from "./steering-wheel";
import { rx7Gauges } from "./rx7-gauges";
import { createDriverHands } from "./driver-hands";

type Props =
  | { model: keyof typeof COLUMNS; body: Group; children?: never }
  | { model?: never; body?: never; children: ReactNode };

export function CabinSteering({ model, body, children }: Props) {
  const wheel = useRef<Group>(null);
  const column = model && COLUMNS[model];
  const config = useProfile((s) => s.appearanceDraft ?? s.profile?.avatar ?? DEFAULT_AVATAR);
  const avatar = useMemo(() => resolveAppearance(config), [config]);
  const skin = avatar.explorer?.colors.skin ?? avatar.skin;
  const sleeve =
    avatar.explorer?.colors.jacket ?? OUTFIT_UNIFORM[avatar.outfit] ?? avatar.outfitColor;
  const radius = column?.radius ?? 0.215;
  const hands = useMemo(() => createDriverHands(radius, skin, sleeve), [radius, skin, sleeve]);
  useEffect(() => () => hands.dispose(), [hands]);
  const gauges = useMemo(() => (model === "cung-rx7" ? rx7Gauges(body) : undefined), [model, body]);
  useLayoutEffect(() => () => gauges?.(0, 0), [gauges]);
  useLayoutEffect(() => {
    return body && column && wheel.current
      ? attachSteeringWheel(body, wheel.current, column)
      : undefined;
  }, [body, column]);
  useFrame(() => {
    const id = useVehicleInput.getState().cabinVehicleId;
    const input = id ? renderedVehicleMotion.get(id)?.steeringInput : 0;
    if (id) gauges?.(rideTelemetry.speed, rideTelemetry.rpm);
    if (wheel.current) wheel.current.rotation.z = hands.pose(input ?? 0);
  });
  return (
    <group position={column?.hub ?? [0, 0, 0]} rotation-x={column?.tilt ?? 0}>
      <group ref={wheel} name="cabin-wheel">
        {children}
      </group>
      <primitive object={hands.root} dispose={null} />
    </group>
  );
}
