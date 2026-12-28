/** @jsxImportSource @/game/jsx */
import { cityPaving } from "../light-paving";
import { useEffect } from "react";
import { Falling, LampGlow } from "../RoadsideProps";
import { fixture, registerFixtures, useFalls } from "../roadside";
import { TimedPointLight } from "@/game/time/TimedFixtures";
import { LOW_QUALITY } from "@/game/engine/quality";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { StyledBatch } from "@/game/assets/StyledBatch";
import type { AssetPart } from "@/game/assets/parts";
import { DRIVEWAYS, ROADS, contains } from "../outdoor-layout";
import { CITY_LAMP_POSITIONS, CITY_LAMP_BASE_HALF } from "../city-street-fixtures";
import { OutdoorBatch, type OutdoorPart } from "../OutdoorBatch";
import { Trees } from "../Foliage";
import { CITY_BENCHES, TREE_SPOTS } from "../street-props";
import { CityBench } from "./CityBench";
import { NATURAL_TREE_TRUNK_HEIGHT, NATURAL_TREE_TRUNK_RADIUS } from "../vegetation";
const blocked = [...ROADS, ...DRIVEWAYS];
const allTrees = TREE_SPOTS.filter(
  (t) => !blocked.some((zone) => contains(zone, { x: t.x, z: t.z }, 0.8)),
);
const lampAt = (x: number, z: number) => fixture("lamp", x, 0, z);
const treeAt = (t: (typeof allTrees)[number]) =>
  fixture("tree", t.x, 0, t.z, NATURAL_TREE_TRUNK_RADIUS * t.scale);
const bases = [...CITY_LAMP_POSITIONS.map(([x, , z]) => lampAt(x, z)), ...allTrees.map(treeAt)];
export function StreetFurniture() {
  const byId = useFalls((s) => s.byId);
  useEffect(() => registerFixtures(bases), []);
  const fallen: React.ReactNode[] = [];

  const lamps: AssetPart[] = [];
  const bulbs: OutdoorPart[] = [],
    pools: OutdoorPart[] = [];
  for (const [x, y, z] of CITY_LAMP_POSITIONS) {
    const base = lampAt(x, z),
      fall = byId.get(base.id);
    const parts: AssetPart[] = fall ? [] : lamps;
    const metal = (
      p: AssetPart["p"],
      s: AssetPart["s"],
      shape: AssetPart["shape"] = LOW_QUALITY ? "box" : "bevel",
    ) => parts.push({ p, s, shape, color: "#263136", finish: "metal" });
    metal([x, 2.02, z], [0.1, 4.04, 0.1], "cylinder");
    metal([x, 0.21, z], [CITY_LAMP_BASE_HALF * 2, 0.42, CITY_LAMP_BASE_HALF * 2]);
    metal([x, 4.02, z], [0.52, 0.1, 0.42]);
    metal([x, 4.67, z], [0.66, 0.28, 0.57], "cone");
    metal([x, 4.87, z], [0.09, 0.18, 0.09], "cylinder");
    for (const dx of [-0.23, 0.23])
      for (const dz of [-0.15, 0.15]) metal([x + dx, y, z + dz], [0.035, 0.59, 0.035]);
    if (fall) {
      fallen.push(
        <Falling key={base.id} base={base} fall={fall}>
          <StyledBatch items={parts} />
        </Falling>,
      );
      continue;
    }
    bulbs.push({ p: [x, y, z], s: [0.42, 0.46, 0.28], color: "#fff3d6" });
    pools.push({ p: [x, 0.1, z], s: [10, 1, 10], color: "#c8a57c" });
  }
  const treeSpots = allTrees.filter((t) => {
    const base = treeAt(t),
      fall = byId.get(base.id);
    if (fall)
      fallen.push(
        <Falling key={base.id} base={base} fall={fall}>
          <Trees spots={[t]} snow />
        </Falling>,
      );
    return !fall;
  });
  const treeWells: OutdoorPart[] = allTrees.flatMap(
    (tree) =>
      [
        { p: [tree.x, 0.09, tree.z], s: [0.86, 0.025, 0.86], color: "#4b5140" },
        ...[-1, 1].flatMap((side) => [
          { p: [tree.x + side * 0.48, 0.13, tree.z], s: [0.08, 0.1, 1.04], color: "#9c9f97" },
          { p: [tree.x, 0.13, tree.z + side * 0.48], s: [0.88, 0.1, 0.08], color: "#9c9f97" },
        ]),
      ] as OutdoorPart[],
  );
  return (
    <group name="StreetFurniture">
      {fallen}
      <StyledBatch items={lamps} />
      <LampGlow heads={bulbs} pools={pools} paving={cityPaving} />
      {[...CITY_LAMP_POSITIONS]
        .filter(([x, , z]) => !byId.has(lampAt(x, z).id))
        .sort((a, b) => Math.hypot(a[0], a[2] - 14) - Math.hypot(b[0], b[2] - 14))
        .slice(0, LOW_QUALITY ? 1 : 2)
        .map((position, i) => (
          <TimedPointLight
            key={i}
            position={[position[0], 4.17, position[2]]}
            intensity={40}
            distance={20}
            circuit="street"
          />
        ))}
      <Trees spots={treeSpots} snow />
      <OutdoorBatch items={treeWells} shadows={false} />
      {/* Batang saja — kanopi visual tetap ditembus supaya tidak nyangkut di daun. */}
      <RigidBody type="fixed" colliders={false} userData={{ roadsideTree: true }}>
        {treeSpots.map((t) => {
          const trunkH = NATURAL_TREE_TRUNK_HEIGHT * t.scale;
          const half = NATURAL_TREE_TRUNK_RADIUS * t.scale;
          return (
            <CuboidCollider
              key={`tree-${t.x}-${t.z}`}
              args={[half, trunkH * 0.5, half]}
              position={[t.x, trunkH * 0.5, t.z]}
            />
          );
        })}
      </RigidBody>
      {CITY_BENCHES.filter((b) => !b.id.startsWith("bench-park-")).map((b) => (
        <CityBench key={b.id} position={b.position} yaw={b.yaw} />
      ))}
    </group>
  );
}
