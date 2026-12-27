/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { type Mesh } from "three";
import { windTime } from "../time/atmosphere";
import { reducedMotion } from "../vehicles/visual";

export function AircraftBeacon() {
  const bulb = useRef<Mesh>(null);
  useFrame(() => {
    if (!bulb.current) return;
    const pulse = reducedMotion()
      ? 0
      : Math.max(0, 1 - Math.abs((windTime.value % 1.45) - 0.23) * 5);
    bulb.current.scale.setScalar(0.104 + 0.115 * pulse * pulse);
  });
  return (
    <mesh ref={bulb} position={[0, 5.55, 0]}>
      <sphereGeometry args={[1, 8, 5]} />
      <meshBasicMaterial color="#ff3721" toneMapped={false} />
    </mesh>
  );
}
