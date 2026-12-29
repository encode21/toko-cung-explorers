/** @jsxImportSource @/game/jsx */
import { updateVisible } from "./visual-matrices";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import type { Group } from "three";
import { setSolid } from "@/game/physics/solid";
import { mobilityNow } from "../mobility/store";
import { crossingStopGap } from "../traffic/crossing-stop";
import { junctionAdmission } from "../traffic/junctions";
import { fleetClocks, fleetHandoff, isTrafficHost } from "../traffic/traffic-sync";
import { vehiclesOverlap } from "../traffic/traffic-math";
import { trafficVehicles } from "@/game/traffic/traffic-runtime";
import { LOW_QUALITY } from "@/game/engine/quality";
import { useGame } from "@/state/game-store";
import { BusModel } from "./BusModel";
import { LrtFleet } from "./LrtFleet";
import { busNow, busTimetable, useBusService } from "./bus-service";
import { BRT_FLEET, brtLineOf, brtPose } from "./transjakarta";
import { useBusRide } from "./bus-ride";
import { CITY_FLEET, fleetPose, fleetVehicle, followFleetClock, stepFleetDelay } from "./bus-fleet";

/** Phones draw a fleet bus only near the player; its collider and traffic pose stay live. */
const DRAW_RANGE = LOW_QUALITY ? 70 : 160;

function FleetBus({ id, shift }: { id: string; shift: number }) {
  const group = useRef<Group>(null);
  const body = useRef<RapierRigidBody>(null);
  const delay = useRef({ at: 0, lag: 0 });
  const playback = useRef<number | undefined>(undefined);
  const wheels = useRef({ wheelAngle: 0, steer: 0, door: 0 });
  useEffect(
    () => () => {
      trafficVehicles.delete(id);
      fleetClocks.delete(id);
    },
    [id],
  );
  useFrame((_, dt) => {
    const brt = id.startsWith("tj-");
    const host = !brt && isTrafficHost();
    const remote = brt || (host && delay.current.at) ? undefined : fleetHandoff(id);
    const rb = body.current;
    const hide = () => {
      playback.current = undefined;
      if (rb?.isValid()) setSolid(rb, false);
      if (group.current) group.current.visible = false;
      trafficVehicles.delete(id);
      fleetClocks.delete(id);
    };
    if (
      !useBusService.getState().synced ||
      (brt ? useBusRide.getState().scheduled === shift : !host && !remote)
    ) {
      delay.current.at = 0;
      hide();
      return;
    }
    const now = busNow(),
      timetable = busTimetable();
    let pace = remote?.pace ?? 1,
      time = remote?.time ?? now;
    if (host) {
      if (!delay.current.at) delay.current.lag = now - time;
      const current = trafficVehicles.get(id);
      const signal = current ? crossingStopGap(current, mobilityNow(), 3) : Infinity;
      const junction = current
        ? junctionAdmission.clearance(id, current, trafficVehicles, signal)
        : Infinity;
      pace = stepFleetDelay(
        delay.current,
        shift,
        now,
        timetable,
        [...trafficVehicles].filter(([other]) => other !== id),
        Math.min(signal, junction),
      );
      time = now - delay.current.lag;
    } else {
      delay.current.at = 0;
      time = followFleetClock(playback.current, time, pace, dt);
    }
    playback.current = time;
    const pose = brt ? brtPose(shift, time) : fleetPose(shift, time, timetable);
    const vehicle = fleetVehicle(pose);
    if (
      host &&
      !trafficVehicles.has(id) &&
      [...trafficVehicles.values()].some((v) => vehiclesOverlap(vehicle, v, 0.4))
    ) {
      // Skip a blocked timetable slot instead of materialising inside an existing queue.
      delay.current.at = 0;
      hide();
      return;
    }
    if (host) fleetClocks.set(id, { id, time: Math.round(time), pace });
    if (rb?.isValid()) setSolid(rb, true);
    wheels.current.wheelAngle = pose.distance / 0.55;
    wheels.current.steer = pose.steer;
    wheels.current.door = pose.door;
    const rotation = { x: 0, y: Math.sin(pose.yaw / 2), z: 0, w: Math.cos(pose.yaw / 2) };
    if (rb?.isValid()) {
      // Teleport on the first frame / after a clock resync instead of sweeping across the city.
      if (Math.hypot(rb.translation().x - pose.x, rb.translation().z - pose.z) > 20) {
        rb.setTranslation({ x: pose.x, y: 0, z: pose.z }, true);
        rb.setRotation(rotation, true);
      } else {
        rb.setNextKinematicTranslation({ x: pose.x, y: 0, z: pose.z });
        rb.setNextKinematicRotation(rotation);
      }
    }
    trafficVehicles.set(id, { ...vehicle, speed: pose.speed * pace });
    const g = group.current;
    if (!g) return;
    const p = useGame.getState().playerPos;
    g.visible = Math.hypot(pose.x - p[0]!, pose.z - p[2]!) < DRAW_RANGE;
    g.position.set(pose.x, 0, pose.z);
    g.rotation.y = pose.yaw;
  });
  return (
    <>
      <RigidBody
        ref={body}
        type="kinematicPosition"
        colliders={false}
        position={[0, -50, 0]}
        name={id}
      >
        <CuboidCollider args={[1.25, 1.5, 5.5]} position={[0, 1.8, 0]} />
      </RigidBody>
      <group updateMatrixWorld={updateVisible} ref={group} name={id} visible={false}>
        <BusModel
          riding
          pose={wheels.current}
          line={id.startsWith("tj-") ? brtLineOf(shift) : undefined}
        />
      </group>
    </>
  );
}

/** Busway-style TransCung buses that run the city loop between rides of the boardable bus. */
export function CityBusFleet() {
  return (
    <>
      {BRT_FLEET.map((shift) => (
        <FleetBus key={shift} id={"tj-" + shift} shift={shift} />
      ))}
      {CITY_FLEET.map((bus) => (
        <FleetBus key={bus.id} id={bus.id} shift={bus.shift} />
      ))}
      <LrtFleet />
    </>
  );
}
