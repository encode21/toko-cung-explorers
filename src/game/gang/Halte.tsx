/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Plang } from "@/game/world/Plang";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";

const shelter: OutdoorPart[] = [
  { p: [0, 2.6, 0], s: [4.2, 0.15, 2], color: "#30383e" },
  { p: [0, 2.45, 0], s: [4.08, 0.15, 1.92], color: "#d0d7da" },
  { p: [0, 0.04, 0.72], s: [4, 0.03, 0.24], color: "#f2c247" },
  ...[-1.9, 1.9].map((x): OutdoorPart => ({
    p: [x, 1.3, -0.8],
    s: [0.12, 2.6, 0.12],
    color: "#0a639d",
  })),
  { p: [0, 1.4, -0.95], s: [4, 1.6, 0.05], color: "#9fc6dd" },
  { p: [0, 0.45, -0.6], s: [3.2, 0.1, 0.5], color: "#5183a5" },
  { p: [2.4, 1.4, 0.6], s: [0.1, 2.8, 0.1], color: "#0a639d" },
  { p: [2.4, 2.75, 0.6], s: [0.9, 0.5, 0.06], color: "#2f8f5b" },
];
/** Halte bus: atap, bangku, papan nama, Bus datang sesuai jadwal. */
export function Halte({
  position,
  label,
  yaw = 0,
}: {
  position: [number, number, number];
  label: string;
  yaw?: number;
}) {
  return (
    <group position={[position[0], 0, position[2]]} rotation-y={yaw} name="HalteBus">
      <OutdoorBatch items={shelter} shadows={false} castShadow />
      <Plang text={label} position={[0, 2.62, 1.0]} size={0.28} board="#1d4f7a" />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2, 0.8, 0.1]} position={[0, 1.4, -0.95]} />
      </RigidBody>
    </group>
  );
}
