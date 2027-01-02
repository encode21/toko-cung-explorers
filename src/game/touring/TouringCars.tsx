/** @jsxImportSource @/game/jsx */
import { intoBromo, translate } from "./pakis";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { Suspense, useRef, useState, useEffect } from "react";
import type { Group } from "three";
import { useGame } from "@/state/game-store";
import { mobilityNow } from "../mobility/store";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { renderedVehicles } from "../vehicles/runtime";
import { trafficActors, trafficAudio, trafficVehicles } from "../traffic/traffic-runtime";
import { approachSpeed, skidOf, vehicleOverlaps, type VehiclePose } from "../traffic/traffic-math";
import { VehicleModel } from "../traffic/VehicleModel";
import { LOW_QUALITY } from "../engine/quality";
import { carAt, followingSpeed, type Car } from "./traffic";
import { ahead, createTrafficPlan, cruise } from "./traffic-plan";
import { eventAt, holdBefore, laneAt, sites, type RoadEvent } from "./roadside/events";
import { eventKey, useRoadside } from "./roadside/store";

/** Cars shown at once, queues included. */
const SHOWN = LOW_QUALITY ? 4 : 8;
const plan = createTrafficPlan();
const helped = (event: RoadEvent) => useRoadside.getState().helped.includes(eventKey(event));
const eventNear = (seconds: number, x: number, z: number, r: number) => {
  for (const site of sites) {
    if (Math.hypot(site.p[0] - x, site.p[2] - z) > r) continue;
    const event = eventAt(site, seconds);
    if (event) return event;
  }
  return undefined;
};

/** Parked rides and cars held up by this player may stand where the plan puts a car. */
const free = (at: { x: number; z: number }, offset: { x: number; z: number }) =>
  ![...renderedVehicles.values(), ...trafficVehicles.values()].some(
    (v) => Math.hypot(v.x - at.x - offset.x, v.z - at.z - offset.z) < 9,
  );

type Slot = { car: Car; travel: number; speed: number };
export function TouringCars() {
  const [slots, show] = useState<Slot[]>([]);
  const scan = useRef(0);
  const last = useRef<[number, number]>(undefined);
  useFrame(({ clock }) => {
    const time = mobilityNow() / 1000;
    // Joining late replays a few minutes of traffic, spread over some frames.
    if (!plan.update(time, 3) || clock.elapsedTime < scan.current) return;
    scan.current = clock.elapsedTime + 0.45;
    const [x, , z] = useGame.getState().playerPos;
    const offset = x < -7400 ? intoBromo : { x: 0, z: 0 };
    const distance = (car: Car, travel: number) => {
      const p = carAt(car, travel);
      return p ? Math.hypot(p.x + offset.x - x, p.z + offset.z - z) : Infinity;
    };
    // After a jump to another place the cars there may already stand close by.
    const arrived = !last.current || Math.hypot(last.current[0] - x, last.current[1] - z) > 120;
    last.current = [x, z];
    const shown = slots
      .map((slot) => ({ slot, d: distance(slot.car, slot.travel) }))
      .filter((s) => s.d < 355);
    const fresh: typeof shown = [];
    for (const { car, speed } of plan.cars.values()) {
      if (shown.some((s) => s.slot.car.id === car.id)) continue;
      const travel = plan.travelOf(car.id, time)!;
      const d = distance(car, travel);
      if (d > (arrived ? 12 : 80) && d < 295 && free(carAt(car, travel)!, offset))
        fresh.push({ slot: { car, travel, speed }, d });
    }
    fresh.sort((a, b) => a.d - b.d);
    for (const car of fresh) {
      if (shown.length < SHOWN) {
        shown.push(car);
        continue;
      }
      // Cars driving away make room for the queue ahead.
      const far = shown.reduce((a, b) => (b.d > a.d ? b : a));
      if (far.d < Math.max(150, car.d + 20)) break;
      shown[shown.indexOf(far)] = car;
    }
    const next = shown.map((s) => s.slot);
    if (next.length !== slots.length || next.some((s, i) => s !== slots[i])) show(next);
  });
  return (
    <>
      {slots.map((slot) => (
        <Suspense key={slot.car.id} fallback={null}>
          <PassingCar slot={slot} />
        </Suspense>
      ))}
    </>
  );
}
function PassingCar({ slot }: { slot: Slot }) {
  const { car } = slot,
    { id, kind, color } = car;
  const { half, centerY } = VEHICLE_DEFINITIONS[kind].collision;
  const near = useRef<RoadEvent>(undefined),
    looked = useRef(-Infinity),
    lane = useRef(2.55),
    drift = useRef(0),
    roll = useRef(0),
    lastYaw = useRef<number>(undefined);
  const group = useRef<Group>(null),
    body = useRef<RapierRigidBody>(null);
  useEffect(() => () => void trafficVehicles.delete(id), [id]);
  useFrame(({ clock }, dt) => {
    const rb = body.current,
      g = group.current;
    if (!g || !rb?.isValid()) return;
    const seconds = mobilityNow() / 1000;
    // A rider this player already helped is gone here, so the cars drive on at once.
    const around = near.current;
    const event = around && !helped(around) ? around : undefined;
    const left = event && ahead(event, car, slot.travel);
    const wanted =
      event && left !== undefined && Math.abs(left) < 60
        ? laneAt(event, car.direction, left)
        : 2.55;
    // An incident can end while the car is beside it, so steer back instead of jumping.
    const turn = g.visible ? Math.min(0.1, dt) * 8 : Infinity;
    const across = Math.max(-turn, Math.min(turn, wanted - lane.current));
    lane.current += across;
    const p = carAt(car, slot.travel, lane.current);
    if (!p) return;
    // The nose leads a lane change and the body leans out of it, as with real steering.
    const moved = slot.speed * Math.min(0.1, dt);
    if (g.visible && moved > 0.005) {
      const angle = Math.atan(Math.max(-0.6, Math.min(0.6, across / moved)));
      drift.current += (angle - drift.current) * (1 - Math.exp(-7 * dt));
    }
    p.yaw += drift.current;
    const turned = p.yaw - (lastYaw.current ?? p.yaw);
    lastYaw.current = p.yaw;
    const rate = Math.atan2(Math.sin(turned), Math.cos(turned)) / Math.max(0.008, dt);
    roll.current +=
      (Math.max(-0.045, Math.min(0.045, rate * slot.speed * 0.011)) - roll.current) *
      (1 - Math.exp(-5 * dt));
    if (seconds - looked.current > 1) {
      looked.current = seconds;
      near.current = eventNear(seconds, p.x, p.z, 140);
    }
    const dx = Math.sin(p.yaw),
      dz = Math.cos(p.yaw);
    let gap = 30;
    let solid = false;
    // Wait at the line until the lane opens. Cars already inside drive on.
    if (event && left !== undefined && left < 120) {
      const hold = holdBefore(event, car.direction, left, slot.speed, seconds, [
        ...renderedVehicles.values(),
        ...trafficVehicles.values(),
      ]);
      if (hold !== undefined) gap = Math.min(gap, hold + 7);
    }
    function check(x: number, z: number) {
      const u = x - p!.x,
        v = z - p!.z,
        ahead = u * dx + v * dz;
      if (ahead > 0 && Math.abs(u * dz - v * dx) < 2.25) {
        gap = Math.min(gap, ahead);
        return ahead < 5.2;
      }
      return false;
    }
    const [x, , z] = useGame.getState().playerPos;
    if (x < -7400) translate(p, intoBromo);
    check(x, z);
    for (const v of renderedVehicles.values()) solid = check(v.x, v.z) || solid;
    for (const [other, v] of trafficVehicles) if (other !== id) solid = check(v.x, v.z) || solid;
    const planned = around && !event ? undefined : plan.travelOf(id, seconds);
    const wantedSpeed = cruise(planned === undefined ? 0 : planned - slot.travel);
    const before = slot.speed;
    const target = Math.min(
      before + dt * 2.5,
      wantedSpeed,
      gap < 30 ? followingSpeed(gap) : Infinity,
    );
    // Somebody who steps out right in front cannot be avoided: even locked tyres need their metres.
    // Two cars never slide into each other.
    slot.speed = target < before && !solid ? approachSpeed(before, target, dt) : target;
    const skid = skidOf(before, target);
    slot.travel += slot.speed * Math.min(0.1, dt);
    g.position.set(p.x, p.y, p.z);
    g.rotation.set(p.pitch, p.yaw, roll.current, "YXZ");
    if (!g.visible) {
      rb.setTranslation(p, true);
      rb.setRotation(g.quaternion, true);
      g.visible = true;
    } else {
      rb.setNextKinematicTranslation(p);
      rb.setNextKinematicRotation(g.quaternion);
    }
    const pose: VehiclePose = {
      ...p,
      kind: "car",
      visualKind: kind,
      dx,
      dz,
      speed: slot.speed,
      skid,
      halfWidth: half[0],
      halfLength: half[2],
    };
    trafficVehicles.set(id, pose);
    if (skid) trafficAudio.emit("skid", p);
    const walker = trafficActors.get("player");
    const at = slot.speed > 1 && walker?.position();
    if (
      at &&
      vehicleOverlaps({ ...at, y: (at.y ?? 0) - p.y }, pose) &&
      walker!.hit(pose, clock.elapsedTime)
    )
      trafficAudio.emit("pedestrian", at, pose);
  });
  return (
    <>
      <RigidBody
        ref={body}
        type="kinematicPosition"
        colliders={false}
        position={[0, -500, 0]}
        userData={{ trafficId: id }}
      >
        <CuboidCollider args={[half[0], half[1], half[2]]} position={[0, centerY, 0]} />
      </RigidBody>
      <group ref={group} visible={false}>
        <VehicleModel kind={kind} color={color} rider trafficId={id} />
      </group>
    </>
  );
}
