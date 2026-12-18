/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { DoubleSide } from "three";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { RangeCull } from "../world/RangeCull";
import { cemoroBarriers } from "./cemoro-barriers";

export function CemoroRoadside() {
  const { beam, parts, pad, vertices, indices } = useMemo(cemoroBarriers, []);
  useEffect(
    () => () => {
      beam.dispose();
      pad.dispose();
    },
    [beam, pad],
  );
  return (
    <>
      <RangeCull x={-4000} z={-7510} range={950}>
        <mesh geometry={beam} receiveShadow>
          <meshStandardMaterial
            color="#bac2c2"
            roughness={0.58}
            metalness={0.24}
            side={DoubleSide}
            flatShading
          />
        </mesh>
        <OutdoorBatch items={parts} shadows={false} />
        <mesh geometry={pad} receiveShadow renderOrder={1}>
          <meshStandardMaterial vertexColors roughness={0.93} transparent depthWrite={false} />
        </mesh>
      </RangeCull>
      <RigidBody type="fixed" colliders={false} name="Pagar Cemoro Lawang">
        <TrimeshCollider args={[vertices, indices]} />
      </RigidBody>
    </>
  );
}
