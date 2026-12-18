/** @jsxImportSource @/game/jsx */
import { useRef, useState } from "react";
import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { MathUtils, type Group, type MeshBasicMaterial } from "three";
import { useGame } from "@/state/game-store";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { playWarungSfx } from "../audio/sfx";
import { useMobility } from "../mobility/store";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { ownVehicle, renderedVehicles } from "../vehicles/runtime";
import { atReader, TAP_BEEP, TAP_SECONDS, TOLL_STOP, tollCar } from "./toll";

const supports: OutdoorPart[] = [];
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

export function TollGate({ city = false }: { city?: boolean }) {
  const bar = useRef<Group>(null);
  const card = useRef<Group>(null);
  const lamp = useRef<MeshBasicMaterial>(null);
  const tap = useRef({ id: "", t: 0 });
  const [accepted, accept] = useState(false);
  useFrame((_, dt) => {
    if (!bar.current) return;
    let open = !city;
    if (city) {
      const s = tap.current;
      const cars = (useMobility.getState().vehicles ?? []).filter(tollCar);
      const car = cars.find((v) => {
        const p = renderedVehicles.get(v.id);
        return p && atReader(p);
      });
      if (car) {
        if (s.id !== car.id) Object.assign(s, { id: car.id, t: 0 });
        const before = s.t;
        s.t += dt;
        if (before < TAP_BEEP && s.t >= TAP_BEEP) {
          const [x, , z] = useGame.getState().playerPos;
          if (Math.hypot(x - 674, z - 17) < 30) playWarungSfx("toll");
          if (ownVehicle()?.id === car.id)
            useGame.getState().setToast("E-money terbaca · Rp0. Selamat jalan!");
        }
      }
      const p = renderedVehicles.get(s.id);
      // Keep the bar up until the car has left the lane, then be ready for the next one.
      const near = !!p && p.x > TOLL_STOP - 1 && p.x < 690 && Math.abs(p.z - 17) < 3.1;
      if (s.id && !near) Object.assign(s, { id: "", t: 0 });
      open = s.t >= TAP_BEEP;
      if (open !== accepted) accept(open);
      lamp.current?.color.set(open ? "#37e07a" : s.id ? "#ffc53d" : "#ff4d3d");
      const vehicle = car && cars.find((v) => v.id === s.id);
      if (card.current) {
        card.current.visible = !!vehicle && !!p && s.t < TAP_SECONDS;
        if (vehicle && p) {
          // Out of the driver's window to the reader, a short hold, and back.
          const spec = VEHICLE_DEFINITIONS[vehicle.model];
          const reach = MathUtils.smoothstep(s.t, 0.1, TAP_BEEP - 0.1);
          const back = MathUtils.smoothstep(s.t, TAP_BEEP + 0.2, TAP_SECONDS);
          const from = [p.z - 20 - spec.collision.half[0] * 0.8, 1.2, 680 - p.x - 0.25] as const;
          card.current.position.set(
            ...(READER.map((to, i) =>
              MathUtils.lerp(from[i]!, to + (i ? 0 : 0.05), reach * (1 - back)),
            ) as [number, number, number]),
          );
        }
      }
    }
    bar.current.rotation.z += ((open ? 1.53 : 0) - bar.current.rotation.z) * Math.min(dt * 6, 1);
  });
  return (
    <group position={city ? [680, 0, 20] : [-8500, 370, 2300]} rotation-y={city ? -Math.PI / 2 : 0}>
      <OutdoorBatch items={supports} />
      <RigidBody type="fixed" colliders={false}>
        {[-6, 0, 6].map((x) => (
          <CuboidCollider key={x} args={[0.5, 2.4, 4]} position={[x, 2.4, 0]} />
        ))}
      </RigidBody>
      <Text fontSize={0.66} color="white" position={[0, 6.3, 3.1]}>
        {city ? "GERBANG TOL CAWANG" : "GERBANG TOL PAKIS"}
      </Text>
      <Text fontSize={0.48} color="#ffffff" position={[0, 5.62, 3.23]}>
        {city ? "BROMO    •    BANDARA" : "TUMPANG    •    BROMO"}
      </Text>
      {city && (
        <>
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
            {accepted ? "BERHASIL\nRp0" : "TEMPEL\nE-MONEY"}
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
        </>
      )}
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
