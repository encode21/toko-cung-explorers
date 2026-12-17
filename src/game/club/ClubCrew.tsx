/** @jsxImportSource @/game/jsx */
import { Suspense, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, Billboard, Text } from "@react-three/drei";
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { connectionId } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { peekLocalSocialAnim } from "@/game/social/social-actions";
import { reducedMotion } from "@/game/vehicles/visual";
import { clubNow, useClub } from "./store";
import { COMPANION_URL, createCompanionRig, GUEST_HIP_Y, GUEST_SCALE_Y } from "./companion-rig";
import { CompanionLooksContext } from "./companion-appearance";
import {
  activeBooking,
  companionPose,
  CLUB_ROSTER,
  type Booking,
  type Performer,
} from "./performers";
import { clubSeatById } from "./venue-layout";
import { STAGE_Y } from "./interior-layout";

type DancerStyle = Extract<Performer, { service: "dance" }>;
type GuestStyle = Extract<Performer, { service: "cheers" }>;
function Dancer({ style, booking }: { style: DancerStyle; booking: Booking | undefined }) {
  const { scene, animations } = useGLTF("/assets/characters/club-dancer.glb");
  const rig = useMemo(() => {
    const model = clone(scene);
    const materials = new Map<T.MeshStandardMaterial, T.MeshStandardMaterial>();
    const skeletons = new Set<T.Skeleton>();
    model.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o instanceof T.SkinnedMesh) skeletons.add(o.skeleton);
      const original = o.material as T.MeshStandardMaterial;
      if (original.name === "Bolero") o.visible = style.id === "nara";
      if (original.name === "Chiffon") o.visible = style.id === "kira";
      if (!materials.has(original)) {
        const m = original.clone();
        if (m.name === "Bolero") m.color.set("#fff1d0");
        if (m.name === "Chiffon") m.color.set("#347dba");
        if (m.name === "Dress") m.color.set(style.color);
        if (m.name === "Tights") m.color.set(style.tights);
        if (m.name === "Trim") m.color.set(style.trim);
        if (m.name === "Hair")
          m.color.set(
            style.id === "luna" ? "#ffccf2" : style.id === "nara" ? "#b4cbff" : "#ffecd7",
          );
        m.envMapIntensity = 0.32;
        materials.set(original, m);
      }
      o.material = materials.get(original)!;
    });
    const mixer = new T.AnimationMixer(model);
    const dance = mixer.clipAction(animations.find((c) => c.name === "Dance_" + style.dance)!);
    // Return to a relaxed standing pose between paid sets.
    const body = model.getObjectByName("Body")!;
    const head = model.getObjectByName("Head")!;
    return { model, mixer, dance, body, head, materials, skeletons };
  }, [scene, animations, style]);
  useEffect(
    () => () => {
      rig.mixer.stopAllAction();
      rig.mixer.uncacheRoot(rig.model);
      rig.materials.forEach((mat) => mat.dispose());
      rig.skeletons.forEach((s) => s.dispose());
    },
    [rig],
  );
  const still = useMemo(reducedMotion, []);
  const slot = style.id === "luna" ? -1 : style.id === "nara" ? 1 : 0;
  useFrame(() => {
    if (booking) {
      if (!rig.dance.isRunning()) rig.dance.reset().play();
      const seconds = (clubNow() - booking.startedAt) / 1000;
      rig.mixer.setTime(still ? 0.45 : Math.max(0, seconds) % rig.dance.getClip().duration);
    } else {
      if (rig.dance.isRunning()) rig.dance.stop();
      const t = still ? 0 : clubNow() * 0.001 + slot * 2;
      rig.body.rotation.set(0.015, 0.07 * Math.sin(t * 1.3), 0.025 * Math.sin(t * 2));
      rig.head.rotation.y = 0.14 * Math.sin(t);
    }
  });
  return (
    <group
      position={
        booking
          ? [slot * 1.74, STAGE_Y, -4.48]
          : slot
            ? [slot * 5.25, 0, -6.18]
            : [0, STAGE_Y, -7.97]
      }
      rotation-y={-slot * (booking ? 0.18 : 0.58)}
    >
      <primitive object={rig.model} dispose={null} />
      {booking && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.017}>
          <ringGeometry args={[0.62, 0.66, 32]} />
          <meshBasicMaterial color={style.color} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

function NameTag({ style, height }: { style: Performer; height: number }) {
  return (
    <Billboard position-y={height}>
      <Text color="#fff5e8" fontSize={0.145} outlineWidth={0.017} outlineColor="#201332">
        {style.name}
      </Text>
    </Billboard>
  );
}
function Companion({
  style,
  seatId,
  booking,
}: {
  style: GuestStyle;
  seatId: string;
  booking: Booking | undefined;
}) {
  const { scene } = useGLTF(COMPANION_URL);
  const appearance = useContext(CompanionLooksContext)[style.id];
  const footwear = useClub((s) =>
    style.id === "mika" ? (appearance?.footwear ?? s.mikaFootwear) : "none",
  );
  const pose = useMemo(() => companionPose(clubSeatById(seatId)!), [seatId]);
  const rig = useMemo(
    () => createCompanionRig(scene, style, pose.seatHeight, footwear),
    [scene, style, pose.seatHeight, footwear],
  );
  useLayoutEffect(() => rig.applyAppearance(appearance), [rig, appearance]);
  useEffect(() => () => rig.dispose(), [rig]);
  const still = useMemo(reducedMotion, []);
  const motion = useMemo(() => ({ raise: 0 }), []);
  useFrame((_, dt) => {
    const t = clubNow() / 1000;
    const mine = useClub.getState().data?.members[connectionId]?.booking;
    const sipping =
      mine &&
      booking === mine &&
      useGame.getState().sittingBenchId === seatId &&
      peekLocalSocialAnim() === "Drink";
    const cheers = booking && (sipping || (t - booking.startedAt / 1000) % 10 < 2.15);
    motion.raise = T.MathUtils.damp(motion.raise, cheers ? 1 : 0, 6, dt);
    rig.glass.visible = !!booking;
    rig.animate(still ? 0 : t + pose.x, still ? 0 : motion.raise);
  });
  return (
    <group position={[pose.x, pose.y, pose.z]} rotation-y={pose.yaw}>
      <primitive
        object={rig.mesh}
        scale={[1.38, GUEST_SCALE_Y, 1.18]}
        position-y={-GUEST_HIP_Y * GUEST_SCALE_Y}
        dispose={null}
      />
      {booking && <NameTag style={style} height={1.24} />}
      {pose.stool > 0 && (
        <>
          <mesh position-y={-0.055}>
            <cylinderGeometry args={[0.255, 0.24, 0.11, 12]} />
            <meshStandardMaterial color={style.color} />
          </mesh>
          <mesh position-y={-pose.stool / 2}>
            <cylinderGeometry args={[0.063, 0.16, pose.stool, 10]} />
            <meshStandardMaterial color="#545174" metalness={0.5} />
          </mesh>
        </>
      )}
    </group>
  );
}

// Assign unused hosts to other sofas, never on top of a paid companion.
const booths = [
  "club-seat--1-1",
  "club-seat-1-2",
  "club-seat--1-3",
  "club-seat-1-0",
  "club-seat--1-2",
  "club-seat-1-1",
];
function Roster() {
  const data = useClub((s) => s.data);
  const [, refresh] = useState(0);
  const now = clubNow();
  const roster = CLUB_ROSTER.map((style) => ({
    style,
    booking: activeBooking(data, style.id, now),
  }));
  const nextExpiry = Math.min(...roster.map((r) => r.booking?.endsAt ?? Infinity));
  useEffect(() => {
    if (!Number.isFinite(nextExpiry)) return;
    const timer = setTimeout(() => refresh((n) => n + 1), Math.max(1, nextExpiry - clubNow() + 1));
    return () => clearTimeout(timer);
  }, [nextExpiry]);
  useEffect(() => {
    useClub.setState({ performersReady: true });
    return () => useClub.setState({ performersReady: false });
  }, []);
  const idle = booths.filter((id) => !roster.some((r) => r.booking?.seatId === id));
  return (
    <>
      {roster.map(({ style, booking }) =>
        style.service === "dance" ? (
          <Dancer key={style.id} style={style} booking={booking} />
        ) : (
          <Companion
            key={style.id}
            style={style}
            booking={booking}
            seatId={booking?.seatId ?? idle.shift()!}
          />
        ),
      )}
    </>
  );
}

export function ClubCrew() {
  return (
    <Suspense fallback={null}>
      <Roster />
    </Suspense>
  );
}
