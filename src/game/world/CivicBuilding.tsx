/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { ReactNode } from "react";
import { Model } from "./Model";
import { BuildingDetail } from "./BuildingDetail";
import type { CITY_HALL_TERRACE } from "./civic-layout";

export function CivicBuilding({
  name,
  asset,
  site,
  terrace,
  children,
}: {
  name: string;
  asset: string;
  site: { x: number; z: number; rotation: number };
  terrace: typeof CITY_HALL_TERRACE;
  children: ReactNode;
}) {
  const { x, z, rotation } = site;
  const { position, size, top } = terrace;
  return (
    <>
      <RigidBody type="fixed" colliders={false} position={position}>
        <CuboidCollider args={[size[0] / 2, size[1] / 2, size[2] / 2]} />
        <mesh receiveShadow>
          <boxGeometry args={size} />
          <meshStandardMaterial color="#c9bca9" roughness={0.95} />
        </mesh>
      </RigidBody>
      <group name={name} position={[x, top, z]} rotation-y={rotation}>
        <RigidBody type="fixed" colliders={false}>
          {children}
        </RigidBody>
        <BuildingDetail
          x={x}
          z={z}
          radius={15}
          fallback={<Model url={`/assets/world/${asset}-lite.glb`} groundAlign={false} />}
        >
          <Model url={`/assets/world/${asset}.glb`} groundAlign={false} />
        </BuildingDetail>
      </group>
    </>
  );
}
