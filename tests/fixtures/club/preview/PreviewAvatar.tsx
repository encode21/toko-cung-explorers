import { freeHands, seam } from "./grip";
import React, { useMemo, useEffect, useLayoutEffect } from "react";
import { useGLTF, Billboard, Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { MathUtils, Mesh, MeshBasicMaterial } from "three";
import { useCustomization } from "./customization";
import { MALE_URL, createMaleRig } from "@/game/club/male-rig";
import { useLook } from "./look";
import { BaseAvatarV2 as Chibi } from "@/game/avatar/BaseAvatarV2";
import { useGame } from "@/state/game-store";
import {
  COMPANION_URL,
  createCompanionRig,
  GUEST_SCALE_Y,
  GUEST_HIP_Y,
  setCompanionDressColor,
} from "@/game/club/companion-rig";
import { clubSeatById } from "@/game/club/venue-layout";
import { benchSitPose, PLAYER_VISUAL_DROP } from "@/game/world/street-props";
import { PERFORMERS } from "@/game/club/performers";
import { peekLocalSocialAnim } from "@/game/social/social-actions";
import { DRINK_SECONDS } from "@/game/avatar/social-clips";
import { standGuest } from "./guest-standing";

export function BaseAvatarV2(props: React.ComponentProps<typeof Chibi>) {
  const look = useLook();
  const sitting = useGame((s) => s.sitting);
  return (
    <>
      {look === "perempuan" ? (
        <FemalePlayer speed={props.speed ?? 0} />
      ) : look === "proporsi" ? (
        <MalePlayer speed={props.speed ?? 0} />
      ) : (
        <Chibi key={look} {...props} />
      )}
      {sitting && (
        <Billboard position-y={1.46}>
          <Text color="#ffe4a0" fontSize={0.133} outlineWidth={0.017} outlineColor="#261531">
            Kamu
          </Text>
        </Billboard>
      )}
    </>
  );
}
function useSip() {
  const state = React.useRef({ start: -1 });
  return (t: number) => {
    const drinking = peekLocalSocialAnim() === "Drink";
    if (!drinking) state.current.start = -1;
    else if (state.current.start < 0) state.current.start = t;
    const time = t - state.current.start;
    return drinking
      ? MathUtils.smoothstep(time, 0, 0.9) * MathUtils.smoothstep(DRINK_SECONDS - time, 0, 0.95)
      : 0;
  };
}
function useSeat() {
  const seat = useGame((s) => (s.sitting ? clubSeatById(s.sittingBenchId) : undefined));
  if (!seat) return { seat, anchor: 0 };
  const pose = benchSitPose({ ...seat, benchId: seat.id }, "explorer");
  return { seat, anchor: seat.position[1] + seat.seatHeight - pose.y + PLAYER_VISUAL_DROP };
}
function MalePlayer({ speed }: Pick<React.ComponentProps<typeof Chibi>, "speed">) {
  const { scene } = useGLTF(MALE_URL);
  const rig = useMemo(() => createMaleRig(scene), [scene]);
  const look = useCustomization((s) => s.male);
  const { seat, anchor } = useSeat();
  const sip = useSip();
  useLayoutEffect(() => rig.applyAppearance(look), [rig, look]);
  useEffect(() => () => rig.dispose(), [rig]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    rig.animate(
      t,
      typeof speed === "number" ? speed : (speed?.current ?? 0),
      seat ? anchor : null,
      seat?.seatHeight ?? 0,
      sip(t),
    );
  });
  return <primitive object={rig.model} dispose={null} />;
}
function FemalePlayer({ speed }: Pick<React.ComponentProps<typeof Chibi>, "speed">) {
  const { scene } = useGLTF(COMPANION_URL);
  const { seat, anchor } = useSeat();
  const look = useCustomization((s) => s.female);
  const height = seat?.seatHeight;
  const rig = useMemo(() => {
    const guest = createCompanionRig(
      scene,
      PERFORMERS.find((p) => p.id === "alya")!,
      height ?? 0.89,
    );
    const geo = guest.mesh.geometry;
    freeHands(geo);
    const walk = height === undefined ? standGuest(guest.mesh) : undefined;
    const lap = height !== undefined ? seam.clone() : null;
    if (lap) guest.mesh.add(lap);
    guest.mesh.skeleton.bones[2]!.scale.set(1.29, 1.45, 1.4);
    const cloth =
      lap ??
      (guest.mesh.getObjectByName("StandingSkirt") as Mesh<
        import("three").BufferGeometry,
        MeshBasicMaterial
      >);
    cloth.material = cloth.material.clone();
    return { ...guest, walk, lap, cloth };
  }, [scene, height]);
  useEffect(
    () => () => {
      rig.cloth.material.dispose();
      rig.dispose();
    },
    [rig],
  );
  useLayoutEffect(() => {
    rig.applyAppearance(look, true);
    const width = { regular: 1, slim: 0.9, heavy: 1.19, muscular: 1.06 }[look.build];
    rig.cloth.scale.set(width, 1, rig.walk ? width : 1);
    setCompanionDressColor(rig.cloth.material.color, look.top);
  }, [rig, look]);
  const sip = useSip();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = sip(t);
    rig.animate(t, 0);
    rig.walk?.(t, typeof speed === "number" ? speed : (speed?.current ?? 0));
    const bones = rig.mesh.skeleton.bones;
    const spine = bones[1]!,
      neck = bones[2]!,
      arms = bones[3]!;
    if (rig.lap) rig.lap.position.z = -0.125 * (1 - MathUtils.smoothstep(k, 0, 0.3));
    neck.rotation.x = -0.245 + 0.22 * k;
    neck.rotation.y = (seat?.style === "sofa" ? -0.16 : 0) + 0.09 * Math.sin(t * 0.8);
    spine.rotation.x += 0.09 * k;
    arms.rotation.x = MathUtils.lerp(seat ? -0.12 : -0.03, -2.04, k);
    rig.glass.visible = k > 0;
    rig.glass.scale.setScalar(0.58 * Math.min(1, k * 7));
    rig.glass.rotation.set(-arms.rotation.x - 0.17 * k, -Math.PI / 2, 0);
    rig.glass.position.set(-0.017, -0.177, height === undefined ? 0.116 : 0.138);
  });
  return (
    <group position-y={anchor} rotation-y={seat?.style === "sofa" ? 0.08 : 0}>
      <primitive
        object={rig.mesh}
        scale={[1.31, GUEST_SCALE_Y, 1.18]}
        position-y={seat ? -GUEST_HIP_Y * GUEST_SCALE_Y : 0}
        dispose={null}
      />
    </group>
  );
}
