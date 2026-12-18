/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { AIRPORT_LANE_Z } from "./model";

/** The left lane at Gerbang Tol Cawang that carries cars on to Bandara Soekarno-Hatta. */
export function AirportGate() {
  return (
    <group position={[684, 0, AIRPORT_LANE_Z]}>
      {[-3.2, 3.2].map((z) => (
        <mesh key={z} position={[0, 3, z]} castShadow>
          <boxGeometry args={[0.5, 6, 0.5]} />
          <meshStandardMaterial color="#e5dfca" />
        </mesh>
      ))}
      <mesh position={[0, 6.2, 0]}>
        <boxGeometry args={[0.4, 1.6, 7.4]} />
        <meshStandardMaterial color="#164873" />
      </mesh>
      <Text position={[0.22, 6.2, 0]} rotation-y={Math.PI / 2} fontSize={0.5} color="white">
        BANDARA SOEKARNO-HATTA
      </Text>
      <mesh position={[-6, 0.03, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[44, 6]} />
        <meshStandardMaterial color="#4b4e52" roughness={1} />
      </mesh>
    </group>
  );
}
