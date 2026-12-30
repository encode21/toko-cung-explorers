/** @jsxImportSource @/game/jsx */
import { Text, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Suspense, useMemo, useRef } from "react";
import type { Group } from "three";
import { LodAvatar } from "../npc/LodAvatar";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { BoulevardTrees } from "../world/BoulevardTrees";
import { restAreas, type Point } from "./model";

function Sign({ name, p }: { name: string; p: Point }) {
  return (
    <Suspense fallback={null}>
      <Text
        position={p}
        rotation-y={Math.PI}
        fontSize={0.62}
        maxWidth={10}
        color="#fff5db"
        outlineWidth={0.03}
        outlineColor="#22322b"
      >
        {name}
      </Text>
    </Suspense>
  );
}
function Saung() {
  const { scene } = useGLTF("/assets/touring/saung.glb");
  return (
    <primitive
      object={useMemo(() => scene.clone(), [scene])}
      position={[21, 0, 0]}
      rotation-y={Math.PI / 2}
    />
  );
}
function Platform({ p, w, d, color }: { p: Point; w: number; d: number; color: string }) {
  return (
    <>
      <mesh position={p} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <RigidBody type="fixed" colliders={false} userData={{ rampDeck: true }}>
        <CuboidCollider position={p} args={[w / 2, 0.08, d / 2]} />
      </RigidBody>
    </>
  );
}
function Box({ p, s, color }: { p: Point; s: Point; color: string }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}
export function RestStop({ stop }: { stop: (typeof restAreas)[number] }) {
  const [x, y, z] = stop.center;
  return (
    <group position={[x, y, z]} rotation-y={stop.yaw}>
      <Platform p={[16, -0.089, 0]} w={22} d={39} color="#8b8577" />
      {[-16, -12, -8, 8, 12, 16].map((a) => (
        <Box key={a} p={[15, 0.006, a]} s={[6, 0.02, 0.12]} color="#e3e1c9" />
      ))}
      <Suspense fallback={null}>
        <Saung />
      </Suspense>
      <group position={[20, 0, -3.3]} rotation-y={0.67}>
        <Box p={[0, 1.74, 0]} s={[7, 1.3, 0.24]} color="#235344" />
        <Sign name={stop.label} p={[0, 1.75, -0.15]} />
      </group>
      <RigidBody type="fixed" colliders="cuboid">
        <Box p={[21, 0.22, 0]} s={[0.56, 0.44, 3.2]} color="#7c5235" />
        <Box p={[20, 1, -3.3]} s={[0.21, 2, 0.21]} color="#67482d" />
      </RigidBody>
    </group>
  );
}

function Resident({ i }: { i: number }) {
  const ref = useRef<Group>(null),
    speed = useRef(0);
  useFrame(({ clock }) => {
    const phase = (clock.elapsedTime * 1.15 + i * 12) % 80;
    speed.current = i < 2 ? 0 : 1.15;
    if (!ref.current || i < 2) return;
    ref.current.position.x = -6700 + (phase < 40 ? phase : 80 - phase);
    ref.current.rotation.y = phase < 40 ? Math.PI / 2 : -Math.PI / 2;
  });
  return (
    <group
      ref={ref}
      position={i < 2 ? [-6683 + i * 6, 370.27, 2207] : [-6680, 370, 2153 + (i % 3) * 4]}
      rotation-y={Math.PI}
    >
      <LodAvatar
        lodId={"tour-" + i}
        avatarId={["npc-shopper-1", "npc-pedestrian-2", "npc-hijab-a", "npc-shopper-3"][i % 4]!}
        speed={speed}
      />
    </group>
  );
}
const shops = [
  "Toko Bunga",
  "Oleh-oleh",
  "Apotek",
  "Batik Malang",
  "Toko Buku",
  "Roti Bakar",
  "Warung",
  "Bengkel",
];
const facades: OutdoorPart[] = [],
  walls: OutdoorPart[] = [],
  trees: OutdoorPart[] = [];
function block(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  solid = false,
) {
  (solid ? walls : facades).push({ p: [x, 370 + y, z], s: [w, h, d], color });
}
for (let i = 0; i < 8; i++) {
  const x = -6750 + i * 20,
    h = i % 3 === 0 ? 10 : 7;
  block(x, h / 2, 2222, 19, h, 13, ["#c69a77", "#ebe1cb", "#a7b6ad"][i % 3]!, true);
  block(x, 4, 2215, 19, 0.32, 2, "#6a4031");
  block(x, 2, 2215.4, 14, 2.9, 0.2, "#395454");
  for (const dx of [-6, 0, 6]) block(x + dx, 5.7, 2215.28, 3.7, 1.66, 0.16, "#415457");
  block(x, h + 0.23, 2222, 19.7, 0.5, 14, "#934e37");
}
for (let i = 0; i < 15; i++) {
  const x = -6750 + i * 10;
  trees.push({ p: [x, 370, 2132], s: [1.5, 1.7, 1.5], color: "#9a9e66" });
  if (Math.abs(x + 6680) > 15) trees.push({ p: [x, 370, 2166], s: [1, 1.2, 1], color: "#828145" });
  block(x - 4, 0.02, 2192, 0.12, 0.02, 6, "#e1dfca");
}
for (const x of [-6683, -6677]) {
  block(x, 0.37, 2203, 1.7, 0.74, 1, "#a57747", true);
  for (const side of [-1, 1]) block(x, 0.23, 2203 + side * 0.9, 1.7, 0.46, 0.4, "#794f31");
  block(x, 0.5, 2206, 3, 1, 0.8, "#754832", true);
  block(x, 1.08, 2206, 3.23, 0.12, 1, "#e1b779");
  for (const dx of [-0.6, 0, 0.6]) {
    block(x + dx, 1.2, 2206, 0.22, 0.16, 0.22, "#f8d196");
    block(x + dx, 0.81, 2203, 0.18, 0.16, 0.18, "#fce3b0");
  }
  block(x, 2.2, 2209.7, 4.5, 1.25, 0.1, "#2b463d");
}
for (const x of [-6700, -6660, -6720, -6640]) {
  block(x, 2.45, 2170, 0.17, 4.9, 0.17, "#474744", true);
  block(x, 4.9, 2170, 0.68, 0.55, 0.68, "#fff2c5");
  block(x, 0.22, 2166, 3.6, 0.44, 1.5, "#887463", true);
  block(x, 0.69, 2166, 3.4, 0.66, 1.25, "#577849");
}
for (const x of [-6688, -6672]) {
  block(x, 1.95, 2207, 0.16, 3.9, 5.9, "#b5865d", true);
  block(x, 0.41, 2197, 1.8, 0.82, 1.5, "#916c55", true);
  block(x, 1.26, 2197, 1.68, 0.97, 1.38, "#607d41");
}
block(-6680, 4.3, 2204, 19, 0.6, 14, "#743d2d");
block(-6680, 2, 2210, 18, 4, 0.3, "#e6c8a3", true);
for (const x of [-6688, -6672]) {
  block(x, 2, 2198, 0.4, 4, 0.4, "#805133", true);
  block(x, 2, 2209, 0.4, 4, 0.4, "#805133", true);
}
block(-6738, 5, 2150, 23, 0.65, 17, "#b83c32");
for (const x of [-6744, -6732]) {
  block(x, 2.4, 2150, 0.5, 4.8, 0.5, "#dedbd1", true);
  block(x, 1, 2150, 1.7, 2, 1.14, "#bf4239", true);
  block(x, 1.49, 2150.6, 1.5, 0.8, 0.1, "#292e32");
}
block(-6680, 0.05, 2148, 62, 0.14, 38, "#79984d");
block(-6680, 0.16, 2148, 4, 0.1, 38, "#ccbd99");
block(-6680, 0.16, 2148, 62, 0.1, 4, "#ccbd99");
block(-6680, 0.39, 2148, 9, 0.77, 9, "#baada0", true);
block(-6680, 0.81, 2148, 8, 0.1, 8, "#61999b");
block(-6680, 3.2, 2148, 1.8, 6, 1.8, "#dbcca5", true);
block(-6680, 6.4, 2148, 2.7, 0.56, 2.7, "#956f43");
export function Malang() {
  return (
    <>
      <Platform p={[-6680, 369.91, 2180]} w={172} d={116} color="#97928a" />
      <OutdoorBatch items={facades} />
      <RigidBody type="fixed" colliders={false}>
        {walls.map(({ p, s }, i) => (
          <CuboidCollider key={i} position={p} args={[s[0] / 2, s[1] / 2, s[2] / 2]} />
        ))}
      </RigidBody>
      <OutdoorBatch items={walls} />
      <BoulevardTrees items={trees} roadside={false} distance={280} />
      <Sign name="Kedai Malang" p={[-6680, 374.25, 2196.93]} />
      <Sign name="Bakso & teh" p={[-6683, 372.6, 2206]} />
      <Sign name="Kopi" p={[-6677, 372.6, 2206]} />
      <Sign name="SPBU" p={[-6738, 375, 2141.41]} />
      {shops.map((name, i) => (
        <Sign key={name} name={name} p={[-6750 + i * 20, 373.7, 2213.9]} />
      ))}
      <Suspense fallback={null}>
        {Array.from({ length: 7 }, (_, i) => (
          <Resident key={i} i={i} />
        ))}
      </Suspense>
    </>
  );
}
