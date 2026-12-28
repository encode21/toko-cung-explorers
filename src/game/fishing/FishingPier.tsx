/** @jsxImportSource @/game/jsx */
import { MooredSpeedboat } from "../seribu/Speedboat";
import { Yacht } from "../mountain/Yacht";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { PierTimber } from "./PierTimber";
import { PierGear } from "./PierGear";
import { CityBench } from "@/game/world/props/CityBench";
import { Plang } from "@/game/world/Plang";
import { FISHING_DECKS, FISHING_RAILS } from "./pier-layout";

export function FishingPier() {
  return (
    <group name="CoastalFishingPier">
      <Yacht location="city" />
      <MooredSpeedboat location="city" />
      <PierTimber />
      <PierGear />
      <Plang
        mode="post"
        text="NELAYAN"
        sub="PILIH KAPAL · MELAUT"
        board="#11656c"
        frameColor="#e2a448"
        size={0.42}
        width={3.7}
        position={[-559, 0.2, -54]}
        twoSided
      />
      <RigidBody type="fixed" colliders={false}>
        {FISHING_DECKS.map((d) => (
          <CuboidCollider
            key={`${d.x}:${d.z}`}
            args={[d.width / 2, 0.1, d.depth / 2]}
            position={[d.x, 0.1, d.z]}
          />
        ))}
        {FISHING_RAILS.map(([x0, z0, x1, z1], i) => (
          <CuboidCollider
            key={i}
            args={[Math.hypot(x1 - x0, z1 - z0) / 2, 0.5, 0.08]}
            position={[(x0 + x1) / 2, 0.7, (z0 + z1) / 2]}
            rotation={[0, -Math.atan2(z1 - z0, x1 - x0), 0]}
          />
        ))}
      </RigidBody>
      <CityBench position={[-564, 0.2, -42]} yaw={Math.PI} />
      <CityBench position={[-554, 0.2, -42]} yaw={Math.PI} />
      {[-564, -552].map((x) => (
        <group key={x} position={[x + 1.14, 0.74, -67.86]}>
          <mesh>
            <torusGeometry args={[0.31, 0.09, 8, 16]} />
            <meshStandardMaterial color="#ed8b43" roughness={0.85} />
          </mesh>
          {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((a) => (
            <mesh key={a} rotation-z={a}>
              <torusGeometry args={[0.31, 0.095, 6, 4, 0.3]} />
              <meshStandardMaterial color="#fff1d4" roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
      <Plang
        mode="post"
        text="DERMAGA CUNG"
        sub="NELAYAN · MANCING · YACHT · SPEEDBOAT"
        rotationY={Math.PI / 2}
        position={[-553, 0.2, -50.5]}
        size={0.36}
        board="#27616b"
        textColor="#fff1d4"
        twoSided
      />
    </group>
  );
}
