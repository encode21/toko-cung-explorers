/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import type { Group } from "three";
import { EntryRing } from "../home/EntryRing";
import { BEACH } from "../swimming/model";
import { reducedMotion } from "../vehicles/visual";
import { SPEEDBOAT_ACCENT, SPEEDBOAT_DOCKS, type SpeedboatPort } from "./speedboat-docks";
import { SERIBU_SEA } from "./model";
import { speedboatGeometry } from "./speedboat-geometry";

/** Origin on the waterline, bow towards +Z. The travel film needs no physics. */
export function Speedboat({
  accent = SPEEDBOAT_ACCENT,
  moored = false,
}: {
  accent?: string;
  moored?: boolean;
}) {
  const model = speedboatGeometry();
  const boat = useRef<Group>(null);
  const reduced = reducedMotion();
  useFrame(({ clock }) => {
    if (!moored || reduced || !boat.current) return;
    const t = clock.elapsedTime;
    boat.current.position.y = 0.012 * Math.sin(t * 1.42);
    boat.current.rotation.z = 0.005 * Math.sin(t * 0.95);
  });

  return (
    <group>
      {moored && (
        <RigidBody type="fixed" colliders={false}>
          <TrimeshCollider args={[model.shell.vertices, model.shell.indices]} />
          {model.blocks.map(({ p, args }, i) => (
            <CuboidCollider key={i} args={args} position={p} />
          ))}
        </RigidBody>
      )}
      <group ref={boat}>
        <mesh geometry={model.body} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.37} metalness={0.14} />
        </mesh>
        <mesh geometry={model.paint} castShadow>
          <meshStandardMaterial
            color={accent}
            roughness={0.27}
            metalness={0.15}
            emissive={accent}
            emissiveIntensity={0.075}
          />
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
    </group>
  );
}

export function MooredSpeedboat({ location }: { location: SpeedboatPort }) {
  const dock = SPEEDBOAT_DOCKS[location];
  return (
    <>
      <group
        name={"Speedboat-" + location}
        position={[dock.x, location === "city" ? BEACH.surface : SERIBU_SEA, dock.z]}
        rotation-y={dock.yaw}
      >
        <Speedboat moored />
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
