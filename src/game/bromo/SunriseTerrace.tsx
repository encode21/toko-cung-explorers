/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as T from "three";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { LampGlow } from "../world/RoadsideProps";
import { slabMaterial } from "../world/slab-material";
import { Shrubs } from "../world/BoulevardTrees";
import { elevation, type Point } from "./model";
import {
  fence,
  terrace,
  TERRACE_Y as floor,
  tribune,
  tribuneFloor,
  tribuneRails,
} from "./viewpoint";

const shape = new T.ShapeGeometry(new T.Shape(terrace.map(([x, z]) => new T.Vector2(x, -z))))
  .rotateX(-Math.PI / 2)
  .translate(0, floor, 0);
const paving = {
  vertices: new Float32Array(shape.getAttribute("position").array),
  indices: new Uint32Array(shape.index!.array),
};
const spans = fence.slice(1).map(([x, z], i) => {
  const [a, b] = fence[i]!;
  return {
    x: (a + x) / 2,
    z: (b + z) / 2,
    length: Math.hypot(x - a, z - b),
    ry: Math.atan2(b - z, x - a),
  };
});
/** Stone kerb, dark pillars with brick-red caps and steel bars, as at the real lookout. */
const { masonry, bars, joints } = (() => {
  const masonry: OutdoorPart[] = [],
    bars: OutdoorPart[] = [],
    joints: OutdoorPart[] = [];
  for (const { x, z, length, ry } of spans) {
    masonry.push(
      { p: [x, floor + 0.05, z], s: [length + 0.3, 0.7, 0.36], ry, color: "#57524d" },
      { p: [x, floor + 0.43, z], s: [length + 0.34, 0.09, 0.44], ry, color: "#8a4a3f" },
    );
    for (const y of [0.68, 0.9, 1.12])
      bars.push({ p: [x, floor + y, z], s: [length, 0.055, 0.055], ry, color: "#4c5a55" });
  }
  const pillar = ([x, z]: Point, ry: number) =>
    masonry.push(
      { p: [x, floor + 0.45, z], s: [0.52, 1.6, 0.52], ry, color: "#3b3735" },
      { p: [x, floor + 1.29, z], s: [0.68, 0.1, 0.68], ry, color: "#a2503f" },
      { p: [x, floor + 1.38, z], s: [0.46, 0.09, 0.46], ry, color: "#8a4335" },
    );
  fence.forEach((p, i) => pillar(p, (spans[i] ?? spans.at(-1)!).ry));
  for (const { x, z, length, ry } of spans) if (length > 6) pillar([x, z], ry);
  // Paving joints follow the curve of the wall.
  for (const k of [0.36, 0.7])
    for (const { x, z, length, ry } of spans.slice(0, -1))
      joints.push({
        p: [-5597 + (x + 5597) * (1 - k * 0.35), floor + 0.012, -9638.8 + (z + 9638.8) * (1 - k)],
        s: [length * 0.98, 0.012, 0.07],
        ry: Math.atan2(Math.sin(ry) * (1 - k), Math.cos(ry) * (1 - k * 0.35)),
        color: "#93897a",
      });
  return { masonry, bars, joints };
})();
const bushes: OutdoorPart[] = Array.from({ length: 30 }, (_, i) => {
  const x = -5643 + (i % 10) * 3.3 + 1.4 * Math.sin(i * 5),
    z = -9616 + Math.floor(i / 10) * 5 + 1.6 * Math.cos(i * 7),
    s = 1.7 + 0.5 * Math.sin(i * 3);
  return {
    p: [x, elevation(x, z) + s * 0.24, z],
    s: [s * 1.75, s * 0.75, s * 1.25],
    ry: i,
    color: ["#4d6b3b", "#5f7a3d", "#7d8142"][i % 3]!,
  };
});
const stone = slabMaterial("#baa991", 0.62);
stone.polygonOffsetFactor = -2;
const heads: OutdoorPart[] = [],
  pools: OutdoorPart[] = [];
for (const [x, z] of fence) {
  heads.push({ p: [x, floor + 1.51, z], s: [0.29, 0.18, 0.29], color: "#fbd995" });
  bars.push({ p: [x, floor + 1.64, z], s: [0.4, 0.08, 0.4], color: "#44382e" });
  pools.push({ p: [x, floor + 0.03, z - 0.67], s: [5.8, 1, 5.8], color: "#dda976" });
}
export function SunriseTerrace() {
  return (
    <>
      <mesh geometry={shape} material={stone} receiveShadow dispose={null} />
      <LampGlow heads={heads} pools={pools} />
      <OutdoorBatch items={joints} shadows={false} />
      <OutdoorBatch items={masonry} />
      <OutdoorBatch items={bars} shadows={false} />
      <Shrubs items={bushes} distance={260} />
      {/* Name stone, beside the wall like the original so it never hides the volcanoes. */}
      <group position={[-5585.6, floor, -9628.4]} rotation-y={-2.25}>
        <mesh position-y={0.09} castShadow receiveShadow>
          <boxGeometry args={[3.1, 0.18, 0.95]} />
          <meshStandardMaterial color="#a2503f" />
        </mesh>
        <mesh position-y={0.8} castShadow receiveShadow>
          <boxGeometry args={[2.8, 1.25, 0.5]} />
          <meshStandardMaterial color="#3b3735" />
        </mesh>
        <mesh position={[0, 0.82, 0.26]}>
          <boxGeometry args={[2.56, 1, 0.03]} />
          <meshStandardMaterial color="#f3efe4" />
        </mesh>
        <Text position={[0, 1.08, 0.29]} fontSize={0.3} color="#8a3529" fontWeight={700}>
          PENANJAKAN 1
        </Text>
        <Text position={[0, 0.8, 0.29]} fontSize={0.19} color="#3b3735">
          2.770 mdpl
        </Text>
        <Text position={[0, 0.53, 0.29]} fontSize={0.17} color="#3b3735">
          Bromo • Batok • Semeru
        </Text>
      </group>
      <RigidBody
        type="fixed"
        colliders={false}
        name="Pagar Penanjakan"
        userData={{ cameraPassThrough: true }}
      >
        {spans.map(({ x, z, length, ry }, i) => (
          <CuboidCollider
            key={i}
            position={[x, floor + 0.7, z]}
            rotation={[0, ry, 0]}
            args={[length / 2 + 0.2, 0.7, 0.24]}
          />
        ))}
        <CuboidCollider
          position={[-5585.6, floor + 0.7, -9628.4]}
          rotation={[0, -2.25, 0]}
          args={[1.5, 0.7, 0.45]}
        />
        <group position={[tribune.x, 1260, tribune.z]}>
          <TrimeshCollider args={[tribuneRails.vertices, tribuneRails.indices]} />
        </group>
      </RigidBody>
      <RigidBody type="fixed" colliders={false} userData={{ rampDeck: true, mountainTrail: true }}>
        <TrimeshCollider args={[paving.vertices, paving.indices]} />
        <group position={[tribune.x, 1260, tribune.z]}>
          <TrimeshCollider args={[tribuneFloor.vertices, tribuneFloor.indices]} friction={0.92} />
        </group>
      </RigidBody>
    </>
  );
}
