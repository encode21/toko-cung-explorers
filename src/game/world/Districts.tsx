/** @jsxImportSource @/game/jsx */
import { cityPaving } from "./light-paving";
import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { FAST_TABLET } from "@/game/engine/quality";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Text } from "@react-three/drei";
import { useGame } from "@/state/game-store";
import { WaterBed } from "@/game/swimming/BeachGround";
import { CITY_LAKE, DISTRICTS, districtDistance, PARK_GATE } from "./expansion-plan";
import { BUILDING_LOTS, subtract } from "./outdoor-layout";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { BuildingLot } from "./BuildingLot";
import { DistrictRoadColliders } from "./DistrictRoadColliders";
import { WaterMaterial } from "../swimming/WaterMaterial";
import { AlunAlunStage } from "./AlunAlunStage";
import { LampGlow } from "./RoadsideProps";
import { Shrubs } from "./BoulevardTrees";
import { Trees } from "./Foliage";
import { NATURAL_TREE_TRUNK_HEIGHT, NATURAL_TREE_TRUNK_RADIUS } from "./vegetation";
import { CITY_BENCHES } from "./street-props";
import { SnowPlay } from "./SnowPlay";
import { SNOW_PLAY } from "./snowmen";
import { CityBench } from "./props/CityBench";

const grounds = DISTRICTS.map((d) => subtract(d, CITY_LAKE.bounds));
const trees = [
  [85, 58],
  [96, 65],
  [116, 65],
  [126, 74],
  [126, 94],
  [84, 84],
  [91, 117],
  [121, 112],
];
const treeSpots = trees.map(([x, z], seed) => ({ x: x!, z: z!, seed, scale: 1.15 }));
/** Deck, back wall, ceiling, front columns and speakers. AlunAlunStage draws around these. */
const stageSolids: Pick<OutdoorPart, "p" | "s">[] = [
  { p: [104, 0.1, 47], s: [16, 0.28, 7] },
  { p: [104, 2.2, 50], s: [16, 4.2, 0.35] },
  { p: [104, 4.5, 47], s: [18, 0.4, 9] },
  ...[-7.5, 7.5].map((u): Pick<OutdoorPart, "p" | "s"> => ({
    p: [104 + u, 2.2, 43.7],
    s: [0.35, 4.4, 0.35],
  })),
  ...[-6.5, 6.5].map((u): Pick<OutdoorPart, "p" | "s"> => ({
    p: [104 + u, 1, 44.9],
    s: [0.9, 1.55, 0.8],
  })),
];

/** Festoon lights over both edges of the alun-alun; the middle stays open for its games. */
const festoonPoles: OutdoorPart[] = [];
const bulbs: OutdoorPart[] = [];
const bulbGlow: OutdoorPart[] = [];
const FESTOON_Z = [30, 36.2, 42.8, 49.4];
for (const x of [86, 122]) {
  for (const z of FESTOON_Z)
    festoonPoles.push(
      { p: [x, 2.1, z], s: [0.1, 4.2, 0.1], color: "#2d3638" },
      { p: [x, 0.16, z], s: [0.34, 0.2, 0.34], color: "#2d3638" },
    );
  FESTOON_Z.slice(1).forEach((end, i) => {
    const start = FESTOON_Z[i]!;
    const at = (t: number) => [4.15 - 0.62 * 4 * t * (1 - t), start + (end - start) * t] as const;
    for (let k = 0; k < 8; k++) {
      const [y0, z0] = at(k / 8),
        [y1, z1] = at((k + 1) / 8);
      const span = Math.hypot(y1 - y0, z1 - z0);
      festoonPoles.push({
        p: [x, (y0 + y1) / 2, (z0 + z1) / 2],
        s: [0.025, 0.025, span],
        rx: -Math.atan2(y1 - y0, z1 - z0),
        color: "#2d3638",
      });
      if (k) bulbs.push({ p: [x, y0 - 0.1, z0], s: [0.1, 0.13, 0.1], color: "#ffe2a4" });
    }
    bulbGlow.push({ p: [x, 0.1, (start + end) / 2], s: [9, 1, 9], color: "#d8b070" });
  });
}

function District({ index }: { index: number }) {
  const district = DISTRICTS[index]!;
  const [near, setNear] = useState(() => {
    const p = useGame.getState().playerPos;
    return districtDistance(p[0], p[2], district) < 45;
  });
  const group = useRef<Group>(null);
  const prepare = useRef(FAST_TABLET && !near);
  const elapsed = useRef(0);
  useFrame(({ gl, camera, scene }, dt) => {
    // Prepare the two districts under city lights during entry, before a driver reaches them.
    if (prepare.current && group.current) {
      prepare.current = false;
      gl.compile(group.current, camera, scene);
    }
    elapsed.current += dt;
    if (elapsed.current < 0.2) return;
    elapsed.current = 0;
    const p = useGame.getState().playerPos;
    const next = districtDistance(p[0], p[2], district) < (near ? 60 : 45);
    if (next !== near) setNear(next);
  });
  if (!near && !FAST_TABLET) return null;
  return (
    <group ref={group} visible={near} name={`district-${district.id}`}>
      <DistrictRoadColliders district={district.id} />
      <RigidBody type="fixed" colliders={false}>
        {grounds[index]!.map((b, i) => (
          <CuboidCollider
            key={i}
            args={[(b.maxX - b.minX) / 2, 0.3, (b.maxZ - b.minZ) / 2]}
            position={[(b.minX + b.maxX) / 2, -0.34, (b.minZ + b.maxZ) / 2]}
          />
        ))}
        {district.id === "park" && (
          <>
            <WaterBed body={CITY_LAKE} />
            {trees.map(([x, z], i) => (
              <CuboidCollider
                key={i}
                args={[
                  NATURAL_TREE_TRUNK_RADIUS * 1.15,
                  (NATURAL_TREE_TRUNK_HEIGHT * 1.15) / 2,
                  NATURAL_TREE_TRUNK_RADIUS * 1.15,
                ]}
                position={[x!, (NATURAL_TREE_TRUNK_HEIGHT * 1.15) / 2, z!]}
              />
            ))}
          </>
        )}
        {district.id === "market" &&
          stageSolids.map((b, i) => (
            <CuboidCollider key={i} args={[b.s[0] / 2, b.s[1] / 2, b.s[2] / 2]} position={b.p} />
          ))}
      </RigidBody>
      {BUILDING_LOTS.filter((lot) => lot.district === district.id).map((lot) => (
        <BuildingLot key={lot.id} lot={lot} />
      ))}
      {district.id === "market" ? (
        <>
          <AlunAlunStage />
          <OutdoorBatch items={festoonPoles} shadows={false} />
          <LampGlow heads={bulbs} pools={bulbGlow} paving={cityPaving} />
        </>
      ) : (
        <>
          <Trees spots={treeSpots} snow />
          <SnowPlay id="taman" position={SNOW_PLAY.taman} />
          {CITY_BENCHES.filter((b) => b.id.startsWith("bench-park-")).map((b) => (
            <CityBench key={b.id} position={b.position} yaw={b.yaw} />
          ))}
          <ParkGate />
        </>
      )}
    </group>
  );
}

/** Gapura Taman Kota: brick pillars, a dark green name board (both faces) and planters. */
const gatePlants = [-1, 1].map((s): OutdoorPart => ({
  p: [s * 4.15, 0.97, 0.6],
  s: [0.92, 0.8, 0.92],
  color: "#a5c678",
}));
function ParkGate() {
  const brick = "#a5573f",
    cap = "#e8dcc4",
    board = "#24533c";
  return (
    <group position={[PARK_GATE.x, 0, PARK_GATE.z]}>
      <Shrubs items={gatePlants} snow />
      {[-3.2, 3.2].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.1, 0.5, 1.1]} />
            <meshStandardMaterial color={cap} />
          </mesh>
          <mesh position={[0, 2.1, 0]} castShadow>
            <boxGeometry args={[0.8, 3.4, 0.8]} />
            <meshStandardMaterial color={brick} roughness={0.9} />
          </mesh>
          <mesh position={[0, 3.9, 0]} castShadow>
            <boxGeometry args={[1.05, 0.25, 1.05]} />
            <meshStandardMaterial color={cap} />
          </mesh>
          <mesh position={[0, 4.15, 0]} castShadow>
            <coneGeometry args={[0.5, 0.45, 4]} />
            <meshStandardMaterial color={brick} />
          </mesh>
          {/* Planter with a small shrub at each pillar. */}
          <mesh position={[x < 0 ? -0.95 : 0.95, 0.3, 0.6]}>
            <boxGeometry args={[0.8, 0.6, 0.8]} />
            <meshStandardMaterial color="#b8a888" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 3.45, 0]} castShadow>
        <boxGeometry args={[6.9, 1.1, 0.3]} />
        <meshStandardMaterial color={board} />
      </mesh>
      <mesh position={[0, 4.05, 0]}>
        <boxGeometry args={[7.1, 0.12, 0.42]} />
        <meshStandardMaterial color={cap} />
      </mesh>
      {[0, Math.PI].map((ry) => (
        <group key={ry} rotation-y={ry}>
          <Text position={[0, 3.5, 0.17]} fontSize={0.62} color="#fff1d4" fontWeight={700}>
            TAMAN KOTA
          </Text>
          <Text position={[0, 3.03, 0.17]} fontSize={0.2} color="#cfe3c8">
            Hijau · Sejuk · Ramah Keluarga
          </Text>
        </group>
      ))}
      <RigidBody type="fixed" colliders={false}>
        {[-3.2, 3.2].map((x) => (
          <CuboidCollider key={x} args={[0.55, 2.1, 0.55]} position={[x, 2.1, 0]} />
        ))}
      </RigidBody>
    </group>
  );
}

/** BeachGround now covers the districts; keep the lake visible while props stream. */
export function Districts() {
  return (
    <>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[CITY_LAKE.x, CITY_LAKE.surface, CITY_LAKE.z]}
        scale={[CITY_LAKE.rx, CITY_LAKE.rz, 1]}
      >
        <circleGeometry args={[1, 48]} />
        <WaterMaterial body={CITY_LAKE} />
      </mesh>
      {DISTRICTS.map((district, index) => (
        <District key={district.id} index={index} />
      ))}
    </>
  );
}
