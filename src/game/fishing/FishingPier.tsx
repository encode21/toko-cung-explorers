/** @jsxImportSource @/game/jsx */
import { Yacht } from "../mountain/Yacht";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { CityBench } from "@/game/world/props/CityBench";
import { Plang } from "@/game/world/Plang";
import { FISHING_DECKS, FISHING_RAILS } from "./pier-layout";

const boards: OutdoorPart[] = FISHING_DECKS.flatMap((d) => {
  const count = Math.ceil(d.depth / 0.38);
  return Array.from({ length: count }, (_, i) => ({
    p: [d.x, 0.1, d.z - d.depth / 2 + ((i + 0.5) * d.depth) / count],
    s: [d.width, 0.2, d.depth / count - 0.018],
    color: ["#b8875b", "#c5966a", "#ad7d54"][i % 3]!,
  }));
});
const piles: OutdoorPart[] = [];
const ropes: OutdoorPart[] = [];
for (const [x0, z0, x1, z1] of FISHING_RAILS) {
  const length = Math.hypot(x1 - x0, z1 - z0);
  const count = Math.ceil(length / 3);
  for (let i = 0; i <= count; i++)
    piles.push({
      p: [x0 + ((x1 - x0) * i) / count, -1.5, z0 + ((z1 - z0) * i) / count],
      s: [0.24, 5.4, 0.24],
      color: "#6e4f3c",
    });
  for (const y of [0.6, 1.02])
    ropes.push({
      p: [(x0 + x1) / 2, y, (z0 + z1) / 2],
      s: [length, 0.045, 0.045],
      ry: -Math.atan2(z1 - z0, x1 - x0),
      color: "#dfcc9e",
    });
}

export function FishingPier() {
  return (
    <group name="CoastalFishingPier">
      <Yacht location="city" />
      <OutdoorBatch items={boards} />
      <OutdoorBatch items={piles} shape="round" />
      <OutdoorBatch items={ropes} shadows={false} />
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
        <group key={x} position={[x, 0.7, -68.14]}>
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
        sub="YACHT KE GUNUNG · MEMANCING"
        position={[-553, 0.2, -50.5]}
        size={0.36}
        board="#27616b"
        textColor="#fff1d4"
        twoSided
      />
    </group>
  );
}
