import { hasMotorcycleBody } from "./motorcycles";
import { steeringGrips } from "./motorcycle-fit";
import type { BoundaryWarning } from "./boundary";
import { tourRegion } from "../touring/model";
import type { gravelContact } from "../touring/gravel";
import { inBromo } from "@/game/bromo/model";
import { useBromoTrip } from "@/game/bromo/trip";
import { workPose } from "@/game/touring/roadside/tyre-work";
import { handoverPose, playerHandover } from "@/game/touring/roadside/handover";
import { setCarIgnition, useCarControls } from "./car-controls";
import { pillionHold, type ApproachOrigin } from "./boarding";
import { REVERSE_SPEED, rideSpeedLimit, vehiclePerformance } from "./performance";
import { useWorkshop, workshopObserver, workshopStop } from "./workshop";
import type { RideGearbox } from "../audio/ride-engine-params";
import { topple, type Fall } from "../world/roadside";
import { reportBump } from "../traffic/pursuit";
import { busted, witnessContact } from "../traffic/police";
import {
  bikeFall,
  bikeFalls,
  fallenBikes,
  fallenRider,
  THROW_SPEED,
  validBikeFall,
  type BikeFall,
} from "./bike-fall";
import { rollovers, validRollover, type Rollover } from "./airtime";
import { liftHands, liftProgress } from "./boarding";
import { liftLimbs } from "./fall-motion";
import type { RiderAction } from "../avatar/body-pose";
import { useDents, recordImpact, queueImpact } from "./damage";
import { CRASH_CAMERA_MS, HARD_IMPACT, MIN_IMPACT, type Dent, validDent } from "./collision";
import { CITY_CARS } from "../traffic/city-routes";
import { VEHICLE_IDS } from "../traffic/fleet";
import { npcKnocks, trafficVehicles } from "../traffic/traffic-runtime";
import { followVehicleGang, useGang } from "@/game/gang/store";
import { useTruckRoom } from "../missions/truck-state";
import { useMissions } from "../missions/store";
import { VEHICLE_DEFINITIONS, type SeatMotion } from "./definitions";
import { create } from "zustand";
import {
  useMobility,
  mobilityCommand,
  mobilityAvailable,
  mobilityNow,
} from "@/game/mobility/store";
import { connectionId, useChannels } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { gameUiBlocked, useGameUi } from "@/state/game-ui-store";
import { confirmLeaveOjek } from "@/game/ojek/store";
import { getActiveChannel } from "@/net/useWorldChannel";
import { hornModel } from "@/game/audio/vehicle-horns";
import { playHornSfx, playImpactSfx } from "@/game/audio/sfx";
import { cueRideStarter, preloadRideAudio } from "@/game/audio/ride-engine";
import { distanceGain } from "@/game/audio/world-acoustics";
import type { Vector3 } from "three";
import {
  approachDistance,
  vehicleDoorPath,
  type ApproachPoint,
  type ClearVehiclePath,
} from "./boarding-path";
import {
  bikeModel,
  rideLift,
  hasDriverCamera,
  boardingPose,
  seatedDriver,
  vehicleFor,
  vehicleTransitioning,
  type RidePose,
  type RideVehicle,
} from "./model";

export const useVehicleInput = create(() => ({
  throttle: 0,
  steer: 0,
  brake: false,
  boundaryWarning: false as BoundaryWarning,
  /** The vehicle fell into the water. "dark" hides its return to the road. */
  submerged: false as false | "sinking" | "dark",
  cabinVehicleId: null as string | null,
  cabinClock: false,
  cabinGauge: false,
  boostVehicleId: null as string | null,
  boostUntil: 0,
  boostReadyAt: 0,
}));
const NOS_DURATION_MS = 2200;
const NOS_RECHARGE_MS = 4000;

function controlledVehicle(vehicle: RideVehicle) {
  const current = ownVehicle();
  if (
    current?.id !== vehicle.id ||
    vehicleTransitioning(current) ||
    seatedDriver(current) !== connectionId ||
    !useChannels.getState().playing ||
    gameUiBlocked() ||
    useGame.getState().overlay !== "none" ||
    document.hidden
  )
    return;
  return current;
}

export function changeIgnition(id: string | null, keyOff = false) {
  setCarIgnition(id);
  cueRideStarter(id, keyOff);
  useVehicleInput.setState({
    throttle: 0,
    steer: 0,
    brake: false,
    boostVehicleId: null,
    boostUntil: 0,
  });
}

export function toggleCarEngine(vehicle: RideVehicle) {
  const current = controlledVehicle(vehicle);
  if (!current || bikeModel(current.model)) return;
  const keyOff = useCarControls.getState().vehicleId === current.id;
  changeIgnition(keyOff ? null : current.id, keyOff);
}

/** The view belongs to the local driver's seat, independent of ignition and network pose. */
export function toggleCabinCamera(vehicle: RideVehicle) {
  const current = controlledVehicle(vehicle);
  if (!current || !hasDriverCamera(current.model)) return;
  useVehicleInput.setState(({ cabinVehicleId }) => ({
    cabinVehicleId: cabinVehicleId === current.id ? null : current.id,
  }));
}

/** Losing the driver's seat clears the key and view, even when reboarding the same car. */
export function syncCarDriver(v: RideVehicle | undefined) {
  const id = useCarControls.getState().vehicleId;
  const cabin = useVehicleInput.getState().cabinVehicleId;
  if (!id && !cabin) return;
  const driver = v && seatedDriver(v) === connectionId;
  if (id && (!driver || v.id !== id || bikeModel(v.model))) changeIgnition(null);
  if (cabin && (!driver || v.id !== cabin || !hasDriverCamera(v.model)))
    useVehicleInput.setState({ cabinVehicleId: null });
}

export function activateVehicleBoost(vehicle: RideVehicle) {
  const current = controlledVehicle(vehicle);
  if (!current || !vehicleEngineOn(current) || !vehiclePerformance(current.model).sport) return;

  const now = performance.now();
  const input = useVehicleInput.getState();
  if (now < input.boostReadyAt || input.brake) return;
  const boostUntil = now + NOS_DURATION_MS;
  useVehicleInput.setState({
    boostVehicleId: current.id,
    boostUntil,
    boostReadyAt: boostUntil + NOS_RECHARGE_MS,
  });
}

/** Cancel the current burst while preserving the recharge after braking or dismounting. */
export function cancelVehicleBoost() {
  useVehicleInput.setState({ boostVehicleId: null, boostUntil: 0 });
}

/** Smoothed speed (m/s) of the ride the local player is in; written by Player each frame for the speedometer. */
export const rideTelemetry = { speed: 0, gear: "N", rpm: 0 };
/** Camera-shake impulse (0..1) from the latest hit; Player decays it. */
export const rideJolt = { level: 0 };
export const impactCamera = { id: "", at: -Infinity, side: 1, depth: 0, strength: 0, solid: false };
type VehicleImpact = {
  id: string;
  room: string;
  driver: string;
  revision: number;
  at: number;
  dents: Dent[];
  fall?: Fall | undefined;
  patrol?: string;
  pedestrian?: { id: string; vx: number; vz: number } | undefined;
  shove?: Shove | undefined;
};
type Shove = { id: string; x: number; z: number };
// The Bromo host also validates hits beside other players, beyond its own draw distance.
export const tollPositions = new Map<string, { x: number; z: number; progress: number }>();
const lastImpact = new Map<string, number>();
/** Pushes from other drivers, waiting for the next frame of the car they hit. */
export const shoves = new Map<
  string,
  Pick<Shove, "x" | "z"> & { from?: { x: number; z: number } }
>();
/** Crashes of other players that still have to throw sparks and glass here. */
export const crashSpots: Dent[] = [];
// Both drivers can detect the same crash. Whoever already bounced must not be pushed again.
const rammed = new Map<string, number>();

export function publishImpact(
  v: RideVehicle,
  speed: number,
  at: number,
  dents: Dent[],
  pedestrian?: VehicleImpact["pedestrian"],
  fall?: Fall,
  patrol?: string,
  shove?: Shove,
) {
  if (shove) rammed.set(shove.id, performance.now());
  if (patrol)
    reportBump(
      patrol,
      { vehicle: v.id, driver: connectionId, at },
      trafficVehicles.get(patrol),
      renderedVehicles.get(v.id) ?? v.pose,
    );
  const rides = useMobility.getState().vehicles ?? [];
  for (const dent of dents) {
    if (recordImpact(dent, rides) && v.mine && dent.id === "ride-" + v.id) {
      queueImpact({ ...dent, at: Math.floor(dent.at) });
      // Persist the hit on the next heartbeat, including a leave after a bike fall.
      void mobilityCommand("read");
    }
  }
  if (pedestrian) witnessContact(pedestrian.id, v.id, renderedVehicles.get(v.id) ?? v.pose, at);
  const threshold = bikeModel(v.model) ? THROW_SPEED : HARD_IMPACT;
  if (!pedestrian && speed >= threshold && performance.now() - impactCamera.at > CRASH_CAMERA_MS) {
    const local = dents.find((d) => d.id === `ride-${v.id}`);
    Object.assign(impactCamera, {
      id: v.id,
      at: performance.now(),
      side: (local?.x ?? 0) < 0 ? -1 : 1,
      depth: (local?.z ?? 1) * VEHICLE_DEFINITIONS[v.model].collision.half[2],
      strength: Math.min(1, (speed - threshold) / 14),
      solid: !pedestrian,
    });
    cancelVehicleBoost();
    // A fatal crash stalls a car. The driver has to start it again.
    if (!bikeModel(v.model) && useCarControls.getState().vehicleId === v.id) {
      changeIgnition(null);
      useGame.getState().setToast("Tabrakan keras! Mesin mati. Nyalakan lagi untuk jalan.");
    }
  }
  void getActiveChannel()?.send({
    type: "broadcast",
    event: "vehicle_impact",
    payload: {
      id: v.id,
      driver: connectionId,
      room: useChannels.getState().lease?.channel,
      revision: v.revision,
      at,
      dents,
      pedestrian,
      fall,
      patrol,
      shove,
    },
  });
}

export function handleVehicleImpact(raw: unknown) {
  const e = raw as VehicleImpact;
  if (
    !e ||
    !e.room ||
    e.room !== useChannels.getState().lease?.channel ||
    e.driver === connectionId ||
    !Number.isFinite(e.at) ||
    Math.abs(mobilityNow() - e.at) > 5000 ||
    e.at <= (lastImpact.get(e.id) ?? 0) ||
    !Array.isArray(e.dents) ||
    e.dents.length > 2
  )
    return;
  const rides = useMobility.getState().vehicles ?? [];
  const source = rides.find((v) => v.id === e.id);
  if (
    !source ||
    e.revision !== source.revision ||
    !source.occupants.some(
      (s) => s.seat === 0 && s.status === "active" && s.connectionId === e.driver,
    )
  )
    return;
  const npc = e.pedestrian;
  if (
    npc &&
    (typeof npc.id !== "string" ||
      !Number.isFinite(npc.vx) ||
      !Number.isFinite(npc.vz) ||
      Math.hypot(npc.vx, npc.vz) > 30)
  )
    return;
  if (
    e.dents.some(
      (d) =>
        !validDent(d) ||
        d.at !== e.at ||
        (d.id === "ride-" + source.id && d.at <= (source.repairedAt ?? 0)) ||
        !(
          VEHICLE_IDS.includes(d.id) ||
          CITY_CARS.has(d.id) ||
          tollPositions.has(d.id) ||
          rides.some((v) => d.id === `ride-${v.id}`)
        ),
    )
  )
    return;
  const ownId = `ride-${source.id}`;
  if (npc && e.dents.some((d) => d.id !== ownId || d.power > 0.05)) return;
  if (!bikeModel(source.model) && e.dents.length && !e.dents.some((d) => d.id === ownId)) return;
  const from = renderedVehicles.get(source.id) ?? source.pose;
  for (const dent of e.dents) {
    if (dent.id === ownId) continue;
    const other = trafficVehicles.get(dent.id) ?? tollPositions.get(dent.id);
    // Allow for network interpolation, but never dent a distant vehicle or a recycled NPC.
    if (other && Math.hypot(other.x - from.x, other.z - from.z) > 15) return;
  }
  if (!npc && e.fall?.at === e.at) topple(e.fall, from);
  if (!npc && !e.fall && e.patrol)
    reportBump(
      e.patrol,
      { vehicle: e.id, driver: e.driver, at: e.at },
      trafficVehicles.get(e.patrol),
      from,
    );
  lastImpact.set(e.id, e.at);
  const own = ownVehicle();
  const at = own && renderedVehicles.get(own.id);
  if (
    e.shove &&
    at &&
    e.shove.id === own.id &&
    seatedDriver(own) === connectionId &&
    Number.isFinite(e.shove.x) &&
    Number.isFinite(e.shove.z) &&
    Math.hypot(e.shove.x, e.shove.z) <= 120 &&
    Math.abs(at.y - from.y) < 3 &&
    Math.hypot(at.x - from.x, at.z - from.z) <= 15 &&
    performance.now() - (rammed.get(e.id) ?? -Infinity) > 600
  ) {
    shoves.set(own.id, { x: e.shove.x, z: e.shove.z, from: { x: from.x, z: from.z } });
    const force = Math.hypot(e.shove.x, e.shove.z);
    if (force >= MIN_IMPACT || e.dents.some((d) => d.id === `ride-${own.id}`)) rideCrash(force);
  }
  for (const dent of e.dents) recordImpact(dent, rides);
  // One burst for the pair, unless this driver already saw their own side of the same crash.
  const shown = performance.now() - (rammed.get(e.id) ?? -Infinity) < 600;
  if (!npc && !shown && e.dents[0]) crashSpots.push(e.dents[0]);
  if (npc) npcKnocks.get(npc.id)?.(npc.vx, npc.vz);
}
const HORN_RANGE = 40;
let lastHornAt = 0;
let lastHeardHornAt = 0;
function hornsMuted() {
  return (
    !useChannels.getState().playing ||
    useGameUi.getState().traveling ||
    useGang.getState().inside !== null
  );
}
/** Local horn plus a broadcast so nearby players hear it. */
export function honk(v: RideVehicle) {
  if (hornsMuted() || v.pose.gang != null) return;
  const now = performance.now();
  if (now - lastHornAt < 450) return;
  lastHornAt = now;
  const p = renderedVehicles.get(v.id) ?? v.pose;
  const bike = bikeModel(v.model);
  playHornSfx(v.model);
  void getActiveChannel()?.send({
    type: "broadcast",
    event: "horn",
    payload: { x: p.x, z: p.z, model: v.model, bike, room: useChannels.getState().lease?.channel },
  });
}
export function handleHorn(raw: unknown) {
  if (hornsMuted()) return;
  const h = raw as {
    x?: unknown;
    z?: unknown;
    model?: unknown;
    bike?: unknown;
    room?: unknown;
  } | null;
  if (typeof h?.x !== "number" || typeof h.z !== "number") return;
  if (h.room !== useChannels.getState().lease?.channel) return;
  // Shared throttle: a spamming peer cannot stack horns.
  const now = performance.now();
  if (now - lastHeardHornAt < 300) return;
  const [x, , z] = useGame.getState().playerPos;
  const level = distanceGain(Math.hypot(h.x - x, h.z - z), HORN_RANGE);
  if (level <= 0.01) return;
  lastHeardHornAt = now;
  playHornSfx(hornModel(h.model, h.bike), level);
}
export function rideCrash(speed: number) {
  const severity = Math.min(1, speed / HARD_IMPACT);
  void playImpactSfx("car", severity);
  rideJolt.level = Math.max(rideJolt.level, severity * severity);
}

/** The suspension bottoms out with a dull thud. */
export const rideLanding = (thud: number) => void playImpactSfx("car", Math.min(0.5, thud / 22));

// One driver command releases both seats. The broadcast only animates the fall.
export function startBikeFall(
  v: RideVehicle,
  p: RidePose,
  speed: number,
  exits: BikeFall["exits"],
  slide?: number,
) {
  if (slide === undefined) p.speed = 0;
  cancelVehicleBoost();
  useVehicleInput.setState({ throttle: 0, steer: 0, brake: true });
  const fall = {
    id: v.id,
    driver: connectionId,
    revision: v.revision,
    at: mobilityNow(),
    speed: Math.min(70, speed),
    exits,
    ...(slide !== undefined && { slide, origin: [p.x, p.y, p.z] as [number, number, number] }),
  };
  sendBikeFall(v, fall);
  // A sliding bike keeps its riders until it rests, because the server checks their exits there.
  if (slide === undefined) leaveFallenBike(p, exits);
}
/** The car goes over its roof. Everyone stays in their seat. */
export function startRollover(v: RideVehicle, side: 1 | -1, turns: 1 | 2) {
  const roll = { id: v.id, driver: connectionId, at: mobilityNow(), side, turns };
  rollovers.set(v.id, roll);
  void getActiveChannel()?.send({
    type: "broadcast",
    event: "vehicle_crash",
    payload: { id: v.id, driver: connectionId, roll, room: useChannels.getState().lease?.channel },
  });
}
/** The slide is over: fix the exits around the resting bike and let both riders off. */
export function endBikeSlide(v: RideVehicle, p: RidePose, exits: BikeFall["exits"]) {
  const fall = bikeFalls.get(v.id);
  if (!fall) return;
  p.speed = 0;
  // Receivers only accept a newer fall, and the animation must not jump.
  const at = fall.at + 1;
  const origin: [number, number, number] = [p.x, p.y, p.z];
  sendBikeFall(v, { ...fall, at, exits, origin, slide: Math.max(0, mobilityNow() - at) });
  leaveFallenBike(p, exits);
}
function sendBikeFall(v: RideVehicle, fall: BikeFall) {
  bikeFalls.set(v.id, fall);
  void getActiveChannel()?.send({
    type: "broadcast",
    event: "vehicle_crash",
    payload: { ...fall, room: useChannels.getState().lease?.channel },
  });
}
function leaveFallenBike(p: RidePose, exits: BikeFall["exits"]) {
  void mobilityCommand("vehicle-leave", {
    vehicleAccess: exits[0],
    vehicleExits: exits,
    vehicleGesture: "fall",
    vehiclePose: { ...p },
  });
}

export function handleVehicleCrash(raw: unknown) {
  const c = raw as (BikeFall & { room?: string; roll?: Rollover }) | null;
  if (!c?.room || c.room !== useChannels.getState().lease?.channel || c.driver === connectionId)
    return;
  const v = useMobility.getState().vehicles?.find((v) => v.id === c.id);
  if (v && c.roll) {
    const roll = { ...c.roll, id: v.id, driver: c.driver };
    if (!bikeModel(v.model) && validRollover(roll, v, mobilityNow())) rollovers.set(v.id, roll);
    return;
  }
  if (
    !v ||
    !validBikeFall(c, v, renderedVehicles.get(v.id) ?? v.pose, mobilityNow()) ||
    (bikeFalls.get(v.id)?.at ?? 0) >= c.at
  )
    return;
  bikeFalls.set(v.id, c);
}
export const vehicleExits = new Map<string, () => [number, number, number] | null>();
export const renderedVehicleMotion = new Map<
  string,
  SeatMotion & {
    steer: number;
    /** Smoothed lock before the speed-dependent front wheel limit. */
    steeringInput?: number;
    footDown?: number;
    roadRoll?: number;
    wheelOffsets?: readonly number[] | undefined;
    gravel?: ReturnType<typeof gravelContact>;
    /** Share of `pitch` that comes from the suspension, not the road. */
    dive?: number;
    /** 0..1 roughness under the tyres. */
    rough?: number;
    airborne?: boolean;
    slip?: number;
    braking?: boolean;
    nitro?: number;
    gearbox?: RideGearbox | undefined;
  }
>();
/** Motorcycles can also be boarded from the far side with `side` -1. */
export const vehicleAccess = new Map<
  string,
  (seat: number, side?: 1 | -1) => ApproachPoint | null
>();
const boardingSides = (model: RideVehicle["model"]) =>
  bikeModel(model) ? ([1, -1] as const) : ([1] as const);
function openAccess(v: RideVehicle, seat: number) {
  for (const side of boardingSides(v.model)) {
    const point = vehicleAccess.get(v.id)?.(seat, side);
    if (point) return point;
  }
  return null;
}
export const vehicleWalkClear = new Map<string, ClearVehiclePath>();
// Share the captured local pose with the wrist solver during the first step.
export const boardingOrigin = { current: undefined as ApproachOrigin | undefined };
export const renderedVehicles = new Map<string, RidePose>();
/** Include the server snapshot on the first frame, before parked cars register their transforms. */
export function bromoVehicles() {
  return (useMobility.getState().vehicles ?? [])
    .map((v) => renderedVehicles.get(v.id) ?? v.pose)
    .filter((p) => p && inBromo(p.x, p.z));
}
/** Driver-side jumps: portal destinations persist until their scene mounts and ticks. */
export const vehicleJumps = new Map<string, RidePose>();
const packets = new Map<
  string,
  {
    pose: RidePose;
    seq: number;
    revision: number;
    at: number;
    engineOn: boolean;
    rpm?: number;
    inWorkshop: boolean;
  }
>();

export function vehicleEngineOn(v: RideVehicle) {
  if (bikeModel(v.model)) return true;
  const driver = seatedDriver(v);
  if (!driver) return false;
  if (driver === connectionId) return useCarControls.getState().vehicleId === v.id;
  const packet = packets.get(v.id);
  if (!packet || packet.revision !== v.revision) return Math.abs(v.pose.speed) > 0.1;
  return performance.now() - packet.at <= 1000 && packet.engineOn;
}

let seq = 0,
  lastPublish = 0;
export function resetVehicles() {
  setCarIgnition(null);
  cueRideStarter(null);
  queueImpact(undefined);
  useDents.setState({}, true);
  lastImpact.clear();
  shoves.clear();
  rammed.clear();
  bikeFalls.clear();
  rollovers.clear();
  fallenBikes.clear();
  impactCamera.at = -Infinity;
  rideJolt.level = 0;
  boardingOrigin.current = undefined;
  renderedVehicles.clear();
  renderedVehicleMotion.clear();
  vehicleJumps.clear();
  vehicleAccess.clear();
  vehicleWalkClear.clear();
  vehicleExits.clear();
  cancelVehicleBoarding();
  packets.clear();
  seq = 0;
  lastPublish = 0;
  useVehicleInput.setState({
    throttle: 0,
    steer: 0,
    brake: false,
    boundaryWarning: false,
    submerged: false,
    cabinVehicleId: null,
    boostVehicleId: null,
    boostUntil: 0,
    boostReadyAt: 0,
  });
}
export function ownVehicle() {
  if (useMobility.getState().vehicleLeaving) return undefined;
  return vehicleFor(useMobility.getState().vehicles ?? [], connectionId);
}
export function vehicleHeartbeat() {
  const v = ownVehicle();
  return v?.occupants.some((s) => s.seat === 0 && s.connectionId === connectionId)
    ? (vehicleJumps.get(v.id) ?? renderedVehicles.get(v.id))
    : undefined;
}
export function handleVehiclePose(raw: unknown) {
  if (!raw || typeof raw !== "object") return;
  const p = raw as {
    id: string;
    room: string;
    revision: number;
    driver: string;
    seq: number;
    engineOn?: boolean;
    rpm?: number;
    inWorkshop?: boolean;
    pose: RidePose;
  };
  const v = (useMobility.getState().vehicles ?? []).find((v) => v.id === p.id);
  if (
    !v ||
    vehicleTransitioning(v) ||
    p.room !== useChannels.getState().lease?.channel ||
    p.revision !== v.revision ||
    !v.occupants.some(
      (s) => s.seat === 0 && s.connectionId === p.driver && s.status === "active",
    ) ||
    p.driver === connectionId ||
    !Number.isSafeInteger(p.seq) ||
    p.seq < 0 ||
    !p.pose
  )
    return;
  const pose = p.pose as RidePose;
  if (
    ![pose.x, pose.y, pose.z, pose.yaw, pose.speed].every(Number.isFinite) ||
    // Same bounds as the server: rides driven into the gang scene sit at x≈6000.
    Math.abs(pose.x) > 10000 ||
    Math.abs(pose.z) > 10000 ||
    pose.y < -4 ||
    pose.y > (inBromo(pose.x, pose.z) || tourRegion(pose.x, pose.z) ? 1300 : 20) ||
    Math.abs(pose.yaw) > Math.PI ||
    pose.speed < -REVERSE_SPEED ||
    pose.speed > rideSpeedLimit(v.model) ||
    (pose.gang != null && (!Number.isSafeInteger(pose.gang) || pose.gang === 0))
  )
    return;
  const old = packets.get(v.id);
  if (old?.revision === v.revision && old.seq >= p.seq) return;
  // Seated passengers only hear a confirmed off → on transition. An initial
  // packet on joining a running car or recovering a connection is not a key turn.
  if (
    p.engineOn === true &&
    old?.revision === v.revision &&
    !old.engineOn &&
    performance.now() - old.at <= 1000 &&
    ownVehicle()?.id === v.id
  )
    cueRideStarter(v.id);
  packets.set(v.id, {
    pose: { ...pose },
    seq: p.seq,
    revision: v.revision,
    at: performance.now(),
    inWorkshop: p.inWorkshop === true && workshopStop(pose),
    // Older drivers only send motion. Never assume a parked engine is on.
    engineOn: typeof p.engineOn === "boolean" ? p.engineOn : Math.abs(pose.speed) > 0.1,
    ...(typeof p.rpm === "number" && p.rpm >= 0 && p.rpm <= 1 ? { rpm: p.rpm } : {}),
  });
  void followVehicleGang(v, pose);
}
function freshPacket(v: RideVehicle) {
  const packet = packets.get(v.id);
  if (
    packet?.revision === v.revision &&
    performance.now() - packet.at < 1000 &&
    !vehicleTransitioning(v)
  )
    return packet;
  return undefined;
}
/** The original coordinates are needed to distinguish a jump from extrapolation down a slope. */
export function remoteRideSample(v: RideVehicle) {
  return freshPacket(v)?.pose;
}
/** Use the driver stream between polls. Late arrivals and parked cars use the server lease. */
export function hiddenAtWorkshop(v: RideVehicle) {
  return workshopObserver(v, connectionId, freshPacket(v)?.inWorkshop);
}
export function remoteEngineRpm(v: RideVehicle, estimated?: number) {
  const packet = freshPacket(v);
  return packet?.engineOn ? (packet.rpm ?? estimated) : undefined;
}
export function remoteVehiclePose(v: RideVehicle): RidePose {
  if (vehicleTransitioning(v)) return { ...v.pose, speed: 0 };
  const packet = packets.get(v.id);
  if (!packet || packet.revision !== v.revision) return v.pose;
  const age = (performance.now() - packet.at) / 1000;
  // A driver still loading the next region sends nothing. The server already has the new place.
  if (age > 2) return v.pose;
  const t = Math.min(age, 0.2);
  return {
    ...packet.pose,
    x: packet.pose.x + Math.sin(packet.pose.yaw) * packet.pose.speed * t,
    z: packet.pose.z + Math.cos(packet.pose.yaw) * packet.pose.speed * t,
    speed: age > 1 ? 0 : packet.pose.speed,
  };
}
export function publishVehiclePose(
  v: RideVehicle,
  pose: RidePose,
  engineOn: boolean,
  impact = false,
) {
  // Stop remote extrapolation immediately on rebound.
  if (!impact && performance.now() - lastPublish < 100) return;
  const channel = getActiveChannel();
  if (!channel) return;
  lastPublish = performance.now();
  void channel.send({
    type: "broadcast",
    event: "vehicle_pose",
    payload: {
      id: v.id,
      driver: connectionId,
      room: useChannels.getState().lease?.channel,
      revision: v.revision,
      seq: (seq = Math.max(seq + 1, Date.now())),
      // Cosmetic peer hint only. The server pose still contains movement alone.
      inWorkshop: useWorkshop.getState().service?.id === v.id,
      engineOn,
      rpm: engineOn ? renderedVehicleMotion.get(v.id)?.gearbox?.rpm : undefined,
      pose,
    },
  });
}
export async function leaveVehicle() {
  const v = ownVehicle();
  if (!v || rollovers.has(v.id) || vehicleTransitioning(v)) return;
  if (busted()) {
    useGame.getState().setToast("Tetap di kendaraan sampai polisi selesai.");
    return;
  }
  const seat = v.occupants.find((s) => s.connectionId === connectionId)!;
  const access = openAccess(v, seat.seat);
  if (!access) {
    useGame.getState().setToast("Pintu terhalang. Geser kendaraan ke tempat yang lapang.");
    return;
  }
  useVehicleInput.setState({
    boostVehicleId: null,
    boostUntil: 0,
    throttle: 0,
    steer: 0,
    brake: true,
  });
  const exits: Record<number, [number, number, number]> = {};
  for (const other of v.occupants.filter(
    (s) =>
      s.status === "active" &&
      ((seat.seat === 0 && v.model !== "bromo-jeep") || s.seat === seat.seat),
  )) {
    const point = openAccess(v, other.seat);
    if (!point) {
      useGame.getState().setToast("Pintu penumpang terhalang. Cari tempat yang lapang.");
      return;
    }
    exits[other.seat] = point;
  }
  await mobilityCommand("vehicle-leave", { vehicleAccess: access, vehicleExits: exits });
}
type BoardingAction = "vehicle-mount" | "vehicle-accept";
const BOARDING_SPEED = 2.9;
const DOOR_REACH = 0.24;
const DOOR_BLOCKED = "Pintu kendaraan terhalang.";
const DOOR_TOO_FAR = "Dekati kendaraan untuk naik.";
const BOARDING_TIMEOUT = 5.5;

export const useVehicleBoarding = create(() => ({ vehicleId: null as string | null }));

let boarding: {
  id: string;
  action: BoardingAction;
  seat: number;
  side: 1 | -1;
  path: ApproachPoint[];
  remaining: number;
} | null = null;

export function cancelVehicleBoarding() {
  if (!boarding) return;
  boarding = null;
  useVehicleBoarding.setState({ vehicleId: null });
}

/** The rented jeep belongs to everyone who agreed to the trip. */
const sharedJeep = (v: RideVehicle) =>
  v.model === "bromo-jeep" && v.id === useBromoTrip.getState().vehicleId;

function boardingSeat(vehicle: RideVehicle, action: BoardingAction, wanted: number) {
  if (action === "vehicle-mount" && sharedJeep(vehicle))
    return vehicle.occupants.some((s) => s.seat === wanted) ? undefined : wanted;
  if (action === "vehicle-mount")
    return !vehicle.occupants.length && (!vehicle.personal || vehicle.mine) ? 0 : undefined;
  return vehicle.occupants.find(
    (seat) => seat.connectionId === connectionId && seat.status === "pending" && seat.seat > 0,
  )?.seat;
}

function boardingAvailable() {
  const state = useMobility.getState();
  return (
    mobilityAvailable() &&
    !gameUiBlocked() &&
    useGame.getState().overlay === "none" &&
    !document.hidden &&
    !ownVehicle() &&
    !state.flying &&
    !state.vehicleLeaving &&
    !state.carries.some((pair) => pair.carrier === connectionId || pair.passenger === connectionId)
  );
}

/** Swap drivers or seats without getting out of the stopped jeep. */
export async function changeSeat(vehicle: RideVehicle, seat: number) {
  useVehicleInput.setState({ throttle: 0, steer: 0, brake: true });
  cancelVehicleBoost();
  await mobilityCommand("vehicle-mount", { vehicleId: vehicle.id, seat });
  if (ownVehicle()?.occupants.some((s) => s.connectionId === connectionId && s.seat === 0)) return;
  setCarIgnition(null);
  useVehicleInput.setState({ cabinVehicleId: null });
}

const mount = (
  vehicleId: string,
  action: BoardingAction,
  vehicleAccess: [number, number, number],
  seat: number,
) =>
  mobilityCommand(action, {
    vehicleId,
    vehicleAccess,
    seat,
    ...(seat === 0 && fallenBikes.has(vehicleId) ? { vehicleGesture: "lift" } : {}),
  });

export async function boardVehicle(vehicle: RideVehicle, action: BoardingAction, wanted = 0) {
  if (boarding || useMobility.getState().busy || !boardingAvailable()) return;
  const seat = boardingSeat(vehicle, action, wanted);
  if (seat === undefined || (vehicleTransitioning(vehicle) && !sharedJeep(vehicle))) return;
  const pose = renderedVehicles.get(vehicle.id) ?? vehicle.pose;
  if (Math.abs(pose.speed) >= 0.8) {
    useGame.getState().setToast("Tunggu kendaraan berhenti.");
    return;
  }
  const game = useGame.getState();
  const from = game.playerPos;
  if (
    (pose.gang ?? null) !== useGang.getState().inside ||
    Math.hypot(pose.x - from[0], pose.y - from[1], pose.z - from[2]) > 4
  ) {
    game.setToast(DOOR_TOO_FAR);
    return;
  }
  const clear = vehicleWalkClear.get(vehicle.id);
  const half = VEHICLE_DEFINITIONS[vehicle.model].collision.half;
  const [way] = boardingSides(vehicle.model)
    .flatMap((side) => {
      const door = vehicleAccess.get(vehicle.id)?.(seat, side);
      const path = door && clear ? vehicleDoorPath(from, door, pose, half, clear) : null;
      return door && path ? [{ side, door, path }] : [];
    })
    // Lift a fallen bike from the side it lies on.
    .sort(
      (a, b) =>
        a.side * (fallenBikes.get(vehicle.id) ?? 0) - b.side * (fallenBikes.get(vehicle.id) ?? 0) ||
        a.path.length - b.path.length,
    );
  if (!way) {
    game.setToast(DOOR_BLOCKED);
    return;
  }
  const { side, door, path } = way;
  preloadRideAudio(vehicle.model);
  // Walk up to the handle or the side of the saddle before starting the timed gesture.
  const seats = VEHICLE_DEFINITIONS[vehicle.model].seats;
  const reach = bikeModel(vehicle.model) || seats[seats[seat]?.doorSeat ?? seat]?.hinge ? 0.45 : 2;
  if (path.length === 1 && approachDistance(from, door) <= reach) {
    await mount(vehicle.id, action, door, seat);
    return;
  }
  boarding = { id: vehicle.id, action, seat, side, path, remaining: BOARDING_TIMEOUT };
  useVehicleBoarding.setState({ vehicleId: vehicle.id });
}

/** Runs through the player's ordinary movement so the capsule and walk animation stay active. */
export function vehicleBoardingWalkSpeed(
  position: { x: number; y: number; z: number },
  delta: number,
  direction: Vector3,
  canMove: boolean,
  interrupted: boolean,
) {
  if (!boarding) return 0;
  if (interrupted || !boardingAvailable()) {
    cancelVehicleBoarding();
    return 0;
  }
  const { id, action, seat, side, path } = boarding;
  const vehicle = useMobility.getState().vehicles?.find((v) => v.id === id);
  const pose = vehicle && (renderedVehicles.get(id) ?? vehicle.pose);
  if (
    !vehicle ||
    !pose ||
    (pose.gang ?? null) !== useGang.getState().inside ||
    Math.abs(pose.speed) >= 0.8 ||
    (vehicleTransitioning(vehicle) && !sharedJeep(vehicle)) ||
    boardingSeat(vehicle, action, seat) !== seat
  ) {
    cancelVehicleBoarding();
    return 0;
  }

  boarding.remaining -= delta;
  const door = vehicleAccess.get(id)?.(seat, side);
  const clear = vehicleWalkClear.get(id);
  if (!door || !clear || boarding.remaining <= 0) {
    cancelVehicleBoarding();
    useGame.getState().setToast(DOOR_BLOCKED);
    return 0;
  }
  if (!canMove) return 0;
  const from: ApproachPoint = [position.x, position.y, position.z];
  const finalPoint = path[path.length - 1]!;
  if (approachDistance(door, finalPoint) > DOOR_REACH) {
    const next = vehicleDoorPath(
      from,
      door,
      pose,
      VEHICLE_DEFINITIONS[vehicle.model].collision.half,
      clear,
    );
    if (!next) {
      cancelVehicleBoarding();
      useGame.getState().setToast(DOOR_BLOCKED);
      return 0;
    }
    boarding.path = next;
  }
  const points = boarding.path;
  while (points.length > 1 && approachDistance(from, points[0]!) <= DOOR_REACH) points.shift();
  const goal = points.length === 1 ? door : points[0]!;
  const distance = approachDistance(from, goal);
  if (points.length === 1 && distance <= DOOR_REACH) {
    if (useMobility.getState().busy) return 0;
    const game = useGame.getState();
    const yaw = Math.atan2(pose.x - position.x, pose.z - position.z);
    game.setPlayerPos(from, game.inside, yaw);
    cancelVehicleBoarding();
    void mount(id, action, door, seat);
    return 0;
  }
  direction.set(goal[0] - position.x, 0, goal[2] - position.z);
  return Math.min(BOARDING_SPEED, distance / Math.max(1 / 60, delta));
}
export function nearestParkedVehicle() {
  const state = useMobility.getState();
  const mission = useMissions.getState().session.active;
  // Hands are full with a delivery parcel.
  if (mission?.carrying && mission.expiresAt > Date.now()) return undefined;
  if (
    !mobilityAvailable() ||
    ownVehicle() ||
    state.flying ||
    state.vehicleLeaving ||
    state.carries.some((p) => p.carrier === connectionId || p.passenger === connectionId)
  )
    return undefined;
  const p = useGame.getState().playerPos;
  return (useMobility.getState().vehicles ?? [])
    .filter(
      (v) =>
        (sharedJeep(v)
          ? v.occupants.length < VEHICLE_DEFINITIONS[v.model].seats.length
          : !v.occupants.length && v.model !== "bromo-jeep" && (!v.personal || v.mine)) &&
        (v.pose.gang ?? null) === useGang.getState().inside,
    )
    .map((v) => ({ v, d: Math.hypot(v.pose.x - p[0], v.pose.y - p[1], v.pose.z - p[2]) }))
    .filter((v) => v.d < 4)
    .sort((a, b) => a.d - b.d)[0]?.v;
}
export function vehicleContextAction(): boolean {
  if (ownVehicle()) {
    if (confirmLeaveOjek()) void leaveVehicle();
    return true;
  }
  const v = nearestParkedVehicle();
  if (!v) return false;
  if (sharedJeep(v)) {
    useBromoTrip.setState({ panel: "seats" });
    return true;
  }
  void boardVehicle(v, "vehicle-mount");
  return true;
}

/** Whole-body pose of a rider who falls or pulls the bike up. */
export function riderAction(id?: string): RiderAction | undefined {
  if (!id) return;
  const v = vehicleFor(useMobility.getState().vehicles ?? [], id);
  const s = v?.occupants.find((s) => s.connectionId === id);
  if (!v || !s) {
    if (id !== connectionId) return;
    const { playerPos } = useGame.getState();
    const passing = playerHandover(playerPos);
    return passing ? handoverPose(passing, "player") : workPose(playerPos);
  }
  const now = mobilityNow(),
    p = renderedVehicles.get(v.id) ?? v.pose;
  const fall = bikeFall(v, now);
  if (fall?.exits[s.seat]) return fallenRider(fall, s.seat, p.yaw, now, p);
  const at = bikeModel(v.model) ? liftProgress(s, now) : undefined;
  if (at === undefined) return;
  return {
    ...liftLimbs(at),
    weight: Math.min(1, at * 9, (1 - at) * 12),
    ground: s.transition!.to[1] - 0.83,
    contact: 1,
    planted: true,
    hands: liftHands(v, s, p),
  };
}

export function carBoardingPose(id?: string) {
  if (!id) return;
  const v = vehicleFor(useMobility.getState().vehicles ?? [], id);
  const s = v?.occupants.find((s) => s.connectionId === id);
  if (!v || !s?.transition || s.transition.phase === "seated") return;
  return boardingPose(
    v,
    s,
    mobilityNow(),
    renderedVehicles.get(v.id) ?? v.pose,
    renderedVehicleMotion.get(v.id),
    id === connectionId ? boardingOrigin.current : undefined,
  );
}

export function riderSeat(id?: string) {
  if (!id) return undefined;
  if (useTruckRoom.getState().mission?.truck?.driver === id)
    return VEHICLE_DEFINITIONS.truck.seats[0];
  const v = vehicleFor(useMobility.getState().vehicles ?? [], id);
  const rider = v?.occupants.find((s) => s.connectionId === id);
  const seat = v && rider ? VEHICLE_DEFINITIONS[v.model].seats[rider.seat] : undefined;
  if (!v || !rider || !seat || !hasMotorcycleBody(v.model)) return seat;
  const motion = renderedVehicleMotion.get(v.id);
  const steer = motion?.steer ?? 0;
  const down =
    motion?.footDown ?? (Math.abs((renderedVehicles.get(v.id) ?? v.pose).speed) < 0.32 ? 1 : 0);
  return {
    ...seat,
    grips: rider.seat === 0 ? steeringGrips(v.model, steer) : seat.grips,
    bank: motion?.roll ?? 0,
    hold: pillionHold(v, rider, mobilityNow()),
    bike: {
      model: v.model,
      steer,
      lift: (motion?.lift ?? 0) + rideLift(v),
      roadRoll: motion?.roadRoll ?? 0,
      footDown: rider.seat === 0 && v.model !== "viar" ? down : 0,
    },
  };
}

export function cancelVehicle() {
  setCarIgnition(null);
  cueRideStarter(null);
  useMobility.setState({ vehicleLeaving: true });
  useVehicleInput.setState({
    throttle: 0,
    steer: 0,
    brake: true,
    cabinVehicleId: null,
    boostVehicleId: null,
    boostUntil: 0,
  });
  void mobilityCommand("read", { available: false });
}
