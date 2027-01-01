/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { Billboard, Text, useGLTF } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MathUtils, Vector3, type Group, type Points, type Object3D } from "three";
import { useGame } from "@/state/game-store";
import { useProfile } from "@/identity/profile-store";
import { DEFAULT_AVATAR, type AvatarConfig } from "@/identity/avatar";
import { BaseAvatarV2 } from "../avatar/BaseAvatarV2";
import { OptionalAsset } from "../engine/OptionalAsset";
import { Model } from "../world/Model";
import { BEACH } from "../swimming/model";
import { BoatFoam, BowSpray } from "../swimming/BoatWater";
import { floatHull } from "../swimming/wave-contact";
import { tideTime } from "../swimming/shoreline";
import { emitSurfaceSplash } from "../swimming/splash-pool";
import { reducedMotion } from "../vehicles/visual";
import { Moorings } from "./Moorings";
import { CastNet } from "./CastNet";
import { boatCommand, useFleet } from "./store";
import { useSailingView } from "./use-voyage";
import { boatClass } from "./voyage";
import { boatPosition, crewSeat, type BoatPose } from "./crew";
import { remoteStates, useNet, type RosterEntry } from "@/net/net-store";
import { setLocalBoat } from "@/net/local-pose";
import { useChannels } from "@/net/channel-store";
import { mobilityNow } from "@/game/mobility/store";
import { haulMotion } from "./haul";

type Point = [number, number, number];
// Deck height and clear standing space measured on the exported hulls (+Z bow, +X casting rail).
const decks: Record<number, { stations: Point[]; length: number; width: number }> = {
  1: { stations: [[0.4, 0.16, -0.05]], length: 5, width: 2.22 },
  2: {
    stations: [
      [0.88, 0.3, -1.3],
      [0.84, 0.29, -2.55],
    ],
    length: 8.05,
    width: 3.14,
  },
  3: {
    stations: [
      [1.2, 0.625, 1.1],
      [1.15, 0.625, 2.7],
      [1.45, 0.6, -1.1],
    ],
    length: 10.84,
    width: 4.59,
  },
};

type Rider = {
  seat: number;
  name: string;
  avatar?: AvatarConfig | undefined;
  character?: string | null | undefined;
  castAt: number | null;
  biteAt: number | null;
  local?: boolean;
};

type Crew = Map<number, { route: BoatPose; riders: Map<number, Rider> }>;

/** One hull per trip, even when several people broadcast from the same boat. */
export function BoatRide() {
  const active = useSailingView();
  const boat = useFleet((s) => s.boat?.boat);
  const trip = boat?.trip;
  const url = trip && boatClass(trip.boat).url;
  useEffect(() => {
    if (url) useGLTF.preload(url);
  }, [url]);
  const profile = useProfile((s) => s.profile);
  const draft = useProfile((s) => s.appearanceDraft);
  const roster = useNet((s) => s.roster);
  const channel = useChannels((s) => s.lease?.channel);
  const seat = trip ? crewSeat(trip, profile?.displayName ?? "") : 0;
  const castAt = trip?.netOut ? (trip.crew[seat]?.castAt ?? (trip.biteAt ?? 3000) - 3000) : null;
  const duration = boat?.routeSeconds;
  // Minimising the camera at the pier does not end an ongoing voyage.
  const dock = boat?.dock;
  const byPier = useGame(
    (s) =>
      !!trip &&
      Math.hypot(s.playerPos[0] - (dock?.x ?? -559), s.playerPos[2] - (dock?.z ?? -47)) <=
        (dock?.radius ?? 28),
  );
  const visible = active || (byPier && trip?.room === channel);
  const local = useMemo<BoatPose | undefined>(
    () =>
      visible && trip?.id && duration
        ? {
            trip: trip.id,
            model: trip.boat,
            end: trip.returnsAt,
            duration,
            seat,
            casts: trip.casts,
            castAt,
          }
        : undefined,
    [visible, trip?.id, trip?.boat, trip?.returnsAt, trip?.casts, duration, seat, castAt],
  );
  useLayoutEffect(() => {
    setLocalBoat(channel === trip?.room ? local : undefined);
    return () => setLocalBoat();
  }, [local, channel, trip?.room]);

  // Poses are mutable at network frequency. Render only changes to the crew or their nets.
  const [peers, setPeers] = useState<{ player: RosterEntry; pose: BoatPose }[]>([]);
  const checked = useRef(-1);
  useFrame(({ clock, camera }) => {
    if (clock.elapsedTime - checked.current < 0.1) return;
    checked.current = clock.elapsedTime;
    const nearby = Math.hypot(camera.position.x + 600, camera.position.z + 80) < 205;
    const next: typeof peers = [];
    if (nearby)
      for (const player of roster) {
        const pose = remoteStates.get(player.id)?.boat;
        if (pose && (pose.end === null || Date.parse(pose.end) > mobilityNow()))
          next.push({ player, pose });
      }
    if (
      next.length !== peers.length ||
      next.some(({ player, pose }, i) => {
        const prev = peers[i]!;
        return (
          player !== prev.player ||
          pose.trip !== prev.pose.trip ||
          pose.end !== prev.pose.end ||
          pose.castAt !== prev.pose.castAt ||
          pose.casts !== prev.pose.casts ||
          pose.seat !== prev.pose.seat
        );
      })
    ) {
      setPeers(next);
      // A crewmate's boat has cast off. Catch up now instead of on the next poll.
      if (local?.end === null && next.some(({ pose }) => pose.trip === local.trip && pose.end))
        void boatCommand("read");
    }
  });

  const boats: Crew = new Map();
  if (local?.end && trip) {
    const riders = new Map<number, Rider>();
    trip.crew.forEach((m, i) => {
      const player = roster.find((r) => (m.playerId ? r.userId === m.playerId : r.name === m.name));
      const mine = i === seat;
      const live = peers.find(
        ({ pose, player: p }) =>
          pose.trip === trip.id &&
          pose.seat === i &&
          (!m.playerId || m.playerId === p.userId) &&
          pose.casts >= m.casts,
      );
      riders.set(i, {
        seat: i,
        name: m.name,
        local: mine,
        avatar: mine ? (draft ?? profile?.avatar) : player?.avatar,
        character: mine ? profile?.equippedCharacter : player?.character,
        castAt: mine ? castAt : live ? live.pose.castAt : (m.castAt ?? null),
        biteAt: mine ? trip.biteAt : null,
      });
    });
    boats.set(local.trip, { route: local, riders });
  }
  for (const { player, pose } of peers) {
    if (!pose.end || (local?.end && pose.trip === local.trip)) continue;
    if (!boats.has(pose.trip)) boats.set(pose.trip, { route: pose, riders: new Map() });
    const other = boats.get(pose.trip)!;
    if (pose.model === other.route.model && pose.end === other.route.end)
      other.riders.set(pose.seat, {
        seat: pose.seat,
        name: player.name,
        avatar: player.avatar,
        character: player.character,
        castAt: pose.castAt,
        biteAt: null,
      });
  }
  const atSea = new Set(Array.from(boats.values(), ({ route }) => route.model));
  // The next party can board another unit of the same model while the first is out.
  if (local?.end === null && !boats.has(local.trip)) atSea.delete(local.model);
  for (const { pose } of peers)
    if (pose.end === null && !boats.has(pose.trip)) atSea.delete(pose.model);
  return (
    <>
      <Moorings atSea={atSea} decks={decks} />
      {Array.from(boats, ([id, { route, riders }]) => (
        <Voyage
          key={id}
          route={route}
          riders={[...riders.values()]}
          follow={active && id === local?.trip}
        />
      ))}
    </>
  );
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

function Angler({ rider, feet, fan }: { rider: Rider; feet: Point; fan: number }) {
  const root = useRef<Group>(null);
  const netOut = rider.castAt !== null;
  const rig = useRef<ReturnType<typeof castingArms> | null>(null);
  const gesture = useRef({ out: netOut, start: -Infinity });

  const reduced = reducedMotion();
  const origin = useMemo<Point>(() => [feet[0] + 0.52, feet[1] + 1.14, feet[2]], [feet]);
  const hand = useMemo(() => new Vector3(...origin), [origin]);

  function pose(scene: Object3D) {
    if (rig.current?.scene !== scene) rig.current = castingArms(scene);
    const motion = gesture.current;
    const now = performance.now();
    if (motion.out !== netOut) {
      motion.out = netOut;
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
      const pull =
        motion.out && rider.local && haulMotion.holding && !reduced
          ? Math.sin(now / 100 + Math.PI * i)
          : !motion.out && t < 1.15
            ? Math.sin(Math.PI * ((3 * t) / 1.15 + i))
            : 0;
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

  return (
    <group ref={root} name={`Angler-${rider.seat}`}>
      <group position={feet} rotation-y={Math.PI / 2}>
        <BaseAvatarV2
          playerAvatar
          avatar={rider.avatar ?? DEFAULT_AVATAR}
          character={rider.character}
          sportPose={pose}
        />
      </group>
      <CastNet
        origin={origin}
        hand={hand}
        netOut={netOut}
        now={mobilityNow}
        biteAt={rider.biteAt}
        reducedMotion={reduced}
        fan={fan}
        local={!!rider.local}
      />
    </group>
  );
}

function Voyage({ route, riders, follow }: { route: BoatPose; riders: Rider[]; follow: boolean }) {
  const { level, url } = boatClass(route.model);
  const { stations, length, width } = decks[level]!;
  const feet = stations[0]!;
  const root = useRef<Group>(null);
  const hull = useRef<Group>(null);
  const wake = useRef(0);
  const spray = useRef<Points>(null);
  const label = useRef<Group>(null);
  const reduced = reducedMotion();
  useFrame(({ camera, clock, size }) => {
    const { x, z, yaw, travel } = boatPosition(route, mobilityNow());
    const t = clock.elapsedTime;
    const y = BEACH.surface;
    root.current!.position.set(x, y, z);
    root.current!.rotation.y = yaw;
    floatHull(hull.current!, x, z, yaw, tideTime.value, length, width);
    if (spray.current) spray.current.visible = travel > 0.1;
    if (!reduced) {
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
    if (!follow) {
      label.current?.scale.setScalar(
        Math.max(0.35, camera.position.distanceTo(root.current!.position) / 42),
      );
      return;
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
      (riders.length > 1 ? 3.6 * (1 - cruise) : 0) +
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
    <group ref={root} name={follow ? "FishingVoyage" : `FishingVoyage-${route.trip}`}>
      {!follow && (
        <Billboard position={[0, 2 + level * 2.4, 0]}>
          <group ref={label} name="SailingCrew">
            <Text
              fontSize={1}
              maxWidth={16}
              textAlign="center"
              color="#fff9d9"
              outlineColor="#174758"
              outlineWidth={0.11}
            >
              {riders.map((r) => r.name).join(" · ")}
            </Text>
          </group>
        </Billboard>
      )}
      <BoatFoam length={length} width={width} />
      <group ref={hull}>
        <BowSpray points={spray} length={length} width={width} />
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
        {riders.map((rider) => {
          const feet = stations[rider.seat];
          if (!feet) return null;
          const fan =
            riders.length === 1
              ? 0
              : level === 2
                ? rider.seat === 0
                  ? 1.7
                  : -1.7
                : [0, 3, -2.5][rider.seat]!;
          return <Angler key={rider.seat} rider={rider} feet={feet} fan={fan} />;
        })}
      </group>
    </group>
  );
}
