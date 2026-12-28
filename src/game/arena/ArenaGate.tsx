/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Text } from "@react-three/drei";
import { RangeCull } from "../world/RangeCull";
import { EntryRing } from "../home/EntryRing";
import { gates } from "./gates";
import { CawangBase } from "./CawangBase";

export default function ArenaGate({ bromo }: { bromo: boolean }) {
  return bromo ? <CalderaGate /> : <CawangBase />;
}
function CalderaGate() {
  const gate = gates[1],
    [x, y, z] = gate.position;
  return (
    <RangeCull x={x} z={z} range={165}>
      <EntryRing position={gate.position} groundY={y} label={gate.label + " · Gratis"} hasAction />
      <RigidBody type="fixed" colliders={false} position={gate.position} rotation-y={Math.PI}>
        <CuboidCollider args={[5, 3, 1.7]} position={[0, 2.9, -4.6]} />
        <mesh position={[0, 2, -3.2]}>
          <boxGeometry args={[8, 4, 0.6]} />
          <meshStandardMaterial color="#251927" />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <CuboidCollider args={[1.7, 2, 2]} position={[4 * s, 2, -2]} />
            {Array.from({ length: 6 }, (_, i) => (
              <mesh
                key={i}
                position={[s * (4.2 - 0.08 * i * i), i + 0.3, -2.9]}
                rotation={[i * 1.7, 0.6 * i, 0.53 * i]}
                scale={[2.2, 1.92, 2.7]}
              >
                <dodecahedronGeometry />
                <meshStandardMaterial color={i % 2 ? "#514146" : "#675452"} />
              </mesh>
            ))}
            <mesh position={[1.94 * s, 1.65, -2.7]}>
              <boxGeometry args={[0.19, 3.3, 0.15]} />
              <meshBasicMaterial color="#ff7626" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 3.8, -0.36]}>
          <boxGeometry args={[5.36, 1.05, 0.4]} />
          <meshStandardMaterial color="#263043" />
        </mesh>
        <Text position={[0, 3.8, -0.14]} color="#fff2ce" fontSize={0.38}>
          {gate.label.toUpperCase()}
        </Text>
      </RigidBody>
    </RangeCull>
  );
}
