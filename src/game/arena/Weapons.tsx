/** @jsxImportSource @/game/jsx */
import { memo, Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Group } from "three";
import { useSceneryModel } from "../engine/model-memory";
import { swords } from "../../../relay/arena-world.mjs";

function Forged({ name }: { name: string }) {
  const { scene } = useSceneryModel("/assets/arena/" + name + ".glb");
  const model = useMemo(() => scene.clone(), [scene]);
  return <primitive object={model} />;
}
export const Gun = memo(function Gun({ kit }: { kit: number }) {
  return (
    <Suspense fallback={null}>
      <Forged name={"gun-" + kit} />
    </Suspense>
  );
});
export const Sword = memo(function Sword({ kit }: { kit: number }) {
  const c = swords[kit]!.color;
  const glow = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    glow.current!.rotation.y = t * 2;
    glow.current!.scale.x = glow.current!.scale.z = 1 + 0.16 * Math.sin(t * 6);
  });
  return (
    <>
      <Suspense fallback={null}>
        <Forged name={"blade-" + kit} />
      </Suspense>
      <group ref={glow}>
        {[0.083, 0.113, 0.157].map((r, i) => (
          <mesh key={r} position-y={0.91} scale={[r, 0.77, r]}>
            <octahedronGeometry />
            <meshBasicMaterial
              color={c}
              transparent
              opacity={0.43 - i * 0.16}
              blending={AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <mesh
            key={i}
            position={[0.125 * Math.sin(i * 4), 0.32 + i * 0.129, 0.125 * Math.cos(i * 4)]}
            scale={[0.015, 0.044, 0.015]}
          >
            <octahedronGeometry />
            <meshBasicMaterial color={c} />
          </mesh>
        ))}
      </group>
    </>
  );
});
