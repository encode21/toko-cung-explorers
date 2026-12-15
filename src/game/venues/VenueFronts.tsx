/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { slab } from "./parts";
import { OutdoorBatch } from "@/game/world/OutdoorBatch";
import { RangeCull } from "@/game/world/RangeCull";
import { EntryRing } from "@/game/home/EntryRing";
import { SITES, type Site } from "./layout";

function Front({ site: v }: { site: Site }) {
  const [x, z] = v.marker,
    [w, d] = v.size;
  const side = Math.abs(Math.sin(v.yaw)) > 0.5;
  const span = side ? d : w,
    depth = side ? w : d,
    h = v.key === "sva" ? 25 : v.key === "tennis" ? 5 : v.key === "station" ? 14 : 10;
  const parts = useMemo(() => {
    const a = [
      slab([0, h / 2, 0], [span, h, depth], "#ebe7dc"),
      slab([0, h, 0], [span + 0.6, 0.45, depth + 0.6], v.color),
      slab([0, 2.5, depth / 2], [span - 0.65, 4.8, 0.12], "#34565f"),
      slab([0, 4.35, depth / 2 + 0.7], [span, 1.65, 1.65], v.color),
      slab([0, 3.47, depth / 2 + 1], [span - 0.4, 0.08, 1.45], "#fff2b6"),
    ];
    for (let i = -span / 2 + 0.6; i < span / 2; i += 1.4)
      if (Math.abs(i) > 2.2) a.push(slab([i, h / 2, depth / 2 + 0.12], [0.22, h, 0.42], "#81694b"));
    for (let y = 6; y < h; y += 3.6)
      a.push(slab([0, y + 0.5, depth / 2], [span - 0.9, 2.45, 0.18], "#4e7381"));
    for (const s of [-1, 1]) {
      a.push(
        slab([s * 1.05, 1.7, depth / 2 + 0.12], [2, 3.4, 0.1], "#79a8af"),
        slab([s * 0.22, 1.35, depth / 2 + 0.2], [0.055, 0.65, 0.07], "#f0d6b7"),
      );
      a.push(
        slab([s * 4, 0.3, depth / 2 + 0.8], [2.7, 0.6, 0.9], "#d6b999"),
        slab([s * 4, 0.83, depth / 2 + 0.8], [2.5, 0.54, 0.77], "#437d4a"),
      );
    }
    return a;
  }, [span, depth, h, v]);
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider position={[x, h / 2, z]} args={[w / 2, h / 2, d / 2]} />
      </RigidBody>
      <RangeCull x={x} z={z} range={230}>
        <group position={[x, 0, z]} rotation-y={v.yaw}>
          <OutdoorBatch items={parts} shadows={false} />
          <Text
            position={[0, 4.38, depth / 2 + 1.56]}
            fontSize={0.78}
            color="#fff6df"
            fontWeight={800}
          >
            {v.label}
          </Text>
          <mesh position={[0, 3.48, depth / 2 + 1.55]}>
            <boxGeometry args={[span - 0.36, 0.09, 0.06]} />
            <meshBasicMaterial color="#fff4b1" />
          </mesh>
        </group>
      </RangeCull>
    </>
  );
}
export function VenueFronts() {
  return (
    <group name="VenueEntrances">
      {SITES.filter((s) => s.size[0]).map((v) => (
        <Front key={v.key} site={v} />
      ))}
      {SITES.map((v) => (
        <EntryRing
          key={v.key}
          position={[...v.position]}
          labelMinCameraDistance={7}
          label={v.label + " · " + v.fee}
        />
      ))}
    </group>
  );
}
