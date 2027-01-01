/** @jsxImportSource @/game/jsx */
import { fixedCityBounds } from "./visual-matrices";
import { CityColliders, useCityBody } from "./CityColliders";
import { MALL_STOP } from "../mall/layout";
import { CINEMA, HALLS } from "../entertainment/layout";
import { CITY_ROAD_STRIPS, CITY_WALK_STRIPS } from "./road-surfaces";
import { cityPaving } from "./light-paving";
import { LrtLine } from "./LrtLine";
import { LrtStations } from "./LrtStation";
import { inLrtStation, nearLrtPier } from "./lrt-layout";
import { CATHEDRAL, CIVIC_TERRACES, MOSQUE_SITE } from "./civic-layout";
import { VisitorParking } from "./VisitorParking";
import { Monas } from "@/game/venues/Monas";
import { useEffect, useMemo } from "react";
import { RigidBody, CuboidCollider } from "@react-three/rapier";
import * as THREE from "three";
import { LOW_QUALITY } from "../engine/quality";
import { CulledOutdoorBatch, OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { naturalGroundMaterial } from "./natural-ground";
import {
  CITY_LAKE,
  GBK,
  JAKARTA_LAND,
  PANCORAN,
  PLAY_AREAS,
  RAGUNAN,
  playOutside,
} from "./expansion-plan";
import {
  MONAS_WORKSHOP_DRIVE,
  contains,
  intersects,
  rect,
  subtract,
  type Bounds,
} from "./outdoor-layout";
import {
  BUS_DIVIDERS,
  VISITOR_PARKING,
  JAKARTA_GROUND_ROADS,
  RAGUNAN_FENCE,
  RAGUNAN_PARK,
  RAGUNAN_PATHS,
  nearSemanggiRamp,
  RAMP_WIDTH,
  BRIDGE_HALF_LENGTH,
  JAKARTA_ROADS,
  JAKARTA_ROAD_RECTS,
  JAKARTA_SIDEWALKS,
  SIDEWALK_Y,
  MONAS,
  SEMANGGI,
} from "./jakarta";
import { BEACH_BOUNDS, coastDistance } from "../swimming/model";
import { pavingMaterial, SIDEWALK_COLOR } from "./PavingMaterial";
import { ASPHALT_Y } from "./semanggi-mesh";
import { Semanggi } from "./SemanggiScene";
import { NearbyPassers, type Passer } from "../npc/Passers";
import { JakartaBuildings } from "./JakartaBuildings";
import { StreetLamps } from "./RoadsideProps";
import { streetLamp, type Lamp } from "./roadside";
import { BoulevardTrees, Shrubs } from "./BoulevardTrees";
import { OptionalModel } from "./Model";
import { GbkPark } from "./GbkPark";
import { BundaranHI } from "./BundaranHI";
import { cityPuddles } from "./hi-puddles";
import { Puddles } from "../weather/Puddles";
import { HI, hiDistance } from "./bundaran-hi";
import { OptionalAsset } from "../engine/OptionalAsset";
import { POCKET_PARKS } from "./pocket-parks";
import { CAWANG_BASE } from "../arena/gates";
import { MERDEKA_LAMPS, MERDEKA_PAVING, MERDEKA_TREES } from "./merdeka";
import { MonasTower } from "./MonasTower";
import { CityPlazas } from "./CityPlazas";
import { TransJakarta } from "./TransitPlatforms";
import { BRT_DIVIDER, brtLane, brtCorridor, roadEdge, inBridgeApproach } from "./transjakarta";
import { RangeCull } from "./RangeCull";

const GROUND_Y = -0.04;
const asphaltMaterial = pavingMaterial("#ffffff", false, true);
const walkMaterial = pavingMaterial("#ffffff", true, true);
const curbMaterial = new THREE.MeshStandardMaterial({ roughness: 0.94 });
curbMaterial.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying float curbAlong;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\ncurbAlong=position.x*length(instanceMatrix[0].xyz);",
    );
  shader.fragmentShader =
    "varying float curbAlong;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(.018,.024,.03),vec3(.78,.78,.73),step(1.,mod(curbAlong,2.)));",
    );
};
const SEABED_Y = -4.6;

/** Runs (in metres) along each edge of `b` where `outside(x, z)` holds just past the edge. */
function edgeRuns(b: Bounds, outside: (x: number, z: number) => boolean, step = 2) {
  const runs: { x: number; z: number; w: number; d: number }[] = [];
  const edges = [
    { axis: "x" as const, fixed: b.minZ, out: -0.6, from: b.minX, to: b.maxX },
    { axis: "x" as const, fixed: b.maxZ, out: 0.6, from: b.minX, to: b.maxX },
    { axis: "z" as const, fixed: b.minX, out: -0.6, from: b.minZ, to: b.maxZ },
    { axis: "z" as const, fixed: b.maxX, out: 0.6, from: b.minZ, to: b.maxZ },
  ];
  for (const e of edges) {
    let start: number | null = null;
    for (let t = e.from; t <= e.to + step / 2; t += step) {
      const at = Math.min(t + step / 2, e.to);
      const open =
        t < e.to && (e.axis === "x" ? outside(at, e.fixed + e.out) : outside(e.fixed + e.out, at));
      if (open && start === null) start = t;
      if (!open && start !== null) {
        const end = Math.min(t, e.to),
          mid = (start + end) / 2,
          len = end - start;
        runs.push(
          e.axis === "x"
            ? { x: mid, z: e.fixed, w: len, d: 0 }
            : { x: e.fixed, z: mid, w: 0, d: len },
        );
        start = null;
      }
    }
  }
  return runs;
}

/** Invisible walls on every play-area edge that is not shared with another area. */
export function PlayAreaWalls() {
  const walls = useMemo(
    () =>
      PLAY_AREAS.flatMap((b) =>
        edgeRuns(b, (x, z) => playOutside(x, z) > 0 && !(z > 892 && Math.abs(x + 158) < 8)),
      ),
    [],
  );
  return (
    <RigidBody
      type="fixed"
      colliders={false}
      name="WorldBounds"
      userData={{ worldBounds: true, cameraPassThrough: true }}
    >
      {walls.map((w, i) => (
        <CuboidCollider
          key={i}
          args={[Math.max(w.w / 2, 0.25), 8, Math.max(w.d / 2, 0.25)]}
          position={[w.x, 0, w.z]}
        />
      ))}
    </RigidBody>
  );
}

const flat = (b: Bounds, y0: number, y1: number, color: string): OutdoorPart => ({
  p: [(b.minX + b.maxX) / 2, (y0 + y1) / 2, (b.minZ + b.maxZ) / 2],
  s: [b.maxX - b.minX, y1 - y0, b.maxZ - b.minZ],
  color,
});

/** Leave both sloping beds open so the surface and the collider meet at the same height. */
const GROUND = JAKARTA_LAND.flatMap((l) => subtract(l, BEACH_BOUNDS)).flatMap((l) =>
  subtract(l, CITY_LAKE.bounds),
);
// Keep the retaining wall cap beneath the land surface to avoid coplanar flicker.
const WALL_TOP = GROUND_Y - 0.085;
const SEAWALL = JAKARTA_LAND.flatMap((l) =>
  edgeRuns(l, (x, z) => coastDistance(x, z) > 0 && !contains(BEACH_BOUNDS, { x, z })),
).map((w): OutdoorPart => ({
  p: [w.x, (WALL_TOP + SEABED_Y) / 2, w.z],
  s: [Math.max(w.w, 1), WALL_TOP - SEABED_Y, Math.max(w.d, 1)],
  color: "#b9b2a3",
}));

function roadParts() {
  const asphalt: OutdoorPart[] = CITY_ROAD_STRIPS.map(({ road, bounds }) =>
    flat(
      bounds,
      GROUND_Y,
      ASPHALT_Y - (road.kind === "gang" ? 0.005 : road.kind ? 0.002 : 0),
      road.kind === "gang" ? "#787773" : road.kind ? "#555958" : "#41454b",
    ),
  );
  // Local +Z always points away from the street so the tactile strip follows the curb.
  const curbs: OutdoorPart[] = [];
  const walks = CITY_WALK_STRIPS.map(({ bounds, axis, side }) => {
    const walk = flat(bounds, GROUND_Y, SIDEWALK_Y, SIDEWALK_COLOR);
    walk.ry = axis === "x" ? (side === 1 ? 0 : Math.PI) : (side * Math.PI) / 2;
    if (axis === "z") walk.s = [walk.s[2], walk.s[1], walk.s[0]];
    const [x, , z] = walk.p;
    // Extend 5 mm past the slab so the two vertical faces cannot fight for depth.
    const edge = (side * (walk.s[2] - 0.13 + 0.01)) / 2;
    const curb = rect(
      axis === "z" ? x - edge : x,
      axis === "x" ? z - edge : z,
      axis === "x" ? walk.s[0] : 0.13,
      axis === "z" ? walk.s[0] : 0.13,
    );
    // Keep the pedestrian strip continuous, but lower the kerb across driveways.
    const pieces = VISITOR_PARKING.reduce(
      (parts, lot) =>
        intersects(curb, lot.access) ? parts.flatMap((b) => subtract(b, lot.access)) : parts,
      [curb],
    );
    for (const b of pieces) {
      const alongX = axis === "x";
      curbs.push({
        p: [(b.minX + b.maxX) / 2, 0.075, (b.minZ + b.maxZ) / 2],
        s: [alongX ? b.maxX - b.minX : b.maxZ - b.minZ, 0.15, 0.13],
        ry: walk.ry,
        color: "#ffffff",
      });
    }
    return walk;
  });
  const marks: OutdoorPart[] = [];
  const busDividers: OutdoorPart[] = BUS_DIVIDERS.map(({ x, z, w, d }) => ({
      p: [x, 0.15, z],
      s: [w, 0.25, d],
      color: "#d9d4c8",
    })),
    median: OutdoorPart[] = [],
    shrubs: OutdoorPart[] = [];
  const crossing = (x: number, z: number, self: number, clearance = 2) =>
    hiDistance(x, z) < HI.outer + clearance ||
    (JAKARTA_ROADS[self]!.id === "gatsu" && Math.abs(x - SEMANGGI.x) < BRIDGE_HALF_LENGTH + 2) ||
    JAKARTA_GROUND_ROADS.some(
      ({ road, bounds }) =>
        road !== JAKARTA_ROADS[self] && contains(bounds, { x, z }, road.kind ? -2 : -clearance),
    );
  JAKARTA_ROADS.forEach((r, i) => {
    if (r.kind === "gang") return;
    const along = (t: number, off: number) =>
      r.axis === "x" ? { x: r.x + t, z: r.z + off } : { x: r.x + off, z: r.z + t };
    const sized = (len: number, wide: number) =>
      (r.axis === "x" ? [len, 0.01, wide] : [wide, 0.01, len]) as [number, number, number];
    const zebra = (at: number) => {
      for (
        let lane = 0.4 - roadEdge(r, -1, r[r.axis] + at);
        lane < roadEdge(r, 1, r[r.axis] + at);
        lane += 0.8
      ) {
        const p = along(at, lane);
        marks.push({ p: [p.x, ASPHALT_Y + 0.014, p.z], s: sized(2.85, 0.4), color: "#e1dfd3" });
      }
    };
    if (r.id === "katedral") zebra((MOSQUE_SITE.z + CATHEDRAL.z) / 2 - r.z);
    const bus = r.busway ? 4 : 0;
    const corridor = brtCorridor(r.id);
    const perSide = r.lanes / 2;
    const offsets: number[] = r.lanes === 2 ? [0] : [];
    for (let k = 1; k < perSide; k++) offsets.push(bus / 2 + k * 3.2, -(bus / 2 + k * 3.2));
    for (let t = -r.length / 2 + 2; t < r.length / 2 - 2; t += 6)
      for (const off of corridor && t + r[r.axis] >= corridor.start && t + r[r.axis] <= corridor.end
        ? [corridor.side * 8.8, -corridor.side * (roadEdge(r, -corridor.side, t + r[r.axis]) - 3.5)]
        : offsets) {
        const p = along(t, off);
        if (!crossing(p.x, p.z, i, r.kind ? 2 : 6.5))
          marks.push({ p: [p.x, ASPHALT_Y + 0.006, p.z], s: sized(3, 0.15), color: "#f2efe4" });
      }
    // Merge solid paint into uninterrupted runs, clear of zebra crossings and slip roads.
    if (!r.kind) {
      for (const side of [-1, 0, 1]) {
        const middle = side === 0;
        const stripe = (at: number) => side * (roadEdge(r, side, at + r[r.axis]) - 0.38);
        const limit = r.length / 2;
        let start = -limit;
        for (let t = -limit; t <= limit + 1; t += 1) {
          const p = along(t + 0.5, stripe(t + 0.5));
          if (
            t < limit &&
            stripe(t + 0.5) === stripe(start + 0.5) &&
            !crossing(p.x, p.z, i, middle ? 5.5 : 2) &&
            !(middle ? brtLane(r.id, p.x, p.z) : nearSemanggiRamp(p.x, p.z, 0.8))
          )
            continue;
          const len = Math.min(limit, t) - start;
          if (len > 1 && middle) {
            // Double yellow on undivided streets, one stripe on either side of a raised median.
            const gap = r.lanes >= 6 ? 1.03 : 0.15;
            for (const off of [-gap, gap]) {
              const q = along(start + len / 2, off);
              marks.push({
                p: [q.x, ASPHALT_Y + 0.006, q.z],
                s: sized(len, 0.12),
                color: "#f2c94c",
              });
            }
          } else if (len > 1) {
            const edge = stripe(start + 0.5);
            const center = along(start + len / 2, edge);
            if (r.id === "sudirman" || r.id === "thamrin") {
              // Keep the cycle strip on the same uninterrupted runs as the edge paint.
              const lane = along(start + len / 2, edge - side * 0.51);
              const line = along(start + len / 2, edge - side * 1.02);
              marks.push(
                { p: [lane.x, ASPHALT_Y + 0.005, lane.z], s: sized(len, 0.92), color: "#278867" },
                { p: [line.x, ASPHALT_Y + 0.006, line.z], s: sized(len, 0.095), color: "#edeadf" },
              );
              for (let t = start + 6; t < start + len - 2; t += 23) {
                for (const sign of [-1, 1]) {
                  const tip = along(t, edge - side * 0.51 + sign * 0.13);
                  marks.push({
                    p: [tip.x, ASPHALT_Y + 0.009, tip.z],
                    s: sized(0.64, 0.11),
                    ry: -side * sign * 0.47,
                    color: "#f6f4e5",
                  });
                }
              }
            }
            marks.push({
              p: [center.x, ASPHALT_Y + 0.006, center.z],
              s: sized(len, 0.105),
              color: "#e3dfd0",
            });
          }
          start = t + 1;
        }
      }
      // Approach markings on both sides of major at-grade intersections.
      for (const { road: other, bounds } of JAKARTA_GROUND_ROADS) {
        if (!contains(bounds, other) && brtCorridor(other.id)) continue;
        if (other.axis === r.axis || other.kind || !intersects(bounds, JAKARTA_ROAD_RECTS[i]!))
          continue;
        const center = r.axis === "x" ? other.x - r.x : other.z - r.z;
        for (const dir of [-1, 1]) {
          const at = center + dir * (roadEdge(other, dir, r[other.axis]) + 2.35);
          if (Math.abs(at) + 2.7 >= r.length / 2 || crossing(along(at, 0).x, along(at, 0).z, i))
            continue;
          zebra(at);
          const side = dir * (r.axis === "x" ? 1 : -1);
          const edge = roadEdge(r, side, at + r[r.axis]);
          const median =
            corridor?.side === side && edge > r.width / 2 ? BRT_DIVIDER + 0.2 : bus / 2;
          const stop = along(at + dir * 2.4, (side * (edge + median)) / 2);
          marks.push({
            p: [stop.x, ASPHALT_Y + 0.014, stop.z],
            s: sized(0.29, edge - median - 0.46),
            color: "#e1dfd3",
          });
        }
      }
    }
    // Wide roads get a raised concrete median; bus corridors get low separators outside intersections and stops.
    for (let t = -r.length / 2; t <= r.length / 2 - 12; t += 12) {
      const p = along(t + 6, 0);
      if (
        crossing(p.x, p.z, i) ||
        [-5, 5].some((d) => {
          const q = along(t + 6 + d, 0);
          return crossing(q.x, q.z, i);
        })
      )
        continue;
      if (!brtLane(r.id, p.x, p.z) && r.lanes >= 6) {
        // Low planted dividers leave a clear sight line at the openings.
        const planted = r.id !== "gatsu" && Math.abs(p.z - SEMANGGI.z) > 20;
        if (planted) {
          for (let k = 0; k < 10; k++) {
            const q = along(t + 0.68 + k * 1.18, 0.07 * Math.sin(t + k));
            const h = 0.48 + 0.17 * Math.cos(t + 2 * k);
            shrubs.push({
              p: [q.x, 0.32 + h * 0.25, q.z],
              s: r.axis === "x" ? [1.74, h, 1.09] : [1.09, h, 1.74],
              color: ["#597240", "#789343", "#455f38"][(i + k) % 3]!,
            });
          }
        }
        median.push({
          p: [p.x, 0.17, p.z],
          s: (r.axis === "x" ? [12, 0.3, 1.4] : [1.4, 0.3, 12]) as [number, number, number],
          color: "#908e84",
        });
      }
    }
  });
  return { asphalt, walks, curbs, marks, median: median.concat(busDividers), busDividers, shrubs };
}

// Clear segments of the west pavements, between tree pits and streetlights.
// Stop short of each intersection, LRT entrance and pedestrian bridge.
const commuters: Passer[] = [
  [-171.15, -301],
  [-171.15, -689],
  [-173.95, -727],
  [-173.95, -765],
  [-173.95, -812],
  [-173.95, -923],
  [-173.95, -959],
  [370.05, -520],
  [370.05, -603],
  [370.05, -658],
  [370.05, -734],
  [370.05, -772],
  [370.05, -902],
  [370.05, -954],
  [-171.15, -1060],
  [-171.15, -1150],
  [-171.15, -1200],
].map(([x, z], i) => ({
  id: "commuter-" + i,
  avatar: ["npc-hijab-b", "npc-pedestrian-2", "npc-shopper-3", "npc-pedestrian-1"][i % 4]!,
  from: [x!, z! - 9],
  to: [x!, z! + 9],
  offset: i * 5.7,
  speed: 1.5 + (i % 3) * 0.23,
  pause: 3.4 + (i % 3) * 0.45,
  yaw: Math.PI / 2,
  routine: i % 3 === 0 ? "exercise" : "commute",
}));

// Shop windows face south. Use the clear strip between the ledge and the kerb.
for (const [id, x, z, routine] of [
  ["tebet", 531, -493.2, "shop"],
  ["gatot", 566, -493.2, "delivery"],
  ["mampang", 184, -336, "shop"],
  ["semanggi", -247, -654.5, "delivery"],
  ["kuningan", 283, -810.5, "commute"],
  ["scbd", 52, -404.5, "commute"],
  ["benhil", -459, -900.55, "delivery"],
  ["tebet-utara", 560, -706.55, "shop"],
  ["monas", -30, -1121.55, "commute"],
  ["menteng", 189, -1234.55, "shop"],
  ["blok-m", -316, -57.55, "delivery"],
  ["bangka", 170, 151.45, "shop"],
  ["cawang", 490, -226.55, "commute"],
  ["kemang", 141, 332, "shop"],
  ["kemang-barat", -282, 227.45, "delivery"],
  ["kemang-timur", 317, 427.45, "commute"],
  ["kemang-selatan", 271, 532, "shop"],
] as const) {
  commuters.push({
    id: "frontage-" + id,
    avatar:
      routine === "delivery"
        ? "npc-courier"
        : routine === "shop"
          ? ["npc-hijab-a", "npc-shopper-3", "npc-shopper-2"][Math.abs(x) % 3]!
          : x % 2
            ? "npc-shopper-1"
            : "npc-pedestrian-1",
    from: [x - 5, z],
    to: [x + 5, z],
    yaw: Math.PI,
    speed: 1.28 + Math.abs(x % 4) * 0.11,
    offset: Math.abs(x % 13),
    pause: 4 + Math.abs(x % 3) * 0.35,
    routine,
  });
}

/** Street lamps and trees along the outer sidewalk edge, every 30 m. */
function streetParts() {
  const entrances = [MALL_STOP, ...HALLS];
  const lamps: Lamp[] = [];
  const poles: OutdoorPart[] = [],
    trees: OutdoorPart[] = [];
  JAKARTA_ROADS.forEach((r, i) => {
    if (r.kind === "gang") return;
    for (const side of [-1, 1])
      for (let t = -r.length / 2 + 8, k = 0; t < r.length / 2 - 8; t += r.kind ? 32 : 15, k++) {
        const off =
          side *
          (roadEdge(r, side, r[r.axis] + t) +
            (r.kind ? 1.51 : k % 2 === 0 ? 0.46 : r.sidewalk ? 1.28 : 2.8));
        const p = r.axis === "x" ? { x: r.x + t, z: r.z + off } : { x: r.x + off, z: r.z + t };
        if (JAKARTA_GROUND_ROADS.some(({ road, bounds }) => road !== r && contains(bounds, p, -3)))
          continue;
        if (r.id === "gatsu" && Math.abs(p.x - SEMANGGI.x) <= BRIDGE_HALF_LENGTH + 4) continue;
        if (r.id === "sudirman" && Math.abs(p.z - SEMANGGI.z) <= 14) continue;
        if (nearSemanggiRamp(p.x, p.z, RAMP_WIDTH)) continue;
        if (hiDistance(p.x, p.z) < HI.outer + 3 || inBridgeApproach(p.x, p.z)) continue;
        // Leave the driveway open and keep the canopy clear of the workshop sign.
        if (contains(MONAS_WORKSHOP_DRIVE, p, k % 2 === 0 ? -0.8 : -6)) continue;
        if (VISITOR_PARKING.some(({ access }) => contains(access, p, -0.8))) continue;
        if (CIVIC_TERRACES.some(({ bounds }) => contains(bounds, p, -1.5))) continue;
        if (contains(CAWANG_BASE, p, -3)) continue;
        if (
          entrances.some((venue) => {
            const [x, , z] = venue.position;
            // Keep both the marquee and the street-facing cinema displays unobstructed.
            const halfWidth = venue === CINEMA ? CINEMA.block.w / 2 : 3;
            return Math.abs(p.x - x) < halfWidth && Math.abs(p.z - z) < 4;
          })
        )
          continue;
        if (r.id === "senayan" && Math.abs(p.x - GBK.x) < 9) continue;
        if (inLrtStation(p.x, p.z, 0.6) || nearLrtPier(p.x, p.z)) continue;
        if (r.id === "harsono" && side > 0 && Math.abs(p.x - RAGUNAN.x) < 15) continue;
        if (r.id === "haryono" && side < 0 && Math.abs(p.x - PANCORAN.x) < 22) continue;
        if (k % 2 === 0) {
          const parts: OutdoorPart[] = [{ p: [p.x, 4, p.z], s: [0.18, 8, 0.18], color: "#59636a" }];
          const dx = r.axis === "z" ? -side : 0,
            dz = r.axis === "x" ? -side : 0;
          parts.push({
            p: [p.x + dx, 7.91, p.z + dz],
            s: [dx ? 2.16 : 0.1, 0.095, dz ? 2.16 : 0.1],
            color: "#586370",
          });
          const kuningan = r.id === "rasuna" || r.id === "lingkar-kuningan";
          const boulevard = r.id === "sudirman" || r.id === "thamrin";
          if (boulevard || kuningan || r.id === "scbd") {
            const banner = kuningan ? "#108577" : boulevard ? "#b92a36" : "#26335d";
            for (const [height, h, color] of [
              [5.55, 2.1, banner],
              [4.26, 0.48, "#fff3d5"],
              [4.79, 0.09, "#efb442"],
            ] as const) {
              parts.push({
                p: [p.x + dx * 0.52, height, p.z + dz * 0.52],
                s: [dx ? 0.88 : 0.06, h, dz ? 0.88 : 0.06],
                color,
              });
            }
          }
          parts.push({
            p: [p.x + 2.2 * dx, 7.88, p.z + 2.2 * dz],
            s: [dx ? 0.96 : 0.43, 0.13, dz ? 0.96 : 0.43],
            color: "#c5ced1",
          });
          const lamp = streetLamp(p.x, 0, p.z, parts);
          if (boulevard || kuningan)
            lamp.pool = {
              size: kuningan ? 17 : 16,
              slope: [0, 0],
              tint: kuningan ? "#cafffa" : "#fff0db",
            };
          lamps.push(lamp);
        } else {
          const size =
            (r.id === "rasuna" || r.id === "lingkar-kuningan" ? 1.54 : r.kind ? 0.82 : 1.28) +
            0.18 * Math.sin(i + k * 7 + side);
          if (!r.kind) {
            poles.push({ p: [p.x, SIDEWALK_Y, p.z], s: [1.22, 0.045, 1.22], color: "#504331" });
            for (const sign of [-1, 1]) {
              poles.push({
                p: [p.x + sign * 0.634, 0.142, p.z],
                s: [0.098, 0.13, 1.36],
                color: "#797b78",
              });
              poles.push({
                p: [p.x, 0.142, p.z + sign * 0.634],
                s: [1.19, 0.13, 0.098],
                color: "#797b78",
              });
            }
          }
          trees.push({
            p: [p.x, SIDEWALK_Y, p.z],
            s: [size, 0.85 + size * 0.25, size],
            ry: i + k * 2.4 + side,
            color: k % 4 === 1 ? "#9fca82" : "#acd29a",
          });
        }
      }
  });
  // Vary the canopy in the wildlife park, leaving the entrance and both loops open.
  for (let x = RAGUNAN_PARK.minX + 4; x < RAGUNAN_PARK.maxX; x += 10)
    for (let z = RAGUNAN_PARK.minZ + 5; z < RAGUNAN_PARK.maxZ; z += 10) {
      const px = x + 3.8 * Math.sin(x + z * 2),
        pz = z + 3.8 * Math.cos(x * 2 - z);
      if (pz < RAGUNAN.z + 1.5) continue;
      if (Math.abs(px - RAGUNAN.x) < (pz < 651 ? 17 : 6)) continue;
      if (RAGUNAN_PATHS.some((path) => path.some((p) => Math.hypot(p.x - px, p.z - pz) < 8)))
        continue;
      const size = 1.66 + 0.58 * Math.sin(x * z);
      trees.push({ p: [px, GROUND_Y, pz], s: [size, size, size], ry: x + z, color: "#91bd76" });
    }
  for (const side of [-1, 1]) {
    for (let d = -34; d <= 4; d += 9.5)
      trees.push({
        p: [PANCORAN.x + side * 21, GROUND_Y, PANCORAN.z + d],
        s: [1.2, 1.45, 1.2],
        ry: d,
        color: "#91af66",
      });
  }
  // Landmark groves are generated separately from the street fixtures.
  return {
    poles,
    lamps: lamps.concat(MERDEKA_LAMPS),
    trees: trees
      .filter(
        ({ p: [x, , z] }) => !VISITOR_PARKING.some(({ access }) => contains(access, { x, z }, -1)),
      )
      .concat(MERDEKA_TREES, POCKET_PARKS.trees),
  };
}

const squarePaths: OutdoorPart[] = [
  ...MERDEKA_PAVING,
  { p: [PANCORAN.x, -0.022, PANCORAN.z], s: [21, 0.04, 36], color: "#c6bba9" },
];
const stands = Array.from({ length: 40 }, (_, i) => ((i + 0.5) * Math.PI) / 20).filter(
  (angle) => Math.abs(Math.sin(angle)) > 0.1,
); // Walk in through the north and south gates.

const paths: OutdoorPart[] = RAGUNAN_PATHS.flatMap((path, index) =>
  path.slice(1).map((p, i): OutdoorPart => {
    const a = path[i]!;
    return {
      p: [(a.x + p.x) / 2, -0.023, (a.z + p.z) / 2],
      s: [index ? 4 : 8, 0.04, Math.hypot(p.x - a.x, p.z - a.z) + 0.8],
      ry: Math.atan2(p.x - a.x, p.z - a.z),
      color: "#cfb796",
    };
  }),
);

/** Green bars between stone-footed posts, matching the gate. */
const zooFence = RAGUNAN_FENCE.flatMap(([x0, z0, x1, z1]) => {
  const parts: OutdoorPart[] = [];
  const length = Math.hypot(x1 - x0, z1 - z0),
    ry = Math.atan2(x1 - x0, z1 - z0);
  const at = (d: number, y: number): [number, number, number] => [
    x0 + ((x1 - x0) * d) / length,
    y,
    z0 + ((z1 - z0) * d) / length,
  ];
  // Bays of about 6 m so the culler can skip those out of view.
  const bays = Math.round(length / 6),
    bay = length / bays;
  for (let i = 0; i <= bays; i++) {
    parts.push(
      { p: at(i * bay, 1.05), s: [0.34, 2.2, 0.34], ry, color: "#cdbf9f" },
      { p: at(i * bay, 2.2), s: [0.46, 0.12, 0.46], ry, color: "#8d7b5d" },
    );
    if (i === bays) break;
    const mid = (i + 0.5) * bay;
    parts.push({ p: at(mid, 0.18), s: [0.24, 0.46, bay], ry, color: "#a89a7f" });
    for (const y of [0.62, 1.78])
      parts.push({ p: at(mid, y), s: [0.06, 0.08, bay], ry, color: "#225c48" });
    for (let d = 0.5; d < bay - 0.3; d += 0.5)
      parts.push({ p: at(i * bay + d, 1.16), s: [0.045, 1.55, 0.045], ry, color: "#317858" });
  }
  return parts;
});

export function Jakarta() {
  const ground = useMemo(() => naturalGroundMaterial(false, true), []);
  const roads = useMemo(roadParts, []);
  const sidewalkBody = useCityBody();
  const groundBody = useCityBody();
  const street = useMemo(streetParts, []);
  // Same box, material and shadows: one batch instead of two.
  const kerbside = useMemo(
    () => roads.median.concat(street.poles, POCKET_PARKS.beds),
    [roads, street],
  );
  const shrubs = useMemo(() => roads.shrubs.concat(POCKET_PARKS.hedges), [roads]);
  const groundParts = useMemo(
    () => GROUND.map((b) => flat(b, GROUND_Y - 0.4, GROUND_Y, "#ffffff")),
    [],
  );
  useEffect(() => () => ground.dispose(), [ground]);
  return (
    <group name="Jakarta">
      <CityColliders />
      <OutdoorBatch items={groundParts} shadows={false} material={ground} />
      <OutdoorBatch items={SEAWALL} shadows={false} />
      <CulledOutdoorBatch items={roads.asphalt} material={asphaltMaterial} shadows={false} />
      <CulledOutdoorBatch items={roads.walks} material={walkMaterial} shadows={false} />
      <CulledOutdoorBatch items={roads.curbs} material={curbMaterial} shadows={false} />
      <CulledOutdoorBatch items={roads.marks} shadows={false} />
      <VisitorParking />
      <Shrubs items={shrubs} snow />
      <CulledOutdoorBatch items={kerbside} shadows={!LOW_QUALITY} castShadow />
      <StreetLamps lamps={street.lamps} paving={cityPaving} />
      <BoulevardTrees items={street.trees} snow />
      <JakartaBuildings trees={street.trees} lamps={street.lamps} />
      <group position-y={SIDEWALK_Y}>
        <NearbyPassers routes={commuters} scenery />
      </group>
      <RangeCull {...PANCORAN} range={310} stream>
        <OptionalModel url="/assets/world/dirgantara.glb" position={[PANCORAN.x, 0, PANCORAN.z]} />
      </RangeCull>
      <RangeCull {...RAGUNAN} range={470} stream>
        <OutdoorBatch items={paths} shadows={false} />
        <CulledOutdoorBatch items={zooFence} shadows={false} />
        <OptionalModel url="/assets/world/ragunan.glb" position={[RAGUNAN.x, 0, RAGUNAN.z]} />
      </RangeCull>
      <CulledOutdoorBatch items={squarePaths} shadows={false} />
      <GbkPark />
      <RangeCull {...MONAS} range={360} stream>
        <OptionalAsset>
          <MonasTower />
        </OptionalAsset>
      </RangeCull>
      <Monas />
      <Semanggi />
      <BundaranHI />
      <Puddles puddles={cityPuddles} />
      <CityPlazas />
      <TransJakarta />
      <LrtLine />
      <LrtStations />
      <RigidBody
        {...fixedCityBounds}
        ref={sidewalkBody}
        name="JakartaSidewalks"
        userData={{ sidewalk: true }}
      >
        {JAKARTA_SIDEWALKS.map((b, i) => (
          <CuboidCollider
            key={`s${i}`}
            args={[(b.maxX - b.minX) / 2, (SIDEWALK_Y - GROUND_Y) / 2, (b.maxZ - b.minZ) / 2]}
            position={[(b.minX + b.maxX) / 2, (SIDEWALK_Y + GROUND_Y) / 2, (b.minZ + b.maxZ) / 2]}
          />
        ))}
      </RigidBody>
      <RigidBody {...fixedCityBounds} ref={groundBody} name="JakartaGround">
        {roads.busDividers.map(({ p, s }, i) => (
          <CuboidCollider key={"bus-" + i} args={[s[0] / 2, s[1] / 2, s[2] / 2]} position={p} />
        ))}
        {GROUND.map((b, i) => (
          <CuboidCollider
            key={`g${i}`}
            args={[(b.maxX - b.minX) / 2, 0.5, (b.maxZ - b.minZ) / 2]}
            position={[(b.minX + b.maxX) / 2, GROUND_Y - 0.5, (b.minZ + b.maxZ) / 2]}
          />
        ))}
        {JAKARTA_GROUND_ROADS.map(({ bounds: b }, i) => (
          <CuboidCollider
            key={`r${i}`}
            args={[(b.maxX - b.minX) / 2, (ASPHALT_Y - GROUND_Y) / 2, (b.maxZ - b.minZ) / 2]}
            position={[(b.minX + b.maxX) / 2, (ASPHALT_Y + GROUND_Y) / 2, (b.minZ + b.maxZ) / 2]}
          />
        ))}
        <CuboidCollider args={[6.5, 0.72, 8]} position={[PANCORAN.x, 0.7, PANCORAN.z]} />
        <CuboidCollider args={[2.4, 2.4, 3.8]} position={[PANCORAN.x, 3.7, PANCORAN.z - 0.5]} />
        {[-1, 1].map((side) => (
          <CuboidCollider
            key={side}
            args={[3.7, 2.4, 2]}
            position={[RAGUNAN.x + 9.5 * side, 2.4, RAGUNAN.z]}
          />
        ))}
        {RAGUNAN_FENCE.map(([x0, z0, x1, z1]) => (
          <CuboidCollider
            key={`fence-${x0}-${z0}-${x1}`}
            args={[Math.max(0.2, (x1 - x0) / 2), 1.6, Math.max(0.2, (z1 - z0) / 2)]}
            position={[(x0 + x1) / 2, 1.6, (z0 + z1) / 2]}
          />
        ))}
        {stands.map((angle) => (
          <CuboidCollider
            key={angle}
            args={[4 * GBK.scale, 7 * GBK.scale, 8.8 * GBK.scale]}
            position={[
              GBK.x + 40.5 * GBK.scale * Math.sin(angle),
              7 * GBK.scale,
              GBK.z + 46 * GBK.scale * Math.cos(angle),
            ]}
            rotation={[0, angle, 0]}
          />
        ))}
        <CuboidCollider args={[30, 0.58, 30]} position={[MONAS.x, 0.58, MONAS.z]} />
        <CuboidCollider args={[4.2, 60, 4.2]} position={[MONAS.x, 70, MONAS.z]} />
      </RigidBody>
    </group>
  );
}
