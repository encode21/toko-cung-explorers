import { onPakisShift } from "../touring/pakis-world";
import { translate } from "../touring/pakis";
import { parkingCamera } from "../touring/parking";
import { panoramaCamera, usePanorama } from "../touring/panorama";
import { bowlingCamera } from "../entertainment/bowling";
import { BARISTA, BELT_SPEED, escalatorAt, inMall, LEVEL, MALL } from "../mall/layout";
import {
  applyCinemaIntro,
  cinemaArrival,
  endCinemaIntro,
  useCinemaIntro,
} from "../entertainment/cinema-intro";
import { CINEMA, cinemaSeatView, hallAt, hallSidewalkAt } from "../entertainment/layout";
import { aimIndoorCamera, mountCamera, PITCH_MIN, walkingDistance } from "./walk-camera";
import { useJetSki, advanceJetSki, dismountJetSki, resetJetSki } from "../seribu/jet-ski-ride";
import { JetSkiMount } from "../seribu/JetSkiMount";
import { jetSkiTrim } from "../seribu/jet-ski-motion";
import { updateJetSkiAudio } from "../seribu/jet-ski-audio";
import { sitOnJetSki } from "../avatar/saddle-pose";
import { isLounger } from "../seribu/sunbeds";
import { SERIBU_SEATS } from "../seribu/seats.ts";
import { SPEEDBOAT_DOCKS } from "../seribu/speedboat-docks";
import { inSeribu, SERIBU_DOCK, SERIBU_VENDOR, SERIBU_SEA, SERIBU_DECKS } from "../seribu/model";
import { isMeal } from "../avatar/meal";
import { campPoint, campRestPose, campSeat, GRILL } from "@/game/bromo/camping";
import { useSailingView } from "@/game/fleet/use-voyage";
import { besideRoad } from "@/game/bromo/offroad";
import { useBromoTrip } from "@/game/bromo/trip";
import { createGroundProbe } from "./ground-support";
import { stairAt, stairSpeed, type WalkSurface } from "./stairs";
import { craterLook, craterOrbit, craterPitch, createCraterGaze } from "@/game/bromo/crater-view";
import { decodePet } from "@/game/pets/model";
import { PetMount } from "@/game/pets/PetMount";
import { petFlightBoundary, rideValid } from "@/game/pets/on-foot";
import {
  usePetRide,
  liftPet,
  flightSpeed,
  stopRide,
  wingedMount,
  isGorillaCarry,
  usesJumpPose,
  FLIGHT_PITCH_MIN,
  petFlight,
  limitFlightVelocity,
} from "@/game/pets/ride";
import { sitOnHorse } from "@/game/avatar/saddle-pose";
import { horseRide } from "@/game/bromo/horse";
import { inMandalika, MANDALIKA_DOCK } from "../mandalika/model";
import { inAirport } from "../airport/model";
import { plaza as inMalang, tourFootRecovery, tourRegion } from "../touring/model";
import { landAt } from "../touring/land";
import { elevation, inBromo } from "@/game/bromo/model";
import { gravel } from "@/game/bromo/track";
import { useWorkshop, workshopCamera } from "@/game/vehicles/workshop";
import { monasStop } from "@/game/venues/monas-lift";
import { basketballCamera } from "@/game/venues/basketball-motion";
import { racketCamera, siteAt, ALL_SITES } from "@/game/venues/layout";
import {
  courtFrame,
  useSports,
  ownMatch,
  playingSport,
  sportInput,
  strike,
} from "@/game/venues/sports";
import { footballCamera, footballInput, footballKeys } from "@/game/venues/football-motion";
import { celebrationCamera, FINAL_PLAY, RESULT_DELAY } from "@/game/venues/celebration";
import { homeBay, inBay } from "@/game/garasi/home-bay";
import { halteCameraCeiling } from "@/game/world/halte-camera";
import { useGang, localGangId } from "@/game/gang/store";
import { sameGang } from "@/game/gang/model";
import { applyPrologCamera } from "@/game/prolog/camera";
import { useProlog } from "@/game/prolog/store";
import { completeHomeSleepMotion, endHomeSleep, usePulang } from "@/game/prolog/pulang/steps";
import { useEnergy } from "@/game/energy/store";
import { tiredSpeedFactor } from "@/game/energy/model";
import { isGangPosition, gangFacingAt } from "@/game/gang/store";
import { currentWeather } from "@/game/weather/store";
import { floodSpeedFactor } from "@/game/weather/cycle";
import { floodSurfaceAt } from "@/game/weather/flood-surface";
import { useHomeDesign, changeFloor } from "@/game/home/design-store";
import { homeSpawn } from "@/game/home/design";
import { useEditView } from "@/game/home/edit-view";
import { HOME_ORIGIN, homeRoom, HOME_SOFA, isHomeRoom } from "@/game/home/model";
import { settleSeat } from "./seat-motion";
import { nearbyHomeSeat } from "@/game/home/seats";
import { homeInteractions } from "@/game/home/interaction-layout";
import { createHomeBedMotion, EXPLORER_BED_LIE_Y } from "@/game/home/bed-motion";
import {
  buildingWalkSpeed,
  cancelBuildingWalk,
  touchedBuildingRing,
} from "@/game/interactions/building-walk";
import { cancelHomeExitWalk, homeExitWalkSpeed } from "@/game/home/exit-walk";
import { miniRacePose, miniParticipant, miniCommand, useMinigames } from "@/game/minigames/store";
import { vehicleSeatAnchor } from "@/game/vehicles/definitions";
import { bikeFalls } from "@/game/vehicles/bike-fall";
import { CabinCamera, cabinBody } from "./cabin-camera";
import { CHASE_PITCH, chaseCarSize, rearCabView, setChaseView } from "./chase-camera";
import { CrashCamera } from "./crash-camera";
import { carDriveInput, useCarControls } from "@/game/vehicles/car-controls";
import { useGameSettings } from "@/state/game-settings";
import { tyreWalkSpeed, workingHub } from "@/game/touring/roadside/tyre-work";
import { playerHandover } from "@/game/touring/roadside/handover";
import { roadTremor, shiftCut, speedLens } from "@/game/vehicles/bike-feel";
import { vehiclePerformance } from "@/game/vehicles/performance";
import { useLocalAvatar, modelForGender } from "@/state/local-avatar";
import {
  bikeModel,
  hasCabin,
  rideAnimation,
  standsInJeep,
  vehicleTransitioning,
} from "@/game/vehicles/model";
import { boardingAccess, transitionProgress } from "@/game/vehicles/boarding";
import { BoardingCamera } from "./boarding-camera";
import { mobilityNow } from "@/game/mobility/store";
import {
  boardingOrigin,
  renderedVehicleMotion,
  cancelVehicle,
  cancelVehicleBoarding,
  vehicleBoardingWalkSpeed,
  rideTelemetry,
  impactCamera,
  rideJolt,
} from "@/game/vehicles/runtime";
import {
  ownVehicle,
  syncCarDriver,
  vehicleEngineOn,
  leaveVehicle,
  useVehicleInput,
  renderedVehicles,
  vehicleExits,
  vehicleJumps,
  remoteVehiclePose,
} from "@/game/vehicles/runtime";
import { passengerCameraSide, rideSeatPose, type RidePose } from "@/game/vehicles/model";
/** @jsxImportSource @/game/jsx */
import { sendTruckInput, requestMission } from "@/game/missions/runtime";
import { truckPhysics, renderedTruck } from "@/game/missions/truck-state";
import { type TruckState } from "@/game/missions/truck-model";
import { flightAnimation } from "@/game/avatar/flight-clips";
import { useMobility, releaseCarry, mobilityAvailable } from "@/game/mobility/store";
import { blendCarryMount, createCarryBlend, remoteRenderPose } from "@/game/mobility/render-pose";
import { activePair, passengerPose } from "@/game/mobility/model";
import {
  waterAt,
  diveDepth,
  diveMode,
  swimPhase,
  swimVelocity,
  swimVerticalVelocity,
  SWIM_SPEED,
  SWIM_JUMP_SPEED,
  type SwimPhase,
} from "@/game/swimming/model";
import { MIN_SPLASH_DEPTH } from "@/game/swimming/splash-pool";
import { FishingTackle } from "@/game/fishing/FishingTackle";
import { fishingSite, fightMs, flightMs } from "@/game/fishing/float";
import { closeFishing, fishingAction, useFishing } from "@/game/fishing/store";
import { easyJobAnimation, useEasyJobs } from "@/game/easyjobs/store";
import { HeldFish } from "@/game/fishing/HeldFish";
import { atFishingSpot, TACKLE_VENDOR } from "@/game/fishing/model";
import {
  AIR_ACCEL,
  advanceTakeoff,
  approachVelocity,
  createStrideMeter,
  COYOTE_SECONDS,
  GROUND_ACCEL,
  JUMP_SPEED as JUMP,
  jumpGravity,
  RUN_SPEED as RUN,
  WALK_SPEED as WALK,
} from "./movement";
import { Footprints } from "./Footprints";
import { trackFootprints } from "./footprint-model";
import {
  JUMP_ANTICIPATION_SECONDS,
  JUMP_LANDING_SECONDS,
  isJumpAnimation,
  isHandFreeJump,
} from "@/game/avatar/jump-clips";
import { chooseSpawn, shouldYieldSpawn, spawnPreference } from "./spawn";
import { WALKABLE_POINTS } from "@/game/world/outdoor-layout";
import { PlayerChatBubble } from "@/game/net/PlayerChatBubble";
import { LocalPlayerNameBadge } from "@/game/net/PlayerNameBadge";
import { useGameplayZoom } from "./useGameplayZoom";
import { useCameraZoom } from "./camera-zoom";
import { KioskCameraFocus } from "./kiosk-camera";
import { StoreEntryCamera } from "./store-entry-camera";
import { isPetHouse, PET_CEILING, PET_DOOR } from "@/game/pets/layout";
import { ShowroomEntryCamera, skipShowroomIntro } from "@/game/showroom/entry-camera";
import { ShowroomCatalogCamera } from "@/game/showroom/catalog-camera";
import {
  isShowroomDoorReturn,
  isShowroomRoom,
  isNiagaRoom,
  venueAt,
  onMotorStairs,
} from "@/game/showroom/layout";
import { cancelShowroomWalk, showroomWalkSpeed } from "@/game/showroom/passage";
import { KIOSK } from "@/game/interactions/kiosk";
import { useKioskView } from "@/game/warung/kiosk-view";
import { garageAudio } from "../garasi/garage-audio";
import { gameUiBlocked, useGameUi } from "@/state/game-ui-store";
import { useDungeon, isDungeonRoom } from "@/game/dungeon/store";
import { DungeonParcel } from "@/game/dungeon/DungeonScene";
import { useChannels } from "@/net/channel-store";
import { missionInteraction } from "@/game/missions/runtime";
import { useMissions } from "@/game/missions/store";
import { MissionParcel } from "@/game/missions/MissionParcel";
import { CarriedBoxes } from "@/game/warung/KulakanDeliveryScene";
import { useWorldEditor } from "@/game/editor/store";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CapsuleCollider,
  RigidBody,
  useAfterPhysicsStep,
  useRapier,
  interactionGroups,
  type RapierRigidBody,
} from "@react-three/rapier";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { danceFor, isClubDoorReturn, useClub, stopDanceOnMove } from "@/game/club/store";
import { cancelClubDoorWalk, clubDoorWalkSpeed } from "@/game/club/venue-actions";
import { companionPose } from "@/game/club/performers";
import { clubSeatById } from "@/game/club/venue-layout";
import { connectionId } from "@/net/channel-store";
import { HeldCarton } from "@/game/avatar/HeldCarton";
import { BaseAvatarV2 } from "@/game/avatar/BaseAvatarV2";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { INTERACTABLES } from "@/game/interactions/interactables";
import { dynamicInteractables } from "@/game/interactions/dynamic";
import { isStoreInterior, SPAWN, STORE } from "@/game/world/layout";
import { travelBlocksTeleport, useLoader, useTravelScene } from "@/ui/hud/travel-loader";
import type { SeatSurface } from "@/game/avatar/body-pose";
import {
  BENCH_SEATS,
  benchSitPose,
  PLAYER_VISUAL_DROP,
  surfaceOf,
} from "@/game/world/street-props";
import { isLaunchSeat, placeLaunchSeats } from "@/game/touring/launch";
import { tideTime } from "@/game/swimming/shoreline";
import { waveSeconds } from "@/game/swimming/wave-contact";
import { availableBenchSeat, benchSeatClaims, SHARED_SEATS } from "@/game/world/bench-occupancy";
import { useKeyboard } from "@/game/player/useKeyboard";
import { useMouseDrive } from "@/game/player/useMouseDrive";
import {
  consumeTouchLook,
  getTouchDrive,
  resetTouchDrive,
  useTouchDrive,
} from "@/game/player/touch-drive";
import { truckStickDrive } from "@/game/player/stick-drive";
import { useControls } from "@/game/player/control-state";
import { useGame, type NearbyTarget } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { usePhoto, usePhotoWalk } from "@/game/photo/photo-store";
import { BROMO_SEATS, isBromoSeat } from "@/game/bromo/places";
import { MOUNTAIN_SEATS } from "@/game/mountain/seats";
import { MountainSummitBoard } from "@/game/mountain/MountainSummitBoard";
import { mountainOutfitAvatar } from "@/game/mountain/outfits";
import { Flashlight } from "@/game/mountain/Flashlight";
import { fly } from "@/game/mountain/flights";
import { landHelicopter, useMountain } from "@/game/mountain/store";
import { stowedCargo } from "@/game/delivery/cargo";
import { useDelivery } from "@/game/delivery/store";
import { carryingCarton, warungOrigin, warungSlotAt } from "@/game/warung/model";
import { exitWarung, useWarung } from "@/game/warung/store";
import { WALL_H } from "@/game/warung/room-parts";
import {
  cancelWarungEntry,
  isWarungDoorReturn,
  warungEntryWalkSpeed,
} from "@/game/warung/entrance";
import { WARUNG_COUNTER_CAMERA, WARUNG_COUNTER_TARGET } from "@/game/warung/counter-view";
import {
  YACHT_DOCKS,
  CITY_HELIPAD,
  MOUNTAIN_BOUNDS,
  MOUNTAIN_RESCUE_Y,
  checkpointAt,
  isMountainPosition,
  mountainRespawn,
} from "@/game/mountain/model";
import { photoCameraPose } from "@/game/photo/photo-camera";
import { DEFAULT_AVATAR } from "@/identity/avatar";
import { useProfile } from "@/identity/profile-store";
import { trafficActors, vehicleBlocks } from "@/game/traffic/traffic-runtime";
import {
  canImpact,
  atTrafficHeight,
  impactVelocity,
  HIT_SECONDS,
  INVULNERABILITY,
} from "@/game/traffic/traffic-math";
import { useBodyAction } from "./use-body-action";
import { fightDrift, fightShake } from "../social/fight";
import { FightEffects } from "../social/FightEffects";
import { knockedCarry } from "../vehicles/bike-fall";
import { emptyImpact, ImpactVfx } from "@/game/traffic/ImpactReaction";
import { findNearestWalkablePosition } from "@/game/world/outdoor-layout";
import { BRT_STOPS } from "@/game/world/transjakarta";
import { JAKARTA_WALKABLE, SIDEWALK_Y } from "@/game/world/jakarta";
import { LOW_QUALITY, MOBILE_TABLET } from "@/game/engine/quality";
import { cityColliders } from "@/game/world/near-colliders";
import { updateVisible } from "@/game/world/visual-matrices";
import { footSurfaceAt, footTravel } from "@/game/audio/world-acoustics";
import { playFootstepSfx, playRustleSfx } from "@/game/audio/sfx";
import { inFoliage } from "@/game/world/foliage-contact";
import { updateRideAudio } from "@/game/audio/ride-engine";
import { useBusRide } from "@/game/world/bus-ride";
import { isLrtLanding, useLrtRide } from "@/game/world/lrt-ride";
import { rideEngineKind } from "@/game/audio/ride-engine-params";
import { playerId, remoteStates } from "@/net/useWorldChannel";
import { RodDisplay } from "@/game/fishing/RodDisplay";
import { rodMode } from "@/game/fishing/display";
import { getLocalParcel, setLocalNetAnim, useFishingPose } from "@/net/local-pose";
import {
  consumeSocialHit,
  cancelSocialPoseOnMove,
  cancelChatEmote,
  getActiveChatEmote,
  peekLocalSocialAnim,
  registerChatEmoteGuard,
  registerLocalPose,
  canInteractWithPlayer,
} from "@/game/social/social-actions";

const WALKABLE = [...WALKABLE_POINTS, ...JAKARTA_WALKABLE];

const STAND_Y = PLAYER_VISUAL_DROP;
const CAM_DIST = walkingDistance(1);
const CAM_DIST_IN = 4.4;
const CAM_PITCH = 0.18;
const CAM_MIN_DIST = 0.15;
const PITCH_MAX = 0.78;
const LOOK_YAW_SENS = 0.0055;
const LOOK_PITCH_SENS = 0.0042;
const CAM_COLLIDE_BIAS = 0.28;
const HOME_CAM_YAW = 0.42;
const ROOM_CAM_PITCH = 0.24;
const ROOM_CAM_DISTANCE = 3.1;
const ROOM_PITCH_MAX = 0.68;
const ROOM_CAM_INSET = 0.24;

function playerInsideStore({ x, y, z }: { x: number; y: number; z: number }) {
  const club = useClub.getState();
  return !isDungeonRoom() && !(club.inside && !club.outdoor) && isStoreInterior(x, y, z);
}

// On reconnect the house can remount with a stale outdoor teleport or with no teleport left.
function mountedHomeSpawn(position: [number, number, number]) {
  return useTravelScene.getState().mounted?.art === "rumah"
    ? homeSpawn(position, useHomeDesign.getState())
    : null;
}

function CarriedRod() {
  const rod = useFishingPose((s) => (s.rod?.mode === "carry" ? s.rod : null));
  return rod && <RodDisplay {...rod} />;
}

function PlayerParcels({ animation }: { animation: RefObject<AvatarAnimation | undefined> }) {
  const carrying = useEasyJobs((s) => !!s.kuli?.carrying);
  if (carrying && !isDungeonRoom()) return <HeldCarton name="KuliCarton" animation={animation} />;
  return (
    <>
      {!isDungeonRoom() && <MissionParcel />}
      <CarriedBoxes />
    </>
  );
}

export function Player() {
  const inMatch = useSports(playingSport);
  const miniResult = useMinigames((s) => s.resultAt);
  const trackingMatch = useRef(false);
  const mountainSupport = useRef<number | null>(null);
  const lastVehicle = useRef<
    (RidePose & { id: string; room: string; exit: [number, number, number] | undefined }) | null
  >(null);
  const lastTruck = useRef<TruckState | null>(null);
  // Previous rendered pose for camera tracking and engine audio (mission trucks lack speed).
  const rideMotion = useRef<{ x: number; y: number; z: number; speed: number } | null>(null);
  useEffect(() => () => updateRideAudio(null, 0), []);
  const reverse = useRef({ held: 0 });
  const truckBrakeUntil = useRef(0);
  const suppressedTruck = useRef("");
  const [spawn] = useState(() => {
    const game = useGame.getState();
    const home = mountedHomeSpawn(game.pendingTeleport ?? game.playerPos);
    if (home) return home;
    if (game.pendingTeleport) return game.pendingTeleport;
    if (useLoader.getState().loader?.mode === "scene" && !isDungeonRoom()) return game.playerPos;
    const dungeonSpawn = useDungeon.getState().spawn;
    if (dungeonSpawn) return dungeonSpawn;
    const slot = spawnPreference(connectionId, 9);
    return [
      SPAWN[0] + ((slot % 3) - 1) * 1.1,
      SPAWN[1],
      SPAWN[2] + (Math.floor(slot / 3) - 1) * 1.1,
    ] as [number, number, number];
  });
  const spawnPlacement = useRef({
    placed: false,
    finished: isDungeonRoom() || useLoader.getState().loader?.mode === "scene",
    elapsed: 0,
  });
  const body = useRef<RapierRigidBody>(null);
  // Keep metadata stable so Rapier cannot copy a stale rendered pose back over a teleport.
  const yaw = useRef(0);
  // Followers can use the destination heading before camera interpolation finishes.
  const bodyData = useMemo(() => ({ playerConnection: playerId, orbitYaw: yaw }), []);
  const visual = useRef<THREE.Group>(null);
  const avatarVisual = useRef<THREE.Group>(null);
  const swim = useRef<SwimPhase>("dry");
  const keys = useKeyboard(swim);
  const drive = useMouseDrive();
  const carryBlend = useRef(createCarryBlend());
  const camera = useThree((s) => s.camera);
  const clock = useThree((s) => s.clock);
  const canvas = useThree((s) => s.gl.domElement);
  const boardingCamera = useMemo(() => new BoardingCamera(), []);
  const atVehicleSide = useMobility((state) =>
    state.vehicles?.some(
      (v) =>
        !!boardingAccess(
          v,
          v.occupants.find((s) => s.connectionId === connectionId),
        ),
    ),
  );
  const driveLens = useRef<number | null>(null);
  const bikeLens = useRef(0);
  const cabinCamera = useMemo(() => new CabinCamera(), []);
  const crashCamera = useMemo(() => new CrashCamera(), []);
  const kioskCamera = useMemo(() => new KioskCameraFocus(), []);
  const storeEntryCamera = useMemo(() => new StoreEntryCamera(), []);
  const touringCinema = useCinemaIntro((s) => s.active);
  const cinemaEntry = useMemo(
    () => cinemaArrival(useGame.getState().pendingTeleport === CINEMA.roomSpawn),
    [],
  );
  useEffect(() => endCinemaIntro, []);
  const showroomEntryCamera = useMemo(() => new ShowroomEntryCamera(), []);
  const showroomCatalogCamera = useMemo(() => new ShowroomCatalogCamera(), []);
  useEffect(
    () => () => {
      storeEntryCamera.interrupt();
      cancelShowroomWalk();
      skipShowroomIntro();
    },
    [storeEntryCamera],
  );
  const reducedCameraMotion = useRef(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      reducedCameraMotion.current = media.matches;
    };
    update();
    media.addEventListener("change", update);
    return () => {
      media.removeEventListener("change", update);
      crashCamera.reset();
      crashCamera.matte.dispose();
      if (camera instanceof THREE.PerspectiveCamera) {
        if (driveLens.current !== null) {
          camera.fov = driveLens.current;
          camera.updateProjectionMatrix();
          driveLens.current = null;
        }
        kioskCamera.reset(camera);
      }
    };
  }, [camera, crashCamera, kioskCamera]);

  useGameplayZoom(canvas);
  const { world, rapier } = useRapier();
  const support = useMemo(
    () => createGroundProbe(rapier, world, interactionGroups(1, [0])),
    [rapier, world],
  );
  const surface = useRef({ x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0 });
  const walkSurface = useRef<WalkSurface | null>(null);
  const seatSurface = useRef<SeatSurface | null>(null);
  const stairPitch = useRef(0);
  const rideLookAt = useRef(0);
  const pitch = useRef(isDungeonRoom() ? 0.3 : CAM_PITCH);
  const roomOrbit = useRef({ pitch: ROOM_CAM_PITCH, distance: null as number | null });
  const room = useHomeDesign((s) => homeRoom(s.level));
  const editFloor = useHomeDesign((s) => (s.editing ? s.floor : null));
  const homeCameraBounds = useMemo(
    () =>
      new THREE.Box3(
        new THREE.Vector3(
          HOME_ORIGIN[0] - room.w / 2 + ROOM_CAM_INSET,
          HOME_ORIGIN[1] + ROOM_CAM_INSET,
          HOME_ORIGIN[2] - room.d / 2 + ROOM_CAM_INSET,
        ),
        new THREE.Vector3(
          HOME_ORIGIN[0] + room.w / 2 - ROOM_CAM_INSET,
          HOME_ORIGIN[1] + room.h - ROOM_CAM_INSET,
          HOME_ORIGIN[2] + room.d / 2 - ROOM_CAM_INSET,
        ),
      ),
    [room],
  );

  const warungCameraBounds = useRef(new THREE.Box3());
  const inHalteCamera = useRef(false);
  const halteReframe = useRef(false);
  const camDist = useRef(CAM_DIST);
  const focusLift = useRef(0.42);
  const angling = useFishing((s) => s.open);
  const camPos = useRef(new THREE.Vector3(spawn[0], spawn[1] + 3.4, spawn[2] + CAM_DIST));
  const lookAt = useRef(new THREE.Vector3(...spawn));
  useEffect(
    () =>
      onPakisShift((delta) => {
        translate(camPos.current, delta);
        translate(lookAt.current, delta);
        if (rideMotion.current) translate(rideMotion.current, delta);
      }),
    [],
  );
  // Reused each frame — avoid `new Vector3` / `.clone()` GC pressure on long mobile sessions.
  const scratch = useRef({
    forward: new THREE.Vector3(),
    right: new THREE.Vector3(),
    move: new THREE.Vector3(),
    air: new THREE.Vector3(),
    focus: new THREE.Vector3(),
    ideal: new THREE.Vector3(),
    toCam: new THREE.Vector3(),
    desired: new THREE.Vector3(),
    safeDir: new THREE.Vector3(),
    roomRay: new THREE.Ray(),
  });
  const syncTimer = useRef(0);
  const gait = useRef(0);
  const strideMeter = useMemo(createStrideMeter, []);
  useAfterPhysicsStep((physics) => strideMeter.tick(physics.timestep));
  const walkVelocity = useRef({ x: 0, z: 0 });
  const airTime = useRef(Infinity);
  const stepPhase = useRef(0);
  const stepPosition = useRef<{ x: number; z: number } | null>(null);
  const strideLength = useRef(1.45);
  const heldForTravel = useRef(false);
  const piloting = useRef(false);
  const warungRescueAt = useRef(0);
  const beforeSeatView = useRef({ yaw: 0, pitch: CAM_PITCH });
  const cinemaEye = useRef<ReturnType<typeof cinemaSeatView> | null>(null);
  const lastSeat = useRef<(typeof BENCH_SEATS)[number] | null>(null);
  const avatarAnimation = useRef<AvatarAnimation | undefined>(undefined);
  const bedMotion = useRef<ReturnType<typeof createHomeBedMotion> | null>(null);
  const impact = useRef(emptyImpact());
  const bodyAction = useBodyAction(
    playerId,
    avatarVisual,
    () => ({
      age: (clock.elapsedTime - impact.current.at) * 1000,
      back: impact.current.back,
    }),
    gait,
  );
  /** On foot with both hands free. */
  const canFight = useRef(false);
  const fightable = useRef(false);
  const jump = useRef({ anticipation: 0, landing: 0, wasAirborne: false });
  const fallSpeed = useRef(0);
  const touchdown = useRef({ at: -Infinity, force: 0 });
  const safetyShape = useMemo(() => new rapier.Capsule(0.43, 0.37), [rapier]);
  const cameraShape = useMemo(() => new rapier.Ball(0.18), [rapier]);
  const cameraRotation = useMemo(() => ({ x: 0, y: 0, z: 0, w: 1 }), []);
  const profile = useProfile((s) => s.profile);
  const hideBlade = useGameSettings((s) => !!profile && s.hiddenKalderaBlades.includes(profile.id));
  const fitting = useHud((s) => s.mallFitting);
  const appearanceDraft = useProfile((s) => s.appearanceDraft);
  const selection = useLocalAvatar();
  const localTrial = fitting ? null : modelForGender(selection, appearanceDraft?.explorer?.gender);
  const outfit = useMountain((s) => s.outfit);
  const watchingConcert = useGame((s) => s.sittingBenchId?.startsWith("concert-seat-") ?? false);
  const mountainRegion = useGame((s) => isMountainPosition(s.playerPos[0], s.playerPos[2]));
  const activeOutfit = mountainRegion && !appearanceDraft ? outfit : null;
  const avatar = useMemo(
    () => mountainOutfitAvatar(appearanceDraft ?? profile?.avatar ?? DEFAULT_AVATAR, activeOutfit),
    [appearanceDraft, profile?.avatar, activeOutfit],
  );
  const sailing = useSailingView();
  const jetSki = useJetSki((s) => s.ride);
  const petMount = usePetRide((s) => s.look);
  const mountView = useMemo(
    () => (petMount ? mountCamera(decodePet(petMount).kind) : null),
    [petMount],
  );
  const heldByGorilla = isGorillaCarry(petMount);
  const mountLabels = useRef<THREE.Group>(null);
  const onHorse = useBromoTrip((s) => s.horse);
  // The avatar is hidden inside the bus or LRT; its name must not stay behind on the street.
  const onBus = useBusRide((s) => s.riding);
  const onLrt = useLrtRide((s) => s.trip !== null);
  const inTransit = onBus || onLrt;

  function updateRoomCamera(
    p: { x: number; y: number; z: number },
    delta: number,
    bounds: THREE.Box3,
    tvFocus?: readonly [number, number, number],
  ) {
    const orbit = roomOrbit.current;
    const v = scratch.current;
    const follow = orbit.distance === null ? 1 : 1 - Math.exp(-10 * delta);
    const height = THREE.MathUtils.lerp(lookAt.current.y, p.y + 0.55, follow);
    const focus = lookAt.current.set(tvFocus?.[0] ?? p.x, height, tvFocus?.[2] ?? p.z);
    bounds.clampPoint(focus, focus);
    const boomPitch = Math.max(0, orbit.pitch);
    const horizontal = Math.cos(boomPitch);
    const direction = v.toCam.set(
      Math.sin(yaw.current) * horizontal,
      Math.sin(boomPitch),
      Math.cos(yaw.current) * horizontal,
    );

    // Keep the near plane inside the room even at the door opening, then sweep against furniture.
    const boundary = v.roomRay.set(focus, direction).intersectBox(bounds, v.ideal);
    const distance = Math.min(
      (tvFocus ? 2.05 : ROOM_CAM_DISTANCE) * useCameraZoom.getState().distance,
      boundary ? focus.distanceTo(boundary) : 0,
    );
    const hit =
      distance > 0 &&
      world.castShape(
        focus,
        cameraRotation,
        direction,
        cameraShape,
        0,
        distance,
        true,
        rapier.QueryFilterFlags.ONLY_FIXED | rapier.QueryFilterFlags.EXCLUDE_SENSORS,
      );
    const clear = hit ? Math.max(0, hit.time_of_impact - 0.06) : distance;
    // Shorten immediately at a solid object and ease back out after the path clears.
    orbit.distance = Math.min(clear, THREE.MathUtils.lerp(orbit.distance ?? clear, clear, follow));
    camPos.current.copy(focus).addScaledVector(direction, orbit.distance);
    camera.position.copy(camPos.current);
    aimIndoorCamera(camera, v.ideal.copy(camPos.current).sub(direction), orbit.pitch);
    if (visual.current) visual.current.visible = orbit.distance > 0.75;
  }

  useEffect(() => {
    useControls.getState().setPlayerReady(true);
    registerLocalPose(() => {
      const p = body.current?.translation();
      return p
        ? {
            x: p.x,
            y: p.y,
            z: p.z,
            ry: visual.current?.rotation.y ?? 0,
            down: !canFight.current,
            air: jump.current.wasAirborne,
            busy: !fightable.current,
          }
        : null;
    });
    registerChatEmoteGuard(() => {
      const rb = body.current;
      if (!rb || !useChannels.getState().playing) return "Tunggu sampai karakter siap.";
      const game = useGame.getState();
      const hud = useHud.getState();
      if (useDungeon.getState().transition || game.pendingTeleport)
        return "Tunggu sampai perpindahan selesai.";
      if (useJetSki.getState().ride) return "Turun dari jet ski dulu untuk memakai emote.";
      if (swim.current !== "dry") return "Keluar dari air dulu untuk memakai emote.";
      if (usePulang.getState().sleepMode === "resort") return "Bangun dulu untuk memakai emote.";
      if (game.sitting) return "Berdiri dari bangku dulu untuk memakai emote.";
      if (clock.elapsedTime - impact.current.at < HIT_SECONDS)
        return "Tunggu sampai karakter pulih.";
      if (
        game.overlay !== "none" ||
        hud.sheet !== null ||
        hud.principalPanel !== null ||
        useWorldEditor.getState().mode === "EDITOR"
      )
        return "Tutup panel lain dulu untuk memakai emote.";
      const velocity = rb.linvel();
      if (
        useControls.getState().jumpQueued ||
        Math.abs(velocity.y) > 0.55 ||
        isJumpAnimation(avatarAnimation.current)
      )
        return "Tunggu sampai karakter mendarat.";
      const key = keys.current;
      const touch = getTouchDrive();
      if (
        key.forward ||
        key.back ||
        key.left ||
        key.right ||
        (drive.current.active && Math.abs(drive.current.throttle) > 0.02) ||
        (touch.active && Math.hypot(touch.moveX, touch.moveY) > 0.02) ||
        Math.hypot(velocity.x, velocity.z) > 0.25
      )
        return "Berhenti bergerak dulu untuk memakai emote.";
      return null;
    });
    trafficActors.set("player", {
      position: () =>
        useClub.getState().inside && !useClub.getState().outdoor
          ? null
          : (body.current?.translation() ?? null),
      hit: (vehicle, now) => {
        const rb = body.current;
        if (
          !rb ||
          // Roads in the hills lie far above the city, so measure from the vehicle.
          !atTrafficHeight({
            ...rb.translation(),
            y: rb.translation().y - (vehicle.y ?? 0),
          }) ||
          activePair(useMobility.getState().carries, playerId)?.passenger === playerId ||
          useMobility.getState().flying ||
          !!ownVehicle() ||
          (useClub.getState().inside && !useClub.getState().outdoor) ||
          !canImpact(now, impact.current.at)
        )
          return false;
        const p = rb.translation();
        const kind = vehicle.kind === "truck" ? "truck" : "car";
        const velocity = impactVelocity(p, { ...vehicle, kind });
        impact.current = {
          at: now,
          x: p.x,
          z: p.z,
          vx: velocity.x,
          vz: velocity.z,
          vy: velocity.y,
          kind,
          recovered: false,
        };
        useGame.getState().setSitting(false);
        // Saat terpental/jatuh: lepas static supaya tidak tersangkut bangku/trotoar.
        rb.collider(0).setCollisionGroups(interactionGroups(1, [0]));
        rb.setLinvel(velocity, true);
        if (visual.current) visual.current.rotation.y = Math.atan2(velocity.x, velocity.z);
        return true;
      },
    });
    return () => {
      registerLocalPose(null);
      resetJetSki();
      updateJetSkiAudio(null);
      registerChatEmoteGuard(null);
      setLocalNetAnim(undefined);
      endHomeSleep();
      useControls.getState().consumeJump();
      useControls.getState().setPlayerReady(false);
      cancelBuildingWalk();
      cancelHomeExitWalk();
      cancelWarungEntry();
      cancelClubDoorWalk();
      cancelVehicleBoarding();
      trafficActors.delete("player");
    };
  }, [clock, drive, keys]);

  const gaze = useMemo(createCraterGaze, []);
  const cameraOpen = useHud((s) => s.sheet === "camera");
  const bowling = useHud((s) => s.sheet === "bowling");
  const selfieMode = usePhoto((s) => s.mode === "selfie");
  function aimPhoto(
    p: { x: number; y: number; z: number },
    heading: number,
    side = 0,
    rideId?: string,
    inCabin = false,
    driving = false,
  ) {
    const photo = usePhoto.getState();
    if (useHud.getState().parkingPhoto) {
      if (!parkingCamera(camera, p.x, p.z, photo.yaw, photo.pitch, photo.zoom)) {
        useHud.getState().setSheet(null);
        return;
      }
      if (visual.current) visual.current.visible = true;
      if (!photo.ready) usePhoto.setState({ ready: true });
      return;
    }
    const v = scratch.current;
    if (visual.current) visual.current.visible = photo.mode === "selfie";
    photoCameraPose(
      p,
      heading,
      photo.mode,
      photo.yaw,
      photo.pitch,
      v.ideal,
      v.focus,
      side,
      inCabin,
      driving,
    );
    // Selfie uses the same collision hull as the gameplay orbit camera.
    if (photo.mode === "selfie" && !inCabin) {
      v.toCam.copy(v.ideal).sub(v.focus);
      const distance = v.toCam.length();
      v.toCam.normalize();
      const obstruction = world.castShape(
        v.focus,
        cameraRotation,
        v.toCam,
        cameraShape,
        0,
        distance,
        true,
        undefined,
        undefined,
        undefined,
        body.current ?? undefined,
        (collider) => {
          const data = collider.parent()?.userData as
            { cameraPassThrough?: boolean; rideId?: string } | undefined;
          return !data?.cameraPassThrough && (!rideId || data?.rideId !== rideId);
        },
      );
      if (obstruction)
        v.ideal
          .copy(v.focus)
          .addScaledVector(
            v.toCam,
            Math.max(CAM_MIN_DIST, obstruction.time_of_impact - CAM_COLLIDE_BIAS),
          );
    }
    camera.position.copy(v.ideal);
    camera.lookAt(v.focus);
    if (!photo.ready) usePhoto.setState({ ready: true });
  }

  useFrame(gaze.restore, -2);
  useFrame(({ clock, size }, rawDelta) => {
    strideMeter.beginFrame();
    // Only the walking branch below turns these on.
    canFight.current = fightable.current = false;
    const leftSlope = walkSurface.current !== null;
    walkSurface.current = seatSurface.current = null;
    gaze.set(0, 0);
    crashCamera.reset();
    const delta = Math.min(rawDelta, 0.05);
    const rb = body.current;
    if (!rb) return;
    // Only the walking branch below carries this over, so seats, rides and teleports start from rest.
    const lastWalk = walkVelocity.current;
    walkVelocity.current = { x: 0, z: 0 };
    const ridingVehicle = ownVehicle();
    if (usePetRide.getState().look && !rideValid()) {
      stopRide();
      rb.setGravityScale(1, true);
    }
    syncCarDriver(ridingVehicle);
    const service = useWorkshop.getState().service;
    const cabin =
      !service &&
      ridingVehicle &&
      useHud.getState().sheet !== "camera" &&
      useVehicleInput.getState().cabinVehicleId === ridingVehicle.id
        ? cabinBody(ridingVehicle.id)
        : undefined;
    if (!cabin) cabinCamera.reset();
    const carSize = ridingVehicle && chaseCarSize(ridingVehicle.model);
    if (
      !cabin &&
      (!carSize || service || reducedCameraMotion.current) &&
      driveLens.current !== null &&
      camera instanceof THREE.PerspectiveCamera
    ) {
      camera.fov = driveLens.current;
      camera.updateProjectionMatrix();
      driveLens.current = null;
      bikeLens.current = 0;
    }
    if (service && !useGame.getState().pendingTeleport) {
      if (rideMotion.current) {
        rideMotion.current = null;
        Object.assign(rideTelemetry, { speed: 0, gear: "N", rpm: 0 });
      }
      updateRideAudio(null, delta);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      if (visual.current) visual.current.visible = false;
      workshopCamera(camera, service.lot);
      return;
    }
    // Hold the current pose while the loader covers travel or waits for a destination.
    if (travelBlocksTeleport()) {
      if (useJetSki.getState().ride) updateJetSkiAudio(null);
      storeEntryCamera.interrupt();
      cancelBuildingWalk();
      cancelHomeExitWalk();
      cancelWarungEntry();
      cancelClubDoorWalk();
      cancelVehicleBoarding();
      if (!heldForTravel.current) {
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setEnabled(false);
        heldForTravel.current = true;
      }
      return;
    }
    const trip = useMountain.getState().flight;
    if (trip?.pilot && !useGame.getState().pendingTeleport) {
      const p = trip.pilot;
      if (!piloting.current) {
        piloting.current = true;
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setEnabled(false);
        heldForTravel.current = true;
        setLocalNetAnim(undefined);
      }
      if (visual.current) visual.current.visible = false;
      const height = (x: number, z: number) => {
        const hit = world.castRay(
          new rapier.Ray({ x, y: 220, z }, { x: 0, y: -1, z: 0 }),
          230,
          true,
          rapier.QueryFilterFlags.ONLY_FIXED | rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        );
        return hit ? 220 - hit.timeOfImpact : -10;
      };
      const locked =
        gameUiBlocked() || !!useHud.getState().sheet || useGame.getState().overlay !== "none";
      if (
        Date.now() >= p.deadline ||
        fly(
          p,
          delta,
          keys.current,
          getTouchDrive(),
          useMobility.getState().vertical,
          locked,
          height,
        )
      ) {
        landHelicopter(trip);
        return;
      }
      const dx = Math.sin(p.cameraYaw),
        dz = Math.cos(p.cameraYaw);
      camera.position.set(p.x - dx * 14, p.y + 7, p.z - dz * 14);
      camera.lookAt(p.x + dx * 3, p.y + 0.45, p.z + dz * 3);
      syncTimer.current += delta;
      if (syncTimer.current > 0.08) {
        syncTimer.current = 0;
        useGame.getState().setPlayerPos([p.x, p.y + 0.83, p.z], false, p.yaw);
      }
      return;
    }
    // The boat owns the camera. Keep the return point and saved position on land.
    if (sailing && !useGame.getState().pendingTeleport) {
      if (!heldForTravel.current) {
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setEnabled(false);
        heldForTravel.current = true;
        cancelChatEmote();
        setLocalNetAnim(undefined);
      }
      useControls.getState().consumeJump();
      if (visual.current) visual.current.visible = false;
      return;
    }
    // On a pony in Bromo: HorseRide films, the player follows and gets off where it stops.
    if (useBromoTrip.getState().horse && !useGame.getState().pendingTeleport) {
      if (!heldForTravel.current) {
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setEnabled(false);
        heldForTravel.current = true;
        cancelChatEmote();
        setLocalNetAnim("RideBike");
        jump.current = { anticipation: 0, landing: 0, wasAirborne: false };
        stepPosition.current = null;
        gait.current = 0;
      }
      useControls.getState().consumeJump();
      const p = horseRide.pony;
      const y = p.y + STAND_Y;
      rb.setTranslation({ x: p.x, y, z: p.z }, true);
      // Seed the walking camera at each cut, including a skip. Otherwise the orbit
      // flies in from the parking lot hundreds of metres behind the rider.
      yaw.current = p.yaw - Math.PI;
      pitch.current = CAM_PITCH;
      lookAt.current.set(p.x, y + focusLift.current, p.z);
      camPos.current.set(
        p.x - Math.sin(p.yaw) * CAM_DIST,
        y + 1.65,
        p.z - Math.cos(p.yaw) * CAM_DIST,
      );
      syncTimer.current = 1;
      if (visual.current) {
        visual.current.visible = false;
        visual.current.parent?.position.set(p.x, y, p.z);
        visual.current.rotation.y = p.yaw;
      }
      return;
    }
    const landing = piloting.current;
    piloting.current = false;
    if (heldForTravel.current) {
      rb.setEnabled(true);
      heldForTravel.current = false;
    }
    if (useWorldEditor.getState().mode === "EDITOR") {
      storeEntryCamera.interrupt();
      cancelBuildingWalk();
      cancelHomeExitWalk();
      cancelWarungEntry();
      cancelClubDoorWalk();
      cancelVehicleBoarding();
      updateRideAudio(null, delta);
      cancelChatEmote();
      setLocalNetAnim(undefined);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      return;
    }
    // Seated in the bus or LRT: its own camera has the view until the drop-off teleport.
    if (
      (useBusRide.getState().riding || useLrtRide.getState().trip) &&
      !useGame.getState().pendingTeleport
    ) {
      storeEntryCamera.interrupt();
      cancelBuildingWalk();
      cancelHomeExitWalk();
      cancelWarungEntry();
      cancelClubDoorWalk();
      cancelVehicleBoarding();
      updateRideAudio(null, delta);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      if (visual.current) visual.current.visible = false;
      return;
    }

    const race = useGame.getState().pendingTeleport ? null : miniRacePose();
    const mini = miniParticipant();
    if (
      race &&
      useControls.getState().consumeJump() &&
      useMinigames.getState().round?.phase === "running" &&
      !gameUiBlocked()
    )
      void miniCommand("jump");
    const mobility = useMobility.getState();
    const pair = activePair(mobility.carries, playerId);
    const carrierState = pair?.passenger === playerId ? remoteStates.get(pair.carrier) : undefined;
    const carrier =
      carrierState && sameGang(localGangId(), carrierState.gangId) ? carrierState : undefined;
    const carried = !!carrier && mobilityAvailable();
    const flying = mobility.flying && mobilityAvailable();
    if (pair && (!mobilityAvailable() || (pair.passenger === playerId && !carrier))) releaseCarry();
    const sheetLocked =
      useHud.getState().sheet !== null || useHud.getState().principalPanel !== null;

    // Pukulan dari pemain lain — Fall sama seperti ketabrak mobil.
    const delivery = useMissions.getState().session.active;
    const drivingTruck =
      delivery?.truck?.driver === playerId && delivery.id !== suppressedTruck.current
        ? delivery.truck
        : null;
    if (delivery?.id === suppressedTruck.current) {
      sendTruckInput({ throttle: 0, steer: 0, brake: true });
      if (!useMissions.getState().pending) requestMission("cancel");
    }
    const social = consumeSocialHit();
    if (
      !isDungeonRoom() &&
      !(useClub.getState().inside && !useClub.getState().outdoor) &&
      !carried &&
      !flying &&
      !drivingTruck &&
      !ridingVehicle &&
      !useJetSki.getState().ride &&
      !mini &&
      social &&
      canImpact(clock.elapsedTime, impact.current.at)
    ) {
      impact.current = {
        at: clock.elapsedTime,
        x: rb.translation().x,
        z: rb.translation().z,
        vx: social.vx,
        vz: social.vz,
        vy: social.vy,
        kind: "car",
        // Player hits keep floor contacts. Get up where we land, even outside the old town.
        recovered: social.source !== "traffic",
        ...(social.back ? { back: true } : {}),
      };
      useGame.getState().setSitting(false);
      rb.collider(0).setCollisionGroups(interactionGroups(1, [0]));
      rb.setLinvel({ x: social.vx, y: social.vy, z: social.vz }, true);
      // Kicked from the front, they land on their back and still face the other one.
      const turn = social.back ? -1 : 1;
      if (visual.current)
        visual.current.rotation.y = Math.atan2(turn * social.vx, turn * social.vz);
    }

    const hitAge = clock.elapsedTime - impact.current.at;
    const recovering = hitAge < HIT_SECONDS;
    const game = useGame.getState();
    const prolog = useProlog.getState();
    const position = rb.translation();
    const gallery = venueAt(position.x, position.z);
    const inPetHouse = isPetHouse(position.x, position.z);
    const inShowroom = gallery !== null || inPetHouse;
    showroomEntryCamera.observe(
      gallery?.id === "motor" &&
        useChannels.getState().playing &&
        !game.pendingTeleport &&
        game.overlay === "none" &&
        !sheetLocked,
      reducedCameraMotion.current,
    );
    const faceStorefront =
      storeEntryCamera.observe(position, {
        inside: playerInsideStore(position),
        continuous:
          !inShowroom &&
          !game.pendingTeleport &&
          position.y >= 0 &&
          position.y < STORE.wallHeight - STAND_Y,
        reducedMotion: reducedCameraMotion.current,
        delta: rawDelta,
        canPlay:
          useChannels.getState().playing &&
          !useDungeon.getState().transition &&
          !(prolog.presenting && prolog.data?.step === "reveal") &&
          game.overlay === "none" &&
          !game.pendingTeleport &&
          !game.sitting &&
          !sheetLocked &&
          !recovering &&
          !useMountain.getState().flight &&
          !flying &&
          !carried &&
          !race &&
          !drivingTruck &&
          !ridingVehicle,
      }) === "exit";
    if (faceStorefront) {
      yaw.current = 0;
      pitch.current = CAM_PITCH;
    }
    if (
      game.pendingTeleport ||
      recovering ||
      flying ||
      carried ||
      mini ||
      drivingTruck ||
      ridingVehicle
    ) {
      cancelBuildingWalk();
      cancelHomeExitWalk();
      cancelWarungEntry();
      cancelClubDoorWalk();
      cancelVehicleBoarding();
      cancelShowroomWalk();
    }
    const { inside: warungRoom, serviceView } = useWarung.getState();
    const overlayLocked = gameUiBlocked() || game.overlay !== "none";
    const preview = cinemaEntry(
      clock.elapsedTime,
      !!useLoader.getState().loader || !!game.pendingTeleport,
      !overlayLocked &&
        !sheetLocked &&
        !game.pendingTeleport &&
        !ridingVehicle &&
        !game.sitting &&
        !recovering &&
        !reducedCameraMotion.current,
    );
    const movementBlocked =
      preview !== null ||
      !useChannels.getState().playing ||
      useDungeon.getState().transition ||
      editFloor !== null ||
      (warungRoom !== null && serviceView) ||
      recovering ||
      !!useMountain.getState().flight ||
      carried ||
      !!race;
    const locked = movementBlocked || overlayLocked || sheetLocked;
    // Only the camera's own stick can bypass its modal lock. All normal shortcuts stay blocked.
    const photoWalk =
      !movementBlocked &&
      !flying &&
      !game.sitting &&
      game.overlay === "none" &&
      useHud.getState().sheet === "camera" &&
      !useHud.getState().principalPanel &&
      !gameUiBlocked(1) &&
      !useHud.getState().parkingPhoto &&
      !usePhoto.getState().preview &&
      !usePhoto.getState().busy;
    // DEV/world teleports must move the rigidbody — zustand playerPos alone is display sync.
    if (game.pendingTeleport) {
      // The destination's walls take one physics step to become solid again.
      if (!cityColliders.update(game.pendingTeleport)) return;
      resetJetSki();
      updateJetSkiAudio(null);
      cancelSocialPoseOnMove();
      roomOrbit.current.distance = null;
      endHomeSleep();
      bedMotion.current = null;
      if (avatarVisual.current) avatarVisual.current.position.y = 0;
      if (mini) void miniCommand("leave");
      if (ridingVehicle) cancelVehicle();
      lastVehicle.current = null;
      if (visual.current) visual.current.rotation.set(0, visual.current.rotation.y, 0, "XYZ");
      rb.setGravityScale(1, true);
      rb.collider(0).setCollisionGroups(interactionGroups(1, [0, 2]));
      if (drivingTruck && delivery) {
        suppressedTruck.current = delivery.id;
        sendTruckInput({ throttle: 0, steer: 0, brake: true }, true);
        requestMission("cancel");
        lastTruck.current = null;
      }
      releaseCarry();
      const arrival = mountedHomeSpawn(game.pendingTeleport) ?? game.pendingTeleport;
      // The Bromo terrain is available only after the destination scene has mounted.
      const target =
        game.mapSpawn && inBromo(arrival[0], arrival[2]) ? besideRoad(arrival) : arrival;
      // Elevated destinations keep exact Y; ground snaps stay walkable.
      const elevated = target[1] > STAND_Y + 1;
      const mountainTarget = isMountainPosition(target[0], target[2]);
      const helipadTarget =
        Math.hypot(target[0] - CITY_HELIPAD.spawn[0], target[2] - CITY_HELIPAD.spawn[2]) < 1;
      // Warung rooms are off the city grid: snapping to the nearest city walkway drops the player in the void.
      const warungTarget = warungSlotAt(target[0], target[2]) >= 0;
      const targetSite = siteAt(target[0], target[2]);
      const targetHall = hallAt(...target);
      const sidewalkHall = hallSidewalkAt(...target);
      if (targetHall || sidewalkHall) {
        const facing = targetHall ? targetHall.facing : -sidewalkHall!.facing;
        yaw.current = facing === 1 ? 0 : Math.PI;
        if (visual.current) visual.current.rotation.y = yaw.current + Math.PI;
      }
      const targetGate = ALL_SITES.find(
        (v) => Math.hypot(target[0] - v.returnPoint[0], target[2] - v.returnPoint[2]) < 0.1,
      );
      if (targetSite || isPetHouse(target[0], target[2])) yaw.current = 0;
      const cityPier = SPEEDBOAT_DOCKS.city.spawn;
      if (target[0] === cityPier[0] && target[2] === cityPier[2]) {
        yaw.current = -Math.PI / 2;
        if (visual.current) visual.current.rotation.y = Math.PI / 2;
      }
      if (target[0] === SERIBU_DOCK.spawn[0] && target[2] === SERIBU_DOCK.spawn[2]) {
        yaw.current = Math.PI;
        if (visual.current) visual.current.rotation.y = 0;
      }
      if (target[0] === MANDALIKA_DOCK.spawn[0] && target[2] === MANDALIKA_DOCK.spawn[2]) {
        yaw.current = 0;
        if (visual.current) visual.current.rotation.y = Math.PI;
      }
      if (targetGate && isHomeRoom(position.x, position.z)) {
        yaw.current = targetGate.yaw;
        if (visual.current) visual.current.rotation.y = yaw.current + Math.PI;
      }
      const monas = monasStop(target);
      if (monas >= 0) yaw.current = monas === 1 ? 0 : Math.PI;
      const exact =
        landing ||
        [YACHT_DOCKS.city.spawn, SPEEDBOAT_DOCKS.city.spawn].some(
          ([x, , z]) => Math.hypot(target[0] - x, target[2] - z) < 0.1,
        ) ||
        !!targetHall ||
        !!targetSite ||
        monas >= 0 ||
        !!targetGate ||
        elevated ||
        inSeribu(target[0], target[2]) ||
        inMandalika(target[0], target[2]) ||
        inAirport(target[0], target[2]) ||
        tourRegion(target[0], target[2]) ||
        inBromo(target[0], target[2]) ||
        mountainTarget ||
        helipadTarget ||
        BRT_STOPS.some((s) => Math.hypot(target[0] - s.board[0], target[2] - s.board[2]) < 0.1) ||
        isLrtLanding(target[0], target[2]) ||
        warungTarget ||
        isGangPosition(target[0], target[2]) ||
        isShowroomRoom(target[0], target[2]) ||
        isPetHouse(target[0], target[2]) ||
        isNiagaRoom(target[0], target[2]) ||
        // Home rooms (F5 prolog) are off the city grid too; snapping drops the player into the void.
        isHomeRoom(target[0], target[2]);
      swim.current = "dry";
      mountainSupport.current = mountainTarget ? target[1] - STAND_Y : null;
      const underground = target[1] < -5;
      jump.current = { anticipation: 0, landing: 0, wasAirborne: false };
      cancelChatEmote();
      spawnPlacement.current.finished = true;
      lastSeat.current = null;
      carryBlend.current.id = null;
      drive.current = { active: false, throttle: 0, turn: 0 };
      for (const key of Object.keys(keys.current) as (keyof typeof keys.current)[])
        keys.current[key] = false;
      impact.current = emptyImpact();
      useControls.setState({ jumpQueued: false, dive: null });
      rb.collider(0).setCollisionGroups(interactionGroups(1, [0, 2]));
      // Account for the raised sidewalk so the bottom of the safety capsule clears the paving.
      const ground = sidewalkHall || game.mapSpawn ? SIDEWALK_Y : 0;
      const blocked = (p: { x: number; z: number }) =>
        vehicleBlocks(p) ||
        Boolean(
          world.intersectionWithShape(
            { x: p.x, y: ground + 0.88, z: p.z },
            cameraRotation,
            safetyShape,
            undefined,
            undefined,
            undefined,
            rb,
          ),
        );
      const targetXZ = { x: target[0], z: target[2] };
      // Older saves can land in a seat or in the now closed entrance.
      const resetHall = targetHall && blocked(targetXZ) ? targetHall.roomSpawn : null;
      const safe = resetHall
        ? { x: resetHall[0], z: resetHall[2] }
        : exact ||
            underground ||
            ((game.mapSpawn ||
              sidewalkHall ||
              isWarungDoorReturn(target) ||
              isClubDoorReturn(target) ||
              isShowroomDoorReturn(target) ||
              (target[0] === PET_DOOR[0] && target[2] === PET_DOOR[2])) &&
              !blocked(targetXZ))
          ? targetXZ
          : (findNearestWalkablePosition(targetXZ, blocked, WALKABLE) ?? targetXZ);
      const y = resetHall ? resetHall[1] : exact || underground ? target[1] : STAND_Y + ground;
      if (isGangPosition(target[0], target[2])) yaw.current = gangFacingAt(target[0], target[2]);
      const before = rb.translation();
      const offset = scratch.current.move.set(safe.x - before.x, y - before.y, safe.z - before.z);
      camPos.current.add(offset);
      lookAt.current.add(offset);
      rb.setTranslation({ x: safe.x, y, z: safe.z }, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      useGame.setState({
        pendingTeleport: null,
        mapSpawn: false,
        playerPos: [safe.x, y, safe.z],
        playerGrounded: false,
        inside: playerInsideStore({ x: safe.x, y, z: safe.z }),
        sitting: false,
        sittingBenchId: null,
      });
      gait.current = 0;
      avatarAnimation.current = undefined;
      setLocalNetAnim(undefined);
      return;
    }
    const ski = useJetSki.getState().ride;
    if (ski) {
      const p = ski.pose;
      const jumping = useControls.getState().consumeJump();
      const key = keys.current;
      if (
        ski.exiting ||
        flying ||
        carried ||
        recovering ||
        !!ridingVehicle ||
        !inSeribu(position.x, position.z)
      ) {
        const [x, y, z] = dismountJetSki(ski);
        updateJetSkiAudio(null);
        resetTouchDrive();
        rb.setGravityScale(1, true);
        rb.collider(0).setCollisionGroups(interactionGroups(1, [0, 2]));
        rb.setTranslation({ x, y, z }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        if (visual.current) visual.current.rotation.set(0, p.yaw, 0, "XYZ");
        swim.current = y < SERIBU_SEA ? "swim" : "dry";
        avatarAnimation.current = swim.current === "swim" ? "Swim" : undefined;
        setLocalNetAnim(avatarAnimation.current);
        game.setPlayerPos([x, y, z], false, p.yaw);
        return;
      }
      if (ski.starting) {
        ski.starting = false;
        cancelSocialPoseOnMove();
        cancelChatEmote();
        stopDanceOnMove();
        resetTouchDrive();
        swim.current = "dry";
        useControls.setState({ dive: null });
        stepPosition.current = null;
        gait.current = 0;
        jump.current = { anticipation: 0, landing: 0, wasAirborne: false };
        game.setNearby(null);
        rb.collider(0).setCollisionGroups(interactionGroups(1, []));
        rb.setGravityScale(0, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        syncTimer.current = 1;
        yaw.current = p.yaw + Math.PI;
        pitch.current = 0.35;
        rideLookAt.current = 0;
      }
      const paused = locked || document.hidden;
      const stick = getTouchDrive();
      const braking = paused || key.jump || jumping || useControls.getState().brakeHeld;
      const throttle = braking
        ? 0
        : stick.active
          ? -stick.moveY
          : Number(key.forward) - Number(key.back);
      const steer = paused
        ? 0
        : stick.active
          ? stick.moveX
          : Number(key.right || key.yawRight) - Number(key.left || key.yawLeft);
      const dt = Math.min(rawDelta, 0.1);
      advanceJetSki(ski, throttle, steer, braking, dt);
      updateJetSkiAudio(paused ? null : p.speed, throttle);
      const trim = jetSkiTrim(p);
      const y = trim.y + STAND_Y;
      rb.setTranslation({ x: p.x, y, z: p.z }, true);
      if (visual.current) {
        visual.current.parent?.position.set(p.x, y, p.z);
        visual.current.visible = true;
        visual.current.rotation.set(trim.pitch, p.yaw, trim.roll, "YXZ");
      }
      setLocalNetAnim("JetSki:" + ski.index);
      syncTimer.current += dt;
      if (syncTimer.current >= 0.08) {
        syncTimer.current = 0;
        game.setPlayerPos([p.x, y, p.z], false, p.yaw);
      }
      if (useHud.getState().sheet === "camera") {
        aimPhoto({ x: p.x, y, z: p.z }, p.yaw);
        return;
      }
      // Chase the heading, allowing a temporary drag to look around while underway.
      const look = consumeTouchLook();
      const mouse = drive.current;
      const turn = paused ? 0 : (mouse.active ? mouse.turn * dt * 2.4 : 0) - look.x * LOOK_YAW_SENS;
      const tilt = paused ? 0 : look.y * LOOK_PITCH_SENS - (mouse.active ? mouse.throttle * dt : 0);
      if (turn || tilt) rideLookAt.current = performance.now();
      if (performance.now() - rideLookAt.current > 1200) {
        const angle = p.yaw + Math.PI - yaw.current;
        yaw.current += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-7 * dt));
      }
      yaw.current += turn;
      pitch.current = THREE.MathUtils.clamp(pitch.current + tilt, 0.14, 0.91);
      const distance = 6.1 + Math.abs(p.speed) * 0.086;
      // Lift the view near the pier so its raised deck doesn't hide the rider.
      let gap = 8;
      for (const d of SERIBU_DECKS) {
        gap = Math.min(
          gap,
          Math.max(Math.abs(p.x - d.x) - d.width / 2, Math.abs(p.z - d.z) - d.depth / 2),
        );
      }
      const elevation = Math.max(
        pitch.current,
        1.02 - 0.9 * THREE.MathUtils.smoothstep(gap, 2.2, 8),
      );
      const radius = distance * Math.cos(elevation);
      lookAt.current.set(p.x, trim.y + 0.98, p.z);
      camPos.current.set(
        p.x + radius * Math.sin(yaw.current),
        lookAt.current.y + distance * Math.sin(elevation),
        p.z + radius * Math.cos(yaw.current),
      );
      camera.position.copy(camPos.current);
      camera.lookAt(lookAt.current);
      return;
    }
    const visitSite = siteAt(position.x, position.z);
    if (!visitSite || !inMatch) trackingMatch.current = false;
    if (visitSite) {
      impact.current.recovered = true;
      spawnPlacement.current.finished = true;
      const round = ownMatch(useSports.getState());
      if (round && game.sitting) {
        game.setSitting(false);
        lastSeat.current = null;
      }
      if (
        visitSite.sport !== "explore" &&
        (round?.phase === "playing" || round?.phase === "finished")
      ) {
        const athlete = round.players.find((p) => p.id === connectionId)!;
        const field = visitSite.fields[round.court]!;
        const ox = visitSite.x + field.x,
          oz = visitSite.z + field.z;
        const target = { x: ox + athlete.x, y: 0.83, z: oz + athlete.z };
        rb.collider(0).setCollisionGroups(interactionGroups(1, []));
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setTranslation(target, true);
        if (visual.current) visual.current.visible = false;
        if (round.phase === "finished") {
          trackingMatch.current = false;
          const ms = performance.now() - (useSports.getState().resultAt ?? 0);
          if (ms >= FINAL_PLAY) {
            const view = celebrationCamera(
              round,
              (ms - FINAL_PLAY) / 1000,
              size.width / size.height,
            );
            camera.position.set(ox + view.x, view.y, oz + view.z);
            camera.lookAt(ox + view.focusX, 1.02, oz + view.focusZ);
          }
          return;
        }
        const sign = round.basket || athlete.team === 0 ? 1 : -1;
        const pad = getTouchDrive(),
          key = keys.current;
        const x = pad.active ? pad.moveX : Number(key.right) - Number(key.left);
        const z = pad.active ? pad.moveY : Number(key.back) - Number(key.forward);
        if (useControls.getState().consumeJump() && !locked && !round.basket)
          strike(round.football ? footballKeys(round, athlete).Space : "hit");
        const move = round.football ? footballInput(x, z, sign) : { x: sign * x, z: sign * z };
        sportInput(locked ? 0 : move.x, locked ? 0 : move.z, locked);
        if (round.basket) {
          const frame = courtFrame(round, clock.elapsedTime);
          const self = frame.players.find((p) => p.id === connectionId) ?? athlete;
          const view = basketballCamera(frame.players, self, frame.ball, size.width / size.height);
          const t = trackingMatch.current ? 1 - Math.exp(-7 * delta) : 1;
          const goal = scratch.current.ideal;
          camera.position.lerp(goal.set(ox + view.x, view.height, oz + view.z), t);
          lookAt.current.lerp(goal.set(ox + view.focusX, view.focusY, oz - 7.8), t);
          camera.lookAt(lookAt.current);
          trackingMatch.current = true;
        } else if (round.football) {
          const frame = courtFrame(round, clock.elapsedTime);
          const self = frame.players.find((p) => p.id === connectionId)!;
          const view = footballCamera(self, frame.ball, sign, size.width / size.height);
          const t = trackingMatch.current ? 1 - Math.exp(-7 * delta) : 1;
          const goal = scratch.current.ideal;
          camera.position.lerp(goal.set(ox + view.x, view.height, oz + view.z), t);
          lookAt.current.lerp(goal.set(ox + view.focusX, 0, oz + view.focusZ), t);
          camera.lookAt(lookAt.current);
          trackingMatch.current = true;
        } else {
          const view = racketCamera(visitSite.sport, sign);
          camera.position.set(ox, view.height, oz + view.z);
          camera.lookAt(ox, 0, oz + view.focusZ);
        }
        syncTimer.current += delta;
        if (syncTimer.current > 0.12) {
          syncTimer.current = 0;
          game.setPlayerPos([target.x, target.y, target.z], false, athlete.yaw);
        }
        return;
      }
      if (position.y < -3) {
        game.requestTeleport(visitSite.spawn);
        return;
      }
    }
    const inHome = isHomeRoom(position.x, position.z);
    const visitingWarung = warungRoom !== null && !serviceView;
    const roomLook = inHome || visitingWarung;
    if (!roomLook) roomOrbit.current.distance = null;
    else if (roomOrbit.current.distance === null) {
      // The visitor arrives just inside the front door, facing the counter.
      yaw.current = inHome ? HOME_CAM_YAW : 0;
      roomOrbit.current.pitch = ROOM_CAM_PITCH;
      if (visual.current) visual.current.rotation.y = yaw.current + Math.PI;
      if (visitingWarung) {
        const [x, y, z] = warungOrigin(warungRoom.id);
        const { min, max } = warungCameraBounds.current;
        min.set(x - 6 + ROOM_CAM_INSET, y + ROOM_CAM_INSET, z - 5 + ROOM_CAM_INSET);
        max.set(x + 6 - ROOM_CAM_INSET, y + WALL_H - ROOM_CAM_INSET, z + 5 - ROOM_CAM_INSET);
      }
    }
    const sleep = usePulang.getState();
    if (sleep.sleepMotion || bedMotion.current) {
      const position = rb.translation();
      const inRoom = isHomeRoom(position.x, position.z);
      const inVilla = inSeribu(position.x, position.z);
      const villaBed = sleep.sleepMode === "resort" && inVilla ? sleep.sleepBed : null;
      const wake =
        villaBed &&
        ((!locked && useControls.getState().jumpQueued) ||
          recovering ||
          carried ||
          flying ||
          !!ridingVehicle ||
          !!drivingTruck);
      if (sleep.sleepMotion && (inRoom || villaBed) && !wake && useChannels.getState().playing) {
        if (!bedMotion.current) {
          bedMotion.current = createHomeBedMotion(
            position,
            sleep.sleepBed ?? homeInteractions(useHomeDesign.getState()).bed,
          );
          resetTouchDrive();
          if (villaBed) cancelSocialPoseOnMove();
          cancelChatEmote();
          stopDanceOnMove();
          game.setSitting(false);
          jump.current = { anticipation: 0, landing: 0, wasAirborne: false };
          rb.setGravityScale(0, true);
          rb.collider(0).setCollisionGroups(interactionGroups(1, []));
        }
        const pose = bedMotion.current.update(document.hidden ? 0 : delta);
        rb.setTranslation(pose.position, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        useControls.getState().consumeJump();
        gait.current = pose.moving ? 2.5 : 0;
        avatarAnimation.current = pose.lying ? "LieDown" : undefined;
        setLocalNetAnim(avatarAnimation.current);
        if (avatarVisual.current) {
          // The Explorer LieDown rig floats higher than the base rig over the same bed.
          const height = pose.lying && !profile?.equippedCharacter ? EXPLORER_BED_LIE_Y : 0;
          avatarVisual.current.position.y = THREE.MathUtils.damp(
            avatarVisual.current.position.y,
            height,
            16,
            delta,
          );
        }
        if (visual.current) {
          const rotation = visual.current.rotation;
          const turn = pose.yaw - rotation.y;
          rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-16 * delta));
        }
        syncTimer.current += delta;
        if (syncTimer.current > 0.15) {
          syncTimer.current = 0;
          const { x, y, z } = pose.position;
          game.setPlayerPos([x, y, z], false, visual.current?.rotation.y ?? 0);
        }
        if (villaBed) {
          // View from the foot of the bed, clear of the headboard, roof and loft floor.
          const v = scratch.current;
          const follow = reducedCameraMotion.current ? 1 : 1 - Math.exp(-7 * delta);
          const relaxing = isLounger(villaBed);
          const view = relaxing ? villaBed.camera : villaBed.point(-1.65, 2.95, 2.55);
          camPos.current.lerp(v.ideal.set(...view), follow);
          lookAt.current.lerp(
            v.focus.set(...villaBed.point(0, relaxing ? 0.93 : 1.08, 0.08)),
            follow,
          );
          camera.position.copy(camPos.current);
          camera.lookAt(lookAt.current);
          if (visual.current) visual.current.visible = true;
        } else updateRoomCamera(pose.position, delta, homeCameraBounds);
        if (pose.lying && sleep.sleepMotion !== "lying")
          usePulang.setState({ sleepMotion: "lying" });
        if (pose.ready && !sleep.sleeping) completeHomeSleepMotion();
        return;
      }
      if (bedMotion.current) {
        const edge = bedMotion.current.floorEdge;
        if (inRoom || (inVilla && inSeribu(edge.x, edge.z))) rb.setTranslation(edge, true);
        if (avatarVisual.current) avatarVisual.current.position.y = 0;
        rb.setGravityScale(1, true);
        rb.collider(0).setCollisionGroups(interactionGroups(1, [0, 2]));
        bedMotion.current = null;
        stepPosition.current = null;
        resetTouchDrive();
        useControls.getState().consumeJump();
      }
      endHomeSleep();
    }
    if (drivingTruck || ridingVehicle) {
      const entering = !lastTruck.current && !lastVehicle.current;
      lastTruck.current = drivingTruck;
      const k = keys.current;
      const car = ridingVehicle && !bikeModel(ridingVehicle.model);
      const touch = drivingTruck ? getTouchDrive() : useTouchDrive.getState();
      const brakeTap = useControls.getState().consumeJump();
      if (brakeTap) truckBrakeUntil.current = clock.elapsedTime + 0.65;
      const paused =
        overlayLocked || sheetLocked || !useChannels.getState().playing || document.hidden;
      const settings = useGameSettings.getState();
      const steering = car ? settings.carSteering : settings.bikeSteering;
      const stick = drivingTruck && touch.active ? truckStickDrive(touch.moveX, touch.moveY) : null;
      const input = {
        throttle: paused ? 0 : stick ? stick.throttle : Number(k.forward) - Number(k.back),
        steer: paused
          ? 0
          : stick
            ? stick.steer
            : Number(k.right || k.yawRight) - Number(k.left || k.yawLeft),
        brake:
          paused ||
          useControls.getState().brakeHeld ||
          k.jump ||
          clock.elapsedTime < truckBrakeUntil.current,
      };
      const t = drivingTruck
        ? renderedTruck.ready
          ? { ...drivingTruck, ...renderedTruck }
          : drivingTruck
        : (renderedVehicles.get(ridingVehicle!.id) ??
          vehicleJumps.get(ridingVehicle!.id) ??
          remoteVehiclePose(ridingVehicle!));
      const seat = ridingVehicle?.occupants.find((s) => s.connectionId === playerId);
      const drives = !!drivingTruck || seat?.seat === 0;
      const engineOn = !ridingVehicle || vehicleEngineOn(ridingVehicle);
      if (drivingTruck) sendTruckInput(input);
      else if (ridingVehicle) {
        const wheel = useCarControls.getState();
        if (paused || !drives || vehicleTransitioning(ridingVehicle)) {
          wheel.release();
          reverse.current.held = 0;
          useVehicleInput.setState({ throttle: 0, steer: 0, brake: true });
        } else {
          const steer = steering === "analog" && touch.active ? touch.moveX : 0;
          useVehicleInput.setState(
            carDriveInput(wheel, k, t.speed, engineOn, reverse.current, delta, steer),
          );
        }
      }
      const rideY = ridingVehicle ? (t as RidePose).y : 0;
      const motion = rideMotion.current;
      // A gate crossing moves the ride to another scene in one frame: snap the camera, not a swoop.
      const jumped = !!motion && Math.hypot(t.x - motion.x, t.z - motion.z) > 50;
      const moved =
        motion && delta > 0 && !jumped ? Math.hypot(t.x - motion.x, t.z - motion.z) / delta : 0;
      // Network position corrections and frame drops must not inflate the speedometer.
      const actual = ridingVehicle && t.speed != null ? Math.abs(t.speed) : moved;
      const speed = motion
        ? motion.speed + (actual - motion.speed) * (1 - Math.exp(-8 * delta))
        : actual;
      const accel = motion && delta > 0 ? (speed - motion.speed) / delta : 0;
      rideMotion.current = { x: t.x, y: rideY, z: t.z, speed };
      rideTelemetry.speed = speed;
      const vehicleMotion = ridingVehicle ? renderedVehicleMotion.get(ridingVehicle.id) : undefined;
      if (!engineOn) {
        updateRideAudio(null, delta);
        rideTelemetry.gear = "N";
        rideTelemetry.rpm = 0;
      } else {
        const controls = ridingVehicle ? useVehicleInput.getState() : input;
        const engineKind = rideEngineKind(drivingTruck ? "truck" : ridingVehicle!.model);
        const canRev =
          ridingVehicle &&
          drives &&
          !paused &&
          engineKind !== "electric" &&
          !vehicleTransitioning(ridingVehicle);
        const departure =
          drives && ridingVehicle && useHud.getState().sheet === "home-garage"
            ? garageAudio.speed
            : 0;
        const gearbox = updateRideAudio(
          {
            id: ridingVehicle ? ridingVehicle.id : "delivery-truck",
            kind: engineKind,
            model: ridingVehicle?.model,
            // Keep the speedometer unsigned, but let the audio distinguish R from first.
            speed: departure || (drivingTruck ? drivingTruck.speed : t.speed < 0 ? -speed : speed),
            // Passengers hear the driver's gas through the acceleration they feel.
            throttle: departure
              ? Math.min(0.44, departure / 9)
              : drives
                ? controls.throttle
                : Math.max(0, Math.min(1, accel / 5)),
            brake: departure ? false : drives ? controls.brake : accel < -6,
            launchControl: canRev
              ? controls.brake && (k.forward || useCarControls.getState().gas)
              : undefined,
            slip: vehicleMotion?.slip,
            gravel: inBromo(t.x, t.z) ? gravel(t.x, t.z) : vehicleMotion?.gravel?.strength,
            gearbox: departure ? undefined : vehicleMotion?.gearbox,
          },
          delta,
        );
        rideTelemetry.gear =
          (t.speed ?? 0) < -0.2
            ? "R"
            : speed < 0.3
              ? "N"
              : gearbox.drive.up.length
                ? String(gearbox.gear + 1)
                : "D";
        rideTelemetry.rpm = gearbox.rpm;
      }
      const door = ridingVehicle && boardingAccess(ridingVehicle, seat);
      const rideTime = mobilityNow();
      if (entering && door && seat?.transition?.phase === "entering") {
        const start = rb.translation();
        boardingOrigin.current = {
          x: start.x,
          y: start.y,
          z: start.z,
          ry: visual.current?.rotation.y ?? t.yaw,
        };
      } else if (!door || seat?.transition?.phase !== "entering")
        boardingOrigin.current = undefined;
      const exit = seat?.transition?.phase === "exiting" ? seat.transition.to : undefined;
      // Door access points leave clearance under the capsule. Return to standing
      // height before restoring gravity so walking away never triggers a fall.
      const settle = door && exit ? door.door[1] - STAND_Y : 0;
      if (ridingVehicle)
        lastVehicle.current = {
          ...ridingVehicle.pose,
          ...t,
          id: ridingVehicle.id,
          exit: exit && settle ? [exit[0], exit[1] - settle, exit[2]] : exit,
          room: useChannels.getState().lease?.channel ?? "",
        };
      const anchor = ridingVehicle
        ? rideSeatPose(
            ridingVehicle,
            t as RidePose,
            playerId,
            rideTime,
            vehicleMotion,
            boardingOrigin.current,
          )
        : vehicleSeatAnchor("truck", t, 0, renderedVehicleMotion.get("delivery-truck"));
      if (settle && seat)
        anchor.y -=
          settle * THREE.MathUtils.smoothstep(transitionProgress(seat, rideTime), 0.72, 0.96);
      rb.collider(0).setCollisionGroups(interactionGroups(1, []));
      rb.setGravityScale(0, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      rb.setTranslation({ x: anchor.x, y: anchor.y, z: anchor.z }, true);
      visual.current?.parent?.position.set(anchor.x, anchor.y, anchor.z);
      if (visual.current) {
        visual.current.rotation.set(anchor.rx, anchor.ry, anchor.rz, "YXZ");
        visual.current.visible = !cabin;
      }
      avatarAnimation.current = ridingVehicle
        ? rideAnimation(ridingVehicle, playerId, rideTime)
        : "RideDrive";
      setLocalNetAnim(avatarAnimation.current);
      gait.current = avatarAnimation.current === "Walk" ? 2.5 : 0;
      spawnPlacement.current.finished = true;
      impact.current = emptyImpact();
      stepPosition.current = null;
      cancelChatEmote();
      useGame.getState().setNearby(null);
      syncTimer.current += delta;
      if (syncTimer.current > 0.1) {
        syncTimer.current = 0;
        game.setPlayerPos([anchor.x, anchor.y, anchor.z], false, anchor.ry);
      }
      const desiredYaw = t.yaw + Math.PI;
      const look = consumeTouchLook();
      // Desktop right-drag orbits like on foot; the keyboard still owns throttle and steering.
      const mouse = paused || !drive.current.active ? { turn: 0, throttle: 0 } : drive.current;
      const now = performance.now();
      const turn = mouse.turn * delta * 2.4 - look.x * LOOK_YAW_SENS;
      const tilt = mouse.throttle * delta - look.y * LOOK_PITCH_SENS;
      if (cabin || entering) {
        yaw.current = desiredYaw;
        pitch.current = CHASE_PITCH;
      }
      if (!cabin) {
        if (turn || tilt) rideLookAt.current = now;
        // Let a look drag hold the view for a moment before easing back behind the vehicle.
        if (now - rideLookAt.current > 2000)
          yaw.current +=
            Math.atan2(Math.sin(desiredYaw - yaw.current), Math.cos(desiredYaw - yaw.current)) *
            (1 - Math.exp(-3 * delta));
        yaw.current += turn;
        pitch.current = THREE.MathUtils.clamp(pitch.current - tilt, PITCH_MIN, PITCH_MAX);
      }
      const v = scratch.current;
      const focus = v.focus.set(t.x, rideY, t.z);
      const desired = v.desired;
      setChaseView(
        desired,
        focus,
        carSize,
        yaw.current,
        pitch.current,
        useCameraZoom.getState().distance,
        size.width / size.height,
        desiredYaw,
        (vehicleMotion?.pitch ?? 0) - (vehicleMotion?.dive ?? 0),
        size.height,
      );
      // Sweep the interpolated camera itself so it cannot lag into the underside of a bridge.
      if (jumped || cabin) {
        camPos.current.copy(desired);
        lookAt.current.copy(focus);
      }
      // Keep a current chase pose for an immediate cut back. Never sweep or shake
      // the driver's eyes through the windscreen, even during a collision.
      if (
        drives &&
        useHud.getState().sheet === "camera" &&
        (!ridingVehicle || Math.abs((t as RidePose).speed) > 1)
      ) {
        useHud.getState().setSheet(null);
        game.setToast("Berhenti dulu untuk membuka kamera.");
      }
      if (cabin && ridingVehicle && camera instanceof THREE.PerspectiveCamera) {
        boardingCamera.reset();
        impactCamera.at = -Infinity;
        rideJolt.level = 0;
        driveLens.current ??= camera.fov;
        cabinCamera.apply(camera, cabin, ridingVehicle.model, turn, tilt, now, delta);
        return;
      }
      // Reduce orbit lag at high speed while retaining smooth turns.
      const followDt = delta * Math.max(1, speed / (120 / 3.6));
      const boarding =
        ridingVehicle &&
        door &&
        !jumped &&
        !reducedCameraMotion.current &&
        boardingCamera.update(
          ridingVehicle,
          seat,
          t as RidePose,
          rideTime,
          camPos.current,
          lookAt.current,
          desired,
          focus,
          size.width / size.height,
        );
      if (boarding) {
        // Sweep from the actual shot target, including on the very first frame.
        focus.copy(lookAt.current);
        if (seat?.transition?.phase === "exiting") {
          // Hand the same shoulder to the on-foot camera when authority releases the seat.
          yaw.current = Math.atan2(camPos.current.x - focus.x, camPos.current.z - focus.z);
        }
      } else {
        boardingCamera.reset();
        // Follow the car's translation immediately. Damping the world position alone
        // adds several metres of lag at speed and pushes the camera into the car in reverse.
        if (carSize && motion && !jumped) {
          const travel = v.move.set(t.x - motion.x, rideY - motion.y, t.z - motion.z);
          camPos.current.add(travel);
          lookAt.current.add(travel);
        }
        camPos.current.lerp(desired, 1 - Math.exp(-9 * followDt));
      }
      const dir = v.toCam.copy(camPos.current).sub(focus),
        distance = dir.length();
      dir.normalize();
      const clearance = (origin: THREE.Vector3, direction: THREE.Vector3, range: number) => {
        const hit = world.castShape(
          origin,
          cameraRotation,
          direction,
          cameraShape,
          0,
          range,
          true,
          rapier.QueryFilterFlags.EXCLUDE_SENSORS,
          undefined,
          undefined,
          rb,
          (c) => {
            const data = c.parent()?.userData as
              { cameraPassThrough?: boolean; rideId?: string } | undefined;
            // The sweep starts near the roof, inside the occupied vehicle's collider.
            return (
              !data?.cameraPassThrough && (!ridingVehicle || data?.rideId !== ridingVehicle.id)
            );
          },
        );
        return hit ? Math.max(0.3, hit.time_of_impact - 0.28) : range;
      };
      camPos.current.copy(focus).addScaledVector(dir, clearance(focus, dir, distance));
      lookAt.current.lerp(focus, 1 - Math.exp(-10 * followDt));
      camera.position.copy(camPos.current);
      if (
        MOBILE_TABLET &&
        visual.current &&
        ridingVehicle &&
        drives &&
        !boarding &&
        avatarAnimation.current === "RideDrive" &&
        !vehicleTransitioning(ridingVehicle) &&
        useHud.getState().sheet !== "camera" &&
        rearCabView(ridingVehicle.model, camera.position, t as RidePose)
      )
        visual.current.visible = false;
      // Crash shake: a decaying jitter on the rendered camera only (the follow state stays smooth).
      const shakes = !reducedCameraMotion.current && useGameSettings.getState().cameraShake;
      if (rideJolt.level > 0.01 && shakes) {
        const s = rideJolt.level * rideJolt.level * 0.35;
        camera.position.x += (Math.random() - 0.5) * s;
        camera.position.y += (Math.random() - 0.5) * s;
        camera.position.z += (Math.random() - 0.5) * s;
      }
      rideJolt.level *= Math.exp(-6 * delta);
      // An upshift lets the vehicle sag back towards the camera before the next gear pulls.
      if (ridingVehicle && shakes && !boarding)
        camera.position.addScaledVector(
          dir,
          -0.22 * shiftCut(renderedVehicleMotion.get(ridingVehicle.id)?.gearbox, speed),
        );
      if (carSize && now - rideLookAt.current > 2000) {
        const lead = Math.min(3, speed * 0.12);
        lookAt.current.x += Math.sin(t.yaw) * lead * delta;
        lookAt.current.z += Math.cos(t.yaw) * lead * delta;
      }
      camera.lookAt(lookAt.current);
      if (!boarding && pitch.current < 0) camera.rotateX(-pitch.current);
      const bike = !!ridingVehicle && bikeModel(ridingVehicle.model);
      if (ridingVehicle && !boarding && shakes) {
        const tremor = roadTremor(now / 1000, t.speed, vehicleMotion?.rough ?? 0);
        // A car filters most of the road before it reaches the driver.
        const felt = bike ? 1 : 0.6;
        camera.rotateX(tremor.pitch * felt);
        camera.rotateZ(tremor.roll * felt);
      }
      if (carSize && !reducedCameraMotion.current && camera instanceof THREE.PerspectiveCamera) {
        driveLens.current ??= camera.fov;
        const wide =
          ridingVehicle && !boarding
            ? speedLens(
                speed,
                vehiclePerformance(ridingVehicle.model, ridingVehicle.stockColor).topKmh,
              )
            : 0;
        bikeLens.current += (wide - bikeLens.current) * (1 - Math.exp(-3.5 * delta));
        const fov = driveLens.current + bikeLens.current;
        if (camera.fov !== fov) {
          camera.fov = fov;
          camera.updateProjectionMatrix();
        }
      }
      if (jumped || paused || boarding || reducedCameraMotion.current) impactCamera.at = -Infinity;
      if (
        ridingVehicle &&
        drives &&
        ridingVehicle.id === impactCamera.id &&
        camera instanceof THREE.PerspectiveCamera
      )
        crashCamera.apply(
          camera,
          lookAt.current,
          t as RidePose,
          impactCamera,
          now,
          clearance,
          bikeModel(ridingVehicle.model) ? anchor : undefined,
          bikeFalls.get(ridingVehicle.id)?.exits[1],
        );
      const shot = usePanorama.getState().shot;
      if (shot && drives && ridingVehicle?.id === shot.id && !boarding) {
        panoramaCamera(
          camera,
          t as RidePose,
          shot,
          renderedVehicles.values(),
          reducedCameraMotion.current,
        );
      }
      if (ridingVehicle && useHud.getState().sheet === "camera") {
        const side = passengerCameraSide(ridingVehicle, playerId);
        if (useHud.getState().parkingPhoto) aimPhoto(t as RidePose, 0);
        else if (side && seat) {
          const inCabin = hasCabin(ridingVehicle.model) && !standsInJeep(ridingVehicle, seat.seat);
          aimPhoto(anchor, anchor.ry, side, ridingVehicle.id, inCabin, seat.seat === 0);
        } else useHud.getState().setSheet(null);
      }
      return;
    }
    if (rideMotion.current) pitch.current = CAM_PITCH;
    rideMotion.current = null;
    updateRideAudio(null, delta);
    if (lastVehicle.current) {
      if (useHud.getState().sheet === "camera") useHud.getState().setSheet(null);
      boardingCamera.reset();
      boardingOrigin.current = undefined;
      const old = lastVehicle.current;
      lastVehicle.current = null;
      if (visual.current) visual.current.rotation.set(0, visual.current.rotation.y, 0, "XYZ");
      rb.setGravityScale(1, true);
      rb.collider(0).setCollisionGroups(interactionGroups(1, [0, 2]));
      if (old.room === useChannels.getState().lease?.channel) {
        const exit = old.exit ?? vehicleExits.get(old.id)?.();
        if (exit) {
          rb.setTranslation({ x: exit[0], y: exit[1], z: exit[2] }, true);
          rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
          game.setPlayerPos(exit, false, old.yaw);
        } else game.requestTeleport([old.x, old.y + 0.83, old.z]);
      }
      return;
    }
    if (lastTruck.current) {
      const exit =
        truckPhysics.exit(lastTruck.current) ??
        ([lastTruck.current.x, 0.83, lastTruck.current.z - 3] as [number, number, number]);
      lastTruck.current = null;
      rb.setGravityScale(1, true);
      rb.collider(0).setCollisionGroups(interactionGroups(1, [0, 2]));
      game.requestTeleport(exit);
      return;
    }
    if (recovering && game.sitting) game.setSitting(false);
    if (!game.sitting && hitAge >= INVULNERABILITY) {
      rb.collider(0).setCollisionGroups(interactionGroups(1, [0, 2]));
    }
    if (
      !recovering &&
      !impact.current.recovered &&
      isMountainPosition(rb.translation().x, rb.translation().z)
    ) {
      // The hiking recovery below owns this area, including later boundary falls.
      impact.current.recovered = true;
    }
    if (
      !recovering &&
      !impact.current.recovered &&
      !inSeribu(rb.translation().x, rb.translation().z) &&
      !inMandalika(rb.translation().x, rb.translation().z) &&
      !inAirport(rb.translation().x, rb.translation().z) &&
      !tourRegion(rb.translation().x, rb.translation().z) &&
      !inBromo(rb.translation().x, rb.translation().z) &&
      !isMountainPosition(rb.translation().x, rb.translation().z) &&
      !(useClub.getState().inside && !useClub.getState().outdoor) &&
      warungSlotAt(rb.translation().x, rb.translation().z) < 0 &&
      !isGangPosition(rb.translation().x, rb.translation().z) &&
      !isHomeRoom(rb.translation().x, rb.translation().z) &&
      !inShowroom
    ) {
      impact.current.recovered = true;
      const current = rb.translation();
      const blocked = (p: { x: number; z: number }) =>
        vehicleBlocks(p) ||
        Boolean(
          world.intersectionWithShape(
            { x: p.x, y: 0.88, z: p.z },
            cameraRotation,
            safetyShape,
            undefined,
            undefined,
            undefined,
            rb,
          ),
        );
      if (
        vehicleBlocks(current) ||
        (!(useClub.getState().inside && !useClub.getState().outdoor) && current.y < 0.2) ||
        Math.abs(current.x) > 53 ||
        Math.abs(current.z) > 53
      ) {
        const safe = findNearestWalkablePosition(current, blocked, WALKABLE);
        if (safe) {
          rb.setTranslation({ x: safe.x, y: STAND_Y, z: safe.z }, true);
          rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        }
      }
    }
    if (inPetHouse && position.y < -3) {
      game.requestTeleport([...PET_DOOR]);
      return;
    }
    if (warungRoom && rb.translation().y < -5) {
      // A second fall within 10 s means the room has no floor (scene not built): leave instead of looping in the void.
      if (clock.elapsedTime - warungRescueAt.current < 10) {
        warungRescueAt.current = 0;
        exitWarung();
        game.setToast("Warung belum termuat. Coba masuk lagi.");
        return;
      }
      warungRescueAt.current = clock.elapsedTime;
      const [x, y, z] = warungOrigin(warungRoom.id);
      game.requestTeleport([x, y + 0.83, z + 3]);
      return;
    }
    const k = keys.current;

    const mouse = drive.current;
    const look = locked ? { x: 0, y: 0 } : consumeTouchLook();
    const crater = craterLook(position.x, position.z);
    if (!locked) {
      if (k.yawLeft) yaw.current += delta * 2;
      if (k.yawRight) yaw.current -= delta * 2;
      if (mouse.active && mouse.turn !== 0) yaw.current += mouse.turn * delta * 2.4;
      yaw.current -= look.x * LOOK_YAW_SENS;
      if (roomLook) {
        // In the room, right-drag tilts the camera instead of walking into furniture.
        roomOrbit.current.pitch = THREE.MathUtils.clamp(
          roomOrbit.current.pitch + look.y * LOOK_PITCH_SENS - mouse.throttle * delta,
          PITCH_MIN,
          ROOM_PITCH_MAX,
        );
      } else {
        const nextPitch = pitch.current + look.y * LOOK_PITCH_SENS;
        const ridingAir = usePetRide.getState().target !== null;
        pitch.current = crater
          ? craterPitch(nextPitch, crater)
          : THREE.MathUtils.clamp(
              nextPitch,
              ridingAir ? FLIGHT_PITCH_MIN : PITCH_MIN,
              ridingAir ? 1.1 : PITCH_MAX,
            );
      }
    }

    // `forward` = arah dari pemain ke kamera; gerak maju = berlawanan vektor ini.
    const v = scratch.current;
    const forward = v.forward.set(Math.sin(yaw.current), 0, Math.cos(yaw.current));
    const right = v.right.set(forward.z, 0, -forward.x);

    const touch = getTouchDrive();
    const move = v.move.set(0, 0, 0);
    if (!locked) {
      if (k.forward) move.sub(forward);
      if (k.back) move.add(forward);
      if (k.left) move.sub(right);
      if (k.right) move.add(right);
      if (!roomLook && mouse.active && Math.abs(mouse.throttle) > 0.02) {
        move.addScaledVector(forward, -mouse.throttle);
      }
      if (touch.active) {
        // Stick: X+ = kanan, Y+ (jari ke bawah) = mundur → Y- = maju.
        move.addScaledVector(right, touch.moveX);
        move.addScaledVector(forward, touch.moveY);
      }
    }

    if (photoWalk) {
      const stick = usePhotoWalk.getState();
      move.addScaledVector(right, stick.x).addScaledVector(forward, stick.y);
    }

    // The editor owns its joystick and consumes all normal gameplay shortcuts.
    const design = editFloor === null ? null : useHomeDesign.getState();
    const ui = useGameUi.getState();
    const editorWalk = !!(
      design &&
      inHome &&
      design.ready &&
      !design.panel &&
      !design.moving &&
      !design.busy &&
      !design.conflict &&
      !design.error &&
      ui.panels === 1 &&
      !ui.portrait &&
      !ui.traveling &&
      !sheetLocked &&
      !recovering &&
      game.overlay === "none" &&
      useChannels.getState().playing
    );
    const editorInput = editorWalk ? useEditView.getState() : null;
    if (editorInput) move.set(editorInput.walkX, 0, editorInput.walkZ);

    const manualBoardingInput = move.lengthSq() > 0.01 || useControls.getState().jumpQueued;

    if (!locked && useFishing.getState().open && useControls.getState().consumeJump())
      void fishingAction();

    if (
      useFishing.getState().open &&
      ((locked && !useFishing.getState().browsing) ||
        move.lengthSq() > 0 ||
        useControls.getState().jumpQueued ||
        game.sitting ||
        game.pendingTeleport ||
        recovering ||
        !atFishingSpot([rb.translation().x, rb.translation().y, rb.translation().z]))
    )
      closeFishing();

    // Resolve late simultaneous arrivals only while still idle at the entry point.
    const placement = spawnPlacement.current;
    placement.elapsed += delta;
    if (
      move.lengthSq() > 0 ||
      useControls.getState().jumpQueued ||
      game.pendingTeleport ||
      game.sitting ||
      getActiveChatEmote() !== null ||
      recovering ||
      (useClub.getState().inside && !useClub.getState().outdoor) ||
      isDungeonRoom() ||
      inSeribu(rb.translation().x, rb.translation().z) ||
      inMandalika(rb.translation().x, rb.translation().z) ||
      inAirport(rb.translation().x, rb.translation().z) ||
      tourRegion(rb.translation().x, rb.translation().z) ||
      inBromo(rb.translation().x, rb.translation().z) ||
      isGangPosition(rb.translation().x, rb.translation().z) ||
      isHomeRoom(rb.translation().x, rb.translation().z) ||
      inShowroom ||
      placement.elapsed > 10
    ) {
      placement.finished = true;
    }
    const peers = [...remoteStates.values()];
    if (
      !placement.finished &&
      (!placement.placed || shouldYieldSpawn(playerId, rb.translation(), peers))
    ) {
      const candidates = WALKABLE_POINTS.filter(
        (point) => Math.hypot(point.x - SPAWN[0], point.z - SPAWN[2]) < 7,
      ).map((point) => ({ ...point, y: STAND_Y }));
      const point = chooseSpawn(
        playerId,
        candidates,
        peers,
        (candidate) =>
          vehicleBlocks(candidate) ||
          Boolean(
            world.intersectionWithShape(
              { ...candidate, y: 0.88 },
              cameraRotation,
              safetyShape,
              undefined,
              undefined,
              undefined,
              rb,
            ),
          ),
      );
      if (point) {
        rb.setTranslation(point, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        useGame.getState().setPlayerPos([point.x, point.y, point.z], false, 0);
        placement.placed = true;
      }
    }

    // A hit releases the seat; movement alone keeps the player seated.
    if (game.sitting && recovering) {
      game.setSitting(false);
    }
    // The first jump input stands up; consume it before applying a jump impulse.
    if (!locked && useGame.getState().sitting && useControls.getState().consumeJump()) {
      useGame.getState().interact();
    }

    placeLaunchSeats(waveSeconds(mobilityNow()), tideTime.value);
    const claims = benchSeatClaims(peers);
    const seatId = useGame.getState().sittingBenchId;
    const camp = seatId?.startsWith("camp-")
      ? mobility.camping?.list.find(
          (c) =>
            c.using &&
            seatId === "camp-" + c.id + "-" + c.using &&
            (!c.closingAt || c.closingAt > mobilityNow()),
        )
      : undefined;
    if (seatId?.startsWith("camp-") && !camp) game.setSitting(false);
    let sittingBench = camp?.using
      ? campSeat(camp, camp.using)
      : seatId
        ? inHome
          ? homeInteractions(useHomeDesign.getState()).seats.find((seat) => seat.id === seatId)
          : [...BENCH_SEATS, ...MOUNTAIN_SEATS, ...BROMO_SEATS, ...SERIBU_SEATS].find(
              (b) => b.id === seatId,
            )
        : undefined;
    if (sittingBench?.benchId && claims.has(sittingBench.id)) {
      const available = availableBenchSeat(sittingBench, claims, playerId);
      if (available !== sittingBench) {
        game.setSitting(Boolean(available), available?.id ?? null);
        if (!available) game.setToast("Bangku ini sudah penuh.");
        sittingBench = available;
      }
    }
    const sitting = useGame.getState().sitting;

    if (!sitting && lastSeat.current && !recovering) {
      cancelSocialPoseOnMove();
      const bench = lastSeat.current;
      if (bench.id.startsWith("concert-seat-") || bench.id.startsWith("cinema-")) {
        yaw.current = beforeSeatView.current.yaw;
        pitch.current = beforeSeatView.current.pitch;
      }
      const [x, y, z] = bench.standPosition ?? [
        bench.position[0] + Math.sin(bench.yaw) * (bench.standDistance ?? 1.05),
        bench.position[1],
        bench.position[2] + Math.cos(bench.yaw) * (bench.standDistance ?? 1.05),
      ];
      rb.setTranslation({ x, y: y + STAND_Y, z }, true);
      stepPosition.current = null;
    }
    const clubSeat = sitting ? clubSeatById(sittingBench?.id) : undefined;
    if (clubSeat && lastSeat.current !== sittingBench) {
      // Start a three-quarter view on the open side of the chair. The player can still orbit.
      // Look past the round tables on the lower sofas so both guests' feet stay in view.
      const sofa = clubSeat.id.startsWith("club-seat-");
      const angle = sofa
        ? Math.sign(clubSeat.position[0]) * 0.93
        : clubSeat.style === "chair"
          ? 0.58
          : 0.08;
      yaw.current = clubSeat.yaw + angle;
      pitch.current = sofa ? 0.33 : 0.22;
    }
    const concertSeat = sittingBench?.id.startsWith("concert-seat-");
    const cinemaSeat = sittingBench?.id.startsWith("cinema-");
    if (!cinemaSeat) cinemaEye.current = null;
    if ((concertSeat || cinemaSeat) && sittingBench && lastSeat.current !== sittingBench) {
      // Aim once on arrival. Keep normal look input until the player stands up.
      beforeSeatView.current = { yaw: yaw.current, pitch: pitch.current };
      cinemaEye.current = cinemaSeat ? cinemaSeatView(sittingBench) : null;
      yaw.current = cinemaEye.current?.yaw ?? sittingBench.yaw + Math.PI;
      pitch.current = cinemaEye.current?.pitch ?? CAM_PITCH;
    }
    const tvView =
      inHome && sittingBench?.benchId === HOME_SOFA.benchId
        ? homeInteractions(useHomeDesign.getState()).tvView
        : null;
    if (inHome && sittingBench && lastSeat.current !== sittingBench) {
      // Face the screen on arrival, then let the normal room orbit take over again.
      yaw.current = tvView?.yaw ?? sittingBench.yaw + Math.PI;
      roomOrbit.current.pitch = ROOM_CAM_PITCH;
    }
    lastSeat.current = sittingBench ?? null;

    const dragIntensity = touch.active
      ? Math.min(1, Math.hypot(touch.moveX, touch.moveY))
      : mouse.active
        ? Math.abs(mouse.throttle)
        : 0;
    const analog =
      photoWalk || editorInput
        ? Math.min(1, move.length())
        : move.lengthSq() > 0 && !k.forward && !k.back && !k.left && !k.right
          ? Math.min(1, dragIntensity)
          : 1;
    const stickRun = editorInput ? editorInput.walkRun : touch.active && touch.running;
    const running = !photoWalk && (stickRun || (!editorInput && k.run));
    let speed = (running ? RUN : WALK) * (stickRun ? 1 : Math.max(0.25, analog));
    const wp = rb.translation();
    const weather = currentWeather();
    const flood = floodSurfaceAt(wp.x, wp.z, weather.flood);
    const wading = flood !== null && flood - (wp.y - STAND_Y) >= MIN_SPLASH_DEPTH;
    if (wading) speed *= floodSpeedFactor(weather.flood);
    speed *= tiredSpeedFactor(useEnergy.getState().tired);
    const water =
      !isDungeonRoom() &&
      !(useClub.getState().inside && !useClub.getState().outdoor) &&
      !inBromo(wp.x, wp.z)
        ? waterAt(wp.x, wp.z)
        : null;
    const vel = rb.linvel();
    const belt = !flying && escalatorAt(wp.x, wp.y - STAND_Y, wp.z);
    const motorStairs = gallery?.id === "motor" && onMotorStairs(wp.x, wp.z);
    // Keep the longer ray for airborne pets. Their flight controls height separately.
    const airRide = usePetRide.getState().target !== null;
    const ground = support.sample(wp, vel, airRide, jump.current.wasAirborne, leftSlope);
    const floor = ground.floor;
    const grounded = !recovering && ground.grounded;
    if (recovering && usePetRide.getState().look) stopRide();
    const ridingLook = usePetRide.getState().look;
    const onPet = !!ridingLook;
    // Both flight limits are relative to Bromo's terrain. The camera uses world coordinates.
    const petTerrainY = onPet && inBromo(wp.x, wp.z) ? elevation(wp.x, wp.z) : 0;
    const petHeight = wp.y - petTerrainY;
    if (wingedMount(ridingLook)) {
      if (useControls.getState().consumeJump() && !locked) liftPet(petHeight, pitch.current);
      jump.current.anticipation = 0;
    }
    const surfaceY = Math.max(
      floor ? wp.y - floor.timeOfImpact : -Infinity,
      water?.surface ?? -Infinity,
    );
    const petVy = onPet
      ? flightSpeed(petHeight, vel.y, grounded, delta, {
          pitch: pitch.current,
          forward: locked ? 0 : -move.dot(forward),
          boost: running,
          floorY: surfaceY + STAND_Y - petTerrainY,
          speed: Math.hypot(vel.x, vel.y, vel.z),
        })
      : null;
    if (onPet)
      speed =
        petVy !== null
          ? (10 + 3.3 * petFlight.rush) * (stickRun ? 1 : Math.max(0.25, analog))
          : (running ? 8 : 6.4) * Math.max(0.25, analog);
    const previousSwim = swim.current;
    const controls = useControls.getState();
    const wantsJump = !locked && controls.jumpQueued;
    // A kick underwater brings the swimmer back up. Only a fresh tap at the surface jumps.
    const beneath = !!water && water.surface - wp.y > 0.42;
    const phase = swimPhase(
      previousSwim,
      carried ||
        flying ||
        sitting ||
        recovering ||
        race ||
        (petVy !== null && !usePetRide.getState().landing)
        ? null
        : water,
      wp.y - STAND_Y,
      vel.y,
      grounded,
      wantsJump && controls.dive !== "diving" && !beneath,
    );
    swim.current = phase;
    const swimming = phase === "swim";
    const dive = diveMode(controls.dive, water, swimming, wantsJump);
    if (dive !== controls.dive) useControls.setState({ dive });
    const diving = dive === "diving";
    const waterLaunch = phase === "jump" && previousSwim === "swim";
    // Discard extra taps in flight, including on the frame we reach a dock.
    if (phase !== "dry" || previousSwim === "jump" || carried || flying)
      useControls.getState().consumeJump();
    if (swimming && previousSwim !== "swim") {
      jump.current = { anticipation: 0, landing: 0, wasAirborne: false };
      cancelChatEmote();
      stopDanceOnMove();
      cancelSocialPoseOnMove();
    }
    // A seated pose or buoyancy controls height directly. A water jump uses normal gravity.
    rb.setGravityScale(
      petVy !== null || swimming || carried || flying || race || (sitting && !!sittingBench)
        ? 0
        : jump.current.wasAirborne && !onPet
          ? jumpGravity(vel.y)
          : 1,
      true,
    );
    if (phase !== "dry") speed = SWIM_SPEED * analog;
    else if (water && wp.y - STAND_Y < water.surface - 0.1) speed *= 0.7;
    const supportBody = grounded ? floor?.collider.parent() : null;
    const mountainGround = supportBody?.userData as
      { mountainTrail?: boolean; mountainCheckpoint?: number } | undefined;
    if (!recovering && !flying && !carried && !sitting && !locked) {
      const p = rb.translation();
      const checkpoint = checkpointAt(p.x, p.y - STAND_Y, p.z);
      if (checkpoint !== null) useMountain.getState().reach(checkpoint, [p.x, p.y, p.z]);
    }
    if (sitting || (locked && !editorWalk)) {
      useControls.getState().consumeJump();
      jump.current.anticipation = 0;
    }
    airTime.current = phase !== "dry" ? Infinity : grounded ? 0 : airTime.current + delta;
    const pedestrian = !onPet && !flying && !carried && !race && !ridingVehicle;
    const acceptedJump =
      (!locked || editorWalk) &&
      airTime.current <= COYOTE_SECONDS &&
      !recovering &&
      !swimming &&
      !sitting &&
      useControls.getState().jumpQueued &&
      !jump.current.anticipation;
    if (acceptedJump) {
      cancelChatEmote();
      stopDanceOnMove();
      cancelSocialPoseOnMove();
      useControls.getState().consumeJump();
    }
    const takeOff = advanceTakeoff(
      jump.current,
      delta,
      acceptedJump ? JUMP_ANTICIPATION_SECONDS : undefined,
    );
    if (takeOff) {
      // The edge grace is for walking off, never for a second jump.
      airTime.current = Infinity;
      // Take off along this frame's input so a held stick/key keeps its air speed.
      const air = v.air.copy(move);
      if (air.lengthSq() > 0) {
        air.normalize().multiplyScalar(speed);
        rb.setLinvel({ x: air.x, y: JUMP, z: air.z }, true);
      } else {
        rb.setLinvel({ x: vel.x, y: JUMP, z: vel.z }, true);
      }
    }
    // Walking down stairs, the feet are only between two steps. Keep striding.
    const steppingDown = !grounded && !waterLaunch && airTime.current < 0.24 && vel.y < 0.6;
    const airborne =
      !swimming &&
      !sitting &&
      !steppingDown &&
      (waterLaunch || !grounded || rb.linvel().y > ground.riseLimit);
    if (!sitting && !recovering && grounded && jump.current.wasAirborne && !airborne) {
      jump.current.landing = JUMP_LANDING_SECONDS;
      touchdown.current = { at: clock.elapsedTime, force: Math.min(1, fallSpeed.current / 14) };
    } else jump.current.landing = Math.max(0, jump.current.landing - delta);
    fallSpeed.current = airborne ? Math.max(0, -vel.y) : 0;
    jump.current.wasAirborne = airborne;
    petFlight.jumping = airborne && usesJumpPose(ridingLook);

    const onFoot = grounded && !airborne && !sitting && !swimming;
    const walking = onFoot && pedestrian;
    if (walking && floor && ground.slope) {
      const plane = surface.current;
      plane.x = wp.x;
      plane.y = wp.y - floor.timeOfImpact;
      plane.z = wp.z;
      plane.nx = floor.normal.x;
      plane.ny = floor.normal.y;
      plane.nz = floor.normal.z;
      walkSurface.current = plane;
    }
    const guidedWalkSpeed =
      homeExitWalkSpeed(wp, rawDelta, move, onFoot) ||
      warungEntryWalkSpeed(wp, rawDelta, move, onFoot) ||
      clubDoorWalkSpeed(wp, rawDelta, move, onFoot) ||
      showroomWalkSpeed(wp, rawDelta, move, onFoot) ||
      buildingWalkSpeed(wp, rawDelta, move, onFoot) ||
      vehicleBoardingWalkSpeed(wp, delta, move, onFoot, locked || manualBoardingInput) ||
      tyreWalkSpeed(wp, delta, move, onFoot, manualBoardingInput) ||
      (onFoot
        ? showroomEntryCamera.walkSpeed(wp, rawDelta, move) ||
          storeEntryCamera.walkSpeed(wp, rawDelta, move)
        : 0);
    // Use the normal movement path so colliders and walk animation still follow the body.
    if (guidedWalkSpeed > 0) speed = guidedWalkSpeed;

    fightable.current =
      pedestrian &&
      !pair &&
      !sitting &&
      !swimming &&
      !locked &&
      !isDungeonRoom() &&
      !useMissions.getState().session.active?.carrying &&
      !carryingCarton(useWarung.getState().data, !!stowedCargo()) &&
      !useEasyJobs.getState().kuli?.carrying;
    canFight.current = fightable.current && (onFoot || airborne) && !recovering;
    const drift = canFight.current ? fightDrift(playerId, performance.now(), airborne) : undefined;

    let beltSpeed = 0;
    if (recovering) {
      const fade = knockedCarry(hitAge * 1000);
      rb.setLinvel({ x: impact.current.vx * fade, y: vel.y, z: impact.current.vz * fade }, true);
    } else if (drift) {
      rb.setLinvel({ x: drift.x, y: vel.y, z: drift.z }, true);
      walkVelocity.current.x = walkVelocity.current.z = 0;
      if (visual.current && drift.ry !== undefined) {
        const turn = drift.ry - visual.current.rotation.y;
        visual.current.rotation.y +=
          Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-24 * delta));
      }
    } else if (sitting && sittingBench) {
      const rig = profile?.equippedCharacter ? "base" : "explorer";
      const seat = camp?.using
        ? campRestPose(
            sittingBench,
            camp.using,
            rig === "base" ? rig : avatar.explorer?.age === "child" ? "child" : "adult",
          )
        : benchSitPose(sittingBench, rig);
      if (camp?.using !== "bed") seatSurface.current = surfaceOf(sittingBench);
      const t = settleSeat(rb, seat, delta);
      // A sailing thwart would leave the eased capsule and its interpolated model behind.
      if (isLaunchSeat(sittingBench.id)) {
        rb.setTranslation(seat, true);
        visual.current?.parent?.position.set(seat.x, seat.y, seat.z);
      }
      if (visual.current) {
        const diff = Math.atan2(
          Math.sin(seat.yaw - visual.current.rotation.y),
          Math.cos(seat.yaw - visual.current.rotation.y),
        );
        visual.current.rotation.y += diff * Math.min(1, t * 1.4);
      }
    } else {
      const steering = move.lengthSq() > 0;
      if (steering && walking && !guidedWalkSpeed && !belt && phase === "dry") {
        const flight = stairAt(wp.x, wp.y - STAND_Y, wp.z);
        if (flight) speed = stairSpeed(flight, wp.x, wp.z, speed, running);
      }
      if (steering) move.normalize().multiplyScalar(speed);
      // Guided walks stop on exact points and flight must hover, so both stay immediate.
      const walk =
        guidedWalkSpeed > 0 || flying
          ? { x: move.x, z: move.z }
          : phase !== "dry"
            ? swimVelocity(lastWalk, move, delta, phase === "jump")
            : approachVelocity(
                lastWalk,
                move,
                (petVy !== null ? (steering ? 38 : 48) : onFoot ? GROUND_ACCEL : AIR_ACCEL) * delta,
              );
      if (petVy !== null) {
        limitFlightVelocity(walk, petVy);
        // At altitude the street barriers are below the mount. Slide along the
        // same playable edges instead of crossing into unloaded space.
        const canFlyTo = petFlightBoundary(wp.x, wp.z);
        const aheadX = wp.x + walk.x * 0.1;
        const aheadZ = wp.z + walk.z * 0.1;
        if (!canFlyTo(aheadX, wp.z)) walk.x = 0;
        if (!canFlyTo(walk.x ? aheadX : wp.x, aheadZ)) walk.z = 0;
      }
      walkVelocity.current = walk;
      const riding = onFoot && belt;
      beltSpeed = riding ? riding.side * (riding.up ? BELT_SPEED : -BELT_SPEED) : 0;
      const travelZ = walk.z + beltSpeed;
      const gliding = walk.x !== 0 || walk.z !== 0;
      let verticalSpeed = rb.linvel().y;
      if (petVy !== null && !swimming) verticalSpeed = petVy;
      else if (waterLaunch) verticalSpeed = SWIM_JUMP_SPEED;
      else if (swimming && water)
        verticalSpeed = swimVerticalVelocity(
          wp.y,
          water.surface,
          vel.y,
          delta,
          diving ? diveDepth(water) : 0.1,
        );
      else if (onFoot && ground.assisted && floor && !flying && !carried && !race)
        verticalSpeed = support.vertical(
          wp,
          floor.normal,
          walk.x,
          travelZ,
          Math.max(world.timestep, delta),
          verticalSpeed,
        );
      else if (
        verticalSpeed < -0.6 &&
        pedestrian &&
        phase === "dry" &&
        (localTrial === "aether" || localTrial === "oguri") &&
        !belt &&
        floor
      )
        verticalSpeed = support.landingVertical(wp, floor, walk.x, travelZ, verticalSpeed);
      rb.setLinvel({ x: walk.x, y: verticalSpeed, z: travelZ }, true);
      if (steering && visual.current) {
        const direction = (phase !== "dry" || petVy !== null) && gliding ? walk : move;
        const target = Math.atan2(direction.x, direction.z);
        const diff = Math.atan2(
          Math.sin(target - visual.current.rotation.y),
          Math.cos(target - visual.current.rotation.y),
        );
        visual.current.rotation.y += diff * (1 - Math.exp(-(phase !== "dry" ? 10.5 : 14) * delta));
      }
    }

    if (!sitting && !recovering) {
      rb.collider(0).setCollisionGroups(interactionGroups(1, [0, 2]));
    }

    if (move.lengthSq() > 0 || swimming || airborne || sitting || recovering) stopDanceOnMove();
    if (
      move.lengthSq() > 0 ||
      airborne ||
      recovering ||
      (sitting &&
        !((clubSeat || isBromoSeat(sittingBench?.id)) && isMeal(peekLocalSocialAnim()))) ||
      !useChannels.getState().playing ||
      useDungeon.getState().transition
    )
      cancelSocialPoseOnMove();
    if (swimming) cancelSocialPoseOnMove();
    const socialAnim = peekLocalSocialAnim();
    if (getActiveChatEmote()) stopDanceOnMove();
    avatarAnimation.current = swimming
      ? (diving && Math.abs(vel.y) > 0.32) ||
        Math.hypot(walkVelocity.current.x, walkVelocity.current.z) >
          (avatarAnimation.current === "Swim" ? 0.09 : 0.25)
        ? "Swim"
        : "SwimIdle"
      : recovering
        ? // Other players start the same fall when this arrives.
          hitAge < 1.9
          ? "Fall"
          : "GetUp"
        : camp?.using === "bed"
          ? "LieDown"
          : socialAnim
            ? socialAnim
            : sitting
              ? "Sit"
              : jump.current.anticipation > 0
                ? "JumpAnticipation"
                : airborne
                  ? rb.linvel().y < -0.4
                    ? "JumpFall"
                    : "Jump"
                  : jump.current.landing > 0
                    ? "JumpLand"
                    : undefined;
    const mission = useMissions.getState().session.active;
    const parcel = mission?.carrying || carryingCarton(useWarung.getState().data, !!stowedCargo());
    const carrying = !!(parcel || useEasyJobs.getState().kuli?.carrying);
    const board = useMountain.getState().summitBoardEquipped && isMountainPosition(wp.x, wp.z);
    if (!avatarAnimation.current && !recovering) {
      avatarAnimation.current = parcel ? "CarryBox" : easyJobAnimation();
      if (
        !avatarAnimation.current &&
        mission?.lastActionAt &&
        Date.now() - mission.lastActionAt < 700
      )
        avatarAnimation.current = "Checkout";
    }
    const transfer = useDelivery.getState().handoff;
    if (transfer && visual.current && !move.lengthSq() && !ridingVehicle && !flying && !carried) {
      const [tx, , tz] = transfer.vehicle ?? transfer.order.pos;
      const pos = rb.translation();
      const turn = Math.atan2(tx - pos.x, tz - pos.z) - visual.current.rotation.y;
      visual.current.rotation.y +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-16 * delta));
      avatarAnimation.current = transfer.vehicle ? "CarryBox" : "Checkout";
    }
    // Use the normal avatar pose broadcast for the cook, including their facing direction.
    if (!avatarAnimation.current && visual.current && !move.lengthSq() && !flying && !carried) {
      const cooking = mobility.camping?.list.find((c) => c.grill?.cook === connectionId);
      if (cooking) {
        const [gx, , gz] = campPoint(cooking, GRILL.side, GRILL.front);
        const current = rb.translation();
        const turn = Math.atan2(gx - current.x, gz - current.z) - visual.current.rotation.y;
        visual.current.rotation.y +=
          Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-10 * delta));
        avatarAnimation.current = "PickItem";
      }
    }
    const hub = workingHub() ?? playerHandover(useGame.getState().playerPos)?.keeper;
    if (hub && visual.current) {
      const pos = rb.translation();
      const turn = Math.atan2(hub[0] - pos.x, hub[2] - pos.z) - visual.current.rotation.y;
      visual.current.rotation.y +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * delta));
    }
    const fishing = useFishing.getState();
    const anglingPose = fishing.open && !avatarAnimation.current;
    if (anglingPose) {
      avatarAnimation.current = "CarryBox";
      stopDanceOnMove();
      if (visual.current) {
        const pos = rb.translation();
        const turn = fishingSite(pos.x, pos.z).yaw - visual.current.rotation.y;
        visual.current.rotation.y +=
          Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * delta));
      }
    }
    if (!avatarAnimation.current && !swimming && board) avatarAnimation.current = "CarryBox";
    const flightVertical = locked ? 0 : mobility.vertical || Number(k.jump) - Number(k.descend);
    if (swimming && onPet) stopRide();
    if (onPet && !swimming) avatarAnimation.current = "RideBike";
    else if (carried) avatarAnimation.current = "Piggyback";
    else if (flying) avatarAnimation.current = flightAnimation(move.length(), flightVertical);
    if (race) avatarAnimation.current = race.hopping ? "Jump" : "Idle";
    const saluting = miniResult !== undefined && performance.now() - miniResult < RESULT_DELAY;
    if (saluting && visual.current) {
      avatarAnimation.current = "Wave";
      visual.current.rotation.y +=
        Math.atan2(
          Math.sin(yaw.current - visual.current.rotation.y),
          Math.cos(yaw.current - visual.current.rotation.y),
        ) *
        (1 - Math.exp(-6 * delta));
    }
    const trophy =
      !carrying &&
      !board &&
      !recovering &&
      !fishing.open &&
      !race &&
      (!avatarAnimation.current || isHandFreeJump(avatarAnimation.current))
        ? fishing.trophy
        : null;
    if (trophy && !avatarAnimation.current) avatarAnimation.current = "CarryBox";
    const canHoldRod =
      !trophy &&
      !carrying &&
      !board &&
      !recovering &&
      !race &&
      !(cameraOpen && selfieMode) &&
      (!avatarAnimation.current ||
        (!fishing.open && isHandFreeJump(avatarAnimation.current)) ||
        (anglingPose && avatarAnimation.current === "CarryBox"));
    setLocalNetAnim(
      avatarAnimation.current,
      trophy,
      canHoldRod && (fishing.open || fishing.carryRod) ? rodMode(fishing, performance.now()) : null,
      fishing.rodId,
      carrying &&
        !race &&
        (avatarAnimation.current === "CarryBox" || isHandFreeJump(avatarAnimation.current)),
    );
    // The other players combine the meal and seat ID in their own mixer.
    if (sitting && isMeal(avatarAnimation.current))
      avatarAnimation.current = `Sit${avatarAnimation.current}`;

    const moving = move.lengthSq() > 0 && !sitting;
    const footPos = rb.translation();
    gait.current =
      walking && phase === "dry" && (localTrial === "aether" || localTrial === "oguri")
        ? strideMeter.sample(footPos, walkVelocity.current, beltSpeed)
        : Math.hypot(walkVelocity.current.x, walkVelocity.current.z);

    const last = stepPosition.current;
    const travel = footTravel(
      last ? Math.hypot(footPos.x - last.x, footPos.z - last.z) : 0,
      delta,
      grounded &&
        !onPet &&
        !swimming &&
        !airborne &&
        !sitting &&
        !recovering &&
        (!locked || editorWalk || photoWalk || guidedWalkSpeed > 0),
    );
    stepPosition.current = { x: footPos.x, z: footPos.z };
    if (travel > 0) {
      if (floor && !wading && !(water && footPos.y - STAND_Y < water.surface + 0.025))
        trackFootprints(
          { x: footPos.x, y: wp.y - floor.timeOfImpact, z: footPos.z },
          visual.current?.rotation.y ?? 0,
          floor.normal,
          travel,
          running,
          performance.now() / 1000,
        );
      stepPhase.current += travel;
      if (stepPhase.current >= strideLength.current) {
        stepPhase.current = 0;
        strideLength.current = (running ? 1.8 : 1.45) * (0.96 + Math.random() * 0.08);
        // WaterSplash owns wet contacts; dry thumps must not layer over puddle steps.
        if (!wading && (!water || footPos.y - STAND_Y >= water.surface + 0.025))
          playFootstepSfx(Math.min(1, travel / delta / RUN), footSurfaceAt(footPos.x, footPos.z));
        if (inFoliage(footPos.x, footPos.y - STAND_Y, footPos.z))
          playRustleSfx(Math.min(1, travel / delta / RUN));
      }
    } else if (
      !moving ||
      !grounded ||
      recovering ||
      (locked && !editorWalk && !photoWalk && guidedWalkSpeed === 0) ||
      delta >= 0.15
    ) {
      stepPhase.current = 0;
    }
    // A render frame without a physics step contributes no distance, but must not
    // erase travel accumulated at the mobile 40 Hz physics rate.

    const mountainPosition = rb.translation();
    // Touring shares the city scene. Separate rooms and Kampung also use high Z coordinates.
    // Keep the check independent of tourRegion so walking past the map edge still recovers.
    if (
      !flying &&
      !carried &&
      !game.pendingTeleport &&
      mountainPosition.z > 892 &&
      useTravelScene.getState().mounted?.art === "kota" &&
      !inBromo(mountainPosition.x, mountainPosition.z) &&
      !inMalang(mountainPosition.x, mountainPosition.z)
    ) {
      const safe = tourFootRecovery(
        mountainPosition.x,
        mountainPosition.y,
        mountainPosition.z,
        landAt(mountainPosition.x, mountainPosition.z),
      );
      if (safe) {
        const [x, y, z] = safe;
        if (!tourRegion(mountainPosition.x, mountainPosition.z))
          game.setToast("Ini ujung peta. Kamu diantar kembali ke jalan.");
        rb.setTranslation({ x, y: y + STAND_Y, z }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }
    }
    // Hiking uses real support contacts; a fall must recover before the distant ocean catches it.
    if (!isDungeonRoom() && !useMountain.getState().flight && !carried && !flying) {
      const inMountain = isMountainPosition(mountainPosition.x, mountainPosition.z);
      const belowTrail =
        !swimming &&
        mountainSupport.current !== null &&
        mountainPosition.y - STAND_Y < mountainSupport.current - 5;
      if (
        (inMountain && (mountainPosition.y < MOUNTAIN_RESCUE_Y || belowTrail)) ||
        (!inMountain &&
          mountainSupport.current !== null &&
          mountainPosition.x > MOUNTAIN_BOUNDS.minX - 30)
      ) {
        const destination = mountainRespawn(useMountain.getState().checkpoint);
        useGame.getState().requestTeleport(destination);
        useGame.getState().setToast("Kembali ke checkpoint terakhir. Ayo coba lagi!");
        return;
      }
      if (
        inMountain &&
        grounded &&
        (mountainGround?.mountainTrail || mountainGround?.mountainCheckpoint)
      )
        mountainSupport.current = mountainPosition.y - STAND_Y;
      if (!inMountain) mountainSupport.current = null;
    }
    // Bromo builds tile colliders around playerPos only, a frame after a long teleport or
    // respawn. Until a fixed collider exists below, stand on the heightmap instead of falling.
    if (!flying && !carried && !camp && inBromo(mountainPosition.x, mountainPosition.z)) {
      const ground = elevation(mountainPosition.x, mountainPosition.z) + STAND_Y;
      const below = world.castRay(
        new rapier.Ray(
          { ...mountainPosition, y: Math.max(mountainPosition.y, ground) + 2 },
          { x: 0, y: -1, z: 0 },
        ),
        Math.max(mountainPosition.y, ground) - ground + 6,
        true,
        rapier.QueryFilterFlags.ONLY_FIXED | rapier.QueryFilterFlags.EXCLUDE_SENSORS,
      );
      if (!below && mountainPosition.y < ground + 0.5) {
        rb.setTranslation({ ...mountainPosition, y: ground }, true);
        rb.setLinvel({ ...rb.linvel(), y: 0 }, true);
      }
    }

    if (race) {
      rb.collider(0).setCollisionGroups(interactionGroups(1, []));
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      rb.setTranslation(race, true);
      visual.current?.parent?.position.set(race.x, race.y, race.z);
      if (visual.current) visual.current.rotation.y = race.ry;
      gait.current = 0;
      jump.current = { anticipation: 0, landing: 0, wasAirborne: false };
      spawnPlacement.current.finished = true;
    }
    // Special movement still updates the canonical physics root and the usual camera/network path.
    if (carried && carrier) {
      const current = rb.translation();
      const target = blendCarryMount(
        carryBlend.current,
        pair!.id,
        { ...current, ry: visual.current?.rotation.y ?? carrier.ry },
        passengerPose(remoteRenderPose(pair!.carrier, carrier, clock.elapsedTime, delta)),
        delta,
      );
      rb.collider(0).setCollisionGroups(interactionGroups(1, []));
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      rb.setTranslation(target, true);
      // Rapier already interpolated the mesh this frame. Match the shared carrier
      // sample immediately instead of displaying the passenger one physics tick late.
      visual.current?.parent?.position.set(target.x, target.y, target.z);
      if (visual.current) visual.current.rotation.y = target.ry;
      gait.current = 0;
      jump.current = { anticipation: 0, landing: 0, wasAirborne: false };
      spawnPlacement.current.finished = true;
    } else if (flying) {
      carryBlend.current.id = null;
      const vertical = flightVertical;
      const position = rb.translation();
      const velocity = rb.linvel();
      rb.setLinvel(
        {
          x: velocity.x,
          y:
            (position.y >= 80 && vertical > 0) || (position.y <= -100 && vertical < 0)
              ? 0
              : vertical * 5,
          z: velocity.z,
        },
        true,
      );
      jump.current = { anticipation: 0, landing: 0, wasAirborne: false };
    }

    if (!carried) carryBlend.current.id = null;

    // Orbit third-person: yaw + pitch spherical, follow halus, hindari tembus dinding.
    const p = rb.translation();
    // Publish before the home/warung cameras return. Those views skip the rest of the
    // frame, and sleep, the door ring, and "Keluar" all read this store position.
    syncTimer.current += delta;
    const inside = playerInsideStore(p);
    // Publish the first footfall inside the ring immediately, even on a quick side approach.
    const touchedDoor = onFoot && !locked && touchedBuildingRing(p, game.playerPos);
    if (touchedDoor || inside !== game.inside || syncTimer.current > 0.15) {
      syncTimer.current = 0;
      useGame
        .getState()
        .setPlayerPos(
          [p.x, p.y, p.z],
          inside,
          visual.current?.rotation.y ?? 0,
          onFoot && !carried && !flying && !recovering,
        );
    }
    const photoActive = useHud.getState().sheet === "camera";
    // Rapier interpolates the displayed body between physics ticks. Following
    // the raw translation makes the camera run ahead every other frame.
    const rendered = visual.current?.parent?.position;
    const shown =
      rendered && !sittingBench && rendered.distanceToSquared(v.focus.set(p.x, p.y, p.z)) < 1
        ? rendered
        : p; // A seat change or teleport can still have the previous render pose.
    // Rumah has a close orbit entirely inside its solid shell.
    if (isHomeRoom(p.x, p.z)) {
      if (editFloor !== null) {
        game.setNearby(null);
        if (visual.current) visual.current.visible = true;
        if (editorWalk && move.lengthSq() > 0) {
          const floor = room.loft && p.y >= room.loft.y ? 1 : 0;
          if (floor !== editFloor) changeFloor(floor);
          const pos = visual.current?.parent?.position ?? p;
          useEditView.setState({
            x: pos.x - HOME_ORIGIN[0],
            z: pos.z - HOME_ORIGIN[2],
            y: Math.max(0.9, pos.y - (floor ? room.loft!.y : 0)),
          });
        }
        return;
      }
      const home = useHomeDesign.getState();
      const seat = sittingBench ?? nearbyHomeSeat(p, homeInteractions(home).seats, home.level);
      game.setNearby(seat ? { id: seat.id, label: seat.label, kind: "bench" } : null);
      updateRoomCamera(shown, delta, homeCameraBounds, tvView?.focus);
      if (photoActive) aimPhoto(shown, visual.current?.rotation.y ?? 0);
      return;
    }
    if (warungRoom) {
      if (serviceView) {
        const [ox, oy, oz] = warungOrigin(warungRoom.id);
        // Counter service has a fixed viewpoint; movement input cannot displace the shopkeeper.
        // Set directly on entry so a city-to-room teleport does not fly the camera through walls.
        camPos.current.set(
          ox + WARUNG_COUNTER_CAMERA[0],
          oy + WARUNG_COUNTER_CAMERA[1],
          oz + WARUNG_COUNTER_CAMERA[2],
        );
        lookAt.current.set(
          ox + WARUNG_COUNTER_TARGET[0],
          oy + WARUNG_COUNTER_TARGET[1],
          oz + WARUNG_COUNTER_TARGET[2],
        );
        camera.position.copy(camPos.current);
        camera.lookAt(lookAt.current);
        if (visual.current) visual.current.visible = false;
        return;
      }
      updateRoomCamera(shown, delta, warungCameraBounds.current);
      if (photoActive) aimPhoto(shown, visual.current?.rotation.y ?? 0);
      return;
    }

    if (fishing.open) {
      const { yaw: heading, distance } = fishingSite(p.x, p.z);
      const sx = Math.sin(heading),
        sz = Math.cos(heading);
      const t = fishing.revealStarted === null ? 0 : performance.now() - fishing.revealStarted;
      const show = fishing.data?.catch && t > fightMs(fishing.data.catch.tier) + flightMs * 0.55;
      const follow = 1 - Math.exp(-6 * delta);
      const wide = Math.max(1, 1.7 / (size.width / size.height));
      const side = show ? 1.15 : Math.max(4.5, distance * 0.83) * wide;
      const along = show ? 2.75 * wide : distance * 0.38;
      camPos.current.lerp(
        v.focus.set(
          p.x + sx * along - sz * side,
          p.y + (show ? 0.66 : 4.7 * wide),
          p.z + sz * along + sx * side,
        ),
        follow,
      );
      const aim = show ? 0.27 : distance * 0.52;
      const shift = show ? -0.79 : 0;
      lookAt.current.lerp(
        v.focus.set(
          p.x + sx * aim - sz * shift,
          p.y + (show ? 0.1 : -0.66),
          p.z + sz * aim + sx * shift,
        ),
        follow,
      );
      camera.position.copy(camPos.current);
      camera.lookAt(lookAt.current);
      if (visual.current) visual.current.visible = true;
      return;
    }
    const gangScene = useGang.getState();
    const halteCeiling = halteCameraCeiling(
      p,
      gangScene.inside !== null ? gangScene.data?.layout.origin : undefined,
      inHalteCamera.current ? 0.35 : 0,
    );
    if (halteCeiling !== null && !inHalteCamera.current) halteReframe.current = true;
    if (halteCeiling === null || look.x || look.y || k.yawLeft || k.yawRight || mouse.turn)
      halteReframe.current = false;
    // Do not remap held movement keys/stick while climbing. Finish the turn when the player stops.
    if (halteReframe.current && move.lengthSq() < 0.001) {
      const target = (visual.current?.rotation.y ?? 0) + Math.PI;
      const diff = Math.atan2(Math.sin(target - yaw.current), Math.cos(target - yaw.current));
      yaw.current += diff * (1 - Math.exp(-5 * delta));
      if (Math.abs(diff) < 0.02) halteReframe.current = false;
    }
    if (halteCeiling !== null && pitch.current > 0.12 && !look.y)
      pitch.current = THREE.MathUtils.damp(pitch.current, 0.12, 5, delta);
    inHalteCamera.current = halteCeiling !== null;
    const club = useClub.getState();
    const inClub = club.inside && !club.outdoor;
    const bay = gangScene.inside !== null && gangScene.data ? homeBay(gangScene.data) : null;
    const garageRoof = bay && p.y < bay.roof && inBay(bay, p.x, p.z, 1.6) ? bay.roof : null;
    const hall = hallAt(p.x, p.y, p.z);
    const mall = inMall(p.x, p.y, p.z);
    const indoor =
      mall ||
      !!hall ||
      garageRoof !== null ||
      halteCeiling !== null ||
      inside ||
      inShowroom ||
      isDungeonRoom() ||
      inClub;
    // Both balcony stairwells turn back on themselves. Close in before the doorway.
    const clubStairs = inClub && Math.abs(p.x) > 10.6 && p.z < -8.5;
    const cameraBias = clubStairs ? 0.06 : CAM_COLLIDE_BIAS;
    const cameraCeiling = mall
      ? Math.min(MALL.h - 0.6, Math.max(LEVEL - 0.65, p.y + 2.65))
      : garageRoof !== null
        ? garageRoof - 0.62
        : halteCeiling !== null
          ? halteCeiling - 0.25
          : isDungeonRoom()
            ? 11
            : inShowroom
              ? (gallery?.room.height ?? PET_CEILING) - 0.25
              : indoor
                ? STORE.wallHeight - 0.25
                : Infinity;
    const closeUp = clubSeat || clubStairs;
    // Follow the capsule through the waterline, including the return to the surface.
    const immersion =
      swimming && water ? THREE.MathUtils.smoothstep(water.surface - shown.y, 0.18, 1.04) : 0;
    // Frame the tail on the ground and lift the view with the saddle in flight.
    const zoom = useCameraZoom.getState().distance;
    const dryDist = mountView
      ? mountView.distance(zoom, petVy !== null, reducedCameraMotion.current ? 0 : petFlight.wind)
      : closeUp
        ? 2.6 * zoom
        : saluting
          ? 3.35 * zoom
          : isDungeonRoom()
            ? 6.6 * zoom
            : indoor
              ? CAM_DIST_IN * zoom
              : walkingDistance(zoom);
    const targetDist = THREE.MathUtils.lerp(dryDist, 3.7 * zoom, immersion);
    camDist.current = faceStorefront
      ? targetDist
      : THREE.MathUtils.lerp(camDist.current, targetDist, 1 - Math.exp(-4 * delta));

    // Keep the whole body visible when construction collision shortens the camera boom.
    const targetLift = mountView
      ? mountView.lift(zoom, petVy !== null)
      : isDungeonRoom()
        ? 1.1
        : clubStairs
          ? 0.32
          : indoor
            ? 0.55
            : 0.42 - 0.32 * immersion;
    focusLift.current = faceStorefront
      ? targetLift
      : THREE.MathUtils.damp(focusLift.current, targetLift, 5, delta);
    const focusY = shown.y + focusLift.current;
    const focus = v.focus.set(shown.x, focusY, shown.z);
    // Raise the camera on the uphill side of each flight, keeping it low under the landing.
    const divider = Math.abs(p.x) - 13.22;
    const uphill = divider < 0 ? forward.z : -forward.z;
    const lift = clubStairs
      ? 0.38 * Math.max(0, uphill)
      : motorStairs
        ? 0.32 * Math.max(0, forward.z)
        : 0;
    stairPitch.current = THREE.MathUtils.damp(stairPitch.current, lift, 10, delta);
    const viewPitch = pitch.current + stairPitch.current;
    const ideal = v.ideal;
    let lookAhead = 0;
    if (crater) {
      lookAhead = craterOrbit(ideal, focus, forward, viewPitch, camDist.current, crater);
    } else {
      const orbitPitch =
        petVy === null ? Math.max(0, viewPitch) : Math.max(FLIGHT_PITCH_MIN, viewPitch);
      const reach = camDist.current * Math.cos(orbitPitch);
      ideal.set(
        shown.x + Math.sin(yaw.current) * reach,
        Math.min(cameraCeiling, focusY + camDist.current * Math.sin(orbitPitch) * 0.85 + 0.35),
        shown.z + Math.cos(yaw.current) * reach,
      );
      if (petVy !== null) ideal.y = Math.max(ideal.y, surfaceY + 0.45);
    }

    if (immersion && water) {
      const ceiling = Math.min(water.surface - 0.32, focusY + 0.24 + Math.max(0, viewPitch) * 1.65);
      ideal.y = THREE.MathUtils.lerp(ideal.y, Math.min(ideal.y, ceiling), immersion);
    }
    const toCam = v.toCam.copy(ideal).sub(focus);
    let idealLen = toCam.length();
    let finalDist = idealLen;
    if (idealLen > 0.001) {
      toCam.multiplyScalar(1 / idealLen);
      // Sweep the near-plane volume through Rapier's broadphase, not product triangles.
      const hit = world.castShape(
        focus,
        cameraRotation,
        toCam,
        cameraShape,
        0,
        idealLen,
        true,
        undefined,
        undefined,
        undefined,
        rb,
        (collider) =>
          !(collider.parent()?.userData as { cameraPassThrough?: boolean } | undefined)
            ?.cameraPassThrough,
      );
      if (hit) finalDist = Math.max(CAM_MIN_DIST, hit.time_of_impact - cameraBias);
    }

    // Lift the view over a pier when it blocks the splash or the swimmer.
    const byPier =
      !immersion &&
      !diving &&
      water &&
      water.depth > 1 &&
      (swimming || (airborne && !flying && petVy === null)) &&
      finalDist < 4 &&
      finalDist < idealLen;
    if (byPier || (indoor && !clubStairs && !isDungeonRoom() && finalDist < 1.8)) {
      const reach = byPier ? 3.4 : 2.1;
      for (const turn of byPier ? [0] : [0, 0.7, -0.7, 1.4, -1.4, Math.PI]) {
        const candidate = v.safeDir.set(
          Math.sin(yaw.current + turn) * reach,
          byPier ? 3.9 : THREE.MathUtils.clamp(cameraCeiling - 0.2 - focusY, 0.5, 1.6),
          Math.cos(yaw.current + turn) * reach,
        );
        const length = candidate.length();
        candidate.normalize();
        const hit = world.castShape(
          focus,
          cameraRotation,
          candidate,
          cameraShape,
          0,
          length,
          true,
          rapier.QueryFilterFlags.EXCLUDE_SENSORS,
          undefined,
          undefined,
          rb,
          (collider) =>
            !(collider.parent()?.userData as { cameraPassThrough?: boolean })?.cameraPassThrough,
        );
        const clear = hit ? Math.max(CAM_MIN_DIST, hit.time_of_impact - cameraBias) : length;
        if (clear > finalDist + 0.4) {
          toCam.copy(candidate);
          idealLen = length;
          finalDist = clear;
        }
      }
    }

    const desired =
      idealLen > 0.001
        ? v.desired.copy(focus).addScaledVector(toCam, finalDist)
        : v.desired.copy(ideal);
    // At the switchback, lift over the shoulder instead of swinging to the opposite flight.
    if (clubStairs) {
      const turning = p.z < -15.2 && Math.abs(divider) < 0.85;
      if (turning) desired.z = Math.min(desired.z, -15.5);
      if (turning || finalDist < 1.8) desired.y = Math.max(desired.y, focusY + 1.3);
    }

    const follow = 1 - Math.exp((clubStairs ? -12 : -7) * delta);
    const lookFollow = clubStairs ? follow : 1 - Math.exp(-9 * delta);
    // The exit cover has masked the turn. Start on the street side of the wall.
    if (faceStorefront) camPos.current.copy(desired);
    else camPos.current.lerp(desired, follow);
    // Recheck the interpolated position: smoothing must never travel through a wall.
    // Skip when already at the cast-safe ideal (no lerp travel through geometry).
    const safeDir = v.safeDir.copy(camPos.current).sub(focus);
    const safeLen = safeDir.length();
    if (safeLen > 0.001 && (clubStairs || Math.abs(safeLen - finalDist) > 0.02)) {
      safeDir.divideScalar(safeLen);
      const hit = world.castShape(
        focus,
        cameraRotation,
        safeDir,
        cameraShape,
        0,
        safeLen,
        true,
        undefined,
        undefined,
        undefined,
        rb,
        (collider) =>
          !(collider.parent()?.userData as { cameraPassThrough?: boolean } | undefined)
            ?.cameraPassThrough,
      );
      if (hit)
        camPos.current
          .copy(focus)
          .addScaledVector(safeDir, Math.max(CAM_MIN_DIST, hit.time_of_impact - cameraBias));
    }
    if (gallery)
      camPos.current.z = Math.min(
        camPos.current.z,
        gallery.room.origin[2] + gallery.room.halfDepth - 0.38,
      );
    // Keep the sweep above the furniture, but frame the seated player at shoulder height.
    if (clubSeat) {
      focus.y = p.y - 0.04;
      // Include the second seat in the same frame, even before the guest arrives.
      const guest = companionPose(clubSeat);
      focus.x += (guest.x - p.x) * 0.45;
      focus.z += (guest.z - p.z) * 0.45;
    }
    // Frame the balcony above the cars on approach, easing back to normal past the entrance.
    if (gallery?.id === "motor" && !motorStairs && p.y < 2.5)
      focus.y += 0.28 * THREE.MathUtils.smoothstep(p.z - gallery.room.origin[2], 5, 11);
    if (lookAhead) focus.addScaledVector(forward, -lookAhead);
    if (faceStorefront) lookAt.current.copy(focus);
    else lookAt.current.lerp(focus, lookFollow);
    camera.position.copy(camPos.current);
    if (indoor) aimIndoorCamera(camera, lookAt.current, pitch.current);
    else {
      camera.lookAt(lookAt.current);
      if (viewPitch < 0 && petVy === null) camera.rotateX(-viewPitch);
    }
    if (visual.current)
      visual.current.visible = camera.position.distanceTo(v.focus.set(p.x, p.y + 0.6, p.z)) > 0.85;
    const blow = fightShake(playerId, performance.now());
    if (blow && useGameSettings.getState().cameraShake && !reducedCameraMotion.current) {
      const amount = (LOW_QUALITY ? 0.008 : 0.014) * blow;
      camera.rotateZ(Math.sin(clock.elapsedTime * 97) * amount);
      camera.rotateX(Math.cos(clock.elapsedTime * 81) * amount * 0.6);
    }
    if (hitAge < 0.23) {
      // Angular shake leaves the already collision-safe camera position untouched.
      const amount = (LOW_QUALITY ? 0.006 : 0.012) * (1 - hitAge / 0.23);
      camera.rotateZ(Math.sin(hitAge * 95) * amount);
      camera.rotateX(Math.cos(hitAge * 80) * amount * 0.5);
    }
    // The view nods and trembles with the weight of a landing.
    const touched = clock.elapsedTime - touchdown.current.at;
    if (
      touched < 0.32 &&
      !reducedCameraMotion.current &&
      !photoActive &&
      useGameSettings.getState().cameraShake
    ) {
      const force = touchdown.current.force * (1 - touched / 0.32) ** 2;
      camera.rotateX(-0.022 * force * Math.sin((touched / 0.32) * Math.PI));
      camera.rotateZ(0.006 * force * Math.sin(touched * 90));
    }

    if (crater && !locked && !photoActive && !avatarAnimation.current && !danceFor(connectionId))
      gaze.set(viewPitch, crater);

    if (useBromoTrip.getState().panorama && !photoActive) {
      camera.position.set(-5590, 1263, -9620);
      camera.lookAt(-5540, 884, -5670);
    }
    if (hall === CINEMA && cinemaEye.current && !photoActive) {
      const { x, y, z } = cinemaEye.current;
      camera.position.set(x, y, z);
      camera.rotation.set(-pitch.current, yaw.current, 0, "YXZ");
    }
    if (preview !== null) {
      if (visual.current) visual.current.visible = false;
      applyCinemaIntro(camera, preview);
    }
    const departure = useDelivery.getState().courierView;
    if (departure) {
      const { eye, focus, until } = departure;
      if (
        Date.now() >= until ||
        reducedCameraMotion.current ||
        moving ||
        look.x ||
        look.y ||
        k.yawLeft ||
        k.yawRight ||
        mouse.turn ||
        useHud.getState().sheet ||
        Math.hypot(p.x - focus.x, p.z - focus.z) > 15
      ) {
        useDelivery.setState({ courierView: null });
      } else {
        camera.position.set(eye.x, 4.2, eye.z);
        camera.lookAt(focus.x, 0.95, focus.z);
      }
    }
    if (mall && useHud.getState().sheet === "mall-cafe") {
      const [x, , z] = BARISTA;
      camera.position.set(x + 1.8, 2.07, z - 1.65);
      camera.lookAt(x, 1.13, z + 1.65);
    }
    if (bowling) {
      if (visual.current) visual.current.visible = false;
      bowlingCamera(camera);
    }
    applyPrologCamera(camera);
    if (photoActive) {
      // Track the rendered avatar between physics steps, keeping the orbit ready for close.
      const rendered = visual.current?.parent?.position;
      const origin =
        rendered && rendered.distanceToSquared(v.focus.set(p.x, p.y, p.z)) < 1 ? rendered : p;
      aimPhoto(origin, visual.current?.rotation.y ?? 0);
    }

    let best: NearbyTarget | null = null;
    let bestDist = Infinity;
    for (const it of isDungeonRoom() ? [] : [...INTERACTABLES, ...dynamicInteractables()]) {
      if (!inside && isStoreInterior(...it.position)) continue;
      if (it.kind === "bench" && claims.has(it.id)) continue;
      if (Math.abs(it.position[1] - (p.y - 0.83)) > 1.8) continue;
      const dx = it.position[0] - p.x;
      const dz = it.position[2] - p.z;
      const d = Math.hypot(dx, dz);
      if (d < it.radius && d < bestDist) {
        bestDist = d;
        best = { id: it.id, label: it.label, kind: it.kind };
      }
    }
    // A seated neighbor should not hide the empty place beside them with a social prompt.
    const nearbyBench =
      best?.kind === "bench" && SHARED_SEATS.find((seat) => seat.id === best?.id)?.benchId;
    for (const [id, s] of remoteStates) {
      if (!canInteractWithPlayer(id)) continue;
      if (!inside && isStoreInterior(s.x, s.y, s.z)) continue;
      if (id === playerId || Math.abs(s.y - p.y) > 2) continue;
      if (
        nearbyBench &&
        SHARED_SEATS.some((seat) => seat.benchId === nearbyBench && claims.get(seat.id)?.id === id)
      )
        continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < 2.4 && d < bestDist) {
        bestDist = d;
        best = { id, label: s.name, kind: "player" };
      }
    }
    const missionPoint = isDungeonRoom() ? null : missionInteraction();
    if (
      missionPoint &&
      Math.abs(p.y - 0.83 - missionPoint.position[1]) < 1.5 &&
      Math.hypot(p.x - missionPoint.position[0], p.z - missionPoint.position[2]) <
        missionPoint.radius
    )
      best = { id: missionPoint.id, label: missionPoint.label, kind: "mission" };
    // Keep the exit action reachable even when another actor approaches the seat.
    if (sitting && sittingBench)
      best = { id: sittingBench.id, label: sittingBench.label, kind: "bench" };
    useGame.getState().setNearby(isDungeonRoom() ? null : best);
  });

  // Apply close-up views after the gameplay orbit without changing player movement.
  useFrame(({ size }, delta) => {
    if (sailing || useBromoTrip.getState().horse || !(camera instanceof THREE.PerspectiveCamera))
      return;
    storeEntryCamera.apply(camera, delta);
    showroomEntryCamera.apply(camera, delta);
    const sheet = useHud.getState().sheet;
    const tackle = sheet === "tackle-shop";
    const active = sheet === "grosir" || tackle;
    const view = useKioskView.getState();
    const focused = kioskCamera.update(
      camera,
      active,
      delta,
      reducedCameraMotion.current,
      tackle
        ? inSeribu(camera.position.x, camera.position.z)
          ? SERIBU_VENDOR
          : TACKLE_VENDOR
        : KIOSK,
      {
        width: size.width,
        height: size.height,
        sceneWidth: tackle ? size.width * 0.585 : view.sceneWidth,
        sceneHeight: tackle ? size.height : view.sceneHeight,
      },
    );
    const [x, , z] = useGame.getState().playerPos;
    const showroomFocused = showroomCatalogCamera.apply(
      camera,
      !focused && sheet === "showroom" && isShowroomRoom(x, z),
      delta,
      reducedCameraMotion.current,
    );
    if ((focused || showroomFocused) && visual.current) visual.current.visible = false;
  });

  return (
    <>
      <FightEffects />
      <Footprints />
      <RigidBody
        name="Player"
        ref={body}
        userData={bodyData}
        colliders={false}
        position={spawn}
        enabledRotations={[false, false, false]}
        linearDamping={0}
        canSleep={false}
        ccd
      >
        <CapsuleCollider args={[0.45, 0.38]} collisionGroups={interactionGroups(1, [0, 2])} />
        <ImpactVfx hit={impact} />
        <mesh
          material={crashCamera.matte}
          frustumCulled={false}
          renderOrder={10000}
          raycast={() => null}
        >
          <planeGeometry args={[2, 2]} />
        </mesh>
        <group ref={mountLabels} position-y={petMount ? 1.15 : 0}>
          {!touringCinema &&
            !angling &&
            !watchingConcert &&
            !bowling &&
            !sailing &&
            !onHorse &&
            !jetSki &&
            !inTransit &&
            !atVehicleSide &&
            !inMatch &&
            miniResult === undefined && <LocalPlayerNameBadge height={2.2 - PLAYER_VISUAL_DROP} />}
          {!touringCinema && !sailing && !onHorse && !inTransit && (
            <PlayerChatBubble local senderId={playerId} height={2.48 - PLAYER_VISUAL_DROP} />
          )}
        </group>
        <group ref={visual} position={[0, -0.83, 0]} updateMatrixWorld={updateVisible}>
          <DungeonParcel />
          <group name="CharacterVisual" ref={avatarVisual} scale={1}>
            {jetSki ? (
              <JetSkiMount index={jetSki.index}>
                <BaseAvatarV2
                  playerAvatar
                  localTrial={localTrial}
                  selfieCamera={cameraOpen && selfieMode}
                  avatar={avatar}
                  character={profile?.equippedCharacter}
                  animation="RideBike"
                  sportPose={sitOnJetSki}
                  dancePlayerId={connectionId}
                />
              </JetSkiMount>
            ) : petMount ? (
              <PetMount look={petMount} speed={gait} labels={mountLabels}>
                <BaseAvatarV2
                  playerAvatar
                  localTrial={localTrial}
                  avatar={avatar}
                  character={profile?.equippedCharacter}
                  contactShadow={false}
                  animation={heldByGorilla ? "Idle" : "RideBike"}
                  {...(heldByGorilla ? {} : { sportPose: sitOnHorse })}
                  dancePlayerId={connectionId}
                />
              </PetMount>
            ) : (
              <BaseAvatarV2
                playerAvatar
                localTrial={localTrial}
                {...(MOBILE_TABLET ? { remoteGroup: visual, own: true } : {})}
                selfieCamera={cameraOpen && selfieMode}
                sportPose={gaze.apply}
                kalderaId={
                  !hideBlade && !onHorse && !inTransit && !cameraOpen ? connectionId : undefined
                }
                avatar={avatar}
                mountainOutfit={activeOutfit}
                character={fitting ? null : profile?.equippedCharacter}
                speed={gait}
                animation={avatarAnimation}
                bodyAction={bodyAction}
                holdingFish={() => !!useFishingPose.getState().trophy}
                holdingParcel={() => {
                  if (getLocalParcel()) return true;
                  const [x, , z] = useGame.getState().playerPos;
                  return useMountain.getState().summitBoardEquipped && isMountainPosition(x, z);
                }}
                dancePlayerId={connectionId}
                groundToWorld
                walkSurface={walkSurface}
                seat={seatSurface}
              />
            )}
          </group>
          <PlayerParcels animation={avatarAnimation} />
          <Flashlight />
          <MountainSummitBoard />
          <HeldFish />
          {angling ? <FishingTackle /> : <CarriedRod />}
        </group>
      </RigidBody>
    </>
  );
}
