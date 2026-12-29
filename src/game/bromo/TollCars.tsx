/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef, useState } from "react";
import { Euler, Quaternion, type Group } from "three";
import { useGame } from "@/state/game-store";
import { trafficCarPath } from "../assets/cars/car";
import { warmCopies } from "../assets/cars/vehicle-memory";
import { LOW_QUALITY } from "../engine/quality";
import { mobilityNow } from "../mobility/store";
import { trafficVehicles } from "../traffic/traffic-runtime";
import { driverClearance, trafficDelay } from "../traffic/traffic-math";
import { VehicleModel } from "../traffic/VehicleModel";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { bromoVehicles } from "../vehicles/runtime";
import { nearLot } from "./jemplang-parking";
import { elevation } from "./model";
import { carParking, pakisBar, TOLL_LOOP, tollCarAt, tollCars, tollTravel } from "./toll-cars";

const SLOTS = LOW_QUALITY ? 6 : 12;
const REACH = LOW_QUALITY ? 170 : 340;
/** The painted road lies this far above the terrain. */
const SURFACE = 0.1;
type Moving = ReturnType<typeof tollCarAt> & { y: number; pitch: number };
const near = new Map<number, Moving>();

/** Everyday cars on the toll road to Pakis and the mountain road to Jemplang. */
export function TollCars() {
  const [slots, setSlots] = useState<(number | undefined)[]>([]);
  const state = useMemo(
    () => ({
      warm: [...new Set(tollCars.map(({ kind }) => trafficCarPath(kind)))],
      scan: 0,
      last: 0,
      lag: new Float64Array(tollCars.length),
      park: carParking(),
      holds: tollCars.map(() => ({ until: 0 })),
    }),
    [],
  );
  useEffect(
    () => () => {
      near.clear();
      pakisBar.npc = false;
    },
    [],
  );
  useFrame(({ clock, gl, camera, scene }) => {
    // City shaders use different lights. Reuse one lobby model per frame so its
    // programs survive gaps between passing cars, without loading any more GLBs.
    const url = state.warm.pop();
    const traffic = url && warmCopies.get(url)?.traffic;
    if (traffic) gl.compile(traffic, camera, scene);
    const next = mobilityNow() / 1000,
      now = state.last || next,
      { lag } = state;
    state.last = next;
    const [px, , pz] = useGame.getState().playerPos;
    const travel = (i: number) => tollTravel(tollCars[i]!, now - lag[i]!);
    if (clock.elapsedTime >= state.scan) {
      state.scan = clock.elapsedTime + 0.5;
      const closest = tollCars
        .map((car, i) => {
          const p = tollCarAt(travel(i), car.inner, car.bay);
          return [i, Math.hypot(p.x - px, p.z - pz)] as const;
        })
        .filter(([, d]) => d < REACH)
        .sort((a, b) => a[1] - b[1])
        .slice(0, SLOTS)
        .map(([i]) => i);
      // A car keeps its slot, and so its model, while it stays among the closest.
      const next = Array.from({ length: SLOTS }, (_, k) =>
        closest.includes(slots[k]!) ? slots[k] : undefined,
      );
      for (const i of closest) if (!next.includes(i)) next[next.indexOf(undefined)] = i;
      if (next.some((i, k) => i !== slots[k])) setSlots(next);
    }
    const blockers = [{ x: px, z: pz }, ...bromoVehicles()];
    near.clear();
    pakisBar.npc = false;
    const shown = slots.filter((i) => i !== undefined);
    const progress = new Map(shown.map((i) => [i, travel(i)]));
    const assigned = state.park(progress, blockers, lag);
    for (const i of shown) {
      const { inner, kind } = tollCars[i]!;
      const bay = assigned.get(i) ?? tollCars[i]!.bay;
      const t = progress.get(i)!,
        p = tollCarAt(t, inner, Math.max(0, bay));
      const parking = nearLot(p);
      const fx = Math.sin(p.yaw),
        fz = Math.cos(p.yaw);
      const half = VEHICLE_DEFINITIONS[kind].collision.half;
      const room = driverClearance(
        { ...p, y: elevation(p.x, p.z), dx: fx, dz: fz, halfWidth: half[0], halfLength: half[2] },
        trafficVehicles,
        state.holds[i]!,
        clock.elapsedTime,
        parking,
      );
      let pace = bay < 0 ? 0 : Math.min(1, room / (4 + p.speed * 1.6));
      for (const b of blockers) {
        const ahead = (b.x - p.x) * fx + (b.z - p.z) * fz,
          across = Math.abs((b.x - p.x) * fz - (b.z - p.z) * fx);
        if (ahead > 0 && across < 2.1)
          pace = Math.min(pace, Math.max(0, (ahead - 7) / (4 + p.speed * 1.6)));
      }
      // Keep two seconds behind the car in front once it has been held up.
      for (const j of shown)
        if (j !== i) {
          const gap = (progress.get(j)! - t + TOLL_LOOP) % TOLL_LOOP;
          const headway = parking ? 6 : 2.2;
          if (gap < headway) pace = 0;
        }
      lag[i] = trafficDelay(lag[i]!, next - now, pace, parking ? 0 : 0.12);
      const front = elevation(p.x + fx * 1.4, p.z + fz * 1.4),
        rear = elevation(p.x - fx * 1.4, p.z - fz * 1.4);
      near.set(i, {
        ...p,
        speed: p.speed * pace,
        y: (front + rear) / 2 + SURFACE,
        pitch: -Math.atan2(front - rear, 2.8),
      });
      // Homeward cars tap their card as they roll through the reader lane.
      if (fz > 0 && p.z > 2280 && p.z < 2302) pakisBar.npc = true;
    }
  });
  return Array.from({ length: SLOTS }, (_, k) => {
    const i = slots[k];
    return i === undefined ? null : <Car key={i} index={i} />;
  });
}

const turn = new Quaternion(),
  euler = new Euler(0, 0, 0, "YXZ");
function Car({ index }: { index: number }) {
  const { kind, color } = tollCars[index]!;
  const id = "tol-" + index;
  const { half, centerY } = VEHICLE_DEFINITIONS[kind].collision;
  const group = useRef<Group>(null);
  const body = useRef<RapierRigidBody>(null);
  useEffect(() => () => void trafficVehicles.delete(id), [id]);
  useFrame(() => {
    const p = near.get(index);
    const g = group.current;
    if (!p || !g) return;
    g.visible = true;
    g.position.set(p.x, p.y, p.z);
    g.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    const rb = body.current;
    if (rb?.isValid()) {
      turn.setFromEuler(euler.set(p.pitch, p.yaw, 0));
      const at = rb.translation();
      // Place it on the first frame instead of sweeping it across the map.
      if (Math.hypot(at.x - p.x, at.z - p.z) > 20) {
        rb.setTranslation(p, true);
        rb.setRotation(turn, true);
      } else {
        rb.setNextKinematicTranslation(p);
        rb.setNextKinematicRotation(turn);
      }
    }
    trafficVehicles.set(id, {
      x: p.x,
      z: p.z,
      dx: Math.sin(p.yaw),
      dz: Math.cos(p.yaw),
      speed: p.speed,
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
        position={[-5400, -500, -5400]}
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
