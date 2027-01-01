/** @jsxImportSource @/game/jsx */
import { useRef, useState } from "react";
import { Text, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider } from "@react-three/rapier";
import { DelayedBody } from "./DelayedBody";
import { MathUtils, MeshBasicMaterial, type Group } from "three";
import { useGame } from "@/state/game-store";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { playWarungSfx } from "../audio/sfx";
import { useMobility } from "../mobility/store";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { ownVehicle, renderedVehicles } from "../vehicles/runtime";
import { connectionId } from "@/net/channel-store";
import { payToll } from "./actions";
import { useTollRoute } from "../airport/model";
import { loadBromo } from "./model";
import { pakisBar } from "./toll-cars";
import {
  atReader,
  BOOTHS,
  TAP_BEEP,
  TAP_SECONDS,
  TOLL_FARE,
  tollCar,
  tollLane,
  useToll,
  type BoothId,
} from "./toll";

const supports: OutdoorPart[] = [];
const tunnelLights = new MeshBasicMaterial({ toneMapped: false });
const tunnel: OutdoorPart[] = [
  { p: [0, 7.4, -22], s: [19, 1, 44], color: "#444d58" },
  { p: [0, 7.7, 0], s: [20, 2, 1.5], color: "#bac3c4" },
  { p: [0, 7.05, 0.8], s: [20, 0.35, 0.2], color: "#0c696c" },
  { p: [0, 3.4, -44], s: [18, 7, 0.2], color: "#151e2b" },
  { p: [0, 0, -22], s: [16, 0.04, 44], color: "#343d4e" },
];
const lights: OutdoorPart[] = [];
for (const side of [-1, 1]) {
  tunnel.push(
    { p: [side * 8.6, 3.5, -22], s: [1.4, 7, 44], color: "#536678" },
    { p: [side * 6.9, 5.95, -22], s: [3.5, 0.6, 44], rz: -side * 0.7, color: "#333f50" },
    { p: [side * 8.9, 3.5, 0], s: [2.2, 7, 1.5], color: "#adb9be" },
    { p: [side * 7.7, 0.6, -22], s: [0.5, 1.2, 44], color: "#26364a" },
  );
  lights.push(
    { p: [side * 7.4, 1, -22], s: [0.12, 0.15, 44], color: "#ffbf37" },
    { p: [side * 7.84, 2.1, -22], s: [0.16, 0.16, 44], color: "#63eeed" },
  );
  for (let i = 0; i < 9; i++) {
    lights.push(
      { p: [side * 5.1, 6.65, -2 - i * 5], s: [1.85, 0.15, 1.5], color: "#fffbe4" },
      { p: [side * 6.4, 0.034, -2 - i * 5], s: [0.13, 0.02, 4.9], color: "#ffcf54" },
    );
  }
}
for (const x of [-6, 0, 6]) {
  supports.push(
    { p: [x, 0.25, 0], s: [1, 0.5, 8], color: "#e2bb50" },
    { p: [x, 2.85, 0], s: [0.56, 5.6, 0.74], color: "#e5dfca" },
    { p: [x, 1.43, 1.4], s: [0.94, 2.32, 1.9], color: "#1d5484" },
    { p: [x, 1.92, 1.4], s: [0.98, 0.88, 1.94], color: "#253f4c" },
  );
}
supports.push(
  { p: [0, 5.63, 0], s: [14, 0.46, 6.4], color: "#e5ad32" },
  { p: [0, 6.3, 2.94], s: [13.96, 1.35, 0.28], color: "#164873" },
);

// Card reader on the driver's side (left), ahead of the bar.
const reader: OutdoorPart[] = [
  { p: [-6, 0.14, 5.9], s: [1, 0.28, 3.6], color: "#e2bb50" },
  { p: [-5.82, 0.72, 5.9], s: [0.2, 1, 0.26], color: "#3c444b" },
  { p: [-5.78, 1.36, 5.9], s: [0.36, 0.56, 0.62], color: "#f2c530" },
  { p: [-5.59, 1.26, 5.9], s: [0.03, 0.24, 0.4], color: "#1c2730" },
  // Display for the driver and the cars behind.
  { p: [-6.1, 1.55, 5.6], s: [0.09, 2.6, 0.09], color: "#3c444b" },
  { p: [-6.1, 2.65, 5.6], s: [1.5, 0.72, 0.12], color: "#1c2730" },
];
const READER = [-5.56, 1.27, 5.9] as const;

const SIGNS: Record<BoothId, [string, string]> = {
  cawang: ["GERBANG TOL CAWANG", "BROMO    •    BANDARA"],
  pakis: ["GERBANG TOL PAKIS", "JAKARTA"],
  airport: ["GERBANG TOL BANDARA", "JAKARTA"],
};
const FARE = "Rp" + TOLL_FARE.toLocaleString("id-ID");

export function TollGate({ booth }: { booth: BoothId }) {
  const bar = useRef<Group>(null);
  const card = useRef<Group>(null);
  const lamp = useRef<MeshBasicMaterial>(null);
  const tap = useRef({ id: "", t: 0 });
  const [accepted, accept] = useState(false);
  const paid = useToll((s) => s.paid === booth);
  const at = BOOTHS[booth];
  useFrame((_, dt) => {
    if (!bar.current) return;
    const s = tap.current;
    const cars = (useMobility.getState().vehicles ?? []).filter((v) =>
      tollCar(v, booth === "pakis"),
    );
    const car = cars.find((v) => {
      const p = renderedVehicles.get(v.id);
      return p && atReader(p) && tollLane(p)?.id === booth;
    });
    const mine = !!car && ownVehicle()?.id === car.id;
    if (car) {
      if (s.id !== car.id) {
        Object.assign(s, { id: car.id, t: 0 });
        // Use the card tap to start fetching the destination for everyone in this car.
        if (mine && booth === "cawang" && !useTollRoute.getState().airport) {
          void loadBromo().catch(() => {}); // The scene retries a failed prefetch.
          useGLTF.preload("/assets/bromo/horizon-0.glb");
          useGLTF.preload("/assets/bromo/horizon-1.glb");
          void import("./BromoScene").catch(() => {});
        }
      }
      const before = s.t;
      s.t += dt;
      if (before < TAP_BEEP && s.t >= TAP_BEEP) {
        const [x, , z] = useGame.getState().playerPos;
        if (Math.hypot(x - at.x, z - at.z) < 30) playWarungSfx("toll");
        // Only the driver pays; passengers ride through on the same tap.
        const driver = car.occupants.some((o) => o.seat === 0 && o.connectionId === connectionId);
        if (mine && driver) void payToll(booth);
      }
    }
    const p = renderedVehicles.get(s.id);
    const lane = p && tollLane(p);
    // Keep the bar up until the car has left the lane, then be ready for the next one.
    const near = lane?.id === booth && lane.left > -1 && lane.left < 10;
    if (s.id && !near) Object.assign(s, { id: "", t: 0 });
    // Our own car waits for the server; other drivers' bars follow their tap.
    const own = !!s.id && ownVehicle()?.id === s.id;
    const open = s.t >= TAP_BEEP && (!own || useToll.getState().paid === booth);
    if (open !== accepted) accept(open);
    lamp.current?.color.set(open ? "#37e07a" : s.id ? "#ffc53d" : "#ff4d3d");
    const vehicle = car && cars.find((v) => v.id === s.id);
    if (card.current) {
      card.current.visible = !!vehicle && !!lane && s.t < TAP_SECONDS;
      if (vehicle && lane) {
        // Out of the driver's window to the reader, a short hold, and back.
        const spec = VEHICLE_DEFINITIONS[vehicle.model];
        const reach = MathUtils.smoothstep(s.t, 0.1, TAP_BEEP - 0.1);
        const back = MathUtils.smoothstep(s.t, TAP_BEEP + 0.2, TAP_SECONDS);
        const from = [lane.lx - spec.collision.half[0] * 0.8, 1.2, lane.lz - 0.25] as const;
        card.current.position.set(
          ...(READER.map((to, i) =>
            MathUtils.lerp(from[i]!, to + (i ? 0 : 0.05), reach * (1 - back)),
          ) as [number, number, number]),
        );
      }
    }
    const up = open || (booth === "pakis" && pakisBar.npc);
    bar.current.rotation.z += ((up ? 1.53 : 0) - bar.current.rotation.z) * Math.min(dt * 6, 1);
  });
  return (
    <group position={[at.x, at.y, at.z]} rotation-y={at.yaw}>
      {booth !== "airport" && (
        <group position-z={booth === "cawang" ? -5 : -1054} scale-x={booth === "pakis" ? 1.27 : 1}>
          <OutdoorBatch items={tunnel} />
          <OutdoorBatch items={lights} material={tunnelLights} shadows={false} />
          {booth === "pakis" && (
            <Text position={[0, 7.85, 0.8]} fontSize={0.87} color="#123853" letterSpacing={0.12}>
              JAKARTA · CAWANG
            </Text>
          )}
        </group>
      )}
      <OutdoorBatch items={supports} />
      <DelayedBody type="fixed" colliders={false}>
        {[-6, 0, 6].map((x) => (
          <CuboidCollider key={x} args={[0.5, 2.4, 4]} position={[x, 2.4, 0]} />
        ))}
      </DelayedBody>
      <Text fontSize={0.66} color="white" position={[0, 6.3, 3.1]}>
        {SIGNS[booth][0]}
      </Text>
      <Text fontSize={0.48} color="#ffffff" position={[0, 5.62, 3.23]}>
        {SIGNS[booth][1]}
      </Text>
      <OutdoorBatch items={reader} />
      <mesh position={[-5.78, 1.74, 5.9]}>
        <sphereGeometry args={[0.09, 12, 8]} />
        <meshBasicMaterial ref={lamp} color="#ff4d3d" />
      </mesh>
      <Text
        position={[-6.1, 2.65, 5.67]}
        fontSize={0.23}
        color={accepted ? "#5dff9b" : "#ffd23e"}
        textAlign="center"
      >
        {accepted || paid ? `BERHASIL\n${FARE}` : `TEMPEL\nE-MONEY\n${FARE}`}
      </Text>
      <group ref={card} visible={false}>
        <mesh>
          <boxGeometry args={[0.03, 0.22, 0.34]} />
          <meshStandardMaterial color="#1f6fd0" />
        </mesh>
        <mesh position={[0.016, 0.02, 0]}>
          <boxGeometry args={[0.004, 0.05, 0.32]} />
          <meshStandardMaterial color="#ffd23e" />
        </mesh>
        {/* The "tongtol": a stick that brings the card to the reader. */}
        <mesh position={[0.45, -0.04, 0]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.02, 0.02, 0.9, 8]} />
          <meshStandardMaterial color="#22282e" />
        </mesh>
      </group>
      <group ref={bar} position={[-5.51, 1.09, 2.6]}>
        <mesh position-x={2.46}>
          <boxGeometry args={[4.92, 0.14, 0.12]} />
          <meshStandardMaterial color="#fef9eb" />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position-x={i + 0.25}>
            <boxGeometry args={[0.47, 0.144, 0.128]} />
            <meshStandardMaterial color="#e1412d" />
          </mesh>
        ))}
      </group>
    </group>
  );
}
