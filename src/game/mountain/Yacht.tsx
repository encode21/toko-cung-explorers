/** @jsxImportSource @/game/jsx */
import { useMemo, useRef } from "react";
import { useSceneryModel } from "../engine/model-memory";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { Group } from "three";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { RangeCull } from "../world/RangeCull";
import { CONSTRAINED } from "../engine/quality";
import { BEACH, MOUNTAIN_WATER } from "../swimming/model";
import { SERIBU_YACHT } from "../seribu/yacht-dock";
import type { YachtPort } from "./model";
import { MX, MZ, PIER_X, SEA_Y } from "../mandalika/model";

const positions: Record<YachtPort, [number, number, number]> = {
  city: [-571, BEACH.surface, -46],
  mandalika: [MX + PIER_X - 6, SEA_Y, MZ + 197],
  mountain: [973, MOUNTAIN_WATER.surface, 374],
  seribu: [...SERIBU_YACHT.position],
};

function Hull() {
  const { scene } = useSceneryModel("/assets/world/yacht.glb");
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
  const seribu = location === "seribu";
  return (
    <group
      name={"Yacht-" + location}
      rotation-y={seribu ? SERIBU_YACHT.yaw : 0}
      position={positions[location]}
    >
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[1.76, 1.1, 8.2]} position={[0, 0.48, 0]} />
        {seribu && <CuboidCollider args={[1.45, 1.2, 3.15]} position={[0, 2.75, -1.55]} />}
      </RigidBody>
      <RangeCull
        x={-571}
        z={-46}
        range={location === "city" && CONSTRAINED ? 300 : Infinity}
        stream
      >
        <OptionalAsset>
          <Hull />
        </OptionalAsset>
      </RangeCull>
    </group>
  );
}
