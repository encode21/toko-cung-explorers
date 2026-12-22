/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { useFishing } from "./store";
import { FISHING_SPOT } from "./model";
import { TackleStall } from "./TackleStall";
import { FishingPier } from "./FishingPier";

export function FishingSpot() {
  const open = useFishing((s) => s.open);
  return (
    <group name="FishingSpot">
      <FishingPier />
      <TackleStall />
      <group visible={!open} position={FISHING_SPOT}>
        <Text
          position={[0, 0.015, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.26}
          color="#fff7d9"
        >
          MANCING DI SINI
        </Text>
        <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.85, 1, 32]} />
          <meshBasicMaterial color="#ffe1a3" />
        </mesh>
      </group>
    </group>
  );
}
