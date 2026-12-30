/** @jsxImportSource @/game/jsx */
import { Text, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Suspense, useMemo, useRef } from "react";
import { MeshStandardMaterial, type Group } from "three";
import { LodAvatar } from "../npc/LodAvatar";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { BoulevardTrees, useShrub } from "../world/BoulevardTrees";
import { LampGlow } from "../world/RoadsideProps";
import { fadeShadow } from "./atmosphere";
import { restAreas, type Point } from "./model";

function Sign({ name, p, width = 10 }: { name: string; p: Point; width?: number }) {
  return (
    <Suspense fallback={null}>
      <Text
        position={p}
        rotation-y={Math.PI}
        fontSize={Math.min(0.62, (width * 1.64) / name.length)}
        maxWidth={width}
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
const pavers = new MeshStandardMaterial({ color: "#756f61", roughness: 0.85 });
pavers.onBeforeCompile = (shader) => {
  fadeShadow(shader);
  shader.vertexShader =
    "varying vec2 paving;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\npaving=position.xz;",
    );
  shader.fragmentShader =
    "varying vec2 paving;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
    #include <color_fragment>
    vec2 p=paving*vec2(2.4,4.8);
    p.x+=mod(floor(p.y),2.)*.5;
    vec2 edge=abs(fract(p)-.5);
    float seams=smoothstep(.44,.5,max(edge.x,edge.y))*(1.-smoothstep(.17,.7,length(fwidth(p))));
    float stone=fract(sin(dot(floor(p),vec2(13.71,72.19)))*2517.3);
    float shelter=1.-smoothstep(1.3,3.5,length((paving-vec2(5.,0.))*vec2(1.,.78)));
    float verge=smoothstep(7.,11.,paving.x)+smoothstep(17.,20.,abs(paving.y));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.6,.39),verge*.68)* (1.-.43*shelter);
    diffuseColor.rgb*=.88+.24*stone-.22*seams+.06*sin(paving.x*.4+paving.y);
  `,
    );
};
const timber: OutdoorPart[] = [],
  border: OutdoorPart[] = [],
  blossoms: OutdoorPart[] = [];
const canopy: OutdoorPart[] = [
  { p: [28.5, -0.38, 12.5], s: [1.18, 1.56, 1.16], ry: 0.6, color: "#8e9957" },
  { p: [29.2, -0.4, 17.6], s: [0.78, 0.92, 0.73], ry: 2.3, color: "#718b48" },
  { p: [23, -0.34, -21.4], s: [1.11, 1.26, 1.33], ry: 3.6, color: "#829448" },
  { p: [28.4, -0.34, -8], s: [0.98, 1.1, 0.86], ry: 1.6, color: "#779250" },
];
// Irregular clumps of hydrangeas in front of the rail and around the shelter.
function flowers(x: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      r = Math.sqrt(i / n),
      h = 0.6 + 0.22 * Math.cos(i + z);
    const u = x + Math.sin(a) * r,
      v = z + Math.cos(a) * r * 1.62;
    border.push({
      p: [u, h * 0.38, v],
      s: [1.04, h * 1.35, 1.09],
      ry: a,
      color: i % 2 ? "#526b30" : "#77903c",
    });
    for (let j = 0; j < 3; j++)
      blossoms.push({
        p: [u + 0.26 * Math.sin(j * 2 + a), h + 0.04, v + 0.26 * Math.cos(j * 2 + a)],
        s: [0.27, 0.23, 0.29],
        ry: j,
        color: i % 5 === 0 ? "#fff0c8" : z > 0 ? "#f58477" : "#ba9cdc",
      });
  }
}
flowers(20.2, -4.1, 11);
flowers(22.3, 3.3, 7);
flowers(25.8, -11.7, 12);
flowers(25.2, 6, 9);
flowers(25.5, 17.7, 10);
for (let i = -6; i <= 6; i++) {
  timber.push({ p: [26.7, 0.33, 3 * i], s: [0.18, 1.3, 0.18], color: "#64402d" });
  if (i < 6)
    for (const y of [0.4, 0.87])
      timber.push({ p: [26.7, y, 3 * i + 1.5], s: [0.14, 0.13, 3.1], color: "#926e48" });
}
for (const side of [-1, 1]) {
  for (let i = 0; i < 4; i++) {
    const z = side * (6 + 4 * i);
    timber.push({ p: [18.7, 0.1, z], s: [0.24, 0.22, 2.45], color: "#d7c6a1" });
  }
  for (const z of [side * 9, side * 15]) {
    for (const x of [23.32, 23.53, 23.74])
      timber.push({ p: [x, 0.52, z], s: [0.18, 0.1, 2.6], color: "#ae7247" });
    for (const k of [-1, 1])
      timber.push({ p: [23.5, 0.24, z + k * 0.9], s: [0.44, 0.5, 0.2], color: "#665648" });
  }
  for (let i = 0; i < 46; i++) {
    const k = 1.56 + 0.54 * Math.cos(i * 4.6) + 0.54 * Math.sin(i * 0.63 + side);
    const p: Point =
      i < 24
        ? [28 + Math.cos(i * 2.41), 0.29, side * i * 0.86]
        : [11 + (i - 24) * 0.75, 0.24, side * (20.7 + Math.cos(i))];
    border.push({ p, s: [2.85, k, 2.9], ry: i, color: i % 3 ? "#788835" : "#4d652e" });
  }
}
const lanterns = [
  [24.8, 1.62, -11.7],
  [19, 2.23, 2.4],
  [25.2, 1.62, 11.7],
] as const;
for (const [x, y, z] of lanterns) {
  timber.push(
    { p: [x, y / 2 - 0.09, z], s: [0.14, y - 0.18, 0.14], color: "#634531" },
    { p: [x, y + 0.22, z], s: [0.51, 0.09, 0.51], color: "#363b31" },
    { p: [x, y - 0.2, z], s: [0.38, 0.09, 0.38], color: "#564936" },
  );
}
function Garden() {
  const { geometry, map } = useShrub();
  return (
    <>
      <OutdoorBatch items={timber} />
      <OutdoorBatch items={blossoms} shape="foliage" shadows={false} />
      <BoulevardTrees items={canopy} roadside={false} distance={170} />
      <MountainNatureBatch
        items={border}
        geometry={geometry}
        leafMap={map}
        name="ParkingGarden"
        skyExposure={0.68}
        shadows
        wind
      />
    </>
  );
}
function Platform({ p, w, d, color }: { p: Point; w: number; d: number; color?: string }) {
  return (
    <>
      <mesh position={p} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        {color ? (
          <meshStandardMaterial color={color} />
        ) : (
          <primitive object={pavers} attach="material" />
        )}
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
  // LampGlow also indexes the ground pools for nearby vehicles in world space.
  const lights = useMemo(() => {
    const c = Math.cos(stop.yaw),
      s = Math.sin(stop.yaw);
    const heads: OutdoorPart[] = [],
      pools: OutdoorPart[] = [];
    for (const [u, h, v] of lanterns) {
      const a = x + u * c + v * s,
        b = z - u * s + v * c;
      heads.push({ p: [a, y + h, b], s: [0.29, 0.34, 0.29], ry: stop.yaw, color: "#ffe2ac" });
      pools.push({ p: [a, y + 0.016, b], s: [8, 1, 8], color: "#d4bb9c" });
    }
    return { heads, pools };
  }, [x, y, z, stop.yaw]);
  return (
    <>
      <LampGlow {...lights} />
      <group position={[x, y, z]} rotation-y={stop.yaw}>
        <Platform p={[16, -0.089, 0]} w={22} d={39} />
        <Garden />
        {[-16, -12, -8, 8, 12, 16].map((a) => (
          <Box key={a} p={[15, 0.006, a]} s={[6, 0.02, 0.12]} color="#e3e1c9" />
        ))}
        <Suspense fallback={null}>
          <Saung />
        </Suspense>
        <group position={[20, 0, -3.3]} rotation-y={0.67}>
          <RigidBody type="fixed" colliders="cuboid">
            {[-1.94, 1.94].map((x) => (
              <Box key={x} p={[x, 0.93, 0]} s={[0.17, 1.86, 0.16]} color="#7c5235" />
            ))}
            <Box p={[0, 1.5, 0]} s={[4.85, 1, 0.21]} color="#285148" />
          </RigidBody>
          <Box p={[0, 2, 0]} s={[5.16, 0.13, 0.43]} color="#bd8752" />
          <Sign name={stop.label} width={4.48} p={[0, 1.5, -0.13]} />
        </group>
        <RigidBody type="fixed" colliders="cuboid">
          <Box p={[21, 0.22, 0]} s={[0.56, 0.44, 3.2]} color="#7c5235" />
        </RigidBody>
      </group>
    </>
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
        {shops.map((name, i) => (
          <CuboidCollider key={name} position={[-6750 + i * 20, 374, 2222]} args={[9.4, 4, 6.5]} />
        ))}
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
