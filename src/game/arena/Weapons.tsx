/** @jsxImportSource @/game/jsx */
import { memo, Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Group, MathUtils } from "three";
import { useSceneryModel } from "../engine/model-memory";
import { LoadingAsset } from "../engine/arrival-assets";
import { reloadPose } from "./gun-motion";
import { swords } from "../../../relay/arena-world.mjs";
import type { Fighter } from "./store";

function Forged({ name }: { name: string }) {
  const { scene } = useSceneryModel("/assets/arena/" + name + ".glb");
  const model = useMemo(() => scene.clone(), [scene]);
  return <primitive object={model} />;
}
function Firearm({ kit, player }: { kit: number; player?: Fighter | undefined }) {
  const { scene } = useSceneryModel("/assets/arena/gun-" + kit + ".glb?v=2");
  const model = useMemo(() => scene.clone(), [scene]);
  const magazine = useMemo(() => model.getObjectByName("Magazine"), [model]);
  const rest = useMemo(() => magazine?.position.clone(), [magazine]);
  useFrame((_, dt) => {
    if (!magazine || !rest) return;
    const { drop } = reloadPose(kit, player?.reload ?? 0);
    magazine.position.y = MathUtils.damp(magazine.position.y, rest.y - drop * 0.24, 32, dt);
    magazine.position.z = MathUtils.damp(magazine.position.z, rest.z + drop * 0.045, 32, dt);
  });
  return <primitive object={model} dispose={null} />;
}
export const Gun = memo(function Gun(props: { kit: number; player?: Fighter | undefined }) {
  return (
    <Suspense fallback={<LoadingAsset />}>
      <Firearm {...props} />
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
      <Suspense fallback={<LoadingAsset />}>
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
