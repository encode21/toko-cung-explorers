/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { DoubleSide } from "three";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { RangeCull } from "../world/RangeCull";
import { tollRails } from "./guardrail";

export function TollRails() {
  const pieces = useMemo(tollRails, []);
  useEffect(() => () => pieces.forEach((p) => p.beam.dispose()), [pieces]);
  return (
    <>
      {pieces.map(({ x, z, beam, parts }) => (
        <RangeCull key={z} x={x} z={z} range={650}>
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
        </RangeCull>
      ))}
      <RigidBody type="fixed" colliders={false} name="Pagar Tol">
        {pieces.map(({ z, vertices, indices }) => (
          <TrimeshCollider key={z} args={[vertices, indices]} />
        ))}
      </RigidBody>
    </>
  );
}
