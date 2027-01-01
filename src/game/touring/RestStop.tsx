/** @jsxImportSource @/game/jsx */
import { Text, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Suspense, useMemo, useRef } from "react";
import { MeshStandardMaterial, type Group } from "three";
import { LodAvatar } from "../npc/LodAvatar";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { TouringTrees } from "./TouringTrees";
import { useShrub } from "../world/BoulevardTrees";
import { LampGlow } from "../world/RoadsideProps";
import { MalangArchitecture } from "./MalangArchitecture";
import { MalangFountain } from "./MalangFountain";
import { FlowerBed, MalangGarden } from "./MalangGarden";
import { lookoutBenches } from "./benches";
import { MalangPark } from "./MalangPark";
import { malangShops } from "./malang-architecture";
import { fadeShadow } from "./atmosphere";
import { malangX, malangZ, restAreas, type Point } from "./model";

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
    <RigidBody type="fixed" colliders="trimesh" position={[21, 0, 0]} rotation-y={Math.PI / 2}>
      <primitive object={useMemo(() => scene.clone(), [scene])} />
    </RigidBody>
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
const fence: OutdoorPart[] = [],
  timber: OutdoorPart[] = [],
  border: OutdoorPart[] = [],
  blossoms: OutdoorPart[] = [];
const solids: { p: Point; half: Point }[] = [];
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
    for (let j = 0; j < 3; j++) {
      const angle = j * 2.09 + a;
      const w = 0.22 + 0.065 * Math.sin(j + x + a);
      blossoms.push({
        p: [u + 0.26 * Math.sin(angle), h * 0.91, v + 0.26 * Math.cos(angle)],
        s: [w, w * 0.86, w],
        ry: angle,
        color: i % 5 === 0 ? "#fff0c8" : z > 0 ? "#f58477" : "#ba9cdc",
      });
    }
  }
}
flowers(20.2, -4.1, 11);
flowers(22.3, 3.3, 7);
flowers(25.8, -11.7, 12);
flowers(25.2, 6, 9);
flowers(25.5, 17.7, 10);
for (let i = -6; i <= 6; i++) {
  fence.push({ p: [26.7, 0.33, 3 * i], s: [0.18, 1.3, 0.18], color: "#64402d" });
  if (i < 6)
    for (const y of [0.4, 0.87])
      fence.push({ p: [26.7, y, 3 * i + 1.5], s: [0.14, 0.13, 3.1], color: "#926e48" });
}
for (const side of [-1, 1]) {
  for (let i = 0; i < 4; i++) {
    const z = side * (6 + 4 * i);
    solids.push({ p: [18.7, 0.1, z], half: [0.12, 0.11, 1.225] });
    timber.push({ p: [18.7, 0.1, z], s: [0.24, 0.22, 2.45], color: "#d7c6a1" });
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
for (const { x, z } of lookoutBenches) {
  solids.push({ p: [x, 0.28, z], half: [0.3, 0.29, 1.3] });
  for (const dx of [-0.21, 0, 0.21])
    timber.push({ p: [x + dx, 0.52, z], s: [0.18, 0.1, 2.6], color: "#ae7247" });
  for (const k of [-1, 1])
    timber.push({ p: [x - 0.03, 0.24, z + k * 0.9], s: [0.44, 0.5, 0.2], color: "#665648" });
}
const lanterns = [
  [24.8, 1.62, -11.7],
  [19, 2.23, 2.4],
  [25.2, 1.62, 11.7],
] as const;
for (const [x, y, z] of lanterns) {
  solids.push({ p: [x, y / 2, z], half: [0.07, y / 2, 0.07] });
  timber.push(
    { p: [x, y / 2 - 0.09, z], s: [0.14, y - 0.18, 0.14], color: "#634531" },
    { p: [x, y + 0.22, z], s: [0.51, 0.09, 0.51], color: "#363b31" },
    { p: [x, y - 0.2, z], s: [0.38, 0.09, 0.38], color: "#564936" },
  );
}
// Leave room for the central pier and both paths along the bank.
const lakeBorder = border.filter(({ p: [x, , z] }) => {
  if (Math.abs(z) > 19 && Math.abs(x - 20) < 2.75) return false;
  return x < 26 || Math.abs(z) > 3.5;
});
function Garden({ lake }: { lake: boolean }) {
  const { geometry, map } = useShrub();
  return (
    <>
      <OutdoorBatch items={timber} />
      {/* Patenggang already has a longer rail following the waterfront. */}
      {!lake && <OutdoorBatch items={fence} />}
      <RigidBody type="fixed" colliders={false}>
        {!lake && <CuboidCollider position={[26.7, 0.48, 0]} args={[0.09, 0.5, 18.09]} />}
        {solids.map(({ p, half }, i) => (
          <CuboidCollider key={i} position={p} args={half} />
        ))}
      </RigidBody>
      <FlowerBed name="RestFlowers" items={blossoms} />
      <TouringTrees items={canopy} distance={170} />
      <MountainNatureBatch
        items={lake ? lakeBorder : border}
        geometry={geometry}
        leafMap={map}
        name="ParkingGarden"
        rustle
        skyExposure={0.68}
        shadows
        wind
      />
    </>
  );
}
function Platform({ p, w, d }: { p: Point; w: number; d: number }) {
  return (
    <>
      <mesh position={p} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <primitive object={pavers} attach="material" />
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
        <Garden lake={stop.id === "lake"} />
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
    ref.current.position.x = malangX - 20 + (phase < 40 ? phase : 80 - phase);
    ref.current.rotation.y = phase < 40 ? Math.PI / 2 : -Math.PI / 2;
  });
  return (
    <group
      ref={ref}
      position={
        i < 2
          ? [malangX - 3 + i * 6, 370.27, malangZ + 27]
          : [malangX, 370.035, malangZ - 27 + (i % 3) * 4]
      }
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

export function Malang() {
  return (
    <>
      <MalangPark />
      <Suspense fallback={null}>
        <MalangGarden />
      </Suspense>
      <MalangFountain />
      <MalangArchitecture />
      <RigidBody type="fixed" colliders={false}>
        {malangShops.map((name, i) => (
          <CuboidCollider
            key={name}
            position={[malangX - 70 + i * 20, 374, malangZ + 42]}
            args={[9.4, 4, 6.5]}
          />
        ))}
        <CuboidCollider position={[malangX, 372, malangZ + 30]} args={[9, 2, 0.15]} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <CuboidCollider
              position={[malangX + side * 3, 370.37, malangZ + 23]}
              args={[0.85, 0.37, 0.5]}
            />
            <CuboidCollider
              position={[malangX + side * 3, 370.5, malangZ + 26]}
              args={[1.5, 0.5, 0.4]}
            />
            <CuboidCollider
              position={[malangX + side * 8, 371.95, malangZ + 27]}
              args={[0.08, 1.95, 2.95]}
            />
            {[malangZ + 18, malangZ + 29].map((z) => (
              <CuboidCollider
                key={z}
                position={[malangX + side * 8, 372, z]}
                args={[0.2, 2, 0.2]}
              />
            ))}
            <CuboidCollider
              position={[malangX - 58 + side * 6, 372.4, malangZ - 30]}
              args={[0.25, 2.4, 0.25]}
            />
            <CuboidCollider
              position={[malangX - 58 + side * 6, 371, malangZ - 30]}
              args={[0.85, 1, 0.57]}
            />
          </group>
        ))}
      </RigidBody>
      <Suspense fallback={null}>
        {Array.from({ length: 7 }, (_, i) => (
          <Resident key={i} i={i} />
        ))}
      </Suspense>
    </>
  );
}
