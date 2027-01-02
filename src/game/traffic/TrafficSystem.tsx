/** @jsxImportSource @/game/jsx */
import { setSolid } from "@/game/physics/solid";
import { updatePatrolAlert } from "./police";
import { Patrol, patrolBumps, patrolPose, chaseTarget } from "./pursuit";
import { renderedVehicles } from "../vehicles/runtime";
import { PoliceCheckpoint } from "./PoliceScene";
import { PatrolOfficers } from "./PoliceOfficers";
import { CITY_ROUTES, isPatrol, nearCircuit } from "./city-routes";
import { AMBIENT_FLEET, rareCar } from "./fleet";
import { repairVehicle, useDents } from "../vehicles/damage";
import { StreetPolice } from "../npc/Passers";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { mobilityNow, useMobility } from "../mobility/store";
import { crossingStopGap, pedestrianStopGap } from "./crossing-stop";
import { junctionAdmission } from "./junctions";
import { trafficWindow } from "./traffic-window";
import type { VehicleKind } from "./traffic-math";
import { queuedLane, clearanceAt, validRoadPose, stalled } from "./route-safety";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import {
  CuboidCollider,
  RigidBody,
  interactionGroups,
  type RapierRigidBody,
} from "@react-three/rapier";
import {
  TRAFFIC_LANES,
  DELIVERY_IN,
  DELIVERY_OUT,
  INTERSECTIONS,
  pathLength,
  samplePath,
  type TrafficLane,
} from "../world/outdoor-layout";
import {
  smoothVehicleYaw,
  approachSpeed,
  vehicleOverlaps,
  vehicleYaw,
  impactVelocity,
  skidOf,
  canImpact,
  driverClearance,
  vehicleGapAhead,
} from "./traffic-math";
import {
  trafficActors,
  trafficVehicles,
  trafficAudio,
  incidentTrafficZones,
  solidTrafficBlocked,
} from "./traffic-runtime";
import {
  followDistance,
  getSyncedVehicle,
  getTrafficHandoff,
  isTrafficHost,
  maybePublishTraffic,
  trafficDistances,
} from "./traffic-sync";
import { VehicleModel } from "./VehicleModel";
import { circuitTarget } from "./traffic-protocol";

import { useOps } from "@/state/ops-store";
import { useGame } from "@/state/game-store";
import { LOW_QUALITY } from "@/game/engine/quality";
import { getActiveChannel, playerId, remoteStates } from "@/net/useWorldChannel";

/** Keep distant cars in the simulation without mounting their meshes. */
const MESH_CULL = LOW_QUALITY ? 48 : 100;
function meshInRange(x: number, z: number) {
  const p = useGame.getState().playerPos;
  return Math.hypot(x - p[0]!, z - p[2]!) < MESH_CULL;
}

const remoteHitAt = new Map<string, number>();

/** Same 160 m sight radius the early recycle uses, for the local player, NPC actors and remote players. */
function unseen(p: { x: number; z: number }) {
  for (const actor of trafficActors.values()) {
    const a = actor.position();
    if (a && Math.hypot(a.x - p.x, a.z - p.z) <= 160) return false;
  }
  for (const a of remoteStates.values()) if (Math.hypot(a.x - p.x, a.z - p.z) <= 160) return false;
  // Drivers: the player's body may not follow the car it rides.
  for (const a of renderedVehicles.values())
    if (Math.hypot(a.x - p.x, a.z - p.z) <= 160) return false;
  return true;
}

function VehicleController({
  id,
  lane,
  offset = 0,
  color,
  delivery = false,
  kind = "car",
  variant,
  rare,
}: {
  id: string;
  lane: TrafficLane;
  offset?: number;
  color: string;
  delivery?: boolean;
  kind?: VehicleKind;
  variant?: import("../assets/vehicles").VehicleKind;
  rare?: NonNullable<ReturnType<typeof rareCar>>["variant"] | undefined;
}) {
  const circuit = lane.id.startsWith("jakarta-") || lane.id === "jalan-lingkar";
  const window = useMemo(
    () => (circuit ? { start: 0, end: pathLength(lane.points) } : trafficWindow(lane)),
    [circuit, lane],
  );
  const vehicleKind = delivery ? "truck" : kind;
  const half = VEHICLE_DEFINITIONS[delivery ? "van" : (variant ?? kind)].collision.half;
  const footprint = { halfWidth: half[0], halfLength: half[2] };
  const body = useRef<RapierRigidBody>(null);
  const visual = useRef<Group>(null);
  const patrol = useMemo(() => (isPatrol(id) ? new Patrol() : null), [id]);
  const wasHost = useRef(false);
  const previousRemoteRoute = useRef("");
  const initial = samplePath(lane.points, offset);
  const [draw, setDraw] = useState(false);
  const pendingSpawn = useRef(true);
  /** A recycled car may only reappear where no player can see it. */
  const needsCover = useRef(false);
  const retryAt = useRef(0);
  const watch = useRef({ x: initial.x, z: initial.z, seconds: 0 });
  const yieldToDriver = useRef({ until: 0 });
  const distance = useRef(offset),
    speed = useRef(0),
    brakeUntil = useRef(0),
    previousPhase = useRef("away"),
    lastYaw = useRef(vehicleYaw(initial.dx, initial.dz));
  useEffect(() => {
    if (body.current) setSolid(body.current, false);
  }, []);
  useEffect(
    () => () => {
      trafficVehicles.delete(id);
      trafficDistances.delete(id);
      patrolBumps.delete(id);
      if (lane.id.startsWith("jakarta-")) repairVehicle(id);
    },
    [id, lane],
  );
  useFrame(({ clock }, raw) => {
    const rb = body.current;
    if (!rb) return;
    const dt = Math.min(raw, 0.05),
      now = clock.elapsedTime;
    let phase = useOps.getState().truck;
    const host = isTrafficHost();
    const synced = host ? null : getSyncedVehicle(id);
    if (host && !wasHost.current) {
      retryAt.current = 0;
      const seed = getTrafficHandoff(id);
      if (patrol) patrol.adopt(seed?.pursuit);
      if (seed) {
        distance.current = seed.distance;
        speed.current = seed.speed;
        pendingSpawn.current = true;
        previousPhase.current = useOps.getState().truck;
      }
      phase = useOps.getState().truck;
    }
    wasHost.current = host;
    const routeId = delivery ? (phase === "leaving" ? DELIVERY_OUT.id : DELIVERY_IN.id) : lane.id;
    const hide = (state: "SPAWNING" | "RECOVERING" | "DESPAWNING" = "DESPAWNING") => {
      if (draw) setDraw(false);
      setSolid(rb, false);
      trafficVehicles.delete(id);
      if (host && state !== "SPAWNING") repairVehicle(id);
      if (host)
        trafficDistances.set(id, {
          distance: distance.current,
          speed: 0,
          active: false,
          rare,
          routeId,
          state,
        });
    };
    const show = (x: number, z: number, y = 0) => {
      const near = meshInRange(x, z);
      // Render at the sampled road position even on frames between Rapier steps.
      if (near && visual.current) {
        visual.current.position.set(x, y, z);
        visual.current.rotation.y = lastYaw.current;
      }
      if (near !== draw) setDraw(near);
      setSolid(rb, true);
    };
    const clear = (p: typeof initial) =>
      clearanceAt(
        { ...p, speed: 0, ...footprint },
        [...trafficVehicles]
          .filter(([key]) => key !== id)
          .map(([, v]) => v)
          .concat([...incidentTrafficZones.values()]),
        [...trafficActors.values()]
          .flatMap((a) => {
            const p = a.position();
            return p ? [p] : [];
          })
          .concat([...remoteStates.values()].map((p) => ({ x: p.x, y: p.y, z: p.z }))),
      );

    if (patrol) {
      const bump = patrolBumps.get(id);
      if (bump) patrolBumps.delete(id);
      const at = mobilityNow();
      const car = trafficVehicles.get(id);
      if (host && bump && car) patrol.start(bump, car, at);
      if (host && patrol.state) {
        const current = patrol.state;
        const anchor = samplePath(lane.points, distance.current);
        const home = {
          x: anchor.x,
          y: 0,
          z: anchor.z,
          yaw: vehicleYaw(anchor.dx, anchor.dz),
          speed: 0,
        };
        const target = chaseTarget(
          current,
          useMobility.getState().vehicles ?? [],
          renderedVehicles,
        );
        speed.current = patrol.step(target, home, speed.current, at, dt, (a, b) =>
          solidTrafficBlocked({ ...a, ...footprint }, { ...b, ...footprint }, id),
        );
        if (!patrol.state) {
          pendingSpawn.current = true;
          repairVehicle(id);
        }
      }
      const chase = host ? patrol.state : synced?.pursuit;
      if (chase) {
        if (synced) {
          speed.current = synced.speed;
          distance.current = synced.distance;
          previousRemoteRoute.current = "";
        }
        const bodyPos = rb.translation();
        const snap = Math.hypot(bodyPos.x - chase.x, bodyPos.z - chase.z) > 10;
        const blend = host || snap ? 1 : 1 - Math.exp(-15 * dt);
        const position = {
          x: bodyPos.x + (chase.x - bodyPos.x) * blend,
          y: bodyPos.y + (chase.y - bodyPos.y) * blend,
          z: bodyPos.z + (chase.z - bodyPos.z) * blend,
        };
        if (snap) rb.setTranslation(position, true);
        else rb.setNextKinematicTranslation(position);
        const yaw = host || snap ? chase.yaw : smoothVehicleYaw(lastYaw.current, chase.yaw, dt);
        lastYaw.current = yaw;
        show(position.x, position.z, position.y);
        rb.setNextKinematicRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
        trafficVehicles.set(id, {
          ...patrolPose({ ...chase, ...position, yaw }, speed.current),
          kind: "car",
          visualKind: "sedan",
          ...footprint,
        });
        if (host)
          trafficDistances.set(id, {
            distance: distance.current,
            speed: speed.current,
            routeId,
            active: true,
            state: speed.current > 0.05 ? "MOVING" : "WAITING",
            pursuit: { ...chase },
          });
        return;
      }
    }
    // Follower: ikut snapshot host (posisi + truk phase sudah di-apply di traffic-sync).
    if (!host) {
      if (!synced) {
        hide();
        return;
      }
      if (synced.active === false) {
        previousRemoteRoute.current = "";
        hide();
        return;
      }
      const route =
        lane.id === synced.routeId
          ? lane
          : [DELIVERY_IN, DELIVERY_OUT].find((r) => r.id === synced.routeId);
      if (!route) {
        hide();
        return;
      }
      const total = pathLength(route.points);
      const target =
        circuit && previousRemoteRoute.current === route.id
          ? circuitTarget(distance.current, synced.distance, total)
          : synced.distance;
      if (previousRemoteRoute.current !== route.id || target < distance.current - 12) {
        // Recycling is a new spawn, not a sweep across the whole town from the old endpoint.
        // An existing wreck is already beside the other car when an observer joins.
        if (!useDents.getState()[id] && !clear(samplePath(route.points, synced.distance))) {
          hide();
          return;
        }
        distance.current = synced.distance;
        previousRemoteRoute.current = route.id;
      }
      if (delivery && phase === "away") {
        hide();
        trafficVehicles.delete(id);
        if (host) trafficDistances.delete(id);
        rb.setTranslation({ x: -80, y: 0, z: 18.4 }, true);
        speed.current = 0;
        return;
      }
      const previousDistance = distance.current;
      const progress = followDistance(
        previousDistance,
        target,
        circuit ? Infinity : total,
        dt,
        synced.speed,
      );
      distance.current = circuit ? progress % total : progress;
      speed.current = !circuit && progress >= total ? 0 : synced.speed;
      const from = {
        ...samplePath(route.points, previousDistance),
        speed: speed.current,
        ...footprint,
      };
      // A moving host snapshot can still be extrapolating as the local player steps into the lane.
      const player = trafficActors.get("player")?.position();
      const room = Math.min(
        driverClearance(from, trafficVehicles, yieldToDriver.current, now),
        player ? pedestrianStopGap(from, player) : Infinity,
      );
      if (
        progress - previousDistance > room ||
        solidTrafficBlocked(
          from,
          { ...samplePath(route.points, distance.current), speed: speed.current, ...footprint },
          id,
        )
      ) {
        distance.current = previousDistance;
        speed.current = 0;
      }
      const next = { ...samplePath(route.points, distance.current), speed: speed.current };
      if (Math.hypot(next.x - rb.translation().x, next.z - rb.translation().z) > 10)
        rb.setTranslation({ x: next.x, y: 0, z: next.z }, true);
      else rb.setNextKinematicTranslation({ x: next.x, y: 0, z: next.z });
      pendingSpawn.current = false;
      previousPhase.current = phase;
      if (Math.hypot(next.dx, next.dz) > 0.01)
        lastYaw.current = smoothVehicleYaw(lastYaw.current, vehicleYaw(next.dx, next.dz), dt);
      show(next.x, next.z);
      const yaw = lastYaw.current;
      rb.setNextKinematicRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
      trafficVehicles.set(id, {
        ...next,
        kind: vehicleKind,
        visualKind: delivery ? "van" : (variant ?? kind),
        ...footprint,
      });
      return;
    }

    if (delivery && phase === "away") {
      hide();
      pendingSpawn.current = true;
      trafficVehicles.delete(id);
      // Keep the inactive entity in authoritative snapshots.
      rb.setTranslation({ x: -80, y: 0, z: 18.4 }, true);
      speed.current = 0;
      previousPhase.current = phase;
      return;
    }
    const route = delivery ? (phase === "leaving" ? DELIVERY_OUT : DELIVERY_IN) : lane;
    if (delivery && phase !== previousPhase.current) {
      if (phase === "incoming" || phase === "leaving") distance.current = 0;
      previousPhase.current = phase;
    }
    const total = pathLength(route.points);
    if (pendingSpawn.current) {
      if (now < retryAt.current) return;
      hide("SPAWNING");
      let start = samplePath(route.points, distance.current);
      if (!useDents.getState()[id] && !validRoadPose({ ...start, speed: 0 }, true)) {
        distance.current = 0;
        start = samplePath(route.points, 0);
      }
      if (
        !useDents.getState()[id] &&
        (!validRoadPose({ ...start, speed: 0 }, true) ||
          !clear(start) ||
          (!delivery && !patrol && queuedLane({ ...start, speed: 0 }, trafficVehicles.values())))
      ) {
        retryAt.current = now + 0.5;
        return;
      }
      if (needsCover.current && !unseen(start)) {
        retryAt.current = now + 0.5;
        return;
      }
      needsCover.current = false;
      rb.setTranslation({ x: start.x, y: 0, z: start.z }, true);
      lastYaw.current = vehicleYaw(start.dx, start.dz);
      rb.setRotation(
        { x: 0, y: Math.sin(lastYaw.current / 2), z: 0, w: Math.cos(lastYaw.current / 2) },
        true,
      );
      pendingSpawn.current = false;
      watch.current = { x: start.x, z: start.z, seconds: 0 };
      show(start.x, start.z);
    }
    const pose = {
      ...samplePath(route.points, distance.current),
      speed: speed.current,
      kind: vehicleKind,
      ...footprint,
    };
    const damage = useDents.getState()[id];
    if (damage) {
      const age = mobilityNow() - damage.at;
      if (!delivery && damage.power >= 0.7 && age >= 9000) {
        hide("RECOVERING");
        pendingSpawn.current = true;
        needsCover.current = true;
        retryAt.current = now + 1.5;
        distance.current = circuit
          ? (distance.current + window.end / 2) % window.end
          : window.start;
        speed.current = 0;
        return;
      }
      if (age < (damage.power >= 0.7 ? 9000 : 1400)) {
        speed.current = 0;
        brakeUntil.current = now + 0.1;
      }
    }
    let target = route.speed;
    let pedestrianGap = Infinity;
    const signalGap = crossingStopGap(pose, mobilityNow(), 6);
    const junctionGap = junctionAdmission.clearance(id, pose, trafficVehicles, signalGap);
    let queueHold = Number.isFinite(junctionGap);
    target = Math.min(target, Math.sqrt(12 * Math.max(0, junctionGap - 0.5)));
    if (
      Math.abs(pose.x) < 19 ||
      INTERSECTIONS.some((n) => Math.hypot(n.x - pose.x, n.z - pose.z) < 9)
    )
      target = Math.min(target, 3.5);
    if (delivery && (pose.z < 17 || (phase === "incoming" && distance.current > total - 13)))
      target = 1.8;
    const signalSpeed = Math.sqrt(12 * signalGap);
    if (signalSpeed <= target) {
      target = signalSpeed;
      queueHold = true;
    }
    if (delivery && phase === "loading") target = 0;
    if (now < brakeUntil.current) target = 0;
    const room = driverClearance(pose, trafficVehicles, yieldToDriver.current, now);
    const driverLimit = Math.sqrt(12 * room);
    if (driverLimit < target) {
      target = driverLimit;
      queueHold = true;
    }
    for (const [otherId, v] of trafficVehicles) {
      if (otherId === id || otherId.startsWith("ride-")) continue;
      const limit = Math.sqrt(12 * Math.max(0, vehicleGapAhead(pose, v) - 0.8));
      if (limit < target) {
        target = limit;
        queueHold = true;
      }
    }
    for (const actor of trafficActors.values()) {
      const p = actor.position();
      if (!p) continue;
      pedestrianGap = Math.min(pedestrianGap, pedestrianStopGap(pose, p));
      if (speed.current > 0.2 && vehicleOverlaps(p, pose) && actor.hit(pose, now)) {
        brakeUntil.current = now + 1.1;
        target = 0;
        trafficAudio.emit("pedestrian", p, pose);
      }
    }
    // Host: rem + tabrak pemain remote (posisi dari net state).
    if (host) {
      const kind = vehicleKind;
      for (const [rid, p] of remoteStates) {
        if (rid === playerId) continue;
        pedestrianGap = Math.min(pedestrianGap, pedestrianStopGap(pose, p));
        const last = remoteHitAt.get(rid) ?? -Infinity;
        if (speed.current > 0.2 && vehicleOverlaps(p, { ...pose, kind }) && canImpact(now, last)) {
          remoteHitAt.set(rid, now);
          brakeUntil.current = now + 1.1;
          target = 0;
          const v = impactVelocity(p, { ...pose, kind, speed: speed.current });
          const ch = getActiveChannel();
          if (ch)
            void ch.send({
              type: "broadcast",
              event: "traffic-hit",
              payload: { to: rid, vx: v.x, vz: v.z, vy: v.y, kind },
            });
          trafficAudio.emit("pedestrian", p, pose);
        }
      }
    }
    const pedestrianLimit = Math.sqrt(12 * pedestrianGap);
    if (pedestrianLimit <= target) {
      target = pedestrianLimit;
      queueHold = true;
    }
    if (
      stalled(
        watch.current,
        rb.translation(),
        !queueHold && !(delivery && phase === "loading") && now >= brakeUntil.current,
        dt,
      )
    ) {
      // A tiny, clear forward correction can recover an exhausted/degenerate path sample.
      const forward = samplePath(route.points, Math.min(total, distance.current + 0.25));
      const actual = rb.translation();
      if (
        target > 0 &&
        Math.hypot(forward.x - actual.x, forward.z - actual.z) < 0.5 &&
        validRoadPose({ ...forward, speed: 0 }) &&
        clear(forward)
      ) {
        distance.current = Math.min(total, distance.current + 0.25);
        rb.setTranslation({ x: forward.x, y: 0, z: forward.z }, true);
        watch.current = { x: forward.x, z: forward.z, seconds: 0 };
      } else {
        // No safe local recovery: remove before recycling at the off-world route anchor.
        const anchors = [0, Math.max(0, total - 8)]
          .map((d) => ({ d, p: samplePath(route.points, d) }))
          .filter(
            ({ p }) =>
              Math.max(Math.abs(p.x), Math.abs(p.z)) > 260 &&
              validRoadPose({ ...p, speed: 0 }, true) &&
              clear(p),
          )
          .sort(
            (a, b) =>
              Math.hypot(a.p.x - actual.x, a.p.z - actual.z) -
              Math.hypot(b.p.x - actual.x, b.p.z - actual.z),
          );
        hide("RECOVERING");
        pendingSpawn.current = true;
        needsCover.current = true;
        retryAt.current = now + 1;
        distance.current = anchors[0]?.d ?? 0;
        speed.current = 0;
        return;
      }
    }
    if (target === 0 && speed.current > 1 && now >= brakeUntil.current)
      trafficAudio.emit("brake", pose);
    const skid = skidOf(speed.current, target);
    speed.current = approachSpeed(speed.current, target, dt);
    if (skid) trafficAudio.emit("skid", pose);
    const stop = Math.min(signalGap, junctionGap, room, pedestrianGap);
    const advance = Math.min(speed.current * dt, stop);
    if (advance >= stop) speed.current = 0;
    const nextDistance = Math.min(total, distance.current + advance);
    if (
      solidTrafficBlocked(
        pose,
        {
          ...samplePath(route.points, nextDistance),
          speed: speed.current,
          ...footprint,
        },
        id,
      )
    ) {
      speed.current = 0;
      queueHold = true;
    } else distance.current = nextDistance;
    const at = (d: number) => samplePath(route.points, d);
    const recycleEarly =
      !delivery &&
      distance.current >= window.end &&
      unseen(at(distance.current)) &&
      unseen(at(window.start));
    if (distance.current >= total || recycleEarly) {
      if (circuit) {
        distance.current %= total;
      } else if (delivery) {
        if (phase === "incoming") useOps.getState().setTruck("loading");
        else if (phase === "leaving") useOps.getState().setTruck("away");
        speed.current = 0;
      } else {
        // Finite routes retire; repeating routes respawn only after clearance at their anchor.
        hide();
        pendingSpawn.current = true;
        needsCover.current = true;
        retryAt.current = lane.loop ? now + 0.25 : Infinity;
        distance.current = unseen(at(window.start)) ? window.start : 0;
        speed.current = 0;
        return;
      }
    }
    const next = { ...samplePath(route.points, distance.current), speed: speed.current };
    if (Math.hypot(next.x - pose.x, next.z - pose.z) > 10)
      rb.setTranslation({ x: next.x, y: 0, z: next.z }, true);
    else rb.setNextKinematicTranslation({ x: next.x, y: 0, z: next.z });
    // Model +Z = depan; simpan yaw saat diam agar tidak spin di ujung jalur.
    if (Math.hypot(next.dx, next.dz) > 0.01)
      lastYaw.current = smoothVehicleYaw(lastYaw.current, vehicleYaw(next.dx, next.dz), dt);
    show(next.x, next.z);
    const yaw = lastYaw.current;
    rb.setNextKinematicRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
    trafficVehicles.set(id, {
      ...next,
      kind: vehicleKind,
      visualKind: delivery ? "van" : (variant ?? kind),
      skid,
      ...footprint,
    });
    if (host)
      trafficDistances.set(id, {
        distance: distance.current,
        speed: speed.current,
        routeId: route.id,
        rare,
        active: true,
        state:
          delivery && phase === "loading" ? "PARKED" : speed.current > 0.05 ? "MOVING" : "WAITING",
      });
  });
  return (
    <>
      <RigidBody
        ref={body}
        userData={{ trafficId: id }}
        type="kinematicPosition"
        colliders={false}
        position={[initial.x, 0, initial.z]}
        rotation={[0, lastYaw.current, 0]}
      >
        <CuboidCollider
          args={VEHICLE_DEFINITIONS[delivery ? "van" : (variant ?? kind)].collision.half}
          position={[
            0,
            VEHICLE_DEFINITIONS[delivery ? "van" : (variant ?? kind)].collision.centerY,
            0,
          ]}
          collisionGroups={interactionGroups(2, [1])}
        />
      </RigidBody>
      <group ref={visual} name={`vehicle-${id}`}>
        {draw && (
          <VehicleModel
            trafficId={id}
            patrol={!!patrol}
            color={color}
            kind={delivery ? "van" : (variant ?? kind)}
            rider
          />
        )}
      </group>
    </>
  );
}

/** Chosen once per visit, so a car never changes model in front of the player. */
function CityCar(car: (typeof CITY_ROUTES)[number]["cars"][number] & { lane: TrafficLane }) {
  const [rare] = useState(() =>
    isPatrol(car.id) || car.variant === "angkot"
      ? undefined
      : rareCar(car.id, mobilityNow(), getTrafficHandoff(car.id)),
  );
  return <VehicleController {...car} {...rare} rare={rare?.variant} />;
}

/** Only the host selects active circuits, including ones near a remote player. */
function CityTraffic() {
  const [routes, setRoutes] = useState<typeof CITY_ROUTES>([]);
  const checkAt = useRef(0);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < checkAt.current) return;
    checkAt.current = clock.elapsedTime + 0.4;
    const host = isTrafficHost();
    const [x, , z] = useGame.getState().playerPos;
    const next = CITY_ROUTES.filter((r) => {
      if (!host) return !!getTrafficHandoff(r.cars[0]!.id);
      const first = r.cars[0]!.id;
      if (
        isPatrol(first) &&
        (trafficDistances.get(first) ?? getTrafficHandoff(first))?.pursuit?.driver
      )
        return true;
      const margin = routes.includes(r) ? 185 : 135;
      if (nearCircuit(r, x, z, margin)) return true;
      for (const p of remoteStates.values()) if (nearCircuit(r, p.x, p.z, margin)) return true;
      return false;
    });
    if (next.length !== routes.length || next.some((r, i) => routes[i] !== r)) setRoutes(next);
  });
  return routes.flatMap(({ lane, cars }) =>
    cars.map((car) => <CityCar key={car.id} lane={lane} {...car} />),
  );
}

function TrafficPublisher() {
  const host = useRef(false);
  useEffect(() => () => junctionAdmission.clear(), []);
  useFrame(() => {
    const next = isTrafficHost();
    if (next !== host.current) junctionAdmission.clear();
    host.current = next;
    updatePatrolAlert(playerId);
    maybePublishTraffic(performance.now());
  });
  return null;
}

export function TrafficSystem() {
  return (
    <>
      <StreetPolice />
      <PoliceCheckpoint />
      <PatrolOfficers />
      <CityTraffic />
      {AMBIENT_FLEET.map(({ lane, ...car }) => (
        <VehicleController key={car.id} {...car} lane={TRAFFIC_LANES[lane]!} />
      ))}
      <VehicleController id="delivery" lane={DELIVERY_IN} color="#5f7a66" delivery />
      <TrafficPublisher />
    </>
  );
}
