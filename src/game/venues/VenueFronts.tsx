/** @jsxImportSource @/game/jsx */
import { Plang } from "../world/Plang";
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { slab } from "./parts";
import { OutdoorBatch } from "@/game/world/OutdoorBatch";
import { RangeCull } from "@/game/world/RangeCull";
import { EntryRing } from "@/game/home/EntryRing";
import { BasketballEntrance } from "./Basketball";
import { Landmarks } from "./Landmarks";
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
    if (v.sport === "basketball") {
      const ridge = 3.4,
        pitch = Math.atan2(ridge, span / 2);
      // Recess the gable behind the roof trim and repeat the hall's steel ribs.
      for (let i = 0; i < 16; i++) {
        a.push(
          slab(
            [0, h + ((i + 0.5) * ridge) / 16, 0],
            [span * (1 - i / 16), ridge / 16, depth],
            "#364a64",
          ),
        );
      }
      for (const s of [-1, 1]) {
        const length = Math.hypot(span / 2, ridge) + 0.85;
        a.push({
          ...slab([(s * span) / 4, h + ridge / 2 + 0.23, 0], [length, 0.5, depth + 1.2], "#1d3048"),
          rz: -s * pitch,
        });
        for (let i = 0; i < 8; i++) {
          const u = (i + 0.5) / 8;
          const rise = ridge * (1 - u);
          a.push(
            slab(
              [(s * u * span) / 2, h + rise / 2, depth / 2 + 0.13],
              [0.16, rise, 0.29],
              "#17293c",
            ),
          );
        }
      }
    }
    return a;
  }, [span, depth, h, v]);
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider position={[x, h / 2, z]} args={[w / 2, h / 2, d / 2]} />
      </RigidBody>
      <RangeCull x={x} z={z} range={v.sport === "basketball" ? 350 : 230}>
        {v.key === "tennis" ? (
          <Plang
            text="TENIS OUTDOOR 1"
            position={[x + w / 2 + 0.14, 2.55, z]}
            rotationY={v.yaw}
            width={6}
          />
        ) : (
          <group position={[x, 0, z]} rotation-y={v.yaw}>
            <OutdoorBatch items={parts} shadows={false} />
            <group position-z={depth / 2}>
              {v.sport === "basketball" ? (
                <BasketballEntrance />
              ) : (
                <OptionalAsset>
                  <Landmarks name="clubhouse" />
                </OptionalAsset>
              )}
            </group>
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
        )}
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
          groundY={v.sport === "basketball" ? 0.036 : 0}
          labelMinCameraDistance={v.sport === "basketball" ? 15 : 7}
          label={v.label + " · " + v.fee}
        />
      ))}
    </group>
  );
}
