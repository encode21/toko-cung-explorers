/** @jsxImportSource @/game/jsx */
import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { getLocalParcel } from "@/net/local-pose";
import { isHandFreeJump } from "./jump-clips";
import type { AvatarAnimation } from "./avatar-source";
import { CARTON_HEIGHT, createCartonGrip } from "./carton-grip";

export function HeldCarton({
  animation,
  name = "DeliveryBox",
}: {
  animation?: RefObject<AvatarAnimation | undefined>;
  name?: string;
}) {
  const box = useRef<Group>(null);
  const grip = useMemo(createCartonGrip, []);
  useFrame(() => {
    if (box.current)
      box.current.visible =
        (animation
          ? animation.current === "CarryBox" || isHandFreeJump(animation.current)
          : getLocalParcel()) && grip(box.current);
  });
  return (
    <group name={name} ref={box} visible={false}>
      <mesh position-y={CARTON_HEIGHT / 2} castShadow>
        <boxGeometry args={[1, CARTON_HEIGHT, 0.29]} />
        <meshStandardMaterial color="#be9564" roughness={0.8} />
      </mesh>
      <mesh position-y={CARTON_HEIGHT / 2}>
        <boxGeometry args={[0.14, CARTON_HEIGHT + 0.004, 0.294]} />
        <meshStandardMaterial color="#e8d6a8" />
      </mesh>
    </group>
  );
}
