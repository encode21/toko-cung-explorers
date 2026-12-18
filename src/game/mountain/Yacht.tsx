/** @jsxImportSource @/game/jsx */
import { useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { Group } from "three";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { BEACH, MOUNTAIN_WATER } from "../swimming/model";
import type { YachtPort } from "./model";
import { MX, MZ, PIER_X, SEA_Y } from "../mandalika/model";

function Hull() {
  const { scene } = useGLTF("/assets/world/yacht.glb");
  const hull = useMemo(() => scene.clone(), [scene]);
  const boat = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!boat.current) return;
    const t = clock.elapsedTime;
    boat.current.position.y = Math.sin(t * 1.3) * 0.055;
    boat.current.rotation.z = Math.sin(t * 0.9) * 0.018;
  });
  return (
    <group ref={boat}>
      <primitive object={hull} scale={0.46} position={[0, 5.25, 0.57]} dispose={null} />
    </group>
  );
}

export function Yacht({ location }: { location: YachtPort }) {
  const city = location === "city";
  return (
    <group
      name={"Yacht-" + location}
      position={
        city
          ? [-571, BEACH.surface, -46]
          : location === "mandalika"
            ? [MX + PIER_X - 6, SEA_Y, MZ + 197]
            : [973, MOUNTAIN_WATER.surface, 374]
      }
    >
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[1.76, 1.1, 8.2]} position={[0, 0.48, 0]} />
      </RigidBody>
      <OptionalAsset>
        <Hull />
      </OptionalAsset>
    </group>
  );
}
