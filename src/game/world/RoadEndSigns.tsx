/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";

const ends = [
  { x: -25.5, z: 20, yaw: Math.PI / 2, offset: 6.9, label: "Kampung", via: "Belok kiri" },
  { x: -30, z: 30.5, yaw: Math.PI, offset: 4.4, label: "Gerbang", via: "Kampung" },
  { x: -492, z: 20, yaw: Math.PI / 2, offset: 7.6, label: "Pantai", via: "Dermaga" },
  { x: -60, z: 20, yaw: Math.PI / 2, offset: 7.6, label: "Blok M", via: "Melawai" },
  { x: 144, z: 20, yaw: -Math.PI / 2, offset: 7.6, label: "Cawang", via: "Pancoran" },
  { x: 72, z: 125, yaw: Math.PI, offset: 4.4, label: "Ragunan", via: "Pejaten" },
];
const parts: OutdoorPart[] = [
  { p: [0, 1.45, 0], s: [0.12, 2.9, 0.12], color: "#727a75" },
  { p: [0, 3, 0], s: [3.1, 1.25, 0.15], color: "#fdfbf0" },
  { p: [0, 3, 0.08], s: [3.02, 1.17, 0.04], color: "#176749" },
];

export function RoadEndSigns() {
  return (
    <group name="RoadEndSigns">
      {ends.map(({ x, z, yaw, offset, label, via }) => (
        <group key={label} position={[x, 0, z]} rotation={[0, yaw, 0]}>
          <group position-x={-offset}>
            <OutdoorBatch items={parts} shadows={false} />
            <Text position={[0, 3.21, 0.11]} fontSize={0.37} color="#fffef4">
              {label}
            </Text>
            <Text position={[0, 2.76, 0.11]} fontSize={0.26} color="#fffef4">
              {via}
            </Text>
          </group>
        </group>
      ))}
    </group>
  );
}
