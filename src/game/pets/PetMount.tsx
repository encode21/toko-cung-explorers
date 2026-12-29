/** @jsxImportSource @/game/jsx */
import { useMemo, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { celestialMounts } from "./celestial-scene";
import { useFrame, useThree } from "@react-three/fiber";
import { Group, MathUtils, Vector3 } from "three";
import { PLAYER_VISUAL_DROP } from "../world/street-props";
import { decodePet, type PetLook } from "./model";
import { worldPetRig, positionRider } from "./companion";
import { createPetFlightAudio } from "../audio/pet-flight";
import { usePetRide, hasWings, petFlight, CLIMB_SPEED, DIVE_SPEED, usesJumpPose } from "./ride";

export function PetMount({
  look,
  speed,
  owner,
  airborne,
  labels,
  children,
}: {
  look: PetLook;
  speed: RefObject<number>;
  owner?: RefObject<Group | null>;
  airborne?: RefObject<boolean | undefined>;
  labels: RefObject<Group | null>;
  children: ReactNode;
}) {
  const { kind, accessory, coat } = decodePet(look);
  const rig = useMemo(() => worldPetRig(kind, 3, accessory, true, coat), [kind, accessory, coat]);
  const at = useMemo(() => new Vector3(), []);
  const scene = useThree((s) => s.scene);
  const fx = useMemo(
    () =>
      kind === "celestial"
        ? { rig, local: !owner, speed: 0, flying: false, owner: owner?.current ?? null }
        : null,
    [rig, kind, owner],
  );
  useEffect(() => {
    if (!fx) return;
    let all = celestialMounts.get(scene);
    if (!all) celestialMounts.set(scene, (all = new Set()));
    all.add(fx);
    return () => {
      all.delete(fx);
      if (!all.size) celestialMounts.delete(scene);
    };
  }, [scene, fx]);
  const jumpPose = usesJumpPose(look);
  const seat = useRef<Group>(null);
  const bank = useRef<Group>(null);
  const heading = useRef<number | null>(null);
  const lastY = useRef<number | undefined>(undefined);
  const stroke = useRef({ glide: 0, climb: 0, beat: false });
  const audio = useMemo(
    () => (owner || !hasWings(kind) ? null : createPetFlightAudio()),
    [owner, kind],
  );
  useEffect(() => () => audio?.dispose(), [audio]);
  useEffect(() => () => rig.dispose(), [rig]);
  useEffect(() => {
    const label = labels.current;
    return () => {
      if (label) label.position.x = label.position.z = 0;
    };
  }, [labels]);
  useFrame(({ clock, camera }, dt) => {
    const ride = usePetRide.getState();
    const y = owner?.current?.position.y;
    const flying =
      hasWings(kind) && (owner ? (airborne?.current ?? (y ?? 0) > 1) : ride.target !== null);
    const jumping = jumpPose && (owner ? !!airborne?.current : petFlight.jumping);
    const step = Math.max(0.001, dt);
    const vy = owner ? ((y ?? 0) - (lastY.current ?? y ?? 0)) / step : petFlight.vertical;
    lastY.current = y;
    const soaring = flying && (owner || !ride.landing);
    const climb = soaring ? MathUtils.clamp(vy / (vy > 0 ? CLIMB_SPEED : DIVE_SPEED), -1, 1) : 0;
    const flight = stroke.current;
    flight.climb = MathUtils.damp(flight.climb, climb, 10, dt);
    flight.glide = soaring
      ? owner
        ? MathUtils.smoothstep(Math.hypot(speed.current, vy), 10, 13.3)
        : petFlight.wind
      : 0;
    flight.beat = false;
    const yaw = bank.current?.parent?.parent?.rotation.y ?? 0;
    const distance = "ready" in rig ? rig.root.getWorldPosition(at).distanceTo(camera.position) : 0;
    rig.animate(
      clock.elapsedTime,
      dt,
      {
        speed: speed.current,
        roll: 0,
        sit: 0,
        happy: Infinity,
        flight,
        jumping,
        heading: yaw,
        distance,
      },
      flying,
    );
    if (fx) {
      fx.flying = flying;
      fx.speed = speed.current;
      fx.owner = owner?.current ?? null;
    }
    audio?.update(kind, flight.beat, petFlight.wind, flying);
    if (!seat.current || !bank.current) return;
    const turn = Math.sin(yaw - (heading.current ?? yaw)) / step;
    heading.current = yaw;
    const rotation = bank.current.rotation;
    const lean = Math.min(1, speed.current / 5);
    // A head-mounted rider has the entire tail behind the pivot, even at takeoff.
    const pitch = soaring
      ? -Math.atan2(vy, Math.max(8, speed.current)) * (kind === "naga_merah" ? 0.45 : 1)
      : 0;
    rotation.set(
      MathUtils.damp(rotation.x, MathUtils.clamp(pitch, -0.55, 0.73), 8, dt),
      0,
      MathUtils.damp(
        rotation.z,
        flying ? MathUtils.clamp(-turn * 0.15, -0.44, 0.44) * lean : 0,
        7,
        dt,
      ),
      "ZXY",
    );
    positionRider(seat.current, rig);
    // Pivot around the animated saddle in mount space, including the height
    // of the spine. Keep the name and chat above the rider even in a dive.
    const pivot = seat.current.position;
    bank.current.position.copy(pivot).applyQuaternion(bank.current.quaternion).negate().add(pivot);
    if (labels.current) {
      const label = labels.current;
      if (kind === "gorila" && label.parent) {
        // Local labels are outside the player's facing group, remote labels
        // inside it. Project into the correct frame when the hand swings.
        seat.current.getWorldPosition(label.position);
        label.parent.worldToLocal(label.position);
        // Only the local badge already subtracts the capsule's visual offset.
        label.position.y += 0.64 - (owner ? PLAYER_VISUAL_DROP : 0);
      } else label.position.set(0, Math.max(1.15, pivot.y - 0.35), 0);
    }
  });
  return (
    <group ref={bank} name="PetMount">
      <primitive object={rig.root} />
      <group ref={seat} position={[0, 1.4, -0.14]}>
        {children}
      </group>
    </group>
  );
}
