/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { Billboard, Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Color, type Group, type Mesh } from "three";
import { ZONE } from "../../../relay/arena-world.mjs";
import type { Match } from "./store";
import { sound } from "./sounds";

/** Past white, so it glows on the highest setting. */
const bright = (color: string, k: number) => new Color(color).multiplyScalar(k);
const teamColors = ["#35caff", "#ff614e"];

/** A capture zone or bomb site. The letter shows through walls so you can always find it. */
export function Zone({ z }: { z: Match["points"][number] }) {
  const fill = z.fill ?? 0;
  const color = teamColors[z.team ?? -1] ?? "#fff190";
  return (
    <group position={[z.x, 0, z.z]}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.08}>
        <ringGeometry args={[ZONE - 0.23, ZONE, 48]} />
        <meshBasicMaterial color={bright(color, 1.9)} />
      </mesh>
      {fill !== 0 && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.07} scale={Math.abs(fill) / 100}>
          <circleGeometry args={[ZONE - 0.23, 40]} />
          <meshBasicMaterial
            color={teamColors[fill > 0 ? 0 : 1]!}
            transparent
            opacity={0.32}
            depthWrite={false}
          />
        </mesh>
      )}
      <Billboard position-y={4.2}>
        <Text
          fontSize={1.3}
          color={color}
          outlineWidth={0.07}
          outlineColor="#14202b"
          renderOrder={5}
        >
          {z.id}
          <meshBasicMaterial depthTest={false} fog={false} transparent />
        </Text>
      </Billboard>
    </group>
  );
}
export function Grenade({ n }: { n: Match["nades"][number] }) {
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    // Updates arrive 15 times a second, so ease between them.
    const k = 1 - Math.exp(-dt * 22);
    mesh.position.x += (n.x - mesh.position.x) * k;
    mesh.position.y += (n.y - mesh.position.y) * k;
    mesh.position.z += (n.z - mesh.position.z) * k;
    mesh.rotation.x += dt * 9;
  });
  const start = useRef<[number, number, number]>([n.x, n.y, n.z]);
  return (
    <mesh ref={ref} position={start.current} castShadow>
      <capsuleGeometry args={[0.1, 0.08, 4, 8]} />
      <meshStandardMaterial color="#4c5a3a" emissive="#ff5a1f" emissiveIntensity={0.35} />
    </mesh>
  );
}
export function Bomb({ bomb }: { bomb: NonNullable<Match["bomb"]> }) {
  const lamp = useRef<Group>(null);
  const next = useRef(0);
  useFrame(({ camera }, dt) => {
    next.current -= dt;
    if (next.current <= 0) {
      // Beeps faster as the fuse runs down.
      next.current = Math.max(0.14, bomb.ttl / 28);
      const distance = Math.hypot(bomb.x - camera.position.x, bomb.z - camera.position.z);
      sound("beep", 0, false, { distance: distance / 3, pan: 0 });
    }
    if (lamp.current) lamp.current.visible = next.current > Math.max(0.07, bomb.ttl / 56);
  });
  return (
    <group position={[bomb.x, 0, bomb.z]}>
      <mesh position-y={0.16} castShadow>
        <boxGeometry args={[0.62, 0.28, 0.42]} />
        <meshStandardMaterial color="#3a4149" />
      </mesh>
      {[-0.17, 0, 0.17].map((x) => (
        <mesh key={x} position={[x, 0.34, 0]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.07, 0.07, 0.36, 10]} />
          <meshStandardMaterial color="#c4472f" />
        </mesh>
      ))}
      <group ref={lamp} position-y={0.5}>
        <mesh>
          <sphereGeometry args={[0.07, 10, 8]} />
          <meshBasicMaterial color={bright("#ff3b2b", 5)} />
        </mesh>
      </group>
    </group>
  );
}
