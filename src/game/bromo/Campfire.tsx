/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useMemo, useRef } from "react";
import { AdditiveBlending, Box3, type Group, LatheGeometry, Vector2, Vector3 } from "three";
import { MountainRestFire } from "../mountain/MountainCamps";
import type { MountainPoint } from "../mountain/model";
import { reducedMotion } from "../vehicles/visual";
import { puff } from "./puff";

const flame = new LatheGeometry(
  [
    new Vector2(0, 0),
    new Vector2(0.13, 0.07),
    new Vector2(0.15, 0.2),
    new Vector2(0.09, 0.37),
    new Vector2(0, 0.67),
  ],
  7,
);

function Embers() {
  const { scene } = useGLTF("/assets/bromo/camp_fire.glb");
  const wood = useMemo(() => {
    const copy = scene.clone();
    // The imported firewood is off centre and uses the artist's original units.
    const box = new Box3().setFromObject(copy, true);
    const center = box.getCenter(new Vector3());
    const scale = 1.45 / box.getSize(new Vector3()).x;
    copy.scale.setScalar(scale);
    copy.position.set(-center.x, -box.min.y, -center.z).multiplyScalar(scale);
    return copy;
  }, [scene]);
  const flames = useRef<Group>(null);
  const still = reducedMotion();
  useFrame(({ clock }) => {
    if (still || !flames.current) return;
    const t = clock.elapsedTime;
    flames.current.children.forEach((tongue, i) => {
      tongue.scale.y =
        (i === 1 ? 1.3 : 0.78) + 0.17 * Math.sin(t * 7 + i * 4) + 0.08 * Math.cos(t * 12 + i);
      tongue.rotation.z = 0.18 * Math.sin(t * 3 + i);
    });
  });
  return (
    <>
      <primitive object={wood} dispose={null} />
      <group ref={flames} position-y={0.24}>
        {[-1, 0, 1].map((i) => (
          <mesh key={i} position={[i * 0.21, 0, i * 0.1]} geometry={flame} scale-y={i ? 0.8 : 1.3}>
            <meshBasicMaterial color={i ? "#ff7a22" : "#ffe687"} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <sprite position-y={0.58} scale={[2.45, 2.15, 1]}>
        <spriteMaterial
          map={puff}
          color="#ff8729"
          opacity={0.52}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </sprite>
    </>
  );
}

export function Campfire({
  position,
  portable = false,
}: {
  position: MountainPoint;
  portable?: boolean;
}) {
  return (
    <MountainRestFire position={position} portable={portable}>
      <Suspense fallback={null}>
        <Embers />
      </Suspense>
    </MountainRestFire>
  );
}
