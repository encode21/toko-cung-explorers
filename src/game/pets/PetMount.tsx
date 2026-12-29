/** @jsxImportSource @/game/jsx */
import { useMemo, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, MathUtils } from "three";
import { decodePet, type PetKind, type PetLook } from "./model";
import { companionRig } from "./companion";
import { usePetRide, hasWings } from "./ride";
const mountScale: Partial<Record<PetKind, number>> = {
  gorila: 1.47,
  feniks: 1.34,
  pegasus: 1.6,
  raptor: 1.52,
  naga_merah: 1.26,
  naga_mecha: 1.68,
};

export function PetMount({
  look,
  speed,
  owner,
  children,
}: {
  look: PetLook;
  speed: RefObject<number>;
  owner?: RefObject<Group | null>;
  children: ReactNode;
}) {
  const { kind, accessory, coat } = decodePet(look);
  const rig = useMemo(() => companionRig(kind, 3, accessory, true, coat), [kind, accessory, coat]);
  const size = mountScale[kind] ?? 1.79;
  const seat = useRef<Group>(null);
  const bank = useRef<Group>(null);
  const heading = useRef<number | null>(null);
  useEffect(() => () => rig.dispose(), [rig]);
  useFrame(({ clock }, dt) => {
    const flying =
      hasWings(kind) &&
      (owner ? (owner.current?.position.y ?? 0) > 1 : usePetRide.getState().target !== null);
    rig.animate(
      clock.elapsedTime,
      dt,
      { speed: speed.current, roll: 0, sit: 0, happy: Infinity },
      flying,
    );
    if (!seat.current || !bank.current) return;
    const yaw = bank.current.parent?.parent?.rotation.y ?? 0;
    const turn = Math.sin(yaw - (heading.current ?? yaw));
    heading.current = yaw;
    bank.current.rotation.z = MathUtils.damp(
      bank.current.rotation.z,
      flying ? MathUtils.clamp(-turn * 2, -0.29, 0.29) : 0,
      7,
      dt,
    );
    // Keep the rider at avatar scale and move with the same spine as the saddle.
    seat.current.position
      .set(0, rig.saddleHeight * rig.body.scale.y, -0.072)
      .applyQuaternion(rig.body.quaternion)
      .add(rig.body.position)
      .multiplyScalar(size);
    seat.current.quaternion.copy(rig.body.quaternion);
  });
  return (
    <group ref={bank} name="PetMount">
      <primitive object={rig.root} scale={size} />
      <group ref={seat} position={[0, 1.4, -0.14]}>
        {children}
      </group>
    </group>
  );
}
