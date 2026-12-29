/** @jsxImportSource @/game/jsx */
import { useRef, useState, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { updateVisible } from "./visual-matrices";
import { CONSTRAINED } from "../engine/quality";

/**
 * Stops drawing detail that is unreadable from afar (e.g. floor labels): three.js draws everything
 * inside the frustum, however small. Measured from the camera, so bus rides and zoomed-out views
 * cull correctly. Only opt into streaming for scenery without colliders or simulation.
 */
export function RangeCull({
  x,
  z,
  range,
  stream = false,
  children,
}: {
  x: number;
  z: number;
  /** Draw radius (m) from the cluster centre. */
  range: number;
  stream?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<Group>(null);
  const camera = useThree((s) => s.camera);
  const streaming = stream && CONSTRAINED;
  const distance = () => Math.hypot(camera.position.x - x, camera.position.z - z);
  const [mounted, setMounted] = useState(() => !streaming || distance() < range + 50);
  useFrame(() => {
    const d = distance();
    if (ref.current) ref.current.visible = d < range;
    // Load before the edge of visibility and avoid churn when turning back.
    const next = !streaming || d < range + (mounted ? 100 : 50);
    if (next !== mounted) setMounted(next);
  });
  if (!mounted) return null;
  return (
    <group ref={ref} updateMatrixWorld={updateVisible}>
      {children}
    </group>
  );
}
