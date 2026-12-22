/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as T from "three";
import { glow } from "./float";
import type { FishTier } from "./model";

export function FishSparkles({ tier, held = false }: { tier: FishTier; held?: boolean }) {
  const star = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    const g = star.current;
    if (!g || !g.parent?.visible) return;
    g.children.forEach((s, i) => {
      const t = clock.elapsedTime * 3.7 + i * 2.7;
      s.scale.setScalar(0.016 + 0.05 * Math.pow(0.5 + 0.5 * Math.cos(t), 3));
      s.position.y = held ? 0.25 * Math.sin(t * 0.5) : 0.06 + 0.08 * Math.sin(t);
    });
  });
  return glow[tier] ? (
    <group ref={star}>
      {Array.from({ length: 7 }, (_, i) => (
        <group
          key={i}
          position={[0.53 * Math.cos(i * 2.4), 0.06, held ? 0.19 : 0.23 * Math.sin(i * 2.4)]}
        >
          <mesh scale={[0.48, 1, 0.48]}>
            <octahedronGeometry />
            <meshBasicMaterial color={i % 2 ? "white" : glow[tier]!} toneMapped={false} />
          </mesh>
          <mesh scale={[1, 0.35, 0.42]}>
            <octahedronGeometry />
            <meshBasicMaterial color="white" toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  ) : null;
}
