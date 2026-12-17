/** @jsxImportSource @/game/jsx */
import { Suspense, useRef, useState, type ReactNode } from "react";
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
    const tier = useRenderBudget.getState().tier;
    const range = radius + (tier === "LOW" ? 55 : tier === "MEDIUM" ? 80 : 105);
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
        <group ref={shell}>
          <Suspense fallback={null}>{fallback}</Suspense>
        </group>
      )}
      {loaded && (
        <Suspense fallback={null}>
          <group ref={detail}>{children}</group>
        </Suspense>
      )}
    </>
  );
}
