/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Text } from "@react-three/drei";
import { useMemo } from "react";
import { BaseAvatarV2 } from "@/game/avatar/BaseAvatarV2";
import { avatarFromSeed } from "@/identity/avatar";
import { EntryRing } from "@/game/home/EntryRing";
import { venueFurniture } from "./seats";
import { slab, bench } from "./parts";
import { OutdoorBatch } from "@/game/world/OutdoorBatch";

import { Zoo } from "./Zoo";
import { BasketballArena } from "./BasketballArena";
import { SportsGround } from "./SportsGround";
import { type Site } from "./layout";
import type { GbkArena } from "../world/gbk-layout";
import { GbkInterior } from "./GbkInterior";
import { VenueSound } from "./VenueSound";

function Reception({ site: v }: { site: Site }) {
  const z = v.depth / 2 - 4;
  const panelHeight = v.sport === "basketball" ? 3.35 : 4.6;
  const parts = useMemo(
    () => [
      slab([-5, 0.5, z], [4, 1, 0.9], v.color),
      slab([-5, 1.03, z], [4.2, 0.1, 1.05], "#ffdda8"),
      slab([-5, panelHeight / 2, z + 2], [5, panelHeight, 0.22], v.color),
      slab([-4, 1.31, z], [0.68, 0.45, 0.07], "#243239"),
      ...(v.sport === "basketball" ? [] : venueFurniture(v).wood).flatMap(([x, z, yaw]) =>
        bench(x, z, yaw),
      ),
      ...[-1, 1].map((s) => slab([s * 2, 1.7, z + 3.7], [0.25, 3.4, 0.25], v.color)),
      slab([0, 3.22, z + 3.7], [4.4, 0.72, 0.35], v.color),
    ],
    [v, z, panelHeight],
  );
  return (
    <>
      <OutdoorBatch items={parts} />
      <group position={[-5, 0, z + 1]} rotation-y={Math.PI}>
        <BaseAvatarV2 avatar={avatarFromSeed(v.key)} />
      </group>
      <Text position={[-5, panelHeight * 0.72, z + 1.8]} rotation-y={Math.PI} fontSize={0.39}>
        INFORMASI
      </Text>
      <Text position={[0, 3.26, z + 3.48]} rotation-y={Math.PI} fontSize={0.36}>
        KELUAR
      </Text>
    </>
  );
}
export default function VenueScene({ site: v }: { site: Site | GbkArena }) {
  if (v.sport === "explore") return <GbkInterior site={v} />;
  const w = v.width / 2,
    d = v.depth / 2,
    zoo = v.sport === "zoo",
    hall = v.sport === "basketball",
    wall = hall ? 6 : 3;

  return (
    <group name={"Visit-" + v.key}>
      <VenueSound site={v} />
      <RigidBody type="fixed" colliders={false} position={[v.x, 0, v.z]}>
        <CuboidCollider position={[0, -0.5, 0]} args={[w, 0.5, d]} />
        <CuboidCollider position={[-5, 1, d - 3]} args={[2, 1, 1.2]} />
        {[-1, 1].map((s) => (
          <CuboidCollider key={"x" + s} position={[s * w, wall, 0]} args={[0.25, wall, d]} />
        ))}
        {[-1, 1].map((s) => (
          <CuboidCollider key={"z" + s} position={[0, wall, s * d]} args={[w, wall, 0.25]} />
        ))}
      </RigidBody>
      <group position={[v.x, 0, v.z]}>
        <mesh position-y={-0.11} receiveShadow>
          <boxGeometry args={[v.width, 0.22, v.depth]} />
          <meshStandardMaterial color={zoo ? "#82ac5a" : hall ? "#414e61" : "#b5ae9f"} />
        </mesh>
        {zoo ? <Zoo /> : hall ? <BasketballArena site={v} /> : <SportsGround site={v} />}
        <Reception site={v} />
        {!hall && <hemisphereLight args={["#fff5e1", "#f3d6ad", zoo ? 0.45 : 1.4]} />}
      </group>
      <EntryRing
        position={[v.x, 0, v.z + d - 2]}
        labelMinCameraDistance={7}
        label="Keluar ke Jakarta"
      />
    </group>
  );
}
