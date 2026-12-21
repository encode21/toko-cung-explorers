/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, PointLight, Sprite } from "three";
import { useGame } from "@/state/game-store";
import { Campfire } from "./Campfire";
import { MountainCampTent } from "../mountain/MountainCamps";
import { MountainLantern } from "../mountain/MountainLantern";
import { elevation } from "./model";
import { fires, stalls, tents, trackStalls } from "./places";
import { puff } from "./puff";
import { spot } from "./track";

const PUFFS = 7;
const names = trackStalls.map(
  ({ front }) => stalls.find((s) => s.x === front.x && s.z === front.z)!.title,
);
const lanterns = [
  ...[-44, -12, 4, 38].map((along) => spot("kemah", along, 19.5)),
  spot("kemah", -6, 38),
  spot("kemah", 30, 44),
  ...(["savana", "berbisik", "lautan"] as const).map((stop) => spot(stop, 11, 20)),
];

/** The savanna camp site and the food stalls at every stop of the sand road. */
export function Camp() {
  const near = useGame((s) => Math.hypot(s.playerPos[0] + 3620, s.playerPos[2] + 2300) < 420);
  const cx = useGame((s) => Math.round(s.playerPos[0] / 80) * 80),
    cz = useGame((s) => Math.round(s.playerPos[2] / 80) * 80);
  const close = (x: number, z: number) => Math.hypot(x - cx, z - cz) < 300;
  const smoke = useRef<Group>(null);
  const light = useRef<PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (light.current) light.current.intensity = near ? 20 + 3 * Math.sin(t * 9) : 0;
    smoke.current?.children.forEach((child, i) => {
      const fire = fires[Math.floor(i / PUFFS)]!;
      const rise = (t * 0.16 + i / PUFFS) % 1;
      child.position.set(
        fire.x + rise * rise * 2.2,
        fire.y + 1 + rise * 6,
        fire.z + 0.3 * Math.sin(i + rise * 4),
      );
      child.scale.setScalar(0.6 + rise * 2.6);
      (child as Sprite).material.opacity = 0.3 * Math.sin(Math.PI * rise);
    });
  });
  return (
    <>
      {/* Always mounted: adding a light later would recompile every material. */}
      <pointLight
        ref={light}
        position={[fires[0]!.x, fires[0]!.y + 1.3, fires[0]!.z]}
        color="#ffab4b"
        distance={16}
        intensity={0}
      />
      {near && (
        <>
          {tents.map(({ x, z, yaw, theme }) => (
            <MountainCampTent key={x} position={[x, elevation(x, z), z]} yaw={yaw} theme={theme} />
          ))}
          {fires.map(({ x, y, z }) => (
            <Campfire key={x} position={[x, y, z]} />
          ))}
          <group ref={smoke}>
            {Array.from({ length: fires.length * PUFFS }, (_, i) => (
              <sprite key={i}>
                <spriteMaterial map={puff} transparent depthWrite={false} color="#cfc8be" />
              </sprite>
            ))}
          </group>
        </>
      )}
      {trackStalls.map(
        ({ x, z, yaw }, i) =>
          close(x, z) && (
            <group key={x} position={[x, elevation(x, z), z]} rotation-y={yaw}>
              <mesh position={[0, 2.62, 2.16]}>
                <boxGeometry args={[4.4, 0.56, 0.07]} />
                <meshStandardMaterial color="#17483c" />
              </mesh>
              <Text position={[0, 2.62, 2.21]} fontSize={0.32} color="#fff3d2">
                {names[i]}
              </Text>
            </group>
          ),
      )}
      {lanterns.map(
        ([x, z]) =>
          close(x, z) && <MountainLantern key={x} position={[x, elevation(x, z), z]} active />,
      )}
    </>
  );
}
