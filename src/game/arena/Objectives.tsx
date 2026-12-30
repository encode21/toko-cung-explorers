/** @jsxImportSource @/game/jsx */
import { useRef, type ReactNode } from "react";
import { Billboard, Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Color, type Group } from "three";
import { ZONE } from "../../../relay/arena-world.mjs";
import type { Match } from "./store";
import { sound } from "./sounds";
import { Shell } from "./Weapons";

/** Past white, so it glows on the highest setting. */
const bright = (color: string, k: number) => new Color(color).multiplyScalar(k);
const teamColors = ["#35caff", "#ff614e"];

/** A capture zone or bomb site. The letter shows through walls so you can always find it. */
export function Zone({ z }: { z: Match["points"][number] }) {
  const fill = z.fill ?? 0;
  const color = teamColors[z.team ?? -1] ?? "#fff190";
  const sign = useRef<Group>(null);
  // Keep the letter readable from the far end of the map.
  useFrame(({ camera }) => {
    const away = Math.hypot(camera.position.x - z.x, camera.position.z - z.z);
    sign.current!.scale.setScalar(Math.max(1, away / 18));
  });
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
      <Billboard ref={sign} position-y={4.2}>
        <Text
          fontSize={1.3}
          color={color}
          outlineWidth={0.13}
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
  const ref = useRef<Group>(null);
  const placed = useRef(false);
  const fall = useRef(0);
  useFrame(({ camera }, dt) => {
    const body = ref.current;
    if (!body) return;
    if (!placed.current) {
      placed.current = true;
      body.position.set(n.x, n.y, n.z);
      // Your own leaves from the hand, not from between your eyes.
      if (body.position.distanceTo(camera.position) < 1.6)
        body.position
          .set(0.08, 0.03, -0.75)
          .applyQuaternion(camera.quaternion)
          .add(camera.position);
    }
    // Updates arrive 15 times a second, so ease between them.
    const k = 1 - Math.exp(-dt * 22);
    body.position.x += (n.x - body.position.x) * k;
    body.position.y += (n.y - body.position.y) * k;
    body.position.z += (n.z - body.position.z) * k;
    const speed = Math.min(12, Math.hypot(n.vx, n.vy, n.vz));
    body.rotation.x += dt * speed * 1.1;
    body.rotation.z += dt * speed * 0.4;
    // It rings when it hits the ground.
    if (n.vy > fall.current + 3) {
      const distance = body.position.distanceTo(camera.position);
      sound("clink", 0, false, { distance: distance / 1.6, pan: 0 });
    }
    fall.current = n.vy;
  });
  return (
    <group ref={ref}>
      <Shell hold={n.smoke ? 2 : 1} />
    </group>
  );
}
/** The bomb itself, lying where it was dropped or planted. */
export function BombCase({
  at,
  children,
}: {
  at: { x: number; y: number; z: number };
  children?: ReactNode;
}) {
  return (
    <group position={[at.x, at.y, at.z]}>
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
      {children}
    </group>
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
    <BombCase at={{ x: bomb.x, y: 0, z: bomb.z }}>
      <group ref={lamp} position-y={0.5}>
        <mesh>
          <sphereGeometry args={[0.07, 10, 8]} />
          <meshBasicMaterial color={bright("#ff3b2b", 5)} />
        </mesh>
      </group>
    </BombCase>
  );
}
