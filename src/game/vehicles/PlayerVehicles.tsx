/** @jsxImportSource @/game/jsx */
import { supportFoot } from "./motorcycle-fit";
import { useHud } from "@/state/hud-store";
import { endPanorama, followLane, usePanorama } from "../touring/panorama";
import { onPakis, PAKIS_SIDE, pakisApproach, localPakisPose } from "../touring/pakis";
import { crossPakis, junction, onPakisShift, shiftNearby } from "../touring/pakis-world";
import { entry, onTour, roadLevel, tourRegion } from "../touring/model";
import { offRoadLevel } from "../touring/land";
import { raise } from "../touring/raised";
import { gravelContact, potholeContact } from "../touring/gravel";
import { inMandalika, onCircuitLand } from "../mandalika/model";
import {
  inBromo,
  MALANG_ENTRY,
  canExploreBromo,
  canTraverse,
  canSummon,
  elevation,
  tollCrossing,
} from "../bromo/model";
import { needsRecovery, recoverOnRoad, type Trail } from "../bromo/offroad";
import { grounding, leaveGround, rollovers, rolloverPose, rollsOver } from "./airtime";
import { rockContact } from "../bromo/rock-contact";
import { Hardtop } from "../bromo/Hardtop";
import { airportCrossing, airportRoad, inAirport } from "../airport/model";
import { tollCar, tollLane, tollLimit, useToll } from "../bromo/toll";
import { bump, hop, surface, type Hop } from "../bromo/track";
import { rampHeightAt } from "@/game/world/jakarta";
import { ArrivalContext } from "@/game/engine/arrival-assets";
import { LOW_QUALITY } from "@/game/engine/quality";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { servicePose, useWorkshop } from "./workshop";
import { useFrame } from "@react-three/fiber";
import {
  CuboidCollider,
  interactionGroups,
  RigidBody,
  useRapier,
  type RapierRigidBody,
} from "@react-three/rapier";
import { Quaternion, type Group } from "three";
import {
  bikeFall,
  bikeLandings,
  bikeRaised,
  fallenBikeRoll,
  fallenBikes,
  lowSide,
  slideRate,
  THROW_SPEED,
} from "./bike-fall";
import { lifting, liftProgress } from "./boarding";
import {
  contactMotion,
  spun,
  DENT_IMPACT,
  crashExchange,
  crashTimeScale,
  dentAt,
  HARD_IMPACT,
  MIN_IMPACT,
  pedestrianImpulse,
  protectedPower,
  pushRide,
  scrapePower,
} from "./collision";
import { NitroTrails } from "./NitroTrails";
import { RideBlur } from "./RideBlur";
import { rideHazard } from "@/game/touring/roadside/flat";
import { carSprings, plantWheels, shiftCut, stepSuspension, suspension } from "./bike-feel";
import { touchingSand } from "@/game/bromo/tire-tracks";
import { repairVehicle, useDents } from "./damage";
import { mobilityNow, useMobility } from "@/game/mobility/store";
import { canPredictRideHit, predictRideHit } from "@/game/mobility/render-pose";
import { isFlightAnimation } from "@/game/avatar/flight-clips";
import { connectionId } from "@/net/channel-store";
import { remoteStates } from "@/net/net-store";
import { arrivalPosition, useGame } from "@/state/game-store";
import { useLoader } from "@/ui/hud/travel-loader";
import { ROADS, contains } from "@/game/world/outdoor-layout";
import { waterAt } from "@/game/swimming/model";
import { roadsideHit, breakSpeed, topple } from "../world/roadside";
import { isPatrol } from "../traffic/city-routes";
import { busted, witnessContact } from "../traffic/police";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { StyledBatch } from "@/game/assets/StyledBatch";
import { boxStack } from "@/game/warung/KulakanDeliveryScene";
import { useWarung } from "@/game/warung/store";
import { useDelivery } from "@/game/delivery/store";
import { npcKnocks, trafficVehicles } from "@/game/traffic/traffic-runtime";
import { playNpcHitSfx, playScrapeSfx } from "@/game/audio/sfx";
import { createNearbyEngines } from "@/game/audio/nearby-engines";
import { ImpactBurst, spawnCrashParts, spawnImpactBurst } from "@/game/traffic/ImpactBurst";
import { npcKnockPower } from "@/game/traffic/npc-impact";
import { queueSocialHit, setRemoteSocialAnim } from "@/game/social/social-actions";
import {
  advanceRide,
  bikeModel,
  bikeGrip,
  motorcycleTurn,
  rideCurvature,
  rideSteering,
  rideLift,
  rideTireSlip,
  seatedDriver,
  transitionProgress,
  vehicleTransitioning,
  type RidePose,
  type RideVehicle,
} from "./model";
import { wetness } from "../time/atmosphere";
import {
  vehicleEngineOn,
  ownVehicle,
  renderedVehicles,
  renderedVehicleMotion,
  vehicleAccess,
  vehicleWalkClear,
  remoteVehiclePose,
  remoteRideSample,
  hiddenAtWorkshop,
  remoteEngineRpm,
  publishVehiclePose,
  publishImpact,
  rideCrash,
  rideLanding,
  endBikeSlide,
  startBikeFall,
  startRollover,
  rideJolt,
  shoves,
  cancelVehicleBoost,
  useVehicleInput,
  vehicleExits,
  vehicleJumps,
} from "./runtime";
import { ojekTripTarget, useOjek } from "@/game/ojek/store";
import { useGang } from "@/game/gang/store";
import { driveThroughGate, isGangPosition } from "@/game/gang/store";

import { boundaryDepth, approachingBoundary, bromoWarning } from "./boundary";
import {
  leaveWater,
  overCityWater,
  startPlunge,
  crossPoolRim,
  stepPlunge,
  tooDeep,
  trackRoad,
  type Plunge,
} from "./plunge";
import { emitSurfaceSplash } from "@/game/swimming/splash-pool";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "./definitions";
import { motorcycleVisual, reducedMotion, rideVisual } from "./visual";
import {
  createGearbox,
  rideEngineKind,
  stepGearbox,
  type RideGearbox,
} from "../audio/ride-engine-params";
import { homeBay, inBay } from "@/game/garasi/home-bay";
import { findSummonYaw, summonSpace } from "./summon";
import { rideSpeedLimit, vehiclePerformance } from "./performance";
import { TireEffects } from "./TireEffects";

/** A motorcycle that hits a pothole faster than this (50 km/h) goes down. */
const POTHOLE_FALL = 14;

/** +Z is forward. Sample both axles so the car also tilts correctly when reversing or stopped. */
function groundHeight(x: number, z: number, y: number) {
  return (
    roadLevel(x, z) ??
    (inBromo(x, z) ? elevation(x, z) : (offRoadLevel(x, z) ?? rampHeightAt(x, z, y)))
  );
}
function roadHeight(x: number, z: number, y: number) {
  const ground = groundHeight(x, z, y);
  return ground === null ? null : raise(x, z, ground);
}
/** Height of a kerb, a landslide or a rock at a distance along the vehicle. */
const over = (p: RidePose) => (d: number) => {
  const x = p.x + d * Math.sin(p.yaw),
    z = p.z + d * Math.cos(p.yaw);
  const ground = groundHeight(x, z, p.y);
  return ground === null ? 0 : raise(x, z, ground) - ground;
};
/** Extra height while the wheels or the belly are on something. */
function rideOver(p: RidePose, run: number, clearance = 0.26) {
  const at = over(p);
  return Math.max((at(run) + at(-run)) / 2, at(0) - clearance);
}
const offRoad = (x: number, z: number) => tourRegion(x, z) && !onTour(x, z);
function roadPitch(p: RidePose, run: number) {
  if (p.y <= 0) return 0;
  const dx = run * Math.sin(p.yaw);
  const dz = run * Math.cos(p.yaw);
  const front = roadHeight(p.x + dx, p.z + dz, p.y) ?? p.y;
  const back = roadHeight(p.x - dx, p.z - dz, p.y) ?? p.y;
  return Math.atan2(back - front, 2 * run);
}

/** Side slope under the vehicle, positive when its left side is higher. */
function sideSlope(p: RidePose) {
  const side = (d: number) =>
    roadHeight(p.x + d * Math.cos(p.yaw), p.z - d * Math.sin(p.yaw), p.y) ?? p.y;
  return Math.atan2(side(1) - side(-1), 2);
}

/** No door or recovery exit over open air beyond the edge of a raised road. */
function exitFloor(p: RidePose, x: number, z: number) {
  return roadHeight(x, z, p.y) ?? (p.y > 0.3 ? null : p.y);
}

/** Heights already follow the road, so a sloping shoulder must not count as a wall beside the door. */
function standsInTheWay(c: { parent(): { userData?: unknown } | null }) {
  const data = c.parent()?.userData as
    { playerConnection?: string; rampDeck?: boolean } | undefined;
  return !data?.rampDeck && data?.playerConnection !== connectionId;
}

function setRideSolid(rb: RapierRigidBody, solid: boolean) {
  if (rb.isEnabled() === solid) return;
  // Rapier sweeps can still hit a disabled kinematic body at its last position.
  // Vehicle and pedestrian queries explicitly exclude sensors.
  rb.collider(0).setSensor(!solid);
  rb.setEnabled(solid);
}

// Two visitors can reverse to the same stop. Keep the returning car out of
// the local scene until the two footprints separate, even if one is still in preview.
function workshopExitOccupied(v: RideVehicle, p: RidePose) {
  const mine = ownVehicle();
  if (!mine || mine.id === v.id || v.mine) return false;
  const at = renderedVehicles.get(mine.id) ?? mine.pose;
  const a = VEHICLE_DEFINITIONS[mine.model].collision.half;
  const b = VEHICLE_DEFINITIONS[v.model].collision.half;
  const dx = at.x - p.x,
    dz = at.z - p.z;
  const c = Math.abs(Math.cos(at.yaw - p.yaw)),
    s = Math.abs(Math.sin(at.yaw - p.yaw));
  function separated(yaw: number, half: typeof a, other: typeof b) {
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    return (
      Math.abs(dx * cos - dz * sin) > half[0] + c * other[0] + s * other[2] + 0.1 ||
      Math.abs(dx * sin + dz * cos) > half[2] + s * other[0] + c * other[2] + 0.1
    );
  }
  return !separated(at.yaw, a, b) && !separated(p.yaw, b, a);
}

function clearStreetVehicle(id: string) {
  renderedVehicles.delete(id);
  renderedVehicleMotion.delete(id);
  trafficVehicles.delete(`ride-${id}`);
  vehicleAccess.delete(id);
  vehicleWalkClear.delete(id);
  vehicleExits.delete(id);
}

function vehicleNearby(p: RidePose, [x, , z]: [number, number, number], range = 65) {
  return (p.gang ?? null) === useGang.getState().inside && Math.hypot(p.x - x, p.z - z) < range;
}

function ParkedVehicle({
  vehicle: v,
  parcels,
  bromo = false,
  airport = false,
  cabin = false,
}: {
  vehicle: RideVehicle;
  parcels: number;
  bromo?: boolean;
  airport?: boolean;
  cabin?: boolean;
}) {
  const body = useRef<RapierRigidBody>(null);
  const visual = useRef<Group>(null);
  const sceneGang = useRef(useGang.getState().inside);
  const jump = vehicleJumps.get(v.id);
  const spawn = useRef(
    jump && (jump.gang === undefined || jump.gang === sceneGang.current)
      ? jump
      : remoteVehiclePose(v),
  );
  const pose = useRef({ ...spawn.current });
  useEffect(
    () =>
      onPakisShift((delta) => {
        shiftNearby(pose.current, delta);
        const rendered = renderedVehicles.get(v.id);
        if (rendered) shiftNearby(rendered, delta);
        if (visual.current) shiftNearby(visual.current.position, delta);
      }),
    [v.id],
  );
  const keepModel =
    !LOW_QUALITY || v.mine || v.occupants.some((s) => s.connectionId === connectionId);
  const [nearby, setNearby] = useState(() => vehicleNearby(spawn.current, arrivalPosition(), 110));
  const offStreet = useRef(false);
  const steering = useRef(0);
  const lean = useRef(0);
  const support = useRef(0);
  /** 0..1 progress of an overloaded tyre towards a fall. */
  const letGo = useRef(0);
  const fallenFrom = useRef<number | undefined>(undefined);
  /** The fall whose slide is over, and when it last threw sparks. */
  const slideEnded = useRef(-1);
  const sparkedAt = useRef(0);
  const remoteBrake = useRef(0);
  const gearbox = useRef<RideGearbox | undefined>(undefined);
  const remoteGas = useRef(0);
  const remoteLift = useRef(0);
  const stockColor = v.stockColor ?? v.color;
  const spec = vehiclePerformance(v.model, stockColor);
  const scrapeAt = useRef(-Infinity);
  const lastNudge = useRef({ id: "", at: -Infinity });
  const patrolAt = useRef(-Infinity);
  const crashBrakeUntil = useRef(0);
  /** Sideways velocity after a crash with another player. */
  const slide = useRef({ x: 0, z: 0 });
  /** Turn rate left over from an off-centre crash. */
  const spin = useRef<ReturnType<typeof spun> & { until: number }>(undefined);
  const recoilAt = useRef(-Infinity);
  const hops = useRef<Hop>({ vy: 0, air: 0 });
  const airPitch = useRef(0);
  const springs = useRef(suspension());
  const trail = useRef<Trail>({ unsafe: 0 });
  const plunge = useRef<Plunge | null>(null);
  const roadTrail = useRef<RidePose[]>([]);
  const explorer = bromo && canExploreBromo(v) ? v.model : null;
  const revision = useRef(v.revision);
  const { world, rapier } = useRapier();
  const bike = bikeModel(v.model);
  const lightsEnabled = seatedDriver(v) !== undefined;
  const bounds = VEHICLE_DEFINITIONS[v.model].collision;
  const cartons = useMemo(() => {
    if (!parcels || !["viar", "truck", "pickup"].includes(v.model)) return null;
    return boxStack(parcels, parcels > 1 ? -0.275 : 0);
  }, [parcels, v.model]);
  const wheels = VEHICLE_DEFINITIONS[v.model].wheels;
  const wheelbase = wheels[wheels.length - 1]![2] - wheels[0]![2];
  // Sports cars sit closer to the road, and a lowered chassis closer still.
  const clearance = Math.max(
    0.06,
    bounds.centerY - bounds.half[1] - (!bike && spec.sport ? 0.07 : 0) + rideLift(v),
  );
  const shape = useMemo(() => new rapier.Cuboid(...bounds.half), [rapier, bounds]);
  const rotation = useMemo(() => new Quaternion(), []);
  useEffect(
    () => () => {
      clearStreetVehicle(v.id);
      if (plunge.current) useVehicleInput.setState({ submerged: false });
    },
    [v.id],
  );
  useFrame(({ clock }, rawDt) => {
    const rb = body.current;
    if (!rb) return;
    const dt = Math.min(rawDt, 0.05),
      p = pose.current;
    const local = v.occupants.some((s) => s.seat === 0 && s.connectionId === connectionId);
    const passenger =
      !local && v.occupants.some((s) => s.connectionId === connectionId && s.status === "active");
    if ((local || passenger) && onPakis(p, PAKIS_SIDE))
      crossPakis(world, p, passenger ? remoteVehiclePose(v) : undefined);
    if (offStreet.current && !local) Object.assign(p, remoteRideSample(v) ?? v.pose);
    if (!local && (hiddenAtWorkshop(v) || (offStreet.current && workshopExitOccupied(v, p)))) {
      offStreet.current = true;
      setRideSolid(rb, false);
      if (visual.current) visual.current.visible = false;
      if (renderedVehicles.has(v.id)) clearStreetVehicle(v.id);
      p.speed = 0;
      gearbox.current = undefined;
      steering.current = remoteBrake.current = remoteGas.current = 0;
      return;
    }
    if (offStreet.current) {
      offStreet.current = false;
      rb.setTranslation(p, true);
    }
    const me = useGame.getState().playerPos;
    const visible = local || vehicleNearby(p, me);
    const service = useWorkshop.getState().service;
    setRideSolid(rb, visible && service?.id !== v.id);
    if (visual.current) visual.current.visible = visible;
    if (revision.current !== v.revision) {
      if (!v.occupants.length && Math.hypot(v.pose.x - p.x, v.pose.z - p.z) > 4)
        fallenFrom.current = undefined;
      // Door transitions use the same frozen server anchor for every occupant.
      if (!v.occupants.length || vehicleTransitioning(v)) Object.assign(p, v.pose);
      revision.current = v.revision;
    }
    if (service?.id === v.id) {
      // Keep the stopped heartbeat for validation while only the preview moves.
      const preview = servicePose(service);
      visual.current?.position.set(preview.x, preview.y, preview.z);
      visual.current?.rotation.set(0, preview.yaw, 0);
      p.speed = 0;
      gearbox.current = undefined;
      steering.current = 0;
      lean.current = 0;
      renderedVehicles.set(v.id, service.parked);
      renderedVehicleMotion.set(v.id, { lift: 0, roll: 0, steer: 0 });
      trafficVehicles.delete(`ride-${v.id}`);
      if (local) publishVehiclePose(v, { ...p }, false);
      return;
    }
    if (!local || vehicleJumps.has(v.id)) plunge.current = null;
    else if (!plunge.current && !vehicleTransitioning(v) && overCityWater(p.x, p.z)) {
      plunge.current = startPlunge(p);
      cancelVehicleBoost();
      useVehicleInput.setState({ submerged: "sinking", boundaryWarning: false });
    }
    const engineOn = vehicleEngineOn(v) && !plunge.current;
    let fall = bike ? bikeFall(v, mobilityNow()) : undefined;
    const previousYaw = p.yaw;
    const previousSpeed = p.speed;
    const startX = p.x,
      startY = p.y,
      startZ = p.z;
    let travelled = false;
    let braking = false;
    let struckBy = 0;
    let nitro = 0;
    let throttle = 0;
    let driverInput = false;
    let corner: ReturnType<typeof motorcycleTurn> | undefined;
    let rocks: ReturnType<typeof rockContact> = null;
    let remoteAir = false;
    let recovered = false;
    const vacant = (at: RidePose) => {
      rotation.set(0, Math.sin(at.yaw / 2), 0, Math.cos(at.yaw / 2));
      return !world.intersectionWithShape(
        { x: at.x, y: at.y + bounds.centerY, z: at.z },
        rotation,
        shape,
        rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined,
        undefined,
        rb,
        (c) => {
          const data = c.parent()?.userData as
            { rampDeck?: boolean; sidewalk?: boolean; playerConnection?: string } | undefined;
          // The people on board sit inside the body themselves.
          return (
            !data?.rampDeck &&
            !data?.sidewalk &&
            !v.occupants.some((s) => s.connectionId === data?.playerConnection)
          );
        },
      );
    };
    if (plunge.current) {
      const { splash, dark, done } = stepPlunge(plunge.current, p, dt);
      steering.current = 0;
      if (splash) {
        const angle = p.yaw + (plunge.current.pool ? Math.PI / 2 : 0);
        for (const offset of [-1, 0, 1])
          emitSurfaceSplash(
            p.x + offset * Math.sin(angle),
            plunge.current.surface,
            p.z + offset * Math.cos(angle),
            1.5,
            "plunge",
          );
      }
      if (dark && useVehicleInput.getState().submerged !== "dark")
        useVehicleInput.setState({ submerged: "dark" });
      if (done) {
        Object.assign(p, leaveWater(roadTrail.current, p, vacant));
        hops.current = { vy: 0, air: 0 };
        rb.setTranslation(p, true);
        recovered = true;
        plunge.current = null;
        crashBrakeUntil.current = clock.elapsedTime + 0.5;
        useVehicleInput.setState({ submerged: false });
        useGame.getState().setToast(`${bike ? "Motor" : "Mobil"} diangkat kembali ke jalan.`);
      }
      publishVehiclePose(v, { ...p }, false, recovered);
    } else if (local) {
      remoteBrake.current = 0;
      remoteLift.current = 0;
      const jump = vehicleJumps.get(v.id);
      // Keep portal jumps for the destination scene, even while the old scene still ticks.
      if (
        jump === MALANG_ENTRY ||
        (jump && (inBromo(jump.x, jump.z) !== bromo || inAirport(jump.x, jump.z) !== airport))
      )
        return;
      if (jump && (jump.gang === undefined || jump.gang === sceneGang.current)) {
        vehicleJumps.delete(v.id);
        recoilAt.current = -Infinity;
        Object.assign(p, jump);
        hops.current = { vy: 0, air: 0 };
        trail.current = { unsafe: 0 };
        gearbox.current = undefined;
        steering.current = 0;
        lean.current = 0;
      }
      // Older poses followed the seabed even on asphalt, leaving the body buried in the road.
      const onRoad = ROADS.some((road) => contains(road, p));
      if (onRoad && p.y < 0) p.y = 0;
      const input = useVehicleInput.getState();
      // Hold the vehicle at the shutter while the server confirms parking.
      const transitioning =
        vehicleTransitioning(v) ||
        !!fall ||
        busted() ||
        useLoader.getState().loader?.art === "garasi";
      const tumbling = rollovers.has(v.id);
      const stopping =
        useMobility.getState().vehicleLeaving ||
        useHud.getState().sheet === "camera" ||
        transitioning ||
        tumbling ||
        clock.elapsedTime < crashBrakeUntil.current;
      const shot = usePanorama.getState().shot;
      const auto =
        shot?.id === v.id &&
        engineOn &&
        !stopping &&
        !document.hidden &&
        !input.brake &&
        input.throttle >= 0 &&
        Math.abs(input.steer) < 0.08 &&
        !input.cabinVehicleId &&
        !input.boostVehicleId
          ? followLane(
              p,
              shot.direction,
              bike,
              spec.sportHandling,
              renderedVehicles.values(),
              trafficVehicles.values(),
            )
          : undefined;
      if (shot?.id === v.id && !auto) endPanorama();
      driverInput = !stopping;
      braking = !stopping && (input.brake || !!auto?.brake);
      const boostLeft = input.boostUntil - performance.now();
      let nos = input.boostVehicleId === v.id && boostLeft > 0;
      if (nos && (!spec.sport || !engineOn || stopping || input.brake || document.hidden)) {
        cancelVehicleBoost();
        nos = false;
      }
      steering.current = stopping
        ? 0
        : rideSteering(steering.current, auto?.steer ?? input.steer, dt, bike, p.speed);
      throttle =
        stopping || !engineOn ? 0 : auto ? (auto.speed * 3.6) / spec.topKmh : input.throttle;
      if (nos && throttle >= 0) nitro = Math.min(1, boostLeft / 180);
      const flying = hops.current.air > 0;
      // Far above a deck its height is looked up from where the vehicle would touch it.
      const level = flying ? (hops.current.ground ?? p.y) : p.y;
      if (bikeModel(v.model) && !stopping && !flying)
        corner = motorcycleTurn(
          v.model,
          p.speed,
          steering.current,
          lean.current,
          dt,
          bikeGrip(wetness.value),
          braking,
          throttle,
        );
      const shove = shoves.get(v.id);
      if (shove) {
        shoves.delete(v.id);
        if (!transitioning) {
          struckBy = Math.hypot(shove.x, shove.z);
          if (shove.from && struckBy >= MIN_IMPACT)
            spin.current = {
              ...spun(p, shove, shove.from, bounds.half),
              until: clock.elapsedTime + 1.6,
            };
          slide.current = pushRide(p, shove, rideSpeedLimit(v.model));
          springs.current.vHeave = -0.09 * Math.min(6, struckBy);
        }
      }
      const next = advanceRide(
        p,
        {
          throttle,
          steer: flying ? 0 : steering.current,
          bikeSlip: corner?.slip ?? 0,
          grip: bikeGrip(wetness.value),
          brake: stopping || braking,
          drag: fall?.slide !== undefined ? slideRate(fall.speed) : tumbling ? 9 : undefined,
        },
        dt * crashTimeScale(clock.elapsedTime - recoilAt.current),
        nos,
        bike,
        spec,
      );
      if (onPakis(p, PAKIS_SIDE) && p.x > 0 && !junction.ready && next.x > p.x) {
        const limit = pakisApproach(p, Math.abs(next.speed), false);
        if (limit < Math.abs(next.speed)) {
          const fraction = Math.min((limit * dt) / (next.x - p.x), 1);
          next.x = p.x + (next.x - p.x) * fraction;
          next.z = p.z + (next.z - p.z) * fraction;
          next.speed = Math.sign(next.speed) * limit;
        }
      }
      if (flying) {
        // Without tyre contact neither steering nor braking can redirect a jump.
        next.speed = p.speed;
        next.x = p.x + Math.sin(p.yaw) * p.speed * dt;
        next.z = p.z + Math.cos(p.yaw) * p.speed * dt;
      }
      next.x += slide.current.x * dt;
      next.z += slide.current.z * dt;
      const grip = Math.exp(-4 * dt);
      slide.current = { x: slide.current.x * grip, z: slide.current.z * grip };
      // A bike on its side keeps moving until friction or an obstacle stops it.
      if (transitioning && (fall?.slide === undefined || vehicleTransitioning(v))) {
        slide.current = { x: 0, z: 0 };
        next.x = p.x;
        next.z = p.z;
        next.speed = 0;
      }
      // The deck profile already has smooth grades. Damping this height again makes fast
      // vehicles sink on the way up and float on the way down.
      const ground = groundHeight(next.x, next.z, level);
      const above =
        ground === null ? 0 : rideOver({ ...next, y: level }, bounds.half[2] * 0.7, clearance);
      const ramp = ground === null ? null : ground + above;
      const wild = !!explorer && inBromo(next.x, next.z) && !onTour(next.x, next.z);
      const surfaceAt = (x: number, z: number) => {
        const at = { ...next, x, z, y: level };
        const rock = wild ? rockContact(explorer!, at) : null;
        if (rock) return rock.y;
        const ground = groundHeight(x, z, level);
        return ground === null ? null : ground + rideOver(at, bounds.half[2] * 0.7, clearance);
      };
      const scratch = (x: number, z: number, level: number) => {
        scrapeAt.current = clock.elapsedTime;
        playScrapeSfx(level);
        rideJolt.level = Math.max(rideJolt.level, 0.1 + 0.14 * level);
        const fx = Math.sin(p.yaw) * Math.sign(p.speed),
          fz = Math.cos(p.yaw) * Math.sign(p.speed);
        spawnImpactBurst(x, next.y + 0.1, z, fx, fz, level, next.y, true);
        const power = scrapePower(MIN_IMPACT);
        if (useDents.getState()[`ride-${v.id}`] || (v.armor && protectedPower(power) <= 0)) return;
        const at = mobilityNow();
        const mark = dentAt(`ride-${v.id}`, p, p.yaw, bounds.half, { x, z }, MIN_IMPACT, at);
        publishImpact(v, MIN_IMPACT, at, [{ ...mark, power }]);
      };
      /** A low car drags its bumper and floor over what its wheels can climb. It never stops it. */
      const scrapeBelly = (at: RidePose) => {
        const speed = Math.abs(at.speed);
        if (speed < 1 || clock.elapsedTime - scrapeAt.current < 0.22) return;
        const dig = grounding(over({ ...at, y: level }), bounds.half[2]) - clearance;
        if (dig <= 0.01) return;
        const end = Math.sign(at.speed) * bounds.half[2] * 0.92;
        scratch(
          at.x + end * Math.sin(at.yaw),
          at.z + end * Math.cos(at.yaw),
          Math.min(1, 0.25 + dig * 4 + speed / 30),
        );
        at.speed *= 1 - Math.min(0.2, 0.05 + dig);
      };
      const land = (at: RidePose, thud: number) => {
        springs.current.vHeave = -Math.min(0.6, thud * 0.12);
        if (thud < 2.5) return;
        rideJolt.level = Math.max(rideJolt.level, Math.min(0.75, thud / 12));
        const bank = sideSlope(at);
        const turns = bike || tumbling ? 0 : rollsOver(thud, bank, at.speed, !!explorer);
        if (turns) {
          const side = (Math.sign(bank) || (Math.random() < 0.5 ? 1 : -1)) as 1 | -1;
          const force = Math.max(HARD_IMPACT, thud * 2.6);
          const hitAt = mobilityNow();
          startRollover(v, side, turns);
          rideCrash(force);
          const flank = {
            x: at.x - side * bounds.half[0] * Math.cos(at.yaw),
            z: at.z + side * bounds.half[0] * Math.sin(at.yaw),
          };
          publishImpact(v, force, hitAt, [
            dentAt(`ride-${v.id}`, at, at.yaw, bounds.half, flank, force * 0.7, hitAt),
          ]);
          slide.current = {
            x: -side * 7 * Math.cos(at.yaw),
            z: side * 7 * Math.sin(at.yaw),
          };
          return;
        }
        at.speed *= 1 - Math.min(0.3, thud * 0.02);
        if (bike) return;
        if (thud > (explorer ? 8 : 5)) rideLanding(thud);
        if (thud > 4 && clearance < 0.18) scratch(at.x, at.z, Math.min(1, thud / 9));
      };
      let thud = 0;
      // Over a crest, a kerb or a rock the vehicle flies on and lands again.
      const follow = (ground: number, edge = false) => {
        const air = hops.current;
        // Leaning on its tyres in a bend, a vehicle stays down and can still steer.
        const straight = Math.abs(steering.current) < 0.2;
        const launch = edge || (straight && leaveGround(air, p, next, dt, surfaceAt));
        const step = hop(air, p.y, ground, launch, dt);
        next.y = step.y;
        thud = step.thud;
        if (air.air > 0) next.yaw = p.yaw;
      };
      if (ramp !== null && inBromo(next.x, next.z) && !onTour(next.x, next.z)) {
        const loose = surface(next.x, next.z);
        if (loose && !flying) {
          if (next.speed > 5) next.speed *= Math.exp(-loose.drag * dt);
          // Ruts tug at the wheel, always the same way at the same spot.
          next.yaw +=
            loose.pull *
            Math.sin(next.x * 0.31 + next.z * 0.23) *
            Math.min(1, next.speed / 12) *
            dt;
        }
        if (explorer) rocks = rockContact(explorer, next);
        follow(rocks?.y ?? ramp, bump(p.x, p.z) > 0.05);
        if (hops.current.air > 0) rocks = null;
      } else if (ramp !== null) {
        follow(ramp);
        // Grass and soil slow the wheels, and a steep bank more, but never to a standstill.
        if (!flying && (above > 0.03 || offRoad(next.x, next.z)) && Math.abs(next.speed) > 3) {
          const climb = Math.max(0, ramp - p.y) / Math.max(0.01, Math.abs(next.speed) * dt);
          if (above > 0.03 && climb > 0.2)
            rideJolt.level = Math.max(
              rideJolt.level,
              Math.min(0.5, climb * Math.abs(next.speed) * 0.05),
            );
          const slowed =
            Math.abs(next.speed) * Math.exp(-0.3 * dt) -
            (9.8 * dt * Math.min(1, climb)) / Math.hypot(1, Math.min(1, climb));
          next.speed = Math.sign(next.speed) * Math.max(3, slowed);
        }
      } else if (tourRegion(next.x, next.z))
        next.y = p.y; // The land is still loading.
      else {
        // Both ends must clear the slope, or the tail would sink into the sand.
        const floor = onRoad
          ? 0
          : Math.max(
              ...[-1, 0, 1].map((end) => {
                const water = waterAt(
                  next.x + end * bounds.half[2] * Math.sin(next.yaw),
                  next.z + end * bounds.half[2] * Math.cos(next.yaw),
                );
                return water ? Math.max(water.floor, water.surface - 0.5) : 0;
              }),
            );
        if (flying) follow(floor);
        else next.y = p.y + (floor - p.y) * (1 - Math.exp(-10 * dt));
      }
      if (thud > 1.5) land(next, thud);
      if (!bike && !flying) scrapeBelly(next);
      crossPoolRim(next);
      rotation.set(0, Math.sin(next.yaw / 2), 0, Math.cos(next.yaw / 2));
      const dx = next.x - p.x,
        dz = next.z - p.z,
        distance = Math.hypot(dx, dz);
      // The same shape and exclusions apply when sliding along the struck surface.
      const sweep = (dx: number, dz: number, distance: number) =>
        world.castShape(
          { x: p.x, y: p.y + bounds.centerY, z: p.z },
          rotation,
          { x: dx / distance, y: (next.y - p.y) / distance, z: dz / distance },
          shape,
          0.08,
          distance,
          false, // Allow reversing out of an existing contact.
          rapier.QueryFilterFlags.EXCLUDE_SENSORS,
          undefined,
          undefined,
          rb,
          (c) => {
            const data = c.parent()?.userData as
              | {
                  rideId?: string;
                  playerConnection?: string;
                  rampDeck?: boolean;
                  roadsideTree?: boolean;
                  sidewalk?: boolean;
                  worldBounds?: boolean;
                }
              | undefined;
            return (
              data?.rideId !== v.id &&
              data?.playerConnection === undefined &&
              !data?.rampDeck &&
              // Walkers stop at the sea. Vehicles go over the edge.
              !data?.worldBounds &&
              // Filter the surface during both sweeps so a wall behind the curb is still hit.
              !(bike && data?.sidewalk) &&
              !data?.roadsideTree
            );
          },
        );
      const landings = (speed: number, sliding: boolean) => {
        const capsule = new rapier.Capsule(0.42, 0.32);
        const passenger =
          v.occupants.some((s) => s.status === "active" && s.seat === 1) ||
          useOjek.getState().picked !== null;
        const clearLanding = (x: number, z: number) => {
          const floor = exitFloor(p, x, z);
          if (floor === null || Math.abs(floor + 0.83 - p.y) > 2 || tooDeep(x, z)) return null;
          const d = Math.hypot(x - p.x, z - p.z);
          const obstacle = world.castShape(
            { x: p.x, y: p.y + 0.93, z: p.z },
            rotation,
            { x: (x - p.x) / d, y: (floor - p.y) / d, z: (z - p.z) / d },
            capsule,
            0.03,
            d,
            true,
            rapier.QueryFilterFlags.EXCLUDE_SENSORS,
            undefined,
            undefined,
            rb,
            (c) => {
              const data = c.parent()?.userData as
                { playerConnection?: string; rampDeck?: boolean } | undefined;
              return (
                !data?.rampDeck &&
                !v.occupants.some((s) => s.connectionId === data?.playerConnection)
              );
            },
          );
          return obstacle ? null : floor + 0.83;
        };
        return bikeLandings(p, passenger, clearLanding, speed, sliding);
      };
      const throwRiders = (speed: number, sliding = false) => {
        const exits = landings(speed, sliding);
        if (!exits) return;
        startBikeFall(v, p, speed, exits, sliding ? (speed / slideRate(speed)) * 1000 : undefined);
        fall = bikeFall(v, mobilityNow());
      };
      // Nobody stays upright on two wheels after a real blow from another vehicle.
      if (bike && struckBy >= MIN_IMPACT)
        throwRiders(Math.min(60, Math.max(THROW_SPEED, struckBy)), true);
      // A spin never outlives the crash, a fast trip or getting out.
      if (transitioning || clock.elapsedTime > (spin.current?.until ?? 0)) spin.current = undefined;
      const turning = spin.current;
      if (!bike && turning && Math.abs(turning.rate) > 0.02) {
        // Turn only where there is room, so that the body never swings into a wall. The cars still
        // touch right after the crash: step back from the other one while the corner swings round.
        const turn = turning.rate * dt,
          yaw = p.yaw + turn;
        const back = Math.abs(turning.rate) * dt * 0.8;
        for (const step of [0, back]) {
          const at = { ...p, yaw, x: p.x + turning.x * step, z: p.z + turning.z * step };
          if (!vacant(at)) continue;
          next.x += at.x - p.x;
          next.z += at.z - p.z;
          next.yaw += turn;
          Object.assign(p, at);
          break;
        }
        turning.rate *= Math.exp(-2.4 * dt);
      }
      const hit = distance > 0.0001 ? sweep(dx, dz, distance) : null;
      const touring = tourRegion(p.x, p.z) || entry(p.x, p.z) || tourRegion(next.x, next.z);
      // No invisible edges: private vehicles may leave the road anywhere.
      const roams = touring && !!v.personal && v.model !== "truck" && v.model !== "viar";
      const allowed = touring
        ? (x: number, z: number) =>
            (z <= 892 && !inBromo(x, z)) || (inBromo(x, z) && canTraverse(x, z, v))
        : inBromo(p.x, p.z)
          ? (x: number, z: number) => canTraverse(x, z, v)
          : inMandalika(p.x, p.z)
            ? onCircuitLand
            : inAirport(p.x, p.z)
              ? airportRoad
              : isGangPosition;
      // Only water surrounds the city, so nothing invisible stops a vehicle there.
      const city =
        !touring &&
        !inBromo(p.x, p.z) &&
        !inMandalika(p.x, p.z) &&
        !inAirport(p.x, p.z) &&
        !isGangPosition(p.x, p.z);
      if (city || touring) trackRoad(roadTrail.current, p);
      const depth = (at: RidePose) =>
        city || roams ? -1 : boundaryDepth(at, bounds.half, allowed);
      const nextDepth = depth(next);
      const blocked = nextDepth > 0 && nextDepth >= depth(p);
      // Railings have gaps at forks. Only take a raised exit if another surface continues it.
      const leavesDeck =
        !roams && ramp === null && level > 0.3 && roadHeight(p.x, p.z, level) !== null;
      const contact =
        !blocked && !leavesDeck ? roadsideHit(p, dx, dz, distance, bounds.half) : null;
      const obstacle = contact && (!hit || contact.distance <= hit.time_of_impact) ? contact : null;
      if (obstacle || hit || blocked || leavesDeck) {
        slide.current = { x: 0, z: 0 };
        const speed = Math.abs(p.speed);
        const data = hit?.collider.parent()?.userData as
          { npcId?: string; rideId?: string; trafficId?: string } | undefined;
        const targetId = data?.rideId ? `ride-${data.rideId}` : data?.trafficId;
        const other = targetId ? trafficVehicles.get(targetId) : undefined;
        const fx = Math.sin(p.yaw) * (Math.sign(p.speed) || 1);
        const fz = Math.cos(p.yaw) * (Math.sign(p.speed) || 1);
        const point = obstacle?.item ??
          hit?.witness1 ?? {
            x: p.x + fx * bounds.half[2],
            z: p.z + fz * bounds.half[2],
          };
        const at = mobilityNow();
        // Only a driver can move a struck car. Parked cars and city traffic hold their place.
        const struck =
          data?.rideId && !obstacle && !blocked && !leavesDeck
            ? useMobility.getState().vehicles?.find((r) => r.id === data.rideId && seatedDriver(r))
            : undefined;
        const carPair = !!struck && !bike && !bikeModel(struck.model);
        const motion = contactMotion(p, hit?.normal1 ?? { x: -fx, z: -fz }, other, carPair);
        const nudge =
          carPair &&
          (motion.scrape || motion.closing < MIN_IMPACT) &&
          motion.closing > 0.15 &&
          (lastNudge.current.id !== struck.id || clock.elapsedTime - lastNudge.current.at >= 0.25);
        if (nudge) lastNudge.current = { id: struck.id, at: clock.elapsedTime };
        const blow =
          struck &&
          crashExchange(
            motion.scrape ? Math.min(4, motion.closing) : motion.closing,
            hit!.normal1,
            bounds.half,
            VEHICLE_DEFINITIONS[struck.model].collision.half,
          );
        const dent = (force: number) =>
          dentAt(`ride-${v.id}`, p, p.yaw, bounds.half, point, force, at);
        const impactFx = (force: number, height: number, slow = false) => {
          rideCrash(force);
          if (force < MIN_IMPACT) return;
          spawnImpactBurst(
            point.x,
            p.y + height,
            point.z,
            fx,
            fz,
            Math.min(1, force / HARD_IMPACT),
            p.y,
            force < HARD_IMPACT,
            slow,
          );
          if (force >= DENT_IMPACT) {
            spawnCrashParts(point.x, p.y + height, point.z, -fx, -fz, force, p.y);
            // The nose dips and the body rocks back on its springs.
            springs.current.vDive = Math.sign(p.speed) * Math.min(1.6, force / 16);
            springs.current.vHeave = -Math.min(0.6, force / 45);
          }
        };
        // Report even a paint scrape or a low-speed tap that produces no dent.
        let patrol =
          !obstacle &&
          !blocked &&
          !leavesDeck &&
          data?.trafficId &&
          isPatrol(data.trafficId) &&
          at - patrolAt.current > 1000
            ? data.trafficId
            : undefined;
        if (patrol) {
          patrolAt.current = at;
          witnessContact(patrol, v.id, p, at);
        }
        let ejectSpeed = 0;
        if (obstacle) {
          const force = speed * obstacle.normal;
          p.x += (dx * obstacle.distance) / distance;
          p.z += (dz * obstacle.distance) / distance;
          const fall =
            force >= breakSpeed(obstacle.item)
              ? { id: obstacle.item.id, at, yaw: Math.atan2(dx, dz) }
              : undefined;
          if (fall) topple(fall, p);
          if (force > 2.5) {
            const bodyForce = force * 0.62;
            impactFx(bodyForce, 0.45);
            ejectSpeed = force;
            publishImpact(
              v,
              bike ? force : bodyForce,
              at,
              (bike && !v.mine) || bodyForce < MIN_IMPACT ? [] : [dent(bodyForce)],
              undefined,
              fall,
            );
          }
          p.speed = fall ? p.speed * (obstacle.item.kind === "tree" ? 0.32 : 0.58) : 0;
        } else if (data?.npcId) {
          // A disabled or recovering pedestrian must never fall through to a solid crash.
          // Keep the impulse within the 30 m/s network bound even after rounding.
          const impulse = Math.min(29.99, speed * 0.8);
          const vx = fx * impulse,
            vz = fz * impulse;
          if (speed > 1.5 && npcKnocks.get(data.npcId)?.(vx, vz)) {
            const power = npcKnockPower(vx, vz);
            playNpcHitSfx(speed);
            rideJolt.level = Math.max(rideJolt.level, 0.25 * power);
            const marks = !bike && speed >= HARD_IMPACT ? [{ ...dent(speed), power: 0.05 }] : [];
            publishImpact(v, speed, at, marks, {
              id: data.npcId,
              vx,
              vz,
            });
            if (speed >= HARD_IMPACT) crashBrakeUntil.current = clock.elapsedTime + 0.85;
            if (speed >= HARD_IMPACT) ejectSpeed = speed;
            p.speed *= 0.5;
          } else p.speed = 0;
        } else if (hit && motion.scrape && !blocked && !leavesDeck) {
          // Carry tangential motion through a second sweep so a corner still stops the car.
          const sx = motion.slideX * dt + hit.normal1.x * 0.012;
          const sz = motion.slideZ * dt + hit.normal1.z * 0.012;
          const glide = { ...next, x: p.x + sx, z: p.z + sz };
          if (
            !sweep(sx, sz, Math.hypot(sx, sz)) &&
            depth(glide) <= 0 &&
            (p.y <= 0.3 || roadHeight(glide.x, glide.z, p.y) !== null)
          ) {
            glide.speed =
              Math.sign(p.speed) * Math.hypot(motion.slideX, motion.slideZ) * Math.exp(-0.65 * dt);
            Object.assign(p, glide);
          } else p.speed = 0;
          let mark;
          if (speed > 0 && clock.elapsedTime - scrapeAt.current >= 0.2) {
            scrapeAt.current = clock.elapsedTime;
            playScrapeSfx(Math.min(1, speed / 12));
            rideJolt.level = Math.max(rideJolt.level, 0.14);
            spawnImpactBurst(point.x, p.y + 0.42, point.z, fx, fz, 0.25, p.y, true);
            // Only mark intact paint. Do not resend a hit every frame of a slide.
            const power = scrapePower(motion.closing);
            if (
              speed >= MIN_IMPACT &&
              (!bike || v.mine) &&
              (!v.armor || protectedPower(power) > 0) &&
              !useDents.getState()[`ride-${v.id}`]
            ) {
              mark = { ...dent(MIN_IMPACT), power };
            }
          }
          if (nudge && blow) slide.current = pushRide(p, blow.self, rideSpeedLimit(v.model));
          if (mark || nudge) {
            publishImpact(
              v,
              MIN_IMPACT,
              at,
              mark ? [mark] : [],
              undefined,
              undefined,
              patrol,
              nudge && blow ? { id: struck.id, ...blow.struck } : undefined,
            );
            patrol = undefined;
          }
        } else if (motion.closing > 2.5) {
          const force = motion.closing;
          if (hit && !blocked && !leavesDeck) {
            p.x += (dx * hit.time_of_impact) / distance;
            p.z += (dz * hit.time_of_impact) / distance;
          }
          if (hit) ejectSpeed = force;
          const slow = !!hit && force >= (bike ? THROW_SPEED : HARD_IMPACT) && !reducedMotion();
          if (slow) recoilAt.current = clock.elapsedTime;
          impactFx(force, bounds.centerY, slow);
          if (hit && force >= MIN_IMPACT) {
            const dents = bike && !v.mine ? [] : [dent(force)];
            if (other?.visualKind && targetId && !bikeModel(other.visualKind)) {
              const half = VEHICLE_DEFINITIONS[other.visualKind].collision.half;
              dents.push(
                dentAt(targetId, other, Math.atan2(other.dx, other.dz), half, point, force, at),
              );
            }
            publishImpact(
              v,
              force,
              at,
              dents,
              undefined,
              undefined,
              patrol,
              blow && { id: struck.id, ...blow.struck },
            );
            patrol = undefined;
            if (force >= HARD_IMPACT) crashBrakeUntil.current = clock.elapsedTime + 0.85;
          }
          // City traffic holds its place, so the player's car takes the whole blow.
          if (!bike && other && hit && force >= MIN_IMPACT)
            spin.current = {
              until: clock.elapsedTime + 1.6,
              ...spun(
                p,
                blow?.self ?? { x: hit.normal1.x * force * 0.6, z: hit.normal1.z * force * 0.6 },
                other,
                bounds.half,
              ),
            };
          if (blow) slide.current = pushRide(p, blow.self, rideSpeedLimit(v.model));
          else p.speed = Math.max(-4, -0.2 * p.speed);
        } else if (blow) slide.current = pushRide(p, blow.self, rideSpeedLimit(v.model));
        else p.speed = 0;
        // Bumper taps transfer momentum even when they leave both panels intact.
        if (nudge && blow && !motion.scrape)
          publishImpact(v, motion.closing, at, [], undefined, undefined, undefined, {
            id: struck.id,
            ...blow.struck,
          });
        if (patrol) publishImpact(v, 0, at, [], undefined, undefined, patrol);
        if (bike && ejectSpeed >= THROW_SPEED && !transitioning) throwRiders(ejectSpeed);
        // A real impact may have shortened the step or deflected it sideways.
        if (explorer) {
          rocks = rockContact(explorer, p);
          const ground = rocks?.y ?? elevation(p.x, p.z);
          p.y = hops.current.air ? Math.max(ground, next.y) : ground;
          if (p.y > ground) rocks = null;
          else hops.current = { vy: 0, air: 0 };
        }
      } else {
        Object.assign(p, next);
        letGo.current = transitioning ? 0 : lowSide(letGo.current, corner?.load ?? 0, p.speed, dt);
        if (letGo.current >= 1) {
          letGo.current = 0;
          throwRiders(p.speed, true);
        }
      }
      if (
        fall?.slide !== undefined &&
        slideEnded.current !== fall.at &&
        (Math.abs(p.speed) < 0.3 || mobilityNow() - fall.at > fall.slide + 600)
      ) {
        // Nowhere clear to stand: get up right where the bike lies.
        endBikeSlide(
          v,
          p,
          landings(THROW_SPEED, true) ?? { 0: [p.x, p.y + 0.83, p.z], 1: [p.x, p.y + 0.83, p.z] },
        );
        fall = bikeFall(v, mobilityNow());
        slideEnded.current = fall?.at ?? 0;
      }
      if (roams && p.z > 892 && !tourRegion(p.x, p.z) && !entry(p.x, p.z)) {
        Object.assign(p, leaveWater(roadTrail.current, p, vacant));
        hops.current = { vy: 0, air: 0 };
        rb.setTranslation(p, true);
        recovered = true;
        steering.current = 0;
        gearbox.current = undefined;
        crashBrakeUntil.current = clock.elapsedTime + 0.5;
        cancelVehicleBoost();
        useGame.getState().setToast("Ini ujung peta. Kamu diantar kembali ke jalan.");
      }
      if (explorer && !touring && needsRecovery(trail.current, p, hops.current, dt)) {
        const safe = recoverOnRoad(trail.current.road ?? p, v, (candidate) => {
          if (
            boundaryDepth(candidate, bounds.half, allowed) > 0 ||
            rockContact(explorer, candidate)
          )
            return false;
          return vacant(candidate);
        });
        if (safe) {
          Object.assign(p, safe);
          rb.setTranslation(safe, true);
          recovered = true;
          rocks = null;
          hops.current = { vy: 0, air: 0 };
          trail.current = { unsafe: 0, road: safe };
          steering.current = 0;
          gearbox.current = undefined;
          crashBrakeUntil.current = clock.elapsedTime + 0.5;
          cancelVehicleBoost();
          useGame.getState().setToast("Medan berbahaya. Mobil dipindahkan ke tepi jalan.");
        }
      }
      const hazard = !transitioning && !flying && rideHazard(v, { x: startX, z: startZ }, p, dt);
      if (hazard) springs.current.vHeave = -0.5;
      if (hazard === "lubang") {
        const speed = Math.abs(p.speed);
        springs.current.vDive = 0.7 * Math.sign(p.speed);
        rideJolt.level = Math.max(rideJolt.level, Math.min(0.6, 0.15 + speed / 45));
        rideLanding(4 + speed / 3);
        if (bike && p.speed >= POTHOLE_FALL) throwRiders(p.speed, true);
        else p.speed *= 0.82;
      }
      const pays = tollCar(v, bromo);
      if (pays)
        p.speed = Math.min(p.speed, tollLimit(p, useToll.getState().paid === tollLane(p)?.id));
      const through =
        airportCrossing(p, pays) ??
        tollCrossing(p, pays) ??
        driveThroughGate(v, p, ojekTripTarget()?.gang);
      if (through) {
        // The paid toll is spent on this crossing.
        useToll.setState({ paid: null, requestId: crypto.randomUUID() });
        steering.current = 0;
        vehicleJumps.set(v.id, through);
        Object.assign(p, through);
        gearbox.current = undefined;
      } else if (
        pays &&
        p.z >= 3375 &&
        Math.cos(p.yaw) * p.speed > 0 &&
        inBromo(p.x, p.z) &&
        !useGame.getState().toast
      ) {
        useGame.getState().setToast("Bayar di Gerbang Tol Pakis dahulu untuk kembali ke Jakarta.");
      }
      const boundaryWarning = touring
        ? blocked && "edge"
        : inBromo(p.x, p.z)
          ? bromoWarning(p, bounds.half, v)
          : inMandalika(p.x, p.z) || inAirport(p.x, p.z)
            ? blocked && "edge"
            : approachingBoundary(p, bounds.half, allowed) && (city ? "water" : "edge");
      if (input.boundaryWarning !== boundaryWarning) useVehicleInput.setState({ boundaryWarning });
      travelled = !jump && !through && !recovered && !transitioning;
      // Never broadcast the shared entry point to passengers or nearby cars.
      if (through !== MALANG_ENTRY)
        publishVehiclePose(
          v,
          { ...p },
          engineOn,
          recovered || (!!hit && Math.abs(previousSpeed - p.speed) > 2.5),
        );
    } else {
      const raw = remoteVehiclePose(v);
      const target = localPakisPose(raw, passenger ? p : { x: me[0], z: me[2] });
      // Keep passengers in the loaded scenery until their destination is ready.
      if (
        (target.gang ?? null) !== sceneGang.current &&
        v.occupants.some((s) => s.connectionId === connectionId && s.status === "active")
      )
        return;
      // Allow two 10 Hz packets of travel at full speed before snapping to a new scene.
      const snapDistance = Math.max(8, Math.abs(target.speed) * 0.2);
      const alpha =
        Math.hypot(target.x - p.x, target.z - p.z) > snapDistance ? 1 : 1 - Math.exp(-14 * dt);
      travelled = alpha < 1 && (target.gang ?? null) === (p.gang ?? null);
      p.x += (target.x - p.x) * alpha;
      p.y += (target.y - p.y) * alpha;
      p.z += (target.z - p.z) * alpha;
      // Extrapolated network X/Z must stay on the same road as the reported height.
      p.yaw += Math.atan2(Math.sin(target.yaw - p.yaw), Math.cos(target.yaw - p.yaw)) * alpha;
      if (visible) {
        const wild = !!explorer && inBromo(p.x, p.z) && !onPakis(p);
        const level = (at: RidePose) => {
          const rock = wild ? rockContact(explorer!, at) : null;
          const ground = rock?.y ?? groundHeight(at.x, at.z, at.y);
          if (rock || ground === null) return { rock, y: ground };
          return { rock, y: ground + rideOver(at, bounds.half[2] * 0.7, clearance) };
        };
        const at = level({ ...p, y: p.y - remoteLift.current });
        rocks = at.rock;
        const sample = remoteRideSample(v);
        const under = sample && level({ ...sample, y: sample.y - remoteLift.current }).y;
        const offset = sample && typeof under === "number" ? sample.y - under : 0;
        // Interpolate altitude with the same delay as horizontal 10 Hz packets.
        remoteLift.current += (Math.max(0, Math.min(24, offset)) - remoteLift.current) * alpha;
        // Land that is still loading, or a lookup on the other side of a kerb, is not a jump.
        remoteAir = remoteLift.current > (wild ? 0.025 : 0.1);
        if (at.y !== null) p.y = at.y + (remoteAir ? remoteLift.current : 0);
        if (remoteAir) rocks = null;
      }
      // A stop from 340 km/h drops just over 5 m/s per 10 Hz packet. Ignore coast and teleports.
      const drop = Math.abs(p.speed) - Math.abs(target.speed);
      remoteBrake.current =
        alpha === 1 || drop < 0 || Math.abs(target.speed) < 0.1
          ? 0
          : drop > 1 && drop <= 6
            ? 0.16
            : Math.max(0, remoteBrake.current - rawDt);
      braking = remoteBrake.current > 0;
      // Remote poses arrive at 10 Hz without throttle. Hold the last acceleration across packets.
      if (alpha === 1 || Math.abs(target.speed - p.speed) > 6) gearbox.current = undefined;
      remoteGas.current =
        !gearbox.current || drop > 0 ? 0 : drop < 0 ? 0.22 : Math.max(0, remoteGas.current - rawDt);
      throttle = remoteGas.current > 0 ? Math.sign(target.speed) : 0;
      p.speed = target.speed;
      p.gang = target.gang ?? null;
      // Stream only the visual. Start before the 65 m draw range and avoid churn at its edge.
      if (!keepModel && nearby !== vehicleNearby(p, me, nearby ? 150 : 110)) setNearby(!nearby);
    }
    // Sweep only the distance actually driven, after resolving walls and scene transfers.
    // Each pedestrian owns their physics. Drivers and bystanders predict the same hit visually.
    if (
      visible &&
      travelled &&
      Math.abs(p.speed) > 1.5 &&
      seatedDriver(v) &&
      Math.hypot(p.x - startX, p.z - startZ) > 0.0001
    ) {
      const start = { x: startX, y: startY + bounds.centerY, z: startZ };
      const step = { x: p.x - startX, y: p.y - startY, z: p.z - startZ };
      const now = clock.elapsedTime;
      let canHitSelf = !local && !ownVehicle();
      rotation.set(0, Math.sin(p.yaw / 2), 0, Math.cos(p.yaw / 2));
      // On contact, exclude that capsule from the next cast so it cannot shield another player.
      for (let remaining = remoteStates.size + Number(canHitSelf); remaining > 0; remaining--) {
        const contact = world.castShape(
          start,
          rotation,
          step,
          shape,
          0.04,
          1,
          true,
          rapier.QueryFilterFlags.EXCLUDE_SENSORS,
          undefined,
          undefined,
          rb,
          (c) => {
            const id = (c.parent()?.userData as { playerConnection?: string })?.playerConnection;
            if (!id) return false;
            // A runner may already overlap the bumper, but reversing away must let them go.
            const person = c.translation();
            if ((person.x - startX) * step.x + (person.z - startZ) * step.z < 0) return false;
            if (id === connectionId) return canHitSelf;
            const peer = remoteStates.get(id);
            return (
              !!peer &&
              !isFlightAnimation(peer.anim) &&
              peer.anim !== "Fall" &&
              peer.anim !== "GetUp" &&
              !v.occupants.some((s) => s.connectionId === id) &&
              canPredictRideHit(id, now)
            );
          },
        );
        if (!contact) break;
        const id = (contact.collider.parent()!.userData as { playerConnection: string })
          .playerConnection;
        const impulse = pedestrianImpulse(start, p.yaw, p.speed, contact.collider.translation());
        if (id === connectionId) {
          canHitSelf = false;
          queueSocialHit(impulse.vx, impulse.vz, impulse.vy, "ride");
        } else {
          predictRideHit(id, now - dt * (1 - contact.time_of_impact), impulse);
          setRemoteSocialAnim(id, "Fall", 1900);
        }
      }
    }
    rb.setNextKinematicTranslation({ x: p.x, y: p.y, z: p.z });
    rb.setNextKinematicRotation({ x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) });
    // The model follows the per-frame pose like the camera and seated avatar; parenting it to the
    // fixed-step (interpolated) body made the car lag them and stutter in turns.
    // In the air the nose keeps the angle it left the hump with and slowly levels out.
    const airborne = local ? hops.current.air > 0 : remoteAir;
    const roadAngle = !visible
      ? 0
      : plunge.current
        ? plunge.current.pitch
        : airborne
          ? // The nose follows the flight path: up off the crest, down towards the landing.
            airPitch.current +
            (Math.max(
              -0.4,
              Math.min(0.4, 0.7 * Math.atan2(startY - p.y, Math.max(0.05, Math.abs(p.speed) * dt))),
            ) -
              airPitch.current) *
              (1 - Math.exp(-2.5 * dt))
          : (rocks?.pitch ?? roadPitch(p, bounds.half[2] * 0.7));
    airPitch.current = roadAngle;
    const age = fall ? Math.max(0, mobilityNow() - fall.at) : 0;
    if (
      fall?.slide !== undefined &&
      visible &&
      age > 260 &&
      age < fall.slide &&
      clock.elapsedTime - sparkedAt.current > 0.09
    ) {
      sparkedAt.current = clock.elapsedTime;
      const left = 1 - age / fall.slide;
      spawnImpactBurst(p.x, p.y + 0.08, p.z, Math.sin(p.yaw), Math.cos(p.yaw), left, p.y, true);
      if (local || passenger) playScrapeSfx(0.3 + 0.6 * left);
    }
    const bank =
      visible && !airborne && (inBromo(p.x, p.z) || offRoad(p.x, p.z))
        ? (rocks?.roll ?? sideSlope(p))
        : 0;
    // Seat release ends the rider animation. The empty bike stays down until remount.
    if (fall) fallenFrom.current ??= lean.current;
    let tip = 0;
    if (fallenFrom.current !== undefined) {
      const rider = v.occupants.find((s) => s.seat === 0);
      if (fall) tip = fallenBikeRoll(age, fallenFrom.current);
      else if (!rider || rider.transition?.phase === "exiting") {
        tip = fallenBikeRoll(Infinity, fallenFrom.current);
      } else if (rider.transition?.phase === "entering") {
        const pull = liftProgress(rider, mobilityNow());
        const up = lifting(rider.transition)
          ? bikeRaised(pull ?? 1)
          : Math.min(1, transitionProgress(rider, mobilityNow()) / 0.22);
        tip = fallenBikeRoll(Infinity, fallenFrom.current) * (1 - up);
      } else fallenFrom.current = undefined;
    }
    if (tip) fallenBikes.set(v.id, tip);
    else fallenBikes.delete(v.id);
    // The rear wheel kicks up around the front contact patch before the bike flops over.
    const kick =
      fall && fall.slide === undefined && age < 520
        ? Math.sin((Math.PI * age) / 520) * Math.min(0.43, fall.speed * 0.021)
        : 0;
    const lift = 0.26 * (Math.abs(tip) / 1.41) ** 4 + Math.sin(kick) * wheelbase * 0.5;
    const tumble = rolloverPose(rollovers.get(v.id), mobilityNow(), [
      bounds.half[0],
      bounds.half[1],
    ]);
    const jeep = v.model === "bromo-jeep";
    visual.current?.position.set(p.x, p.y + lift + (jeep ? (tumble?.lift ?? 0) : 0), p.z);
    renderedVehicles.set(v.id, { ...p });
    const maxCurve = rideCurvature(1, p.speed, bike, spec.sportHandling);
    if (!local) {
      const yawDelta = Math.atan2(Math.sin(p.yaw - previousYaw), Math.cos(p.yaw - previousYaw));
      const turn =
        Math.abs(p.speed) > 0.2 && dt > 0 && Math.abs(yawDelta) < 0.4
          ? Math.max(-1.6, Math.min(1.6, -yawDelta / (dt * p.speed * maxCurve)))
          : 0;
      steering.current += (turn - steering.current) * (1 - Math.exp(-9 * dt));
    }
    const steer = Math.max(-1, Math.min(1, steering.current));
    const driving =
      engineOn &&
      visible &&
      !vehicleTransitioning(v) &&
      v.occupants.some((s) => s.seat === 0 && s.status === "active");
    if (!driving) gearbox.current = undefined;
    else {
      const box = (gearbox.current ??= createGearbox(
        rideEngineKind(v.model),
        p.speed,
        spec.topKmh,
        v.model,
      ));
      // Remote throttle is inferred from pose packets, not a real pedal release.
      stepGearbox(box, p.speed, throttle, braking, rawDt, driverInput);
      if (!local) box.rpm = remoteEngineRpm(v) ?? box.rpm;
    }
    const reduced = reducedMotion();
    if (!driving || fall || airborne || rocks || p.speed <= 0) corner = undefined;
    else if (!local && bikeModel(v.model))
      corner = motorcycleTurn(
        v.model,
        p.speed,
        steer,
        lean.current,
        dt,
        bikeGrip(wetness.value),
        braking,
      );
    lean.current = corner?.lean ?? 0;
    if (bike) {
      support.current = supportFoot(
        support.current,
        p.speed,
        dt,
        !airborne &&
          !fall &&
          !plunge.current &&
          v.occupants.some((s) => s.seat === 0 && s.status === "active"),
      );
    }
    const planted = support.current ** 2 * (3 - 2 * support.current);
    const leaning = bikeModel(v.model)
      ? motorcycleVisual(v.model, reduced ? 0 : lean.current - planted * 0.095, wheelbase)
      : undefined;
    const gravel =
      visible && !airborne && !fall && !tip && !plunge.current && !rocks
        ? gravelContact(p, v.model)
        : undefined;
    const hole =
      visible && !airborne && !fall && !tip && !plunge.current && !rocks
        ? potholeContact(p, v.model)
        : undefined;
    const shake = reduced ? undefined : (hole ?? gravel);
    const settled = reduced || airborne || fall || tip || !travelled || !visible || rocks;
    if (settled) springs.current = suspension();
    else
      stepSuspension(
        springs.current,
        { speed: previousSpeed + 13 * rawDt * shiftCut(gearbox.current, p.speed) },
        { speed: p.speed, rise: rawDt > 0 ? (p.y - startY) / rawDt : 0 },
        rawDt,
      );
    const spring = settled ? undefined : bike ? springs.current : carSprings(springs.current);
    const chassis = leaning ?? rideVisual(p, clock.elapsedTime, bike, steer, reduced);
    const pitch = roadAngle + (leaning?.pitch ?? 0) + (shake?.pitch ?? 0) + (spring?.dive ?? 0);
    // The shell and both seats share the bank. A crash rotates the whole bike instead.
    const roll = bike ? tip : jeep ? bank + (tumble?.roll ?? 0) : 0;
    visual.current?.rotation.set(pitch + kick, p.yaw, roll, "YXZ");
    renderedVehicleMotion.set(v.id, {
      gearbox: gearbox.current,
      gravel,
      airborne,
      ...chassis,
      ...(shake && {
        lift: chassis.lift + shake.lift,
        roll: chassis.roll + shake.roll,
        wheelOffsets: shake.wheelOffsets,
      }),
      ...(spring && {
        lift: chassis.lift + (shake?.lift ?? 0) + spring.heave,
        wheelOffsets: plantWheels(wheels, spring, shake?.wheelOffsets),
        dive: spring.dive,
      }),
      rough:
        gravel?.strength ?? (bike && visible && inBromo(p.x, p.z) && touchingSand(p) ? 0.5 : 0),
      ...(bank ? { roll: bank + (leaning?.roll ?? 0) } : {}),
      ...(rocks ? { lift: 0, roll: rocks.roll, wheelOffsets: rocks.wheelOffsets } : {}),
      // Nothing carries the wheels in the air, so the springs push them down.
      ...(airborne && !bike && !reduced && { wheelOffsets: wheels.map(() => -0.07) }),
      ...(tumble && {
        lift: chassis.lift + tumble.lift,
        roll: bank + tumble.roll,
        wheelOffsets: undefined,
      }),
      pitch,
      ...(bike && { footDown: planted, roadRoll: bank }),
      steeringInput: steer,
      // A sliding front tyre goes light: the bars turn into the slide and shake.
      steer:
        Math.atan(steer * maxCurve * wheelbase) -
        (reduced ? 0 : (corner?.slip ?? 0) * (0.16 + 0.05 * Math.sin(clock.elapsedTime * 46))),
      braking,
      nitro: p.speed >= 0 ? nitro : 0,
      slip:
        visible && !airborne && !vehicleTransitioning(v)
          ? Math.max(
              Math.abs(corner?.slip ?? 0),
              rideTireSlip(p.speed, braking, bike ? 0 : steer * maxCurve),
            )
          : 0,
    });
    trafficVehicles.set(`ride-${v.id}`, {
      x: p.x,
      y: p.y,
      z: p.z,
      dx: Math.sin(p.yaw),
      dz: Math.cos(p.yaw),
      speed: p.speed,
      kind: bike ? "motorcycle" : "car",
      visualKind: v.model,
      halfWidth: bounds.half[0],
      halfLength: bounds.half[2],
      engineOn,
    });
    vehicleAccess.set(v.id, (seat, side = 1) => {
      const door = VEHICLE_DEFINITIONS[v.model].seats[seat]?.door;
      if (!door) return null;
      const point = {
        x: p.x + side * door[0] * Math.cos(p.yaw) + door[2] * Math.sin(p.yaw),
        y: door[1],
        z: p.z - side * door[0] * Math.sin(p.yaw) + door[2] * Math.cos(p.yaw),
      };
      const floor = exitFloor(p, point.x, point.z);
      if (floor === null) return null;
      point.y += floor;
      const blocked = world.intersectionWithShape(
        point,
        { x: 0, y: 0, z: 0, w: 1 },
        new rapier.Capsule(0.42, 0.34),
        rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined,
        undefined,
        rb,
        standsInTheWay,
      );
      if (blocked || tooDeep(point.x, point.z)) return null;
      return [point.x, point.y, point.z];
    });
    vehicleWalkClear.set(v.id, (from, to) => {
      const dx = to[0] - from[0];
      const dz = to[2] - from[2];
      const distance = Math.hypot(dx, dz);
      // The boarding path's intermediate corners are X/Z waypoints. Follow the grade when
      // checking clearance around a parked car, without reaching through a deck from below.
      const start = roadHeight(from[0], from[2], p.y);
      const end = roadHeight(to[0], to[2], p.y);
      const y0 = start === null ? from[1] : start + 0.93;
      const y1 = end === null ? to[1] : end + 0.93;
      if (Math.abs(from[1] - y0) > 1 || Math.abs(to[1] - y1) > 1) return false;
      return (
        distance <= 0.05 ||
        !world.castShape(
          { x: from[0], y: y0, z: from[2] },
          { x: 0, y: 0, z: 0, w: 1 },
          { x: dx / distance, y: (y1 - y0) / distance, z: dz / distance },
          new rapier.Capsule(0.42, 0.3),
          0.02,
          distance,
          true,
          rapier.QueryFilterFlags.EXCLUDE_SENSORS,
          undefined,
          undefined,
          undefined,
          standsInTheWay,
        )
      );
    });
    vehicleExits.set(v.id, () => {
      const capsule = new rapier.Capsule(0.42, 0.34);
      for (const [side, back] of [
        [1.7, 0],
        [-1.7, 0],
        [0, -3],
        [0, 3],
        [2.8, -3],
        [-2.8, -3],
      ]) {
        const x = p.x + side! * Math.cos(p.yaw) + back! * Math.sin(p.yaw);
        const z = p.z - side! * Math.sin(p.yaw) + back! * Math.cos(p.yaw);
        const floor = exitFloor(p, x, z);
        if (floor === null) continue;
        const candidate = { x, y: floor + 0.93, z };
        const blocked = world.intersectionWithShape(
          candidate,
          { x: 0, y: 0, z: 0, w: 1 },
          capsule,
          rapier.QueryFilterFlags.EXCLUDE_SENSORS,
          undefined,
          undefined,
          rb,
          standsInTheWay,
        );
        if (!blocked && !tooDeep(x, z)) return [x, candidate.y, z] as [number, number, number];
      }
      return null;
    });
  }, -1);
  return (
    <>
      <RigidBody
        ref={body}
        type="kinematicPosition"
        colliders={false}
        position={[spawn.current.x, spawn.current.y, spawn.current.z]}
        rotation={[0, spawn.current.yaw, 0]}
        userData={{ rideId: v.id }}
        name={`ride-${v.id}`}
      >
        <CuboidCollider
          args={bounds.half}
          position={[0, bounds.centerY, 0]}
          collisionGroups={interactionGroups(2, [1])}
        />
      </RigidBody>
      <group
        ref={visual}
        name={`ride-visual-${v.id}`}
        position={[spawn.current.x, spawn.current.y, spawn.current.z]}
        rotation={[0, spawn.current.yaw, 0]}
      >
        {(keepModel || nearby) &&
          (v.model === "bromo-jeep" ? (
            <Hardtop id={v.id} color={v.color} cabin={cabin} lightsEnabled={lightsEnabled} />
          ) : (
            <VehicleModel
              vehicle={v}
              streamDetails={!keepModel}
              kind={v.model}
              color={v.color}
              emptyBed
              cargoOpen={!!cartons && v.model === "truck" && !v.occupants.length}
              cabin={cabin}
              lightsEnabled={lightsEnabled}
            />
          ))}
        {cartons && (
          <group
            position={
              v.model === "truck" ? [0, 0.97, -2.35] : [0, 0.69, v.model === "viar" ? -0.9 : -1.55]
            }
          >
            <StyledBatch items={cartons} />
          </group>
        )}
      </group>
    </>
  );
}

// Stable fallback for the zustand selector (a fresh [] per call loops React).
const NO_VEHICLES: RideVehicle[] = [];

export function PlayerVehicles({
  bromo = false,
  airport = false,
}: { bromo?: boolean; airport?: boolean } = {}) {
  const { world, rapier } = useRapier();
  useEffect(() => {
    const findYaw = (model: VehicleKind) => {
      const { playerPos, playerYaw } = useGame.getState();
      const previous = useMobility.getState().vehicles?.find((v) => v.mine && v.personal);
      // Align the vehicle with the narrow garage aisle, even if the player faces a side wall.
      const { inside, data } = useGang.getState();
      const bay = inside !== null && data ? homeBay(data) : null;
      const heading =
        bay && inBay(bay, playerPos[0], playerPos[2], 2.25) ? (bay.sign * Math.PI) / 2 : playerYaw;
      return findSummonYaw(
        { world, rapier },
        model,
        playerPos,
        heading,
        previous?.id,
        tourRegion(playerPos[0], playerPos[2])
          ? (x, z) => tourRegion(x, z) && !tooDeep(x, z)
          : inMandalika(playerPos[0], playerPos[2])
            ? onCircuitLand
            : inAirport(playerPos[0], playerPos[2])
              ? airportRoad
              : inBromo(playerPos[0], playerPos[2])
                ? (x, z) => canSummon(x, z, model)
                : isGangPosition,
        tourRegion(playerPos[0], playerPos[2])
          ? (x, z) => roadLevel(x, z) ?? offRoadLevel(x, z) ?? playerPos[1] - 0.83
          : inBromo(playerPos[0], playerPos[2])
            ? elevation
            : undefined,
      );
    };
    summonSpace.findYaw = findYaw;
    return () => {
      if (summonSpace.findYaw === findYaw) delete summonSpace.findYaw;
    };
  }, [world, rapier]);
  const vehicles = useMobility((s) => s.vehicles ?? NO_VEHICLES);
  const engines = useMemo(createNearbyEngines, []);
  useEffect(() => {
    document.addEventListener("visibilitychange", engines.stop);
    return () => {
      document.removeEventListener("visibilitychange", engines.stop);
      engines.stop();
    };
  }, [engines]);
  useFrame(({ camera, clock }) => {
    if (!engines.due(clock.elapsedTime)) return;
    const { playerPos, inside } = useGame.getState();
    const nearby = vehicles.flatMap((v) => {
      const box = renderedVehicleMotion.get(v.id)?.gearbox;
      const pose = renderedVehicles.get(v.id);
      if (!box || !pose || v.occupants.some((s) => s.connectionId === connectionId)) return [];
      const rpm = remoteEngineRpm(v, box.rpm);
      return rpm === undefined ? [] : [{ id: v.id, model: v.model, pose, box, rpm }];
    });
    engines.update(nearby, playerPos, camera.matrixWorld.elements, !!inside);
  });
  const arrival = useContext(ArrivalContext);
  const destination = arrival && arrivalPosition();
  const cabinId = useVehicleInput((s) => s.cabinVehicleId);
  const cargoId = useDelivery((s) => s.rideId);
  const held = useDelivery((s) => s.inHand);
  const parcels = useWarung(
    (s) =>
      s.data?.delivery?.orders.reduce(
        (total, order) =>
          order.assignedSelf && order.status === "IN_TRANSIT" && order.id !== held
            ? total + order.boxes
            : total,
        0,
      ) ?? 0,
  );
  const servicing = useWorkshop((s) => s.service?.id);
  useEffect(() => {
    for (const id of Object.keys(useDents.getState()))
      if (id.startsWith("ride-") && !vehicles.some((v) => id === `ride-${v.id}`)) repairVehicle(id);
  }, [vehicles]);
  return (
    <>
      {vehicles
        .filter((v) => bromo || v.model !== "bromo-jeep")
        .map((v) => (
          <ArrivalContext.Provider
            key={v.id}
            value={
              destination && vehicleNearby(vehicleJumps.get(v.id) ?? v.pose, destination)
                ? arrival
                : null
            }
          >
            <ParkedVehicle
              vehicle={v}
              parcels={cargoId === v.id ? parcels : 0}
              bromo={bromo}
              airport={airport}
              cabin={v.id === cabinId && servicing !== v.id}
            />
          </ArrivalContext.Provider>
        ))}
      <TireEffects vehicles={vehicles} />
      <NitroTrails />
      {!LOW_QUALITY && <RideBlur />}
      <ImpactBurst />
    </>
  );
}
