import type { SkiIndex } from "../seribu/jet-ski-docks";
import { jetSkiTrim } from "../seribu/jet-ski-motion";
import { remoteJetSki } from "../seribu/jet-ski-ride";
import { JetSkiWake } from "../seribu/JetSkiWake";
import { JetSkiMount } from "../seribu/JetSkiMount";
import { onLounger } from "@/game/seribu/sunbeds";
import { restingInVilla } from "@/game/seribu/beds";
import { EXPLORER_BED_LIE_Y } from "@/game/home/bed-motion";
import { inSeribu } from "@/game/seribu/model";
import { busNow } from "@/game/world/bus-service";
import { localLrtRider } from "@/game/world/lrt-ride";
import { lrtRiderPose, parseLrtRider } from "@/game/world/lrt-riders";
import { siteAt } from "@/game/venues/layout";
import { useSports } from "@/game/venues/sports";
import { localGangId } from "@/game/gang/store";
import { visibleAtHome } from "@/game/social/community";
import { isHomeRoom } from "@/game/home/model";
import { PetMount } from "@/game/pets/PetMount";
import { wingedMount, remoteMount, isGorillaCarry } from "@/game/pets/ride";
import { isPetHouse } from "@/game/pets/layout";
import { isNiagaRoom, isShowroomRoom } from "@/game/showroom/layout";
import { hallAt } from "../entertainment/layout";
import { sameGang } from "@/game/gang/model";
import { miniRacePose, useMinigames } from "@/game/minigames/store";
import { isMountainPosition } from "@/game/mountain/model";
import { localMountainGear, sanitizeMountainGear } from "@/game/mountain/network-gear";
import { mountainOutfitAvatar, type MountainOutfitId } from "@/game/mountain/outfits";
import { MountainSummitBoard } from "@/game/mountain/MountainSummitBoard";
import { mobilityNow } from "@/game/mobility/store";
import { renderedVehicleMotion, renderedVehicles } from "@/game/vehicles/runtime";
import { isRideAnimation } from "@/game/avatar/ride-clips";
import { vehicleSeatAnchor } from "@/game/vehicles/definitions";
import {
  vehicleFor,
  hasCabin,
  passengerCameraSide,
  rideSeatPose,
  rideAnimation,
} from "@/game/vehicles/model";
import { SelfieStick } from "@/game/photo/SelfieStick";
import { validSelfieAim, type SelfieAim } from "@/game/photo/photo-camera";
import { localSelfie } from "@/game/photo/photo-store";
/** @jsxImportSource @/game/jsx */
import { FLIGHT_ANIMATIONS, isFlightAnimation } from "@/game/avatar/flight-clips";
import { useMobility } from "@/game/mobility/store";
import { renderedTruck, useTruckRoom } from "@/game/missions/truck-state";
import {
  blendCarryMount,
  createCarryBlend,
  remoteRenderPose,
  pruneRenderPoses,
} from "@/game/mobility/render-pose";
import { activePair, passengerPose } from "@/game/mobility/model";
import { PlayerChatBubble } from "./PlayerChatBubble";
import { PlayerNameBadge } from "./PlayerNameBadge";
import { useHud } from "@/state/hud-store";
import { gameUiBlocked } from "@/state/game-ui-store";
import { useChannels } from "@/net/channel-store";
import { useClub } from "@/game/club/store";
import { warungSlotAt } from "@/game/warung/model";
import { isUsahaRoom } from "@/game/usaha/model";
import { isStoreInterior } from "@/game/world/layout";
import { useRenderBudget } from "@/game/engine/AdaptiveQuality";
import { LOW_QUALITY } from "@/game/engine/quality";
import { DungeonParcel } from "@/game/dungeon/DungeonScene";
import { useFrame } from "@react-three/fiber";
import { FOOD_POSES, isMeal } from "@/game/avatar/meal";
import { BROMO_SEATS, isBromoSeat } from "@/game/bromo/places";
import { isClubSeat } from "@/game/club/venue-layout";
import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import { Horse } from "@/game/bromo/HorseRide";
import { isLaunchSeat, LAUNCH_SEATS } from "@/game/touring/launch";
import { BENCH_SEATS, benchSitPose, surfaceOf } from "@/game/world/street-props";
import { MOUNTAIN_SEATS } from "@/game/mountain/seats";
import { SERIBU_SEATS } from "@/game/seribu/seats";
import { homeInteractions } from "@/game/home/interaction-layout";
import { useHomeDesign } from "@/game/home/design-store";
import type { SeatSurface } from "@/game/avatar/body-pose";
import { sitOnJetSki, sitOnHorse } from "@/game/avatar/saddle-pose";
import { alignRemoteHorse } from "@/game/bromo/horse";
import { inMandalika } from "../mandalika/model";
import { inBromo } from "@/game/bromo/model";
import * as THREE from "three";
import { useNet, type RemoteState, type RosterEntry } from "@/net/net-store";
import {
  getLocalNetAnim,
  getLocalParcel,
  getLocalRod,
  getLocalTrophy,
  localBoat,
  localPet,
  localPetFlying,
} from "@/net/local-pose";
import { visibleRod, type RodPose } from "@/game/fishing/display";
import { RodDisplay } from "@/game/fishing/RodDisplay";
import { HeldCarton } from "@/game/avatar/HeldCarton";
import { HeldFish } from "@/game/fishing/HeldFish";
import {
  getActiveChannel,
  playerId,
  refreshWorldPresence,
  remoteStates,
} from "@/net/useWorldChannel";
import { useMountain } from "@/game/mountain/store";
import { useGame } from "@/state/game-store";
import { BaseAvatarV2 } from "@/game/avatar/BaseAvatarV2";
import { AVATAR_ANIMATIONS, type AvatarAnimation } from "@/game/avatar/avatar-source";
import { avatarFromSeed, type AvatarConfig } from "@/identity/avatar";
import { roleById } from "@/identity/roles";
import { useBodyAction } from "@/game/player/use-body-action";
import { kickedDown } from "@/game/social/fight";
import { PersonCollider } from "@/game/physics/PersonCollider";
import { peekRemoteSocialAnim } from "@/game/social/social-actions";
import { isChatEmoteAnimation } from "@/game/social/chat-emotes";
import { isSwimAnimation, SWIM_ANIMATIONS } from "@/game/avatar/swim-clips";
import { isJumpAnimation, JUMP_ANIMATIONS } from "@/game/avatar/jump-clips";

const NET_TICK = 1 / 8;
const tmp = new THREE.Vector3();
const ANIM_SET = new Set<string>([
  ...AVATAR_ANIMATIONS,
  ...FOOD_POSES,
  ...JUMP_ANIMATIONS,
  ...SWIM_ANIMATIONS,
  ...FLIGHT_ANIMATIONS,
  "Piggyback",
]);

function asAnim(value: string | undefined): AvatarAnimation | undefined {
  if (!value || !ANIM_SET.has(value)) return undefined;
  return value as AvatarAnimation;
}

// Warm before the 65 m draw limit. A convoy joining together must not build
// every character rig in one frame, or rebuild them as it crosses the limit.
function riderRigReady(
  at: { x: number; z: number } | undefined,
  ready: boolean,
  frame: number,
  lastLoad: { current: number },
) {
  if (!at) return ready;
  const { playerPos, pendingTeleport } = useGame.getState();
  const [x, , z] = pendingTeleport ?? playerPos;
  const distance = Math.hypot(at.x - x, at.z - z);
  if (ready) return distance < 110;
  if (distance >= 80 || lastLoad.current === frame) return false;
  lastLoad.current = frame;
  return true;
}

function RemoteAvatar({
  id,
  name,
  userId,
  role,
  adventureBadge,
  avatar,
  avatarModel,
  character,
  register,
  riderFrame,
}: {
  id: string;
  name: string;
  userId?: string | undefined;
  role?: string | undefined;
  adventureBadge?: string | null | undefined;
  avatar?: AvatarConfig | undefined;
  avatarModel: RosterEntry["avatarModel"];
  character?: string | null | undefined;
  register: (id: string, g: THREE.Group | null) => void;
  riderFrame: { current: number };
}) {
  const ref = useRef<THREE.Group>(null);
  const gait = useRef(0);
  const poseAnim = useRef<AvatarAnimation | undefined>(undefined);
  const visual = useRef<THREE.Group>(null);
  const thrownAt = useRef(NaN);
  const seat = useRef<SeatSurface | null>(null);
  const bodyAction = useBodyAction(
    id,
    visual,
    () => {
      const kick = kickedDown(id, performance.now());
      return { age: performance.now() - (kick?.at ?? thrownAt.current), back: kick?.back };
    },
    gait,
  );
  const [outfit, setOutfit] = useState<MountainOutfitId | null>(null);
  const [onLrt, setOnLrt] = useState(false);
  const side = useMobility((s) => {
    const vehicle = vehicleFor(s.vehicles ?? [], id);
    return vehicle ? passengerCameraSide(vehicle, id) : null;
  });
  const riding = side !== null;
  const vehicleId = useMobility((s) => LOW_QUALITY && vehicleFor(s.vehicles ?? [], id)?.id);
  const [rigReady, setRigReady] = useState(!vehicleId);
  const servicing = useMobility((s) => s.vehicles?.some((v) => v.workshopBy === id));
  const aim = useRef<SelfieAim | null>(null);
  const [selfie, setSelfie] = useState(false);
  const [rod, setRod] = useState<RodPose | null>(null);
  const [parcel, setParcel] = useState(false);
  const [ski, setSki] = useState<SkiIndex | null>(null);
  const [petMount, setPetMount] = useState<number | null>(null);
  const heldByGorilla = isGorillaCarry(petMount);
  const airborne = useRef<boolean | undefined>(undefined);
  const mountLabels = useRef<THREE.Group>(null);
  const [mounted, setMounted] = useState(false);
  const mount = useRef<THREE.Group>(null);
  const renderedOutfit = useRef<MountainOutfitId | null>(null);
  const appearance = useMemo(
    () => mountainOutfitAvatar(avatar ?? avatarFromSeed(id), outfit),
    [avatar, id, outfit],
  );
  useFrame(({ clock }) => {
    const pose = remoteStates.get(id);
    const ready =
      !vehicleId ||
      riderRigReady(
        renderedVehicles.get(vehicleId) ?? pose,
        rigReady,
        clock.elapsedTime,
        riderFrame,
      );
    if (ready !== rigReady) setRigReady(ready);
    aim.current = side !== 0 && validSelfieAim(pose?.selfie) ? pose.selfie : null;
    if (!!aim.current !== selfie) setSelfie(!!aim.current);
    const next = pose ? sanitizeMountainGear(pose, pose.x, pose.z).mountainOutfit : null;
    if (next !== renderedOutfit.current) {
      renderedOutfit.current = next;
      setOutfit(next);
    }
    const lrt = !!parseLrtRider(pose?.seatId);
    if (lrt !== onLrt) setOnLrt(lrt);
    const showParcel =
      pose?.parcel === true && !riding && !pose.trophy && !pose.rod && !pose.summitBoard;
    if (showParcel !== parcel) setParcel(showParcel);
    const nextRod =
      riding || pose?.trophy || pose?.seatId || aim.current || pose?.summitBoard || pose?.boat
        ? null
        : visibleRod(pose?.rod, pose?.anim);
    if (rod?.rodId !== nextRod?.rodId || rod?.mode !== nextRod?.mode) setRod(nextRod);
    const nextSki = riding ? null : remoteJetSki(pose);
    if (nextSki !== ski) setSki(nextSki);
    const nextMount =
      pose?.anim === "RideBike" && !riding && nextSki === null
        ? remoteMount(pose.pet, inBromo(pose.x, pose.z))
        : null;
    const horse = nextMount === "horse";
    const nextPet = horse ? null : nextMount;
    airborne.current =
      nextPet !== null && typeof pose?.petFlying === "boolean" ? pose.petFlying : undefined;
    if (nextPet !== petMount) setPetMount(nextPet);
    if (horse !== mounted) setMounted(horse);
    if (horse && mount.current && ref.current) alignRemoteHorse(mount.current, ref.current);
  });
  const playerRig = {
    playerAvatar: true,
    remoteGroup: ref,
    avatar: appearance,
    localTrial: avatarModel ?? null,
    character,
    dancePlayerId: id,
  };
  const roleDef = roleById(role);
  const carried = useMobility((s) =>
    s.carries.some((p) => p.status === "active" && p.passenger === id),
  );
  const racing = useMinigames(
    (s) =>
      s.round?.game === "SACK" &&
      ["countdown", "running"].includes(s.round.phase) &&
      s.round.players.some((p) => p.connectionId === id && !p.left),
  );
  const activeDj = useClub((s) => s.data?.activeDjId === id);
  const driving = useTruckRoom((s) => s.mission?.truck?.driver === id);
  const attach = useCallback(
    (g: THREE.Group | null) => {
      ref.current = g;
      register(id, g);
    },
    [id, register],
  );

  return (
    <>
      <group
        visible={false}
        ref={attach}
        userData={{ playerId: id }}
        onClick={(event) => {
          if (!gameUiBlocked()) {
            event.stopPropagation();
            useHud.setState({ selectedPlayer: id });
          }
        }}
      >
        {userId && <DungeonParcel playerId={userId} />}
        <group name="CharacterVisual" ref={visual}>
          {ski !== null ? (
            <JetSkiMount index={ski}>
              <BaseAvatarV2 {...playerRig} animation="RideBike" sportPose={sitOnJetSki} />
            </JetSkiMount>
          ) : petMount ? (
            <PetMount
              look={petMount}
              speed={gait}
              owner={ref}
              airborne={airborne}
              labels={mountLabels}
            >
              <BaseAvatarV2
                {...playerRig}
                petLook={petMount}
                contactShadow={false}
                animation={heldByGorilla ? "Idle" : "RideBike"}
                {...(heldByGorilla ? {} : { sportPose: sitOnHorse })}
              />
            </PetMount>
          ) : mounted ? (
            <Suspense fallback={null}>
              <group ref={mount}>
                <Horse>
                  <BaseAvatarV2 {...playerRig} animation="RideBike" sportPose={sitOnHorse} />
                </Horse>
              </group>
            </Suspense>
          ) : !vehicleId || rigReady ? (
            <BaseAvatarV2
              {...playerRig}
              mountainOutfit={outfit}
              kalderaId={!vehicleId ? id : undefined}
              speed={gait}
              animation={poseAnim}
              bodyAction={bodyAction}
              seat={seat}
              holdingFish={() => !!remoteStates.get(id)?.trophy}
              holdingParcel={() => parcel || !!remoteStates.get(id)?.summitBoard}
              selfieCamera={selfie}
              groundToWorld
            />
          ) : null}
        </group>
        {selfie && <SelfieStick aim={aim} side={side ?? 0} />}
        <MountainSummitBoard remoteId={id} />
        <HeldFish remoteId={id} />
        {parcel && !carried && !driving && !racing && <HeldCarton animation={poseAnim} />}
        {rod && !carried && !driving && !racing && <RodDisplay {...rod} />}
        <group ref={mountLabels} position-y={mounted ? 1.1 : petMount ? 1.15 : 0}>
          <PlayerNameBadge
            name={name}
            seed={userId ?? id}
            subtitle={
              activeDj
                ? "🎧 DJ · Cung Underground"
                : `${roleDef.icon} ${roleDef.name}${adventureBadge ? ` · ★ ${adventureBadge}` : ""}`
            }
          />
          <PlayerChatBubble senderId={id} />
        </group>
        <MotionClip
          id={id}
          target={ref}
          speedRef={gait}
          animRef={poseAnim}
          thrownAt={thrownAt}
          seat={seat}
          petMount={petMount}
        />
      </group>
      {ski !== null && <JetSkiWake remoteGroup={ref} />}
      {/* Remove the passenger capsule so a return to the same bay cannot hit its old door position. */}
      {!riding && !servicing && ski === null && (
        <PersonCollider
          target={ref}
          playerConnection={id}
          escapeOverlap
          disabled={carried || driving || racing || onLrt}
        />
      )}
    </>
  );
}

/** Pose dari net (Sit/Hit/…) + gait dari pergerakan. */
const seatOf = (id: string) =>
  [...BENCH_SEATS, ...MOUNTAIN_SEATS, ...BROMO_SEATS, ...SERIBU_SEATS].find((s) => s.id === id) ??
  homeInteractions(useHomeDesign.getState()).seats.find((s) => s.id === id);

function MotionClip({
  id,
  target,
  speedRef,
  animRef,
  thrownAt,
  seat,
  petMount,
}: {
  petMount: number | null;
  id: string;
  target: { current: THREE.Group | null };
  speedRef: { current: number };
  animRef: { current: AvatarAnimation | undefined };
  thrownAt: { current: number };
  seat: { current: SeatSurface | null };
}) {
  // Bound interpolation spikes without clipping a flying mount's glide speed.
  const maxGait = petMount != null && wingedMount(petMount) ? 14 : 7.4;
  const prev = useRef(new THREE.Vector3());
  const initialized = useRef(false);
  const seated = useRef<string>(undefined);

  useFrame((_, delta) => {
    const g = target.current;
    if (!g?.visible) return;

    const seatId = remoteStates.get(id)?.seatId;
    // A boat carries its seats along.
    if (seated.current !== seatId || isLaunchSeat(seatId)) {
      seated.current = seatId ?? undefined;
      const bench = seatId ? seatOf(seatId) : undefined;
      seat.current = bench ? surfaceOf(bench) : null;
    }

    const carried = activePair(useMobility.getState().carries, id)?.passenger === id;
    const driving = useTruckRoom.getState().mission?.truck?.driver === id;
    const ride = vehicleFor(useMobility.getState().vehicles ?? [], id);
    const netAnim = ride
      ? rideAnimation(ride, id, mobilityNow())
      : driving
        ? "RideDrive"
        : carried
          ? "Piggyback"
          : asAnim(remoteStates.get(id)?.anim);
    const social = peekRemoteSocialAnim(id);
    const pose =
      ride ||
      driving ||
      carried ||
      (netAnim === "CarryBox" &&
        !!(
          remoteStates.get(id)?.rod ||
          remoteStates.get(id)?.trophy ||
          remoteStates.get(id)?.parcel ||
          remoteStates.get(id)?.summitBoard
        )) ||
      isJumpAnimation(netAnim) ||
      isSwimAnimation(netAnim) ||
      isFlightAnimation(netAnim)
        ? netAnim
        : (social ?? netAnim);
    // A kick was already judged here. Anything else that throws them down arrives as this pose.
    if (ride || (pose !== "Fall" && pose !== "GetUp")) thrownAt.current = NaN;
    else if (pose === "Fall" && animRef.current !== "Fall" && !kickedDown(id, performance.now()))
      thrownAt.current = performance.now();
    animRef.current =
      isMeal(pose) &&
      (isClubSeat(remoteStates.get(id)?.seatId) || isBromoSeat(remoteStates.get(id)?.seatId))
        ? `Sit${pose}`
        : pose;

    // Riders are carried by the train: its speed is not their own walk.
    const posed =
      !!ride ||
      !!parseLrtRider(remoteStates.get(id)?.seatId) ||
      isFlightAnimation(pose) ||
      isChatEmoteAnimation(pose) ||
      isRideAnimation(pose) ||
      pose === "Sit" ||
      pose === "Piggyback" ||
      pose === "Hit" ||
      pose === "Fall" ||
      pose === "GetUp" ||
      pose === "Wave" ||
      isMeal(pose);

    // Vertical jump travel must not turn a stationary hop into a running gait.
    const speed =
      posed && !petMount
        ? 0
        : Math.hypot(g.position.x - prev.current.x, g.position.z - prev.current.z) /
          Math.max(delta, 0.001);
    prev.current.copy(g.position);
    speedRef.current = initialized.current
      ? THREE.MathUtils.damp(speedRef.current, Math.min(speed, maxGait), 10, delta)
      : 0;
    initialized.current = true;
  });

  return null;
}

export function RemotePlayers() {
  const name = useNet((s) => s.name) || "Pengunjung";
  const roster = useNet((s) => s.roster);
  const groups = useRef(new Map<string, THREE.Group>());
  const riderFrame = useRef(-1);
  const mounts = useRef(new Map<string, ReturnType<typeof createCarryBlend>>());
  const acc = useRef(0);
  const last = useRef({ x: 0, y: 0, z: 0, ry: 0, anim: "" as string | undefined, at: -1 });
  const lastBoat = useRef<typeof localBoat>(undefined);
  const lastGear = useRef("");
  const lastRod = useRef<RodPose | null>(null);
  const lastShow = useRef<number | undefined>(undefined);
  const lastSelfie = useRef<SelfieAim | null>(null);
  const lastSeatId = useRef<string | null>(null);

  const register = useCallback((id: string, g: THREE.Group | null) => {
    if (g) {
      g.name = `remote-${id}`;
      const initial = remoteStates.get(id);
      if (initial) {
        g.position.set(initial.x, initial.y - 0.83, initial.z);
        g.rotation.y = initial.ry;
      }
      groups.current.set(id, g);
    } else {
      groups.current.delete(id);
    }
  }, []);

  useFrame(({ clock, scene }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    pruneRenderPoses(remoteStates.keys());
    const activeCarries = useMobility.getState().carries.filter((p) => p.status === "active");
    for (const id of mounts.current.keys())
      if (!activeCarries.some((p) => p.id === id)) mounts.current.delete(id);

    const rider = localLrtRider();
    for (const [id, s] of remoteStates) {
      const g = groups.current.get(id);
      if (!g) continue;
      const game = useGame.getState();
      const localPosition =
        game.pendingTeleport ?? (rider ? [rider.x, rider.y, rider.z] : game.playerPos);
      g.visible =
        !(s.boat?.end && Date.parse(s.boat.end) > mobilityNow()) &&
        useMobility.getState().helicopter?.connectionId !== id &&
        siteAt(s.x, s.z) === siteAt(localPosition[0], localPosition[2]) &&
        !useSports
          .getState()
          .matches.some((m) => m.phase === "playing" && m.players.some((p) => p.id === id)) &&
        sameGang(localGangId(), s.gangId) &&
        hallAt(s.x, s.y, s.z) === hallAt(localPosition[0], localPosition[1], localPosition[2]) &&
        isShowroomRoom(s.x, s.z) === isShowroomRoom(localPosition[0], localPosition[2]) &&
        isPetHouse(s.x, s.z) === isPetHouse(localPosition[0], localPosition[2]) &&
        isNiagaRoom(s.x, s.z) === isNiagaRoom(localPosition[0], localPosition[2]) &&
        inSeribu(s.x, s.z) === inSeribu(localPosition[0], localPosition[2]) &&
        inMandalika(s.x, s.z) === inMandalika(localPosition[0], localPosition[2]) &&
        isMountainPosition(s.x, s.z) === isMountainPosition(localPosition[0], localPosition[2]) &&
        s.y < -5 === (useClub.getState().inside && !useClub.getState().outdoor) &&
        warungSlotAt(s.x, s.z) === warungSlotAt(localPosition[0], localPosition[2]) &&
        // Usaha rooms are private instances.
        !isUsahaRoom(s.x, s.z) &&
        !isUsahaRoom(localPosition[0], localPosition[2]) &&
        (isHomeRoom(localPosition[0], localPosition[2])
          ? isHomeRoom(s.x, s.z) && visibleAtHome(id)
          : !isHomeRoom(s.x, s.z)) &&
        game.inside === isStoreInterior(s.x, s.y, s.z) &&
        // LOW tier: a full avatar is ~41 draw calls; skip drawing players beyond 30 m.
        (useRenderBudget.getState().tier !== "LOW" ||
          Math.hypot(s.x - localPosition[0], s.z - localPosition[2]) < 30);
      if (!g.visible) continue;
      const race = miniRacePose(id);
      if (race) {
        g.position.set(race.x, race.y - 0.83, race.z);
        g.rotation.set(0, race.ry, 0, "XYZ");
        continue;
      }
      const aboard =
        s.seatId?.startsWith("lrt:") &&
        lrtRiderPose(
          s.seatId,
          busNow(),
          useNet.getState().roster.find((p) => p.id === id)?.character ? "base" : "explorer",
        );
      if (aboard) {
        g.position.set(aboard.x, aboard.y - 0.83, aboard.z);
        g.rotation.set(0, aboard.ry, 0, "XYZ");
        continue;
      }
      const vehicles = useMobility.getState().vehicles ?? [];
      const ride = vehicleFor(vehicles, id);
      // The owner's avatar may also be on foot when opening a repair.
      if (
        ride
          ? ride.personal && !renderedVehicles.has(ride.id)
          : vehicles.some((v) => v.workshopBy === id)
      ) {
        g.visible = false;
        continue;
      }
      if (ride) {
        const at = renderedVehicles.get(ride.id) ?? ride.pose;
        // Enclosed occupants are tiny behind the glass. Keep exposed riders with their vehicle.
        const range = LOW_QUALITY && hasCabin(ride.model) && ride.model !== "bromo-jeep" ? 32 : 65;
        if (Math.hypot(at.x - localPosition[0], at.z - localPosition[2]) >= range) {
          g.visible = false;
          continue;
        }
        const seat = rideSeatPose(ride, at, id, mobilityNow(), renderedVehicleMotion.get(ride.id));
        g.position.set(seat.x, seat.y - 0.83, seat.z);
        g.rotation.set(seat.rx, seat.ry, seat.rz, "YXZ");
        continue;
      }
      g.rotation.set(0, g.rotation.y, 0, "XYZ");
      const truck = useTruckRoom.getState().mission?.truck;
      if (truck?.driver === id && renderedTruck.ready) {
        const seat = vehicleSeatAnchor(
          "truck",
          { ...truck, ...renderedTruck },
          0,
          renderedVehicleMotion.get("delivery-truck"),
        );
        g.position.set(seat.x, seat.y - 0.83, seat.z);
        g.rotation.set(0, renderedTruck.yaw, seat.rz);
        continue;
      }
      if (activeCarries.some((pair) => pair.passenger === id)) continue;
      if (isLaunchSeat(s.seatId)) {
        // Follow the local hull. Network poses arrive too late for a moving seat.
        const bench = LAUNCH_SEATS.find((b) => b.id === s.seatId);
        if (bench) {
          const character = useNet.getState().roster.find((p) => p.id === id)?.character;
          const seat = benchSitPose(bench, character ? "base" : "explorer");
          g.position.set(seat.x, seat.y - 0.83, seat.z);
          g.rotation.y = seat.yaw;
          continue;
        }
      }
      const pose = remoteRenderPose(id, s, clock.elapsedTime, delta);
      if (remoteJetSki(s) !== null) {
        const { y, pitch, roll } = jetSkiTrim({ x: pose.x, z: pose.z, yaw: pose.ry });
        g.position.set(pose.x, y, pose.z);
        g.rotation.set(pitch, pose.ry, roll, "YXZ");
        continue;
      }
      const restOffset =
        (restingInVilla(s) || (s.anim === "LieDown" && onLounger(s.x, s.y - 0.83, s.z))) &&
        !useNet.getState().roster.find((p) => p.id === id)?.character
          ? EXPLORER_BED_LIE_Y
          : 0;
      g.position.set(pose.x, pose.y - 0.83 + restOffset, pose.z);
      g.rotation.y = pose.ry;
    }

    // Attach passengers after carriers interpolate, so observers see one coherent pair.
    for (const pair of useMobility.getState().carries) {
      if (pair.status !== "active") continue;
      const passenger = groups.current.get(pair.passenger);
      if (!passenger) continue;
      const carrier = groups.current.get(pair.carrier);
      const game = useGame.getState();
      const local = scene.getObjectByName("Player");
      if (local) local.getWorldPosition(tmp);
      const localYaw =
        local?.getObjectByName("CharacterVisual")?.parent?.rotation.y ?? game.playerYaw;
      const pose =
        pair.carrier === playerId
          ? local
            ? { x: tmp.x, y: tmp.y, z: tmp.z, ry: localYaw }
            : {
                x: game.playerPos[0],
                y: game.playerPos[1],
                z: game.playerPos[2],
                ry: game.playerYaw,
              }
          : carrier
            ? {
                x: carrier.position.x,
                y: carrier.position.y + 0.83,
                z: carrier.position.z,
                ry: carrier.rotation.y,
              }
            : null;
      if (pose) {
        let mount = mounts.current.get(pair.id);
        if (!mount) {
          mount = createCarryBlend();
          mounts.current.set(pair.id, mount);
        }
        const target = blendCarryMount(
          mount,
          pair.id,
          {
            x: passenger.position.x,
            y: passenger.position.y + 0.83,
            z: passenger.position.z,
            ry: passenger.rotation.y,
          },
          passengerPose(pose),
          delta,
        );
        passenger.position.set(target.x, target.y - 0.83, target.z);
        passenger.rotation.y = target.ry;
      }
    }
    acc.current += delta;
    const anim = rider ? rider.anim : getLocalNetAnim();
    const animChanged = (anim ?? "") !== (last.current.anim ?? "");
    const { sittingBenchId, playerPos, playerYaw } = useGame.getState();
    const seatId = rider?.seatId ?? sittingBenchId ?? null;
    const seatChanged = seatId !== lastSeatId.current;
    const gear = {
      boat: localBoat,
      ...localMountainGear(playerPos),
      gangId: localGangId(),
      pet: localPet,
      petFlying: localPetFlying,
      trophy: getLocalTrophy(),
      parcel: getLocalParcel(),
      rod: getLocalRod(),
      selfie: localSelfie(),
    };
    const gearKey = `${gear.mountainOutfit ?? ""}:${gear.summitBoard}:${gear.gangId ?? ""}:${gear.pet ?? ""}:${gear.petFlying ?? ""}:${gear.trophy?.proof ?? ""}:${gear.parcel}`;
    // Carry/strike changes ride the state broadcast. Avoid a full roster sync per tug.
    const gestureChanged =
      gear.rod?.mode !== lastRod.current?.mode || gear.trophy?.show !== lastShow.current;
    const gearChanged =
      gearKey !== lastGear.current ||
      localBoat !== lastBoat.current ||
      gear.rod?.rodId !== lastRod.current?.rodId ||
      !!gear.trophy?.show !== !!lastShow.current;
    const selfieChanged =
      gear.selfie?.[0] !== lastSelfie.current?.[0] || gear.selfie?.[1] !== lastSelfie.current?.[1];
    // The 60ms anticipation is shorter than an 8Hz tick; transmit pose edges immediately.
    if (acc.current < NET_TICK && !animChanged && !gestureChanged && !gearChanged && !seatChanged)
      return;
    acc.current = 0;
    const channel = getActiveChannel();
    if (!channel || (typeof document !== "undefined" && document.hidden)) return;

    // Send the live avatar pose: `playerPos` only syncs every 0.15s, so 8Hz sends repeated or skipped steps.
    const me = useMountain.getState().flight?.pilot ? null : scene.getObjectByName("Player");
    if (me) me.getWorldPosition(tmp);
    const src = rider ? [rider.x, rider.y, rider.z] : me ? [tmp.x, tmp.y, tmp.z] : playerPos;
    const yaw =
      rider?.ry ?? me?.getObjectByName("CharacterVisual")?.parent?.rotation.y ?? playerYaw;
    const x = Math.round(src[0]! * 100) / 100;
    const y = Math.round(src[1]! * 100) / 100;
    const z = Math.round(src[2]! * 100) / 100;
    const ry = Math.round(yaw * 100) / 100;
    const l = last.current;
    const moved =
      Math.abs(x - l.x) + Math.abs(y - l.y) + Math.abs(z - l.z) + Math.abs(ry - l.ry) > 0.01;
    const stale = clock.elapsedTime - l.at > 1;
    if (
      !moved &&
      !animChanged &&
      !gestureChanged &&
      !gearChanged &&
      !seatChanged &&
      !selfieChanged &&
      !stale
    )
      return;

    last.current = { x, y, z, ry, anim, at: clock.elapsedTime };
    lastGear.current = gearKey;
    lastRod.current = gear.rod;
    lastShow.current = gear.trophy?.show;
    lastBoat.current = localBoat;
    lastSeatId.current = seatId;
    if (seatChanged || gearChanged || !!gear.selfie !== !!lastSelfie.current)
      refreshWorldPresence();
    lastSelfie.current = gear.selfie;
    void channel.send({
      type: "broadcast",
      event: "state",
      payload: { id: playerId, name, x, y, z, ry, anim, seatId, ...gear } satisfies RemoteState,
    });
  });

  return (
    <>
      {roster
        .filter((p) => p.id !== playerId && !p.inArena)
        .map((p) => (
          <RemoteAvatar
            key={p.id}
            id={p.id}
            name={p.name}
            userId={p.userId}
            role={p.role}
            adventureBadge={p.adventureBadge}
            avatar={p.avatar}
            avatarModel={p.avatarModel}
            character={p.character}
            register={register}
            riderFrame={riderFrame}
          />
        ))}
    </>
  );
}
