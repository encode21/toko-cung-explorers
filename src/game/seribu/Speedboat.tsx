/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { Group } from "three";
import { EntryRing } from "../home/EntryRing";
import { BEACH } from "../swimming/model";
import { reducedMotion } from "../vehicles/visual";
import { SPEEDBOAT_ACCENT, SPEEDBOAT_DOCKS, type SpeedboatPort } from "./speedboat-docks";
import { SERIBU_SEA } from "./model";
import { speedboatGeometry } from "./speedboat-geometry";

/** Origin on the waterline, bow towards +Z. 9.2 m including the engines, 2.9 m beam. */
export function Speedboat({ accent = SPEEDBOAT_ACCENT }: { accent?: string }) {
  const model = speedboatGeometry();
  return (
    <group>
      <mesh geometry={model.body} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.37} metalness={0.14} />
      </mesh>
      <mesh geometry={model.paint} castShadow>
        <meshStandardMaterial color={accent} roughness={0.23} metalness={0.26} />
      </mesh>
      <mesh geometry={model.glass}>
        <meshStandardMaterial
          vertexColors
          roughness={0.11}
          metalness={0.24}
          transparent
          opacity={0.54}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

export function MooredSpeedboat({ location }: { location: SpeedboatPort }) {
  const dock = SPEEDBOAT_DOCKS[location];
  const boat = useRef<Group>(null);
  const reduced = reducedMotion();
  useFrame(({ clock }) => {
    if (reduced || !boat.current) return;
    const t = clock.elapsedTime;
    boat.current.position.y = 0.045 * Math.sin(t * 1.42);
    boat.current.rotation.z = 0.018 * Math.sin(t * 0.95);
  });
  return (
    <>
      <group
        name={"Speedboat-" + location}
        position={[dock.x, location === "city" ? BEACH.surface : SERIBU_SEA, dock.z]}
        rotation-y={dock.yaw}
      >
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[1.34, 0.72, 2.78]} position={[0, 0.26, -0.96]} />
          <CuboidCollider args={[0.94, 0.71, 1.21]} position={[0, 0.45, 3.03]} />
          <CuboidCollider args={[0.8, 0.71, 0.41]} position={[0, 0.28, -4.16]} />
          <CuboidCollider args={[0.82, 0.91, 1.16]} position={[0, 1.78, -0.19]} />
        </RigidBody>
        <group ref={boat}>
          <Speedboat />
        </group>
      </group>
      {location === "seribu" && (
        <EntryRing
          position={[...dock.boarding]}
          groundY={dock.boarding[1]}
          labelMinCameraDistance={4}
          label="Speedboat ke Jakarta · Gratis"
        />
      )}
    </>
  );
}
