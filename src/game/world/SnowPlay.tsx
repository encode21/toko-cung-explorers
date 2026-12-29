/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useRef } from "react";
import * as T from "three";
import { LodAvatar } from "../npc/LodAvatar";
import { reducedMotion } from "../vehicles/visual";
import { SNOWMAN } from "./snowmen";
import { SNOW_ENABLED } from "./snow";

const snow = new T.MeshStandardMaterial({ color: "#eef4fd", roughness: 1 });
const coal = new T.MeshStandardMaterial({ color: "#23262b", roughness: 0.9 });
const wood = new T.MeshStandardMaterial({ color: "#6b4a33", roughness: 1 });
const carrot = new T.MeshStandardMaterial({ color: "#f07c2a", roughness: 0.8 });
const scarf = new T.MeshStandardMaterial({ color: "#d5332f", roughness: 0.9 });
const straw = new T.MeshStandardMaterial({ color: "#d9b26a", roughness: 1 });
const ball = new T.SphereGeometry(1, 18, 12);
const stick = new T.CylinderGeometry(0.018, 0.028, 0.62, 5);
const nose = new T.ConeGeometry(0.045, 0.26, 8).rotateX(Math.PI / 2);
const collar = new T.TorusGeometry(0.25, 0.06, 8, 20).rotateX(Math.PI / 2);
const caping = new T.ConeGeometry(0.46, 0.27, 18);
const CHILD = 0.62;

/** A finished snowman wearing a farmer's caping. Faces +z. */
function Snowman() {
  return (
    <group>
      <mesh geometry={ball} material={snow} position-y={0.42} scale={0.5} castShadow />
      <mesh geometry={ball} material={snow} position-y={1.08} scale={0.36} castShadow />
      <mesh geometry={ball} material={snow} position-y={1.6} scale={0.26} castShadow />
      <mesh geometry={collar} material={scarf} position-y={1.37} />
      <mesh material={scarf} position={[0.14, 1.18, 0.32]} rotation-z={0.12}>
        <boxGeometry args={[0.1, 0.36, 0.05]} />
      </mesh>
      <mesh geometry={nose} material={carrot} position={[0, 1.6, 0.36]} />
      <mesh geometry={caping} material={straw} position-y={1.9} castShadow />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={ball} material={coal} position={[s * 0.1, 1.68, 0.23]} scale={0.032} />
          <mesh
            geometry={stick}
            material={wood}
            position={[s * 0.56, 1.25, 0]}
            rotation-z={-s * 1.05}
          />
        </group>
      ))}
      {[0.97, 1.1, 1.23].map((y) => (
        <mesh
          key={y}
          geometry={ball}
          material={coal}
          position={[0, y, y === 1.1 ? 0.36 : 0.34]}
          scale={0.03}
        />
      ))}
    </group>
  );
}

/** Arms over the idle clip. Both character rigs share the joint order, not the names. */
function arms(scene: T.Object3D, right: number, left: number, bend = -0.35) {
  const explorer = !!scene.getObjectByName("RightElbow");
  for (const [side, lift] of [
    ["Right", right],
    ["Left", left],
  ] as const) {
    scene.getObjectByName(side + (explorer ? "Arm" : "UpperArm"))?.rotation.set(lift, 0, 0);
    scene.getObjectByName(side + (explorer ? "Elbow" : "LowerArm"))?.rotation.set(bend, 0, 0);
  }
}
const seconds = () => (reducedMotion() ? 0 : performance.now() / 1000);
const pat = (scene: T.Object3D) => {
  const t = seconds() * 5;
  arms(scene, -1.35 + 0.22 * Math.sin(t), -1.35 - 0.22 * Math.sin(t));
};
const push = (scene: T.Object3D) => arms(scene, -1.05, -1.05, -0.15);

// Each throws every four seconds, two seconds apart.
const THROW = 4,
  FLIGHT = 0.75,
  RELEASE = 0.35;
const cycle = (turn: number) => (seconds() + turn * (THROW / 2)) % THROW;
const throws = [0, 1].map((turn) => (scene: T.Object3D) => {
  const t = cycle(turn);
  arms(scene, t < RELEASE ? -2.7 + (t / RELEASE) * 1.7 : t > THROW - 0.8 ? -2.7 : -0.25, -0.25);
});

const RING = 1.7,
  PACE = 0.55;

type SnowPlayProps = { id: string; position: [number, number, number] };
export function SnowPlay(props: SnowPlayProps) {
  return SNOW_ENABLED ? <SnowballGame {...props} /> : null;
}

/** Children building snowmen and throwing snowballs, on about 7 × 6 m of open ground. */
function SnowballGame({ id, position }: SnowPlayProps) {
  const roller = useRef<T.Group>(null);
  const rolling = useRef<T.Mesh>(null);
  const balls = useRef<T.Group>(null);
  const spots = [
    [-3.1, 2.2],
    [2.9, 2.6],
  ] as const;
  useFrame(() => {
    const a = (seconds() * PACE) / RING;
    roller.current!.position.set(1.7 + RING * Math.sin(a), 0, -1.2 + RING * Math.cos(a));
    roller.current!.rotation.y = a + Math.PI / 2;
    rolling.current!.rotation.x = (a * RING) / 0.36;
    balls.current!.children.forEach((mesh, turn) => {
      const t = (cycle(turn) - RELEASE) / FLIGHT;
      mesh.visible = t > 0 && t < 1;
      const [x, z] = spots[turn]!,
        [u, v] = spots[1 - turn]!;
      mesh.position.set(x + (u - x) * t, 0.95 + 2.4 * t * (1 - t), z + (v - z) * t);
    });
  });
  return (
    <group name={`SnowPlay-${id}`} position={position}>
      <group position={SNOWMAN} rotation-y={0.35}>
        <Snowman />
        <group position={[0.95, 0, 0.25]} rotation-y={-1.85} scale={CHILD}>
          <LodAvatar lodId={`salju-${id}-0`} avatarId="npc-shopper-3" sportPose={pat} />
        </group>
      </group>
      {/* The next one still needs a head: that is the ball being rolled. */}
      <group position={[1.7, 0, -1.2]}>
        <mesh geometry={ball} material={snow} position-y={0.36} scale={0.45} castShadow />
        <mesh geometry={ball} material={snow} position-y={0.94} scale={0.31} castShadow />
      </group>
      <group ref={roller}>
        <mesh
          ref={rolling}
          geometry={ball}
          material={snow}
          position={[0, 0.34, 0.62]}
          scale={0.36}
          castShadow
        />
        <group scale={CHILD}>
          <LodAvatar
            lodId={`salju-${id}-1`}
            avatarId="npc-pedestrian-2"
            speed={PACE}
            sportPose={push}
          />
        </group>
      </group>
      {spots.map(([x, z], i) => {
        const [u, v] = spots[1 - i]!;
        return (
          <group key={i} position={[x, 0, z]} rotation-y={Math.atan2(u - x, v - z)} scale={CHILD}>
            <LodAvatar
              lodId={`salju-${id}-${i + 2}`}
              avatarId={i ? "npc-shopper-1" : "npc-shopper-2"}
              sportPose={throws[i]!}
            />
          </group>
        );
      })}
      <group ref={balls}>
        {spots.map((_, i) => (
          <mesh key={i} geometry={ball} material={snow} scale={0.075} visible={false} />
        ))}
      </group>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.42, 0.9, 0.42]} position={[-1.6, 0.9, -1.4]} />
        <CuboidCollider args={[0.38, 0.6, 0.38]} position={[1.7, 0.6, -1.2]} />
      </RigidBody>
    </group>
  );
}
