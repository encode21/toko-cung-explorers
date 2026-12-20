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
import { Model } from "../world/Model";
import { BuildingLot } from "../world/BuildingLot";
import { ServiceBays } from "../vehicles/ServiceBays";
import { naturalGroundMaterial } from "../world/natural-ground";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { Plang } from "../world/Plang";
import { MANDALIKA_DOCK, MX, MZ, PIER_X, SEA_Y, GRID, PIT_WORKSHOP, setCoastalGrid } from "./model";
import { RaceMarkers } from "./RaceMarkers";
import { CarMeet } from "./CarMeet";
import { meetBays } from "./racing";
import { circuitSurface, landscape } from "./surfaces";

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
      g.dispose();
      soil.dispose();
      depthMap.dispose();
    },
    [road, walls, g, soil, depthMap],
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
        <mesh geometry={g} material={soil} receiveShadow />
        <mesh geometry={road} receiveShadow>
          <meshStandardMaterial
            map={asphalt!}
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
          <meshStandardMaterial color="#c6b8a3" />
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
  return (
    <group position={[MX, 0, MZ]}>
      <Model url="/assets/mandalika/paddock.glb" groundAlign={false} />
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
