/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { CITY_HELIPAD } from "../mountain/model";
import { LOW_QUALITY } from "../engine/quality";
import { CITY_LAKE, DISTRICTS } from "./expansion-plan";
import { JAKARTA_GROUND_ROADS, JAKARTA_SIDEWALKS, VISITOR_PARKING } from "./jakarta";
import {
  BUILDING_LOTS,
  buildingBounds,
  RESERVED,
  contains,
  intersects,
  rect,
} from "./outdoor-layout";
import { BENCHES } from "./street-props";
import type { OutdoorPart } from "./OutdoorBatch";
import { grassGeometry } from "./natural-grass-geometry";
import { meadowColors } from "./snow";

const meadow = { minX: -61, maxX: 146, minZ: -61, maxZ: 130 };
const paved = [
  ...JAKARTA_GROUND_ROADS.map(({ bounds }) => bounds),
  ...JAKARTA_SIDEWALKS,
  ...VISITOR_PARKING.flatMap(({ access, bounds }) => [access, bounds]),
].filter((bounds) => intersects(bounds, meadow, 2));
const exclusions = [
  ...RESERVED,
  ...BUILDING_LOTS.map((lot) => buildingBounds(lot)),
  CITY_LAKE.bounds,
  // Helipad/boarding apron, supplier booth.
  rect(CITY_HELIPAD.position[0] + 1.8, 49, 17, 14),
  rect(-14.5, 12.8, 4, 3),
  ...BENCHES.map((bench) => rect(bench.position[0], bench.position[2], 4, 3.5)),
  ...[88, 124].flatMap((x) => [70, 104].map((z) => rect(x, z, 4, 3))),
];

/** Seeded low meadow growth; all playable streets, forecourts and shores remain clear. */
function makeCityGrass() {
  let seed = 82471;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const items: OutdoorPart[] = [];
  const step = LOW_QUALITY ? 2.1 : 1.4;
  for (let z = meadow.minZ; z < meadow.maxZ; z += step)
    for (let x = meadow.minX; x < meadow.maxX; x += step) {
      const px = x + (random() - 0.5) * step,
        pz = z + (random() - 0.5) * step;
      const point = { x: px, z: pz };
      // South of the shop lots the Jakarta street mesh takes over, except at the gate and park.
      if (pz > 63 && px < 60 && (px < -46 || px > 2 || pz > 105)) continue;
      if (exclusions.some((bounds) => contains(bounds, point, -0.6))) continue;
      const patch =
        (Math.sin(px * 0.32 + pz * 0.15) + Math.cos(pz * 0.43 - px * 0.18)) * 0.25 + 0.5;
      if (random() > 0.42 + patch * 0.5) continue;
      // Draw all three values before pruning so the grass elsewhere keeps its seeded layout.
      const size = 0.5 + random() * 0.42;
      const height = 0.18 + random() * 0.28;
      const ry = random() * Math.PI * 2;
      if (paved.some((bounds) => contains(bounds, point, -0.85))) continue;
      const district = DISTRICTS.some((bounds) => contains(bounds, point));
      items.push({
        p: [px, district ? -0.03 : -0.05, pz],
        s: [size, height, size],
        ry,
        color: meadowColors[items.length % meadowColors.length]!,
      });
    }
  return items;
}

export function CityGrass() {
  const items = useMemo(makeCityGrass, []);
  const geometry = useMemo(grassGeometry, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <MountainNatureBatch
      rustle
      name="CityMeadowGrass"
      items={items}
      geometry={geometry}
      distance={55}
      wind
    />
  );
}
