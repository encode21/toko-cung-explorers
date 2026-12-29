/** @jsxImportSource @/game/jsx */
import { Plang } from "@/game/world/Plang";
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useFrame } from "@react-three/fiber";
import { useState } from "react";
import { CONSTRAINED } from "@/game/engine/quality";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { Ocean } from "./Ocean";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { WaterMaterial } from "./WaterMaterial";
import { WaterEffects } from "./WaterEffects";
import { Trees } from "@/game/world/Foliage";
import { BEACH, OCEAN_VISUAL_EXTENT, WATER_BODIES, beachFloorY, coastDistance } from "./model";
const box = (p: OutdoorPart["p"], s: OutdoorPart["s"], color: string): OutdoorPart => ({
  p,
  s,
  color,
});
const parts: OutdoorPart[] = [
  // Dry access joins the west footpath; the beach is separate from the gate's bus apron.
  box([-542, 0.005, 9], [2.4, 0.025, 8], "#efdaad"),
  box([-556, -1.45, -27.8], [2.2, 3.3, 7], "#9a7558"),
  ...Array.from({ length: 20 }, (_, i) =>
    box([-556, 0.22, -24.5 - i * 0.35], [2.2, 0.08, 0.32], i % 2 ? "#c69a70" : "#dbb282"),
  ),
  ...[-557.05, -554.95].flatMap((x) =>
    [-25, -27.5, -30.5].map((z) => box([x, 0.65, z], [0.1, 1, 0.1], "#79584d")),
  ),
  ...[-551, -553].map((x, i) => box([x, 0.01, -15], [1.2, 0.04, 1.7], i ? "#f6a85e" : "#7bcbd6")),
];
const palms = [
  [-567, 5],
  [-545, -20],
  [-559, 3],
].map(([x, z], seed) => ({ x: x!, z: z!, y: beachFloorY(x!, z!), seed, palm: true }));
/** The open sea reaches the fog horizon; dry land occludes the water. */
function BeachWater() {
  const position: [number, number, number] = [BEACH.x, BEACH.surface, BEACH.z];
  const body = WATER_BODIES[0]!;
  const width = OCEAN_VISUAL_EXTENT * 2;
  const [waves, setWaves] = useState(!CONSTRAINED);
  useFrame(({ camera }) => {
    if (!CONSTRAINED) return;
    const near = coastDistance(camera.position.x, camera.position.z) > (waves ? -245 : -190);
    if (near !== waves) setWaves(near);
  });
  const flat = (
    <mesh position={position} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[width, width]} />
      <WaterMaterial body={body} />
    </mesh>
  );
  // The city lake still needs splashes and swimming sounds far from the sea.
  if (!waves)
    return (
      <>
        {flat}
        <WaterEffects waveAt={() => undefined} renderOrder={0} />
      </>
    );
  return (
    <OptionalAsset fallback={flat}>
      <Ocean name="OpenOcean" position={position} body={body} />
    </OptionalAsset>
  );
}
export function SwimmingBeach() {
  return (
    <group name="SwimmingBeach">
      <OutdoorBatch items={parts} />
      <BeachWater />
      <RigidBody
        type="fixed"
        colliders={false}
        position={[-556, 0.08, -23.7]}
        rotation={[Math.atan(0.24 / 1.6), 0, 0]}
      >
        <CuboidCollider args={[1.1, 0.04, 0.8]} />
        <mesh receiveShadow>
          <boxGeometry args={[2.2, 0.08, 1.6]} />
          <meshStandardMaterial color="#dbb282" />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[1.1, 1.65, 3.5]} position={[-556, -1.45, -27.8]} />
      </RigidBody>
      <Trees spots={palms} />
      <RigidBody type="fixed" colliders={false}>
        {palms.map((p) => (
          <CuboidCollider key={p.x} args={[0.15, 1.55, 0.15]} position={[p.x, p.y + 1.55, p.z]} />
        ))}
      </RigidBody>
      <group name="BeachLighthouse" position={[-565, 0, -18]}>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[1.15, 1.3, 0.3, 10]} />
          <meshStandardMaterial color="#d8cfb2" />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[0, 0.65 + i * 0.8, 0]}>
            <cylinderGeometry args={[0.55, 0.65, 0.8, 12]} />
            <meshStandardMaterial color={i % 2 ? "#6cbed1" : "#fff1d6"} />
          </mesh>
        ))}
        <mesh position={[0, 4.55, 0]}>
          <cylinderGeometry args={[0.57, 0.57, 0.6, 10]} />
          <meshStandardMaterial color="#ffe6a0" emissive="#ffe6a0" emissiveIntensity={0.3} />
        </mesh>
        <mesh position={[0, 5.05, 0]}>
          <coneGeometry args={[0.85, 0.5, 10]} />
          <meshStandardMaterial color="#f4b654" />
        </mesh>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[0.7, 2.5, 0.7]} position={[0, 2.5, 0]} />
        </RigidBody>
      </group>
      {/* Shade and seating stay on the dry sand, with a clear approach to the pier. */}
      <group position={[-549, 0, -13]}>
        <mesh position={[0, 1.25, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 2.5, 6]} />
          <meshStandardMaterial color="#79584d" />
        </mesh>
        <mesh position={[0, 2.55, 0]}>
          <coneGeometry args={[1.65, 0.65, 8]} />
          <meshStandardMaterial color="#ffb963" />
        </mesh>
        <OutdoorBatch items={[box([0, 0.3, 0.5], [1.6, 0.12, 0.65], "#e9d6b6")]} />
      </group>
      <Plang
        mode="post"
        text="Pantai Cung"
        sub={
          "ANALOG / WASD · BERENANG OTOMATIS\nTOMBOL LOMPAT / SPASI: MENGAYUH · KE TEPI UNTUK KELUAR"
        }
        position={[-548, 0, 6]}
        width={6}
        size={0.42}
        board="#134e63"
        textColor="#fff7d9"
        twoSided
      />

      <Plang
        mode="post"
        text="← PANTAI"
        position={[-541, 0, 11.4]}
        size={0.2}
        board="#134e63"
        textColor="#fff7d9"
        twoSided
      />
      <Text
        position={[-549, 0.012, 3]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.26}
        color="#397780"
      >
        MASUK LEWAT TEPI LANDAI
      </Text>
    </group>
  );
}
