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
import { carAt, followingSpeed, scheduled, touringFleet, type Car } from "./traffic";

type Slot = { car: Car; travel: number; speed: number };
export function TouringCars() {
  const [slots, show] = useState<Slot[]>([]);
  const scan = useRef(0);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < scan.current) return;
    scan.current = clock.elapsedTime + 0.45;
    const [x, , z] = useGame.getState().playerPos;
    const offset = x < -7400 ? intoBromo : { x: 0, z: 0 };
    const distance = (p: ReturnType<typeof carAt>) =>
      p ? Math.hypot(p.x + offset.x - x, p.z + offset.z - z) : Infinity;
    const next = slots.filter((s) => distance(carAt(s.car, s.travel)) < 355);
    const time = mobilityNow() / 1000;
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
  const group = useRef<Group>(null),
    body = useRef<RapierRigidBody>(null);
  useEffect(() => () => void trafficVehicles.delete(id), [id]);
  useFrame((_, dt) => {
    const rb = body.current,
      g = group.current;
    if (!g || !rb?.isValid()) return;
    const p = carAt(car, slot.travel);
    if (!p) return;
    const dx = Math.sin(p.yaw),
      dz = Math.cos(p.yaw);
    let gap = 30;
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
    g.rotation.set(p.pitch, p.yaw, 0, "YXZ");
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
