/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { Text } from "@react-three/drei";
import { RigidBody, CuboidCollider } from "@react-three/rapier";
import type { MeshStandardMaterial } from "three";
import { mobilityNow } from "../mobility/store";
import { Plang } from "../world/Plang";
import { useGame } from "@/state/game-store";
import { VehicleModel } from "./VehicleModel";
import { trafficVehicles } from "./traffic-runtime";
import { checkpointOpen } from "./police";
import { Passers, type Passer } from "../npc/Passers";

export function PoliceTrim({ id }: { id?: string }) {
  const light = useRef<MeshStandardMaterial>(null);
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useFrame(({ clock }) => {
    if (!light.current) return;
    const chasing = id && trafficVehicles.get(id)?.pursuing;
    const intensity = chasing ? 3.6 : 1.6;
    light.current.emissiveIntensity = still
      ? intensity
      : 0.8 + intensity * Math.pow(Math.sin(clock.elapsedTime * (chasing ? 8 : 4)), 6);
  });
  return (
    <group name="Patroli">
      <mesh position={[0, 1.96, 0]}>
        <boxGeometry args={[1.24, 0.15, 0.28]} />
        <meshStandardMaterial ref={light} color="#156adf" emissive="#176dff" />
      </mesh>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 1.055, 0.87, 0]}
          rotation={[0, (side * Math.PI) / 2, 0]}
        >
          <mesh>
            <boxGeometry args={[2.4, 0.39, 0.02]} />
            <meshStandardMaterial color="#153e79" />
          </mesh>
          <Text position={[0, 0, 0.022]} fontSize={0.28} letterSpacing={0.12} color="#fff">
            POLISI
          </Text>
        </group>
      ))}
    </group>
  );
}

const officer: Passer[] = [
  {
    id: "police-check",
    avatar: "npc-polisi",
    street: true,
    from: [-151.1, -669],
    to: [-151.1, -669],
    speed: 0,
    offset: 0,
    yaw: -2.3,
  },
];
export function PoliceCheckpoint() {
  const [show, setShow] = useState(false);
  const check = useRef(0);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < check.current) return;
    check.current = clock.elapsedTime + 0.35;
    const [x, , z] = useGame.getState().playerPos;
    const nearby = Math.hypot(x + 155, z + 680) < 175;
    const active = nearby && checkpointOpen(mobilityNow());
    if (active !== show) setShow(active);
  });
  if (!show) return null;
  return (
    <group name="Razia Semanggi">
      <Passers passers={officer} distance={86} />
      <RigidBody type="fixed" colliders={false} position={[-149, 0, -657]}>
        <CuboidCollider args={[1.05, 0.92, 2.52]} position={[0, 1, 0]} />
        <VehicleModel kind="sedan" color="#f5f7fc" />
        <PoliceTrim />
      </RigidBody>
      <Plang
        mode="post"
        text="RAZIA POLISI"
        sub="BERHENTI  3 DETIK"
        size={0.32}
        board="#153e79"
        position={[-149, 0, -695]}
        rotationY={Math.PI}
      />
      <mesh position={[-155.2, 0.06, -663]}>
        <boxGeometry args={[9.4, 0.035, 0.38]} />
        <meshStandardMaterial color="#eae9dc" />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <group key={i} position={[-150.65 - Math.min(0.8, i * 0.12), 0.04, -691 + i * 4]}>
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[0.42, 0.075, 0.42]} />
            <meshStandardMaterial color="#292f35" />
          </mesh>
          <mesh position={[0, 0.39, 0]}>
            <cylinderGeometry args={[0.043, 0.18, 0.68, 10]} />
            <meshStandardMaterial color="#ff6515" />
          </mesh>
          <mesh position={[0, 0.46, 0]}>
            <cylinderGeometry args={[0.091, 0.115, 0.12, 10]} />
            <meshStandardMaterial color="white" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
