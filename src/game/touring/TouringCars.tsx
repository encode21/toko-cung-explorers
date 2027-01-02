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
import { trafficVehicles } from "../traffic/traffic-runtime";
import { VehicleModel } from "../traffic/VehicleModel";
import { LOW_QUALITY } from "../engine/quality";
import { carAt, followingSpeed, lineLength, scheduled, touringFleet, type Car } from "./traffic";
import { eventAt, holdBefore, laneAt, sites, stopLine, type RoadEvent } from "./roadside/events";
import { eventKey, useRoadside } from "./roadside/store";

/** Cars near an incident, queue included. */
const JAM = LOW_QUALITY ? 4 : 8;
const active = (seconds: number, x: number, z: number, r: number) =>
  sites.flatMap((site) => {
    if (Math.hypot(site.p[0] - x, site.p[2] - z) > r) return [];
    const event = eventAt(site, seconds);
    return event && !useRoadside.getState().helped.includes(eventKey(event)) ? event : [];
  });
/** Metres from the car to the incident in its direction of travel, on its own branch. */
const ahead = ({ site }: RoadEvent, car: Car, travel: number) =>
  (site.route === "coast" && !car.seaside) || (site.route === "high" && car.seaside)
    ? undefined
    : car.direction > 0
      ? site.travel - travel
      : lineLength - site.travel - travel;

type Slot = { car: Car; travel: number; speed: number };
let queued = 0;
export function TouringCars() {
  const [slots, show] = useState<Slot[]>([]);
  const scan = useRef(0);
  const jam = useRef("");
  useFrame(({ clock }) => {
    if (clock.elapsedTime < scan.current) return;
    scan.current = clock.elapsedTime + 0.45;
    const [x, , z] = useGame.getState().playerPos;
    const offset = x < -7400 ? intoBromo : { x: 0, z: 0 };
    const distance = (p: ReturnType<typeof carAt>) =>
      p ? Math.hypot(p.x + offset.x - x, p.z + offset.z - z) : Infinity;
    const next = slots.filter((s) => distance(carAt(s.car, s.travel)) < 355);
    const time = mobilityNow() / 1000;
    const event = x < -7400 ? undefined : active(time, x, z, 320)[0];
    if (event) {
      const fresh = jam.current !== eventKey(event);
      jam.current = eventKey(event);
      // The closed lane first. A queue is already standing when the player first sees it.
      for (let n = 0; n < 12 && next.length < JAM; n++) {
        const direction = n % 2 ? -event.site.side : event.site.side;
        const back = fresh ? stopLine(event.kind) + 3 + (n >> 1) * 8.4 : 190 + 24 * (n >> 1);
        const travel = (direction > 0 ? event.site.travel : lineLength - event.site.travel) - back;
        const car: Car = {
          ...touringFleet[queued % touringFleet.length]!,
          id: `touring-antre-${queued}`,
          direction,
          seaside: event.site.route === "coast",
        };
        const at = carAt(car, travel);
        if (!at || distance(at) < (fresh ? 45 : 130)) continue;
        const taken = [...renderedVehicles.values(), ...trafficVehicles.values()].some(
          (v) => Math.hypot(v.x - at.x, v.z - at.z) < 9,
        );
        if (taken) continue;
        queued++;
        next.push({ car, travel, speed: fresh ? 0 : 10 });
        if (!fresh) break;
      }
    } else jam.current = "";
    for (const car of touringFleet) {
      if (next.length >= 2) break;
      if (next.some((s) => s.car === car)) continue;
      const travel = scheduled(car, time);
      const d = distance(carAt(car, travel));
      if (d > 80 && d < 295) next.push({ car, travel, speed: 10 });
    }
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
  useFrame((_, dt) => {
    const rb = body.current,
      g = group.current;
    if (!g || !rb?.isValid()) return;
    const seconds = mobilityNow() / 1000;
    const event = near.current;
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
      near.current = active(seconds, p.x, p.z, 140)[0];
    }
    const dx = Math.sin(p.yaw),
      dz = Math.cos(p.yaw);
    let gap = 30;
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
      if (ahead > 0 && Math.abs(u * dz - v * dx) < 2.25) gap = Math.min(gap, ahead);
    }
    const [x, , z] = useGame.getState().playerPos;
    if (x < -7400) translate(p, intoBromo);
    check(x, z);
    for (const v of renderedVehicles.values()) check(v.x, v.z);
    for (const [other, v] of trafficVehicles) if (other !== id) check(v.x, v.z);
    slot.speed = Math.min(slot.speed + dt * 2.5, followingSpeed(gap));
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
    trafficVehicles.set(id, {
      ...p,
      kind: "car",
      visualKind: kind,
      dx,
      dz,
      speed: slot.speed,
      halfWidth: half[0],
      halfLength: half[2],
    });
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
