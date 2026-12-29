/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import type { Group } from "three";
import { FAST_TABLET } from "@/game/engine/quality";
import { updateVisible } from "@/game/world/visual-matrices";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { StyledBatch, StyledGeometry } from "@/game/assets/StyledBatch";
import { LampGlow } from "@/game/world/RoadsideProps";
import { TimedEmission } from "@/game/time/TimedFixtures";
import { ConcertLights } from "./ConcertLights";
import { CONCERT_CENTER as C, CONCERT_BENCHES } from "./venue-layout";
import { marquee, panorama, danceFloor } from "./concert-art";
import { stage, diodes } from "./concert-stage";
import { plaza, bulbs, pools, planters } from "./concert-plaza";

const structure = [...stage, ...plaza];

function StageArtwork() {
  const maps = useMemo(() => ({ sign: marquee(), wall: panorama(), floor: danceFloor() }), []);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    if (FAST_TABLET) for (const map of Object.values(maps)) gl.initTexture(map);
    return () => {
      for (const map of Object.values(maps)) map.dispose();
    };
  }, [gl, maps]);
  return (
    <>
      <mesh position={[0, 7.66, -6.57]} name="Cung Live">
        <planeGeometry args={[16.87, 1.82]} />
        <meshBasicMaterial map={maps.sign} toneMapped={false} />
      </mesh>
      <mesh position={[0, 3.36, -13.13]}>
        <planeGeometry args={[15.5, 5.3]} />
        <meshBasicMaterial map={maps.wall} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.076, 2.2]} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[5.28, 96]} />
        <meshStandardMaterial map={maps.floor} roughness={0.77} />
      </mesh>
    </>
  );
}

function ConcertCollision() {
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[14, 0.2, 13]} position={[0, -0.135, -1]} />
      <CuboidCollider args={[9, 0.2, 3.5]} position={[0, 0.2, -10]} />
      <CuboidCollider args={[9, 3.3, 0.24]} position={[0, 3.68, -13.38]} />
      <CuboidCollider args={[1.16, 0.7, 0.83]} position={[3.42, 1.1, -10.62]} />
      <CuboidCollider args={[1.63, 0.53, 0.355]} position={[-3.67, 0.93, -10.63]} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <CuboidCollider args={[0.82, 1.26, 0.64]} position={[side * 7.41, 1.66, -9.12]} />
          <CuboidCollider args={[0.45, 3.31, 0.53]} position={[side * 8.86, 3.64, -7.77]} />
          <CuboidCollider args={[0.465, 0.22, 0.31]} position={[side * 3.55, 0.62, -7.32]} />
          <CuboidCollider args={[0.34, 0.4, 0.34]} position={[side * 5.75, 0.81, -7.42]} />
        </group>
      ))}
      {CONCERT_BENCHES.map(({ id, x, z, yaw }) => (
        <group key={id} position={[x - C, 0, z]} rotation-y={yaw}>
          <CuboidCollider args={[1.16, 0.25, 0.35]} position={[0, 0.3, 0]} />
          <CuboidCollider args={[1.16, 0.36, 0.065]} position={[0, 0.84, -0.41]} />
        </group>
      ))}
      {planters.map(({ x, z }) => (
        <CuboidCollider key={x + "-" + z} args={[0.72, 0.38, 0.69]} position={[x, 0.43, z]} />
      ))}
    </RigidBody>
  );
}

export function ConcertSet({ active = true }: { active?: boolean }) {
  const stageRef = useRef<Group>(null);
  const get = useThree((s) => s.get);
  // The plaza first enters range directly under the JPO. Prepare its materials during city load.
  useEffect(() => {
    if (!FAST_TABLET || !stageRef.current) return;
    const { gl, scene, camera } = get();
    void gl.compileAsync(stageRef.current, camera, scene);
  }, [get]);
  return (
    <>
      <group
        ref={stageRef}
        visible={active}
        updateMatrixWorld={updateVisible}
        position={[C, 0, 0]}
        name="CungLivePlaza"
      >
        <StyledBatch items={structure} />
        <mesh>
          <StyledGeometry items={diodes} />
          <meshBasicMaterial vertexColors toneMapped={false} />
        </mesh>
        <mesh>
          <StyledGeometry items={bulbs} />
          <TimedEmission circuit="street" />
        </mesh>
        <StageArtwork />
        <ConcertLights active={active} />
        {active && <ConcertCollision />}
        {/* The top of the ramp meets the 40 cm deck. Keep trim flush for walking. */}
        {active && (
          <RigidBody
            type="fixed"
            colliders="cuboid"
            position={[0, 0.145, -4.94]}
            rotation={[0.108, 0, 0]}
          >
            <mesh receiveShadow>
              <boxGeometry args={[4, 0.16, 3.25]} />
              <meshStandardMaterial color="#526274" roughness={0.84} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 1.86, 0.082, 0]}>
                <boxGeometry args={[0.07, 0.005, 3.2]} />
                <meshBasicMaterial color="#ffc66f" />
              </mesh>
            ))}
          </RigidBody>
        )}
      </group>
      {active && <LampGlow heads={[]} pools={pools} />}
    </>
  );
}
