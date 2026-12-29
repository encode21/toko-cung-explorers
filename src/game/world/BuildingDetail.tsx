/** @jsxImportSource @/game/jsx */
import { updateVisible } from "./visual-matrices";
import { useRef, useState, type ReactNode } from "react";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useRenderBudget } from "@/game/engine/AdaptiveQuality";

// Load detail on the first approach. After that, only visibility changes.
export function BuildingDetail({
  x,
  z,
  radius = 0,
  fallback,
  children,
}: {
  x: number;
  z: number;
  radius?: number;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const detail = useRef<Group>(null);
  const shell = useRef<Group>(null);
  const [loaded, setLoaded] = useState(false);
  useFrame(({ camera }) => {
    const { tier, sharp } = useRenderBudget.getState();
    const range = radius + (tier === "LOW" ? 55 : tier === "MEDIUM" ? 80 : 105) * (sharp ? 1 : 0.7);
    const dx = camera.position.x - x,
      dz = camera.position.z - z;
    const near = dx * dx + dz * dz + camera.position.y ** 2 < range * range;
    if (near && !loaded) setLoaded(true);
    if (detail.current) detail.current.visible = near;
    if (shell.current) shell.current.visible = !near || !detail.current;
  });
  return (
    <>
      {fallback && (
        <group updateMatrixWorld={updateVisible} ref={shell}>
          <OptionalAsset>{fallback}</OptionalAsset>
        </group>
      )}
      {loaded && (
        <OptionalAsset>
          <group updateMatrixWorld={updateVisible} ref={detail}>
            {children}
          </group>
        </OptionalAsset>
      )}
    </>
  );
}
