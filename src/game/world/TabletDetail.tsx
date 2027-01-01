/** @jsxImportSource @/game/jsx */
import { updateVisible } from "./visual-matrices";
import { Detailed } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Vector3, type Group, type Material } from "three";
import { LOW_QUALITY, MOBILE_TABLET } from "../engine/quality";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import { dissolvingPaint, StyledGeometry } from "../assets/StyledBatch";
import { vehicleParts, type VehicleKind } from "../assets/vehicles";

const position = new Vector3();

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

/** Seconds for a simple body to dissolve into the detailed one, or back. */
export const DISSOLVE = 0.4;

/** A traffic car whose simple far body dissolves over the detailed one at the switch distance. */
export function DissolvingVehicle({
  children,
  distance,
  model,
  color,
}: {
  children: ReactNode;
  distance: number;
  model: VehicleKind;
  color: string;
}) {
  const near = useRef<Group>(null),
    far = useRef<Group>(null);
  const material = useMemo(() => {
    const paint = dissolvingPaint();
    paint.vertexColors = true;
    paint.roughness = 0.7;
    paint.metalness = 0;
    return paint;
  }, []);
  useEffect(() => () => material.dispose(), [material]);
  const state = useRef({ away: false, shown: -1 });
  useFrame(({ camera }, dt) => {
    if (!near.current || !far.current) return;
    const s = state.current;
    const limit = distance * (s.away ? 0.88 : 1);
    s.away =
      far.current.getWorldPosition(position).distanceTo(camera.position) / camera.zoom > limit;
    const goal = s.away ? 1 : 0;
    // The first frame starts at the right level. Only later changes dissolve.
    s.shown =
      s.shown < 0
        ? goal
        : s.shown + Math.sign(goal - s.shown) * Math.min(Math.abs(goal - s.shown), dt / DISSOLVE);
    material.opacity = s.shown;
    near.current.visible = s.shown < 1;
    far.current.visible = s.shown > 0;
  });
  return (
    <>
      <group ref={near} updateMatrixWorld={updateVisible}>
        {children}
      </group>
      <group ref={far} updateMatrixWorld={updateVisible} visible={false}>
        <DistantVehicle model={model} color={color} material={material} />
      </group>
    </>
  );
}

export function DistantVehicle({
  model,
  color,
  material,
}: {
  model: VehicleKind;
  color: string;
  material?: Material;
}) {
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
      {material ? (
        <primitive object={material} attach="material" />
      ) : (
        <meshStandardMaterial vertexColors roughness={0.7} />
      )}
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
