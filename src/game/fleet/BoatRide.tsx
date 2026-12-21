/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import { MathUtils, Vector3, type Group, type Object3D } from "three";
import { useProfile } from "@/identity/profile-store";
import { DEFAULT_AVATAR } from "@/identity/avatar";
import { BaseAvatarV2 } from "../avatar/BaseAvatarV2";
import { OptionalAsset } from "../engine/OptionalAsset";
import { Model } from "../world/Model";
import { BEACH } from "../swimming/model";
import { emitSurfaceSplash } from "../swimming/splash-pool";
import { reducedMotion } from "../vehicles/visual";
import { CastNet } from "./CastNet";
import { useFleet } from "./store";
import { useSailingView } from "./use-voyage";
import { boatClass, voyage, type BoatTrip } from "./voyage";

type Point = [number, number, number];
// Deck height and clear standing space measured on the exported hulls (+Z bow, +X casting rail).
const decks: Record<number, { feet: Point; length: number; width: number }> = {
  1: { feet: [0.4, 0.16, -0.05], length: 5, width: 2.22 },
  2: { feet: [0.88, 0.3, -1.3], length: 8.05, width: 3.14 },
  3: { feet: [1.2, 0.625, 1.1], length: 10.84, width: 4.59 },
};

export function BoatRide() {
  const active = useSailingView();
  const boat = useFleet((s) => s.boat?.boat);
  const trip = boat?.trip;
  const url = trip && boatClass(trip.boat).url;
  useEffect(() => {
    if (url) useGLTF.preload(url);
  }, [url]);
  return active && trip ? <Voyage key={trip.id} trip={trip} duration={boat.routeSeconds} /> : null;
}

// Only the rider's visual rig is animated. The physics body remains safely on the pier.
function castingArms(scene: Object3D) {
  const explorer = !!scene.getObjectByName("RightElbow");
  const arms = ["Right", "Left"].map((side) => ({
    shoulder: scene.getObjectByName(side + (explorer ? "Arm" : "UpperArm")),
    elbow: scene.getObjectByName(side + (explorer ? "Elbow" : "LowerArm")),
  }));
  const wrist = scene.getObjectByName(explorer ? "RightWrist" : "RightHand");
  return { scene, arms, wrist };
}

function Voyage({ trip, duration }: { trip: BoatTrip; duration: number }) {
  const { level, url } = boatClass(trip.boat);
  const { feet, length, width } = decks[level]!;
  const avatar = useProfile((s) => s.appearanceDraft ?? s.profile?.avatar ?? DEFAULT_AVATAR);
  const character = useProfile((s) => s.profile?.equippedCharacter);
  const root = useRef<Group>(null);
  const hull = useRef<Group>(null);
  const rig = useRef<ReturnType<typeof castingArms> | null>(null);
  const gesture = useRef({ out: trip.netOut, start: -Infinity });
  const wake = useRef(0);
  const reduced = reducedMotion();
  const origin = useMemo<Point>(() => [feet[0] + 0.52, feet[1] + 1.14, feet[2]], [feet]);
  const hand = useMemo(() => new Vector3(...origin), [origin]);

  function pose(scene: Object3D) {
    if (rig.current?.scene !== scene) rig.current = castingArms(scene);
    const motion = gesture.current;
    const now = performance.now();
    if (motion.out !== trip.netOut) {
      motion.out = trip.netOut;
      motion.start = now;
    }
    const t = reduced ? Infinity : (now - motion.start) / 1000;
    const wind = motion.out && t < 0.18 ? Math.sin((t / 0.18) * Math.PI) : 0;
    const reach = motion.out
      ? MathUtils.smoothstep(t, 0.08, 0.22) * (1 - MathUtils.smoothstep(t, 0.22, 0.9))
      : 0;
    const grip = motion.out
      ? MathUtils.smoothstep(t, 0, 0.2)
      : 1 - MathUtils.smoothstep(t, 0.82, 1.2);
    rig.current.arms.forEach(({ shoulder, elbow }, i) => {
      const pull = !motion.out && t < 1.15 ? Math.sin(Math.PI * ((3 * t) / 1.15 + i)) : 0;
      const side = Math.sign(shoulder?.position.x ?? 0);
      const swing = i === 0 ? 0.65 * wind - 1.05 * reach : -0.3 * wind + 0.2 * reach;
      shoulder?.rotation.set(
        -0.12 - grip * (0.56 + pull * 0.4) + swing,
        0,
        side * (0.12 + wind * 0.48),
      );
      elbow?.rotation.set(-0.14 - grip * (0.68 - pull * 0.46) + reach * 0.62, 0, 0);
    });
    if (rig.current.wrist && root.current)
      root.current.worldToLocal(rig.current.wrist.getWorldPosition(hand));
  }

  useFrame(({ camera, clock, size }) => {
    const { x, z, yaw, travel } = voyage(trip.returnsAt, duration, Date.now());
    const t = clock.elapsedTime;
    const y = BEACH.surface;
    root.current!.position.set(x, y, z);
    root.current!.rotation.y = yaw;
    if (!reduced) {
      hull.current!.position.y = 0.04 * Math.sin(1.9 * t);
      hull.current!.rotation.set(0.012 * Math.sin(t * 1.5), 0, 0.015 * Math.sin(t * 1.2));
      if (travel > 0.1 && t > wake.current) {
        wake.current = t + 0.18;
        for (const side of [-1, 1]) {
          const dx = side * width * 0.36,
            dz = -length * 0.43;
          emitSurfaceSplash(
            x + dx * Math.cos(yaw) + dz * Math.sin(yaw),
            y,
            z - dx * Math.sin(yaw) + dz * Math.cos(yaw),
            1.35,
            "wake",
          );
        }
      }
    }
    // Look past the stern on the smaller boats, past the bow on the large one.
    // Orbit toward the working deck before the first cast so the cabin never hides the net.
    const cruise = reduced ? 0 : travel;
    const off = (1 - cruise) * (feet[0] + 2.25);
    const along = (1 - cruise) * feet[2];
    const aimX = x + Math.cos(yaw) * off + Math.sin(yaw) * along;
    const aimZ = z - Math.sin(yaw) * off + Math.cos(yaw) * along;
    const angle = yaw + MathUtils.lerp(level === 3 ? 0.29 : 2.89, 2.22, cruise);
    const distance =
      MathUtils.lerp(6.3 + level * 0.35, length * 0.76 + 3, cruise) *
      Math.max(1, (1.56 * size.height) / size.width);
    camera.position.set(
      aimX + Math.sin(angle) * distance,
      y + 5.35 + level * 0.36 - 1.45 * cruise,
      aimZ + Math.cos(angle) * distance,
    );
    camera.lookAt(aimX, y + 0.35 + 0.78 * cruise, aimZ);
  }, -1);

  return (
    <group ref={root} name="FishingVoyage">
      <group ref={hull}>
        <OptionalAsset
          key={url}
          fallback={
            <group scale={[width / 2, 1, length / 2]}>
              <mesh position-y={feet[1] - 0.56}>
                <cylinderGeometry args={[1, 0.64, 1.1, 10]} />
                <meshStandardMaterial color="#386779" />
              </mesh>
              <mesh position-y={feet[1] - 0.03}>
                <cylinderGeometry args={[0.96, 0.96, 0.06, 10]} />
                <meshStandardMaterial color="#b8875b" />
              </mesh>
            </group>
          }
        >
          <Model url={url} groundAlign={false} />
        </OptionalAsset>
        <group position={feet} rotation-y={Math.PI / 2}>
          <BaseAvatarV2 playerAvatar avatar={avatar} character={character} sportPose={pose} />
        </group>
      </group>
      <CastNet
        origin={origin}
        hand={hand}
        netOut={trip.netOut}
        biteAt={trip.biteAt}
        reducedMotion={reduced}
      />
    </group>
  );
}
