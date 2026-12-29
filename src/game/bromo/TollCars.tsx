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
import { useNet, remoteStates } from "@/net/net-store";
import {
  getActiveChannel,
  playerId,
  refreshWorldPresence,
  tollChannel,
} from "@/net/useWorldChannel";
import { recordDent, repairVehicle, useDents } from "../vehicles/damage";
import { setSolid } from "../physics/solid";
import { VehicleModel } from "../traffic/VehicleModel";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { bromoVehicles, tollPositions } from "../vehicles/runtime";
import { elevation, inBromo } from "./model";
import { pakisBar, tollCarAt, tollCars } from "./toll-cars";
import {
  createTollFlow,
  tourPositions,
  trafficId,
  tollHost,
  tollSample,
  tollTime,
  validTollFrame,
  type TollFrame,
} from "./toll-flow";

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
      sent: 0,
      time: undefined as number | undefined,
      hidden: new Set<number>(),
      frame: undefined as TollFrame | undefined,
      applied: undefined as TollFrame | undefined,
      step: createTollFlow(),
    }),
    [],
  );
  useEffect(() => {
    tollChannel.receive = (raw) => {
      const host = tollHost(useNet.getState().roster);
      const frame = raw as TollFrame;
      if (!host || host === playerId || !validTollFrame(frame, host, mobilityNow(), state.frame))
        return;
      state.frame = frame;
      for (const dent of frame.dents) recordDent(dent);
    };
    refreshWorldPresence();
    return () => {
      delete tollChannel.receive;
      refreshWorldPresence();
      for (const id of tollPositions.keys()) repairVehicle(id);
      tollPositions.clear();
      tourPositions.clear();
      near.clear();
      pakisBar.npc = false;
    };
  }, [state]);
  useFrame(({ clock, gl, camera, scene }, dt) => {
    // City shaders use different lights. Reuse one lobby model per frame so its
    // programs survive gaps between passing cars, without loading any more GLBs.
    const url = state.warm.pop();
    const traffic = url && warmCopies.get(url)?.traffic;
    if (traffic) gl.compile(traffic, camera, scene);
    const now = tollTime(state.time, mobilityNow(), dt);
    state.time = now;
    const [px, , pz] = useGame.getState().playerPos;
    const net = useNet.getState();
    const host = net.connected ? tollHost(net.roster) : playerId;
    if (
      host === playerId &&
      (!state.frame ||
        state.frame.host !== host ||
        now - state.frame.at >= 90 ||
        now < state.frame.at)
    ) {
      const observers = [
        { x: px, z: pz },
        ...[...remoteStates.values()].filter((p) => inBromo(p.x, p.z)),
      ];
      state.frame = state.step(
        host,
        now,
        state.frame,
        observers,
        [...observers, ...bromoVehicles()],
        trafficVehicles,
        useDents.getState(),
      );
      if (now - state.sent >= 160 && net.roster.some((r) => r.tollTraffic && r.id !== playerId)) {
        state.sent = now;
        void getActiveChannel()?.send({
          type: "broadcast",
          event: "traffic",
          payload: state.frame,
        });
      }
    }
    const frame = state.frame;
    near.clear();
    pakisBar.npc = false;
    tourPositions.clear();
    if (!frame || now - frame.at > 3000) {
      for (const id of tollPositions.keys()) repairVehicle(id);
      tollPositions.clear();
      state.hidden.clear();
      state.applied = undefined;
      return;
    }
    const age = now - frame.at;
    if (clock.elapsedTime >= state.scan) {
      state.scan = clock.elapsedTime + 0.25;
      const closest = frame.cars
        .filter(([i]) => i < tollCars.length)
        .map((row) => {
          const p = tollSample(row, age);
          return [row[0], Math.hypot(p.x - px, p.z - pz)] as const;
        })
        .filter(([, d]) => d < REACH)
        .sort((a, b) => a[1] - b[1])
        .slice(0, SLOTS)
        .map(([i]) => i);
      const next = Array.from({ length: SLOTS }, (_, k) =>
        closest.includes(slots[k]!) ? slots[k] : undefined,
      );
      for (const i of closest) if (!next.includes(i)) next[next.indexOf(undefined)] = i;
      if (next.some((i, k) => i !== slots[k])) setSlots(next);
    }
    if (state.applied !== frame) {
      const active = new Set(frame.cars.map(([i]) => trafficId(i)));
      for (const id of tollPositions.keys()) {
        if (!active.has(id)) {
          tollPositions.delete(id);
          repairVehicle(id);
        }
      }
      for (const index of state.hidden)
        if (!active.has(trafficId(index))) state.hidden.delete(index);
      state.applied = frame;
    }
    for (const row of frame.cars) {
      const i = row[0],
        id = trafficId(i);
      const last = tollPositions.get(id);
      const p = tollSample(row, age, frame.host === playerId ? undefined : last?.progress, dt);
      // A late packet must never enable a collider inside a driver who just arrived.
      if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 20) {
        if (Math.hypot(px - p.x, pz - p.z) < 6) state.hidden.add(i);
      }
      tollPositions.set(id, p);
      if (state.hidden.has(i)) {
        if (Math.hypot(px - p.x, pz - p.z) < 20) continue;
        state.hidden.delete(i);
      }
      if (i >= tollCars.length) {
        tourPositions.set(i - tollCars.length, p);
        continue;
      }
      if (!slots.includes(i)) continue;
      const fx = Math.sin(p.yaw),
        fz = Math.cos(p.yaw);
      const front = elevation(p.x + fx * 1.4, p.z + fz * 1.4),
        rear = elevation(p.x - fx * 1.4, p.z - fz * 1.4);
      near.set(i, {
        ...p,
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
  const id = trafficId(index);
  const { half, centerY } = VEHICLE_DEFINITIONS[kind].collision;
  const group = useRef<Group>(null);
  const body = useRef<RapierRigidBody>(null);
  useEffect(() => () => void trafficVehicles.delete(id), [id]);
  useFrame(() => {
    const p = near.get(index);
    const g = group.current;
    const rb = body.current;
    if (!g || !rb?.isValid()) return;
    if (!p) {
      g.visible = false;
      setSolid(rb, false);
      trafficVehicles.delete(id);
      return;
    }
    g.visible = true;
    g.position.set(p.x, p.y, p.z);
    g.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    setSolid(rb, true);
    turn.setFromEuler(euler.set(p.pitch, p.yaw, 0));
    const at = rb.translation();
    // At the end of the loop the same slot starts on the opposite carriageway.
    if (Math.hypot(at.x - p.x, at.z - p.z) > 9) {
      rb.setTranslation(p, true);
      rb.setRotation(turn, true);
    } else {
      rb.setNextKinematicTranslation(p);
      rb.setNextKinematicRotation(turn);
    }
    trafficVehicles.set(id, {
      x: p.x,
      y: p.y,
      z: p.z,
      kind: "car",
      visualKind: kind,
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
