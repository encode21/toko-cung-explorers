/** @jsxImportSource @/game/jsx */
import { useCallback, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import type { RiderAction } from "@/game/avatar/body-pose";
import { CrowdAvatar } from "@/game/npc/CrowdAvatar";

const PIVOT = [0, 0.95, -4.2] as const;
const TILLER = 0.86;
/** Feet on the stern boards, beside the tiller. */
const FEET = [-0.42, 0.33, -3.4] as const;
const metal = new T.MeshStandardMaterial({ color: "#23323f", roughness: 0.5, metalness: 0.4 });
const rubber = new T.MeshStandardMaterial({ color: "#141618", roughness: 0.9 });

/** Stands at the stern and steers the outboard by its tiller. `helm` is the tiller's angle. */
export function LaunchSkipper({ avatarId, helm }: { avatarId: string; helm: RefObject<number> }) {
  const tiller = useRef<T.Group>(null),
    grip = useRef<T.Mesh>(null),
    feet = useRef<T.Group>(null);
  const tools = useMemo(() => ({ grip: new T.Vector3(), side: new T.Vector3() }), []);
  useFrame(() => {
    if (tiller.current) tiller.current.rotation.y = helm.current;
  });
  const act = useCallback((): RiderAction | undefined => {
    if (!grip.current || !feet.current) return;
    const held = grip.current.getWorldPosition(tools.grip);
    const free = feet.current.localToWorld(tools.side.set(-0.27, 0.44, 0.04));
    const turn = helm.current;
    return {
      curl: 0.1,
      twist: 0.25 - turn * 0.4,
      bend: -0.04,
      nod: -0.06,
      // Watches the water ahead and into the turn.
      look: -0.25 - turn * 0.9,
      legs: [
        [0.16, 0.16, 0.12],
        [-0.1, 0.16, 0.1],
      ],
      arms: [
        [0.5, 0.2, 0.6],
        [0.1, 0.25, 0.3],
      ],
      hands: [held.toArray(), free.toArray()],
      grip: 1,
      weight: 1,
      ground: feet.current.localToWorld(tools.side.set(0, 0, 0)).y,
      contact: 1,
    };
  }, [helm, tools]);
  return (
    <>
      <group ref={tiller} position={PIVOT}>
        <mesh
          material={metal}
          position={[0, 0, TILLER / 2]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
        >
          <cylinderGeometry args={[0.025, 0.035, TILLER, 8]} />
        </mesh>
        <mesh ref={grip} material={rubber} position={[0, 0, TILLER]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.038, 0.038, 0.2, 10]} />
        </mesh>
      </group>
      <group ref={feet} position={FEET}>
        <CrowdAvatar avatarId={avatarId} speed={0} bodyAction={act} />
      </group>
    </>
  );
}
