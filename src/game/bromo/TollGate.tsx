/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { Group } from "three";
import { useGame } from "@/state/game-store";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { ownVehicle } from "../vehicles/runtime";
import { bikeModel } from "../vehicles/model";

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

export function TollGate({ city = false }: { city?: boolean }) {
  const bar = useRef<Group>(null);
  useFrame((_, dt) => {
    if (!bar.current) return;
    const [x, , z] = useGame.getState().playerPos;
    const ride = ownVehicle();
    const open =
      !city ||
      (x > 648 &&
        Math.abs(z - 17) < 6 &&
        ride?.personal &&
        !bikeModel(ride.model) &&
        !["truck", "viar"].includes(ride.model));
    bar.current.rotation.z += ((open ? 1.53 : 0) - bar.current.rotation.z) * Math.min(dt * 10, 1);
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
        {city ? "MALANG    •    BROMO" : "TUMPANG    •    BROMO"}
      </Text>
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
