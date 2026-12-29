/** @jsxImportSource @/game/jsx */
import { WarmJeep } from "../assets/cars/VehicleWarmup";
import { MOBILE_TABLET } from "../engine/quality";
import { OptionalAsset } from "../engine/OptionalAsset";
import { RUBICON_MODELS } from "./Hardtop";
import { useGLTF } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Suspense, useEffect, useMemo } from "react";
import * as T from "three";
import { useGame } from "@/state/game-store";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { Shrubs } from "../world/BoulevardTrees";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { grassGeometry } from "../world/natural-grass-geometry";
import { JeepFleet } from "./JeepFleet";
import { Horse } from "./HorseRide";
import { horseGround } from "./horse";
import { HORSE_URL } from "./saddle";
import { useAsset } from "./asset";
import { parked, postBuildings, postZ, tables, trackStalls } from "./places";
import { atStop, spot } from "./track";
import { tribune } from "./viewpoint";
import { elevation, nearRoad, poten, routes, type Point } from "./model";

/** x, z, yaw and an optional height above the ground. */
type Place = [x: number, z: number, yaw: number, lift?: number];
const at = ([x, z, ry, lift = 0]: Place, scale = 1): OutdoorPart => ({
  p: [x, elevation(x, z) + lift, z],
  s: [scale, scale, scale],
  ry,
  color: "#fff",
});

const models = [
  "booth",
  "edelweiss",
  "gate",
  "homestay",
  "house",
  "house-blue",
  "jeep",
  "jeep-far",
  "jeep-hard",
  "jeep-rack",
  "jeep-soft",
  "jeep-wheel",
  "kiosks",
  "kopi",
  "poten",
  "ranger",
  "stall",
  "stall-orange",
  "ticket",
  "tower",
  "tribune",
  "warung",
];
export function BromoProps() {
  const nearby = useGame((s) => s.playerPos[2] < 2450);
  useEffect(() => {
    useGLTF.preload(HORSE_URL);
    for (const url of RUBICON_MODELS) useGLTF.preload(url);
    for (const name of models) useGLTF.preload(`/assets/bromo/${name}.glb`);
  }, []);
  return (
    <>
      {MOBILE_TABLET && (
        <OptionalAsset>
          <WarmJeep urls={RUBICON_MODELS} />
        </OptionalAsset>
      )}
      {nearby && <VillageModels />}
    </>
  );
}

// Keep the authored roofs, gables, walls and windows. Corrugations, railings and
// flower pots are subpixel across the valley. Share the GLB's vertex buffers.
function distantHouse(source: T.BufferGeometry) {
  const positions = source.getAttribute("position");
  const indices = source.index!.array;
  const kept: number[] = [];
  const face = new T.Triangle();
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]!,
      b = indices[i + 1]!,
      c = indices[i + 2]!;
    face.a.fromBufferAttribute(positions, a);
    face.b.fromBufferAttribute(positions, b);
    face.c.fromBufferAttribute(positions, c);
    if (face.getArea() >= 0.4) kept.push(a, b, c);
  }
  const shell = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes))
    shell.setAttribute(name, attribute);
  return shell.setIndex(kept);
}

function Copies({
  asset,
  items,
  distance = 900,
}: {
  asset: string;
  items: OutdoorPart[];
  distance?: number;
}) {
  const geometry = useAsset(asset);
  const home = asset === "house" || asset === "house-blue" || asset === "homestay";
  const shell = useMemo(() => (home ? distantHouse(geometry) : null), [geometry, home]);
  useEffect(() => () => shell?.dispose(), [shell]);
  const near = shell ? 220 : distance;
  return (
    <>
      <MountainNatureBatch geometry={geometry} items={items} name={asset} distance={near} shadows />
      {shell && (
        <MountainNatureBatch
          geometry={shell}
          items={items}
          name={asset + "-far"}
          minimumDistance={near}
          distance={distance}
        />
      )}
    </>
  );
}

/** A spot beside the nearest point of a road, turned to face it. */
function beside(route: Point[], x: number, z: number, offset: number): Place {
  let i = 1;
  route.forEach(([a, b], k) => {
    if (k && Math.hypot(a - x, b - z) < Math.hypot(route[i]![0] - x, route[i]![1] - z)) i = k;
  });
  const [px, pz] = route[i - 1]!,
    [qx, qz] = route[i]!;
  const yaw = Math.atan2(qx - px, qz - pz);
  return [
    qx + offset * Math.cos(yaw),
    qz - offset * Math.sin(yaw),
    offset ? yaw - (Math.sign(offset) * Math.PI) / 2 : yaw,
  ];
}
/** Steepest drop across a building footprint. */
function unevenness(x: number, z: number, r: number) {
  const y = [-r, r].flatMap((a) => [-r, r].map((b) => elevation(x + a, z + b)));
  return Math.max(...y) - Math.min(...y);
}

function layout() {
  let seed = 8123;
  const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const homes: Place[][] = [[], [], []];
  const taken: Point[] = [];
  const build = (route: Point[], i: number, offset: number, kind: number) => {
    const [x, z, yaw] = beside(route, ...route[i]!, offset);
    const r = kind === 2 ? 7 : 4;
    if (nearRoad(x, z, 12 + r * 0.5) || unevenness(x, z, r) > 2.6) return;
    if (taken.some(([a, b]) => Math.hypot(a - x, b - z) < (kind === 2 ? 19 : 14))) return;
    taken.push([x, z]);
    homes[kind]!.push([x, z, yaw]);
  };
  routes.malang.forEach(([, z], i) => {
    const village = Math.abs(z - 1320) < 200 || Math.abs(z + 810) < 130 || Math.abs(z - 380) < 130;
    if (village && i % 2 === 0)
      for (const side of [-1, 1]) build(routes.malang, i, side * 17, Math.floor(rng() * 2));
  });
  routes.cemoro.forEach(([, z], i) => {
    if (z > -7600 || i % 2) return;
    for (const side of [-1, 1])
      for (const row of [19, 37, 56])
        build(routes.cemoro, i, side * (row + 3 * rng()), Math.floor(rng() * 2.5));
  });

  const grass: OutdoorPart[] = [],
    scrub: OutdoorPart[] = [],
    flowers: OutdoorPart[] = [];
  const scatter = (list: OutdoorPart[], [x, z]: Point, spread: number, size: number, c: string) => {
    const a = rng() * Math.PI * 2,
      r = 5.5 + spread * rng();
    const u = x + r * Math.cos(a),
      v = z + r * Math.sin(a);
    if (nearRoad(u, v, 5.5) || Math.hypot(u + 5610, v + 9650) < 46) return;
    if (taken.some(([p, q]) => Math.hypot(p - u, q - v) < 9)) return;
    if (atStop(u, v, 4)) return;
    // Pos Jemplang: its lot and buildings.
    if (u > -8546 && u < -8457 && v > -1846 && v < -1758) return;
    const s = size * (0.7 + 0.6 * rng());
    list.push({ p: [u, elevation(u, v) - 0.04, v], s: [s, s, s], ry: a, color: c });
  };
  routes.sand.forEach((p) => {
    const savanna = Math.min(1, Math.max(0, (p[1] + 4100) / 1500));
    for (let k = 0; k < 18 * savanna; k++)
      scatter(grass, p, 34, 1.15, ["#f0dc94", "#d9cd80", "#b9c274"][k % 3]!);
    if (rng() < 0.6 * savanna) scatter(scrub, p, 60, 1.5, "#fff");
    if (rng() < 0.12 * savanna) scatter(flowers, p, 30, 1, "#fff");
  });
  routes.summit.forEach((p) => {
    if (p[1] > -7300) return;
    if (rng() < 0.8) scatter(scrub, p, 30, 1.7, "#fff");
    if (p[1] < -8300 && rng() < 0.35) scatter(flowers, p, 12, 1.1, "#fff");
    scatter(grass, p, 14, 0.9, "#a9b86a");
  });

  const stalls = [-4915, -4909, -4897, -4885].map((x): Place => [x, -6366, Math.PI]);
  const orange: Place[] = [
    [-4903, -6366, Math.PI],
    [-4891, -6366, Math.PI],
    beside(routes.summit, -7150, -8345, -16),
  ];
  for (const { x, z, yaw, orange: warm } of trackStalls) (warm ? orange : stalls).push([x, z, yaw]);
  const ponies: Place[] = [
    ...Array.from({ length: 8 }, (_, i): Place => [-4979 + i * 3.1, -6352 + (i % 2) * 5, i * 0.9]),
    ...[0.2, 0.36, 0.5, 0.64].map((t) => {
      const [x, z, yaw] = beside(
        routes.walk,
        ...routes.walk[Math.floor(t * routes.walk.length)]!,
        3.4,
      );
      return [x, z, yaw + Math.PI / 2] as Place;
    }),
    [-5416, -5797, 1.2],
    [-5420, -5800, 0.7],
    [-5440, -5797, -1],
    // Waiting for riders out on the sand sea.
    ...[-30, -26.5, -23, 34, 38].map((along, i): Place => {
      const [x, z, yaw] = spot("lautan", along, 26 + (i % 2) * 4);
      return [x, z, yaw + i * 0.8];
    }),
    ...[24, 28].map((along, i): Place => {
      const [x, z, yaw] = spot("berbisik", along, 24 + i * 4);
      return [x, z, yaw + i * 2];
    }),
  ];
  // Low scrub closes the gaps between the post and the surrounding tree line.
  for (let i = 0; i < 48; i++) {
    const x = i < 28 ? -8550 + i * 2.6 : -8547 - rng() * 4;
    const z = i < 28 ? -1842 - rng() * 5 : -1835 + (i - 28) * 3;
    const p: Place = [x, z, i, -0.12];
    scrub.push(at(p, 1.3 + rng() * 1.5));
    if (i % 3 === 0) flowers.push(at([x + 0.6, z + 0.9, i], 1.5));
  }
  const kiosks: Place[] = [
    [-5638, -9662, Math.PI / 2],
    beside(routes.summit, -5880, -9330, 16),
    beside(routes.summit, -5925, -9470, -16),
    beside(routes.summit, -6850, -8640, 16),
    beside(routes.summit, -7240, -8310, 16),
  ];
  const gates = [beside(routes.summit, -7150, -8332, 0), beside(routes.cemoro, -4150, -7600, 0)];
  const booths = [
    beside(routes.cemoro, -4150, -7585, 9.5),
    beside(routes.sand, -8440, -1842, -9.5),
  ];
  return {
    homes,
    grass,
    scrub,
    flowers,
    stalls,
    orange,
    ponies,
    kiosks,
    gates,
    booths,
  };
}

type Wall = [place: Place, half: [number, number, number]];
/** Poten's model faces +z; in the valley its gates look east, with Batok behind them. */
const potenWalls = (() => {
  const wall = (x: number, z: number, w: number, d: number, h: number, lift = 0): Wall => [
    [poten[0] + z, poten[2] - x, Math.PI / 2, lift],
    [w / 2, h / 2, d / 2],
  ];
  const court = 1.68;
  return [
    wall(0, -16, 78, 60, court),
    wall(0, 11.2, 8, 6, 14),
    // Wing walls, leaving the side entrance on the left open.
    wall(-27.5, 12.9, 20, 1, 3, court),
    wall(25, 12.9, 27, 1, 3, court),
    ...[-1, 1].flatMap((s) => [
      wall(s * 8.2, 10.6, 5.2, 4.2, 10),
      wall(s * 38.4, -16, 1, 60, 3, court),
      wall(s * 38.7, 30, 0.6, 32, 0.8),
      wall(s * 13.2, 20.8, 2, 3, 3),
      wall(s * 4.4, 19.6, 1.1, 1.1, 2),
    ]),
    wall(0, -45.4, 78, 1, 3, court),
    wall(21, 3.4, 11, 8, 5, court),
    wall(0, -38, 8.6, 6.7, 5, court),
  ];
})();
/** Stairs as smooth slopes: x, z, yaw of the top edge, then width, run and rise. */
const ramps: [Place, number, number, number][] = [
  [[poten[0] + 13.9, poten[2], Math.PI / 2], 3, 5.76, 3.7],
  [[poten[0] + 13.4, poten[2] + 14.75, Math.PI / 2], 3.6, 4, 1.68],
  [[poten[0] + 14, poten[2] + 7, Math.PI / 2], 9, 4, 1.68],
  [[poten[0] + 14, poten[2] - 7, Math.PI / 2], 9, 4, 1.68],
];
function Ramps() {
  return (
    <RigidBody type="fixed" colliders={false} userData={{ rampDeck: true, mountainTrail: true }}>
      {ramps.map(([[x, z, yaw], width, run, rise], i) => {
        const slope = Math.atan2(rise, run);
        return (
          <group key={i} position={[x, elevation(x, z), z]} rotation-y={yaw}>
            <CuboidCollider
              position={[0, rise / 2 - 0.3 * Math.cos(slope), run / 2 - 0.3 * Math.sin(slope)]}
              rotation={[slope, 0, 0]}
              args={[width / 2, 0.3, Math.hypot(run, rise) / 2]}
            />
          </group>
        );
      })}
    </RigidBody>
  );
}
/** Only the buildings around the player need collision. */
function Walls({ items }: { items: Wall[] }) {
  const cx = useGame((s) => Math.round(s.playerPos[0] / 150) * 150),
    cz = useGame((s) => Math.round(s.playerPos[2] / 150) * 150);
  return (
    <RigidBody type="fixed" colliders={false}>
      {items.map(([[x, z, yaw, lift = 0], half], i) =>
        Math.hypot(x - cx, z - cz) < 260 ? (
          <CuboidCollider
            key={i}
            position={[x, elevation(x, z) + lift + half[1], z]}
            rotation={[0, yaw, 0]}
            args={half}
          />
        ) : null,
      )}
    </RigidBody>
  );
}

// Dry savanna grass: the shared blades, bleached towards straw at the tips.
const blades = grassGeometry();
const tint = blades.getAttribute("color");
for (let i = 0; i < tint.count; i++) {
  const t = (tint.getX(i) - 0.42) / 0.43;
  tint.setXYZ(i, 0.62 + 0.38 * t, 0.6 + 0.32 * t, 0.3 + 0.3 * t);
}
const building = Object.fromEntries(
  postBuildings.map(([name, , x]) => [
    name,
    [{ p: [x, 850, postZ], s: [1, 1, 1], color: "#fff" }] as OutdoorPart[],
  ]),
) as Record<(typeof postBuildings)[number][0], OutdoorPart[]>;
/** Keep the very same textured tack and coat as the paid ride. */
function WaitingHorses({ places }: { places: Place[] }) {
  const cx = useGame((s) => Math.round(s.playerPos[0] / 50) * 50),
    cz = useGame((s) => Math.round(s.playerPos[2] / 50) * 50);
  return places.map(([x, z, yaw], i) => {
    if (Math.hypot(x - cx, z - cz) > 160) return null;
    const { y, pitch } = horseGround(x, z, yaw, 0);
    return (
      <group key={i} position={[x, y, z]} rotation={new T.Euler(-pitch, yaw, 0, "YXZ")}>
        <Horse />
      </group>
    );
  });
}

function VillageModels() {
  const set = useMemo(layout, []);
  const placed = useMemo(() => {
    const list = (places: Place[]) => places.map((p) => at(p));
    const walls: Wall[] = [
      ...set.homes[0]!.map((p): Wall => [p, [4.1, 3, 3.2]]),
      ...set.homes[1]!.map((p): Wall => [p, [4.1, 3, 3.2]]),
      ...set.homes[2]!.map((p): Wall => [p, [7, 4, 4]]),
      ...set.kiosks.map((p): Wall => [p, [8, 1.6, 2.1]]),
      ...[...set.stalls, ...set.orange].map((p): Wall => [p, [2.4, 1.2, 1]]),
      ...parked.map(({ x, z, yaw }): Wall => [
        [x, z, yaw],
        [1.05, 1, 2.65],
      ]),
      ...postBuildings.map(([, , x]): Wall => [
        [x, postZ, 0],
        [4.5, 1.6, 2.5],
      ]),
      ...tables.map(([x, z]): Wall => [
        [x, z, 0],
        [0.8, 0.38, 0.35],
      ]),
      ...set.booths.map((p): Wall => [p, [1.6, 1.4, 1.3]]),
      ...potenWalls,
    ];
    return {
      walls,
      homes: set.homes.map(list),
      stalls: list(set.stalls),
      orange: list(set.orange),
      kiosks: list(set.kiosks),
      gates: list(set.gates),
      booths: list(set.booths),
      // The leaf cards are centred, so lift each bush by half its height.
      scrub: set.scrub.map((b, i): OutdoorPart => {
        const size = b.s[0];
        return {
          ...b,
          p: [b.p[0], b.p[1] + size * 0.24, b.p[2]],
          s: [size * 1.7, size * 0.72, size * 1.15],
          color: ["#8a9a5c", "#75874c", "#9a9c62"][i % 3]!,
        };
      }),
      tribune: list([[tribune.x, tribune.z, 0]]),
      tower: list([[-5652, -9700, 0.4]]),
      poten: [{ p: [...poten], s: [1, 1, 1], ry: Math.PI / 2, color: "#fff" }] as OutdoorPart[],
    };
  }, [set]);
  return (
    <>
      <Walls items={placed.walls} />
      <Ramps />
      {/* A model still loading must not discard the terrain and layout already built. */}
      <Suspense fallback={null}>
        <Copies asset="poten" items={placed.poten} distance={6000} />
        <Copies asset="tower" items={placed.tower} distance={4000} />
        <Copies asset="tribune" items={placed.tribune} />
        <Copies asset="gate" items={placed.gates} />
        <Copies asset="kiosks" items={placed.kiosks} distance={1600} />
        <Copies asset="booth" items={placed.booths} />
        <Copies asset="house" items={placed.homes[0]!} distance={3200} />
        <Copies asset="house-blue" items={placed.homes[1]!} distance={3200} />
        <Copies asset="homestay" items={placed.homes[2]!} distance={3200} />
        <Copies asset="stall" items={placed.stalls} />
        <Copies asset="stall-orange" items={placed.orange} />
        {postBuildings.map(([name]) => (
          <Copies key={name} asset={name} items={building[name]} />
        ))}
        <JeepFleet />
        <WaitingHorses places={set.ponies} />
        <Shrubs items={placed.scrub} distance={260} />
        <Copies asset="edelweiss" items={set.flowers} distance={110} />
        <MountainNatureBatch
          geometry={blades}
          items={set.grass}
          name="Rumput savana"
          wind
          distance={95}
        />
      </Suspense>
    </>
  );
}
