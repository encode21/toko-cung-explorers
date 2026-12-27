/** @jsxImportSource @/game/jsx */
import { useLoader } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import { CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as T from "three";
import { EntryRing } from "../home/EntryRing";
import { mountainBoulderGeometry } from "../mountain/MountainMaterials";
import { Yacht } from "../mountain/Yacht";
import { Ocean } from "../swimming/Ocean";
import { WATER_BODIES } from "../swimming/model";
import { beachWash } from "../swimming/shoreline";
import { Trees } from "../world/Foliage";
import { IndonesianFlagCloth } from "../world/IndonesianFlagCloth";
import { NearbyPassers, type Passer } from "../npc/Passers";
import { Model } from "../world/Model";
import { BuildingLot } from "../world/BuildingLot";
import { wetness } from "../time/atmosphere";
import { ServiceBays } from "../vehicles/ServiceBays";
import { naturalGroundMaterial } from "../world/natural-ground";
import { LampGlow } from "../world/RoadsideProps";
import { GroundShadows } from "../world/GroundShadows";
import { slabMaterial } from "../world/slab-material";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { Plang } from "../world/Plang";
import { MANDALIKA_DOCK, MX, MZ, PIER_X, SEA_Y, GRID, PIT_WORKSHOP, setCoastalGrid } from "./model";
import { pitShutters } from "./pit-shutters";
import { RaceMarkers } from "./RaceMarkers";
import { CarMeet } from "./CarMeet";
import { meetBays } from "./racing";
import { circuitSurface, landscape, terrainTiles } from "./surfaces";

const shore: [number, number, number, number] = [
  MX + GRID.west - 4,
  MX + GRID.west + GRID.step * GRID.cols - 4,
  MZ + GRID.north - 4,
  MZ + GRID.north + GRID.step * GRID.rows - 4,
];
const stone = mountainBoulderGeometry();
const flags = [-256, -228, -205, 205];
const markings = new T.MeshStandardMaterial({ polygonOffset: true, polygonOffsetUnits: -7 });
const grid: OutdoorPart[] = [],
  pier: OutdoorPart[] = [],
  poles: OutdoorPart[] = [];
for (let i = 0; i < 30; i++) {
  for (let j = 0; j < 3; j++)
    grid.push({
      p: [90 + j * 0.5, 0.04, i * 0.5 - 7.25],
      s: [0.5, 0.01, 0.5],
      color: (i + j) % 2 ? "#202632" : "#fffefa",
    });
  const x = 82 - i * 7,
    z = i % 2 ? 3.2 : -3.2;
  grid.push({ p: [x, 0.04, z], s: [0.16, 0.01, 3], color: "#fffefa" });
  for (const side of [-1, 1])
    grid.push({ p: [x - 0.8, 0.04, z + side * 1.45], s: [1.6, 0.01, 0.1], color: "#fffefa" });
}
for (let i = 0; i <= meetBays.count; i++) {
  const x = (i - meetBays.count / 2) * meetBays.pitch;
  grid.push(
    { p: [x, 0.026, -20], s: [0.14, 0.012, 4], color: "#f8dc69" },
    { p: [x, 0.17, meetBays.z], s: [0.1, 0.012, 5.8], color: "#f8dc69" },
  );
}
for (const x of flags) poles.push({ p: [x, 5, -63], s: [0.17, 10, 0.17], color: "#e1ecef" });
for (let i = 0; i < 101; i++)
  pier.push({
    p: [PIER_X, -0.11, 163 + i * 0.38],
    s: [7, 0.22, 0.365],
    color: ["#b68056", "#c19167", "#af7951"][i % 3]!,
  });
for (const side of [-1, 1]) {
  for (let i = 0; i < 9; i++)
    poles.push({
      p: [PIER_X + side * 3.28, -2.6, 163 + i * 4.6],
      s: [0.32, 6.45, 0.32],
      color: "#6f513d",
    });
  pier.push({ p: [PIER_X + side * 3.28, 0.54, 175], s: [0.12, 0.12, 24], color: "#dfcba5" });
}
const forecourt = slabMaterial("#c6b8a3", 0.78);
const lights: OutdoorPart[] = [],
  wash: OutdoorPart[] = [],
  brackets: OutdoorPart[] = [];
// Colour-code groups of bays on the garage fascia, above the numbered shutters.
const mechanics: Passer[] = [];
const pitColors = ["#0c807d", "#bf3f47", "#d4983b", "#296293"];
for (let i = 0; i < 22; i++) {
  const x = MX - 157.5 + i * 15;
  const color = pitColors[Math.floor(i / 2) % pitColors.length]!;
  brackets.push(
    { p: [x, 5.33, MZ - 27.89], s: [14.85, 0.54, 0.29], color },
    { p: [x - 6.22, 5.33, MZ - 27.73], s: [1.2, 0.56, 0.06], color: "#f4efdc", rz: -0.42 },
    { p: [x - 5.16, 5.33, MZ - 27.73], s: [0.39, 0.56, 0.06], color: "#f4efdc", rz: -0.42 },
  );
  if (i % 3 !== 1) continue;
  // Team trolley and timing monitor, against the shutter and clear of the pit lane.
  const z = MZ - 27.9;
  brackets.push(
    { p: [x, 0.62, z], s: [1.8, 0.96, 0.67], color },
    { p: [x, 1.13, z], s: [1.89, 0.1, 0.74], color: "#282f38" },
    { p: [x, 1.44, z], s: [0.12, 0.62, 0.14], color: "#3a4047" },
    { p: [x, 1.78, z], s: [1.19, 0.72, 0.11], color: "#151e2d" },
    { p: [x - 0.22, 1.9, z + 0.06], s: [0.56, 0.09, 0.02], color: "#6ebdbb" },
    { p: [x - 0.08, 1.7, z + 0.06], s: [0.84, 0.065, 0.02], color: "#f0c458" },
  );
  // Timing stations alternate with tyre service and stocked tool carts.
  if (i % 2 === 0) {
    for (let j = 0; j < 3; j++) {
      poles.push(
        { p: [x - MX + 1.44, 0.21 + j * 0.31, z - MZ], s: [0.85, 0.3, 0.85], color: "#202330" },
        { p: [x - MX + 1.44, 0.28 + j * 0.31, z - MZ], s: [0.86, 0.04, 0.86], color },
      );
    }
  } else {
    for (let j = 0; j < 3; j++) {
      brackets.push(
        {
          p: [x + 0.36 + j * 0.19, 1.31, z + 0.17],
          s: [0.14, 0.26, 0.15],
          color: j === 0 ? "#facd5d" : "#d6dad9",
        },
        { p: [x + 0.36 + j * 0.19, 1.47, z + 0.17], s: [0.07, 0.06, 0.1], color: "#242e39" },
      );
    }
  }
  for (const y of [0.45, 0.68, 0.91])
    brackets.push({ p: [x, y, z + 0.35], s: [1.54, 0.05, 0.06], color: "#ddd7c6" });
  for (const dx of [-0.72, 0.72])
    brackets.push({ p: [x + dx, 0.1, z], s: [0.16, 0.2, 0.55], color: "#282f38" });
  mechanics.push({
    id: "pit-" + i,
    avatar: i % 2 ? "npc-tukang" : "npc-nakama-warehouse",
    from: [x - 0.5, z + 1],
    to: [x + 6, z + 1],
    speed: 1.46,
    pause: 4,
    yaw: Math.PI,
    routine: "pit",
    offset: i * 1.8,
  });
}
for (const side of [-1, 1]) {
  for (let i = 0; i < 9; i += 2) {
    const x = MX + PIER_X + side * 3.28,
      z = MZ + 163 + i * 4.6;
    lights.push({ p: [x, 0.75, z], s: [0.24, 0.25, 0.24], color: "#ffe7b0" });
    brackets.push({ p: [x, 0.91, z], s: [0.33, 0.08, 0.33], color: "#563d2b" });
    wash.push({ p: [x - side, 0.05, z], s: [6, 1, 8], color: "#e2b988" });
  }
  // Supports stay inside the existing grandstand and pit barriers.
  for (let x = MX - 180; x <= MX + 180; x += 24) {
    const z = MZ + (side > 0 ? 18 : -28),
      y = side > 0 ? 17 : 11;
    brackets.push(
      { p: [x, y * 0.5, z + side * 0.36], s: [0.34, y, 0.34], color: "#54616b" },
      {
        p: [x, y - 1.15, z - side * 1.04],
        s: [0.18, 0.2, 3.54],
        rx: -side * 0.68,
        color: "#4c555e",
      },
      { p: [x, y, z - side * 1.5], s: [0.24, 0.34, 4.1], color: "#465461" },
      { p: [x, y - 0.64, z - side * 3.4], s: [4.8, 1.34, 0.48], color: "#21343e" },
    );
    for (const dx of [-1.51, 0, 1.51])
      lights.push({
        p: [x + dx, y - 0.66, z - side * 3.72],
        s: [1.35, 0.94, 0.19],
        color: "#e6f3ff",
      });
    wash.push({ p: [x, 0.072, MZ + side * 5], s: [45, 1, 26], color: "#739cca" });
  }
}
const palms = [
  [-656, 157],
  [-639, 153],
  [-659, 136],
  [-636, 143],
  [-659, 121],
  [-631, 130],
  [-655, 97],
  [-625, 94],
  [-594, 116],
  [-604, 81],
  [-578, 75],
  [-568, 104],
  [-262, -67],
  [-220, -65],
  [228, -59],
  [258, -68],
  [-262, -95],
  [-221, -102],
  [-683, 109],
  [-701, 79],
  [-683, 76],
  [-600, 216],
  [-585, 225],
  [-569, 239],
].map(([x, z], i) => ({
  x: MX + x!,
  z: MZ + z!,
  y: 0,
  palm: true,
  scale: 2.1 + (i % 5) * 0.22,
  seed: i % 4,
}));

function wetTrack(shader: T.WebGLProgramParametersWithUniforms) {
  shader.uniforms["wetTrack"] = wetness;
  shader.fragmentShader =
    "uniform float wetTrack;\n" +
    shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
    float film=wetTrack*clamp(1.12-diffuseColor.r*.76,.44,1.);
    diffuseColor.rgb*=1.-.29*film;
    roughnessFactor=mix(roughnessFactor,.23,film);`,
    );
}

function Circuit() {
  const { road, walls } = useMemo(circuitSurface, []);
  const buffer = useLoader(T.FileLoader, "/assets/mandalika/terrain.bin", (loader) =>
    loader.setResponseType("arraybuffer"),
  ) as ArrayBuffer;
  const data = useMemo(() => new Int16Array(buffer), [buffer]);
  useLayoutEffect(() => {
    setCoastalGrid(data);
    return () => setCoastalGrid(undefined);
  }, [data]);
  const { g, trees, rocks, depthMap } = useMemo(() => landscape(data), [data]);
  const tiles = useMemo(() => terrainTiles(g), [g]);
  const soil = useMemo(() => beachWash(naturalGroundMaterial(true), SEA_Y), []);
  const [asphalt, gravel] = useTexture([
    "/assets/mandalika/asphalt.webp",
    "/assets/mandalika/gravel.webp",
  ]);
  for (const texture of [asphalt!, gravel!]) {
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.anisotropy = 4;
  }
  asphalt!.colorSpace = T.NoColorSpace;
  gravel!.repeat.set(60, 8);
  useEffect(
    () => () => {
      road.dispose();
      walls.dispose();
      for (const tile of tiles) tile.dispose();
      g.dispose();
      soil.dispose();
      depthMap.dispose();
    },
    [road, walls, g, soil, depthMap, tiles],
  );
  return (
    <>
      <Ocean
        name="Laut Mandalika"
        position={[MX + PIER_X, SEA_Y, MZ + 177]}
        body={WATER_BODIES[0]!}
        shore={shore}
        depthMap={depthMap}
      />
      <Trees spots={trees} />
      <group position={[MX, 0, MZ]}>
        <OutdoorBatch geometry={stone} items={rocks} shadows={false} />
        {tiles.map((tile) => (
          <mesh key={tile.uuid} geometry={tile} material={soil} receiveShadow dispose={null} />
        ))}
        <mesh geometry={road} receiveShadow>
          <meshStandardMaterial
            map={asphalt!}
            onBeforeCompile={wetTrack}
            polygonOffset
            polygonOffsetUnits={-4}
            vertexColors
            side={T.DoubleSide}
            roughness={0.91}
          />
        </mesh>
        <mesh geometry={walls} receiveShadow castShadow>
          <meshStandardMaterial vertexColors side={T.DoubleSide} roughness={0.84} />
        </mesh>
        <mesh position={[0, 0.012, -40]} rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[550, 64]} />
          <meshStandardMaterial
            map={gravel!}
            polygonOffset
            polygonOffsetUnits={-2}
            color="#989fa8"
          />
        </mesh>
        <mesh position={[PIER_X, 0.014, 148]} rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[14, 32]} />
          <primitive object={forecourt} attach="material" />
        </mesh>
        <RaceMarkers />
        <CarMeet />
        <OutdoorBatch items={grid} shadows={false} material={markings} />
        <RigidBody type="fixed" colliders={false}>
          <TrimeshCollider
            args={[g.getAttribute("position").array as Float32Array, g.index!.array as Uint32Array]}
          />
          <TrimeshCollider
            args={[
              walls.getAttribute("position").array as Float32Array,
              walls.index!.array as Uint32Array,
            ]}
          />
          {[-1, 1].map((side) => (
            <group key={side}>
              <CuboidCollider position={[side * 1495, 0, 560]} args={[0.5, 300, 1220]} />
              <CuboidCollider position={[0, 0, 560 + side * 1216]} args={[1500, 300, 0.5]} />
            </group>
          ))}
        </RigidBody>
      </group>
    </>
  );
}

function Paddock() {
  const shutters = useMemo(() => pitShutters(pitColors), []);
  useEffect(
    () => () => {
      shutters.geometry.dispose();
      shutters.map.dispose();
    },
    [shutters],
  );
  return (
    <group position={[MX, 0, MZ]}>
      <Model url="/assets/mandalika/paddock.glb" groundAlign={false} />
      <mesh geometry={shutters.geometry} receiveShadow>
        <meshStandardMaterial map={shutters.map} roughness={0.8} />
      </mesh>
      <OutdoorBatch items={pier} />
      <OutdoorBatch items={poles} shape="round" />
      {flags.map((x) => (
        <IndonesianFlagCloth key={x} position={[x, 9, -63]} phase={x} />
      ))}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[3.5, 0.12, 19.2]} position={[PIER_X, -0.12, 182]} />
        <CuboidCollider args={[196, 6, 16]} position={[0, 6, -44]} />
        <CuboidCollider args={[202, 10, 21]} position={[0, 10, 39]} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <CuboidCollider args={[0.12, 0.45, 12]} position={[PIER_X + side * 3.28, 0.45, 175]} />
            <CuboidCollider args={[0.6, 4, 0.6]} position={[90, 4, side * 10.5]} />
          </group>
        ))}
      </RigidBody>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[90, 4, side * 10.5]} castShadow>
          <boxGeometry args={[1.2, 8, 1.2]} />
          <meshStandardMaterial color="#234456" />
        </mesh>
      ))}
      <mesh position={[90, 7.6, 0]} castShadow>
        <boxGeometry args={[1.5, 2.65, 22.2]} />
        <meshStandardMaterial color="#bf263b" />
      </mesh>
      {[-1, 1].map((side) => (
        <Plang
          key={side}
          text="MANDALIKA"
          sub="LOMBOK    •    INDONESIA"
          size={1.08}
          width={19.8}
          position={[90 + side * 0.76, 7.6, 0]}
          rotationY={(side * Math.PI) / 2}
          board="#b51832"
        />
      ))}
      <Plang
        text="SIRKUIT MANDALIKA"
        sub="LOMBOK   •   220 m"
        position={[PIER_X - 8, 0, 159]}
        mode="post"
        twoSided
        size={0.56}
        board="#0e5d69"
        withCollider
      />
      <Plang
        text="YACHT KE JAKARTA"
        sub="DERMAGA CUNG   •   GRATIS"
        position={[PIER_X + 8, 0, 159]}
        mode="post"
        twoSided
        size={0.48}
        board="#0e5d69"
        withCollider
      />
      <Plang
        text="SIRKUIT   →"
        sub="PANGGIL KENDARAAN DI GARASI"
        position={[PIER_X - 5, 0, 129]}
        mode="post"
        size={0.62}
        board="#b51832"
        withCollider
      />
      <Plang
        text="DERMAGA   •   220 m"
        position={[-485, 0, 49]}
        rotationY={Math.PI / 2}
        mode="post"
        size={0.6}
        board="#0e5d69"
        withCollider
      />
    </group>
  );
}

export default function MandalikaScene() {
  return (
    <group name="Mandalika">
      <Circuit />
      <Paddock />
      {/* The apron in paddock.glb sits above the asphalt. */}
      <group position-y={0.16}>
        <NearbyPassers routes={mechanics} scenery />
      </group>
      <GroundShadows />
      <OutdoorBatch items={brackets} shadows={false} />
      <LampGlow heads={lights} pools={wash} />
      <BuildingLot lot={PIT_WORKSHOP} />
      <ServiceBays mandalika />
      <Trees spots={palms} />
      <Yacht location="mandalika" />
      <EntryRing
        position={[...MANDALIKA_DOCK.boarding]}
        labelMinCameraDistance={6}
        label="Yacht ke Jakarta · Gratis"
      />
    </group>
  );
}
