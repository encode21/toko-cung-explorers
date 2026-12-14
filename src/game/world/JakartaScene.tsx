/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { RigidBody, CuboidCollider } from "@react-three/rapier";
import * as THREE from "three";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { naturalGroundMaterial } from "./natural-ground";
import { JAKARTA_LAND, PLAY_AREAS, playOutside } from "./expansion-plan";
import { contains, subtract, type Bounds } from "./outdoor-layout";
import {
  JAKARTA_GROUND_ROADS,
  nearSemanggiRamp,
  RAMP_WIDTH,
  BRIDGE_HALF_LENGTH,
  JAKARTA_ROADS,
  JAKARTA_ROAD_RECTS,
  JAKARTA_SIDEWALKS,
  MONAS,
  SEMANGGI,
  RASUNA_X,
  MERDEKA,
} from "./jakarta";
import { BEACH_BOUNDS, coastDistance } from "../swimming/model";
import { ASPHALT_Y } from "./semanggi-mesh";
import { Semanggi } from "./SemanggiScene";
import { JakartaBuildings } from "./JakartaBuildings";

const GROUND_Y = -0.04;
const SIDEWALK_Y = 0.085;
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
    () => PLAY_AREAS.flatMap((b) => edgeRuns(b, (x, z) => playOutside(x, z) > 0)),
    [],
  );
  return (
    <RigidBody type="fixed" colliders={false} name="WorldBounds">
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

const gold = new THREE.MeshStandardMaterial({
  color: "#e7b640",
  emissive: "#f0a020",
  emissiveIntensity: 0.6,
  metalness: 0.7,
  roughness: 0.3,
});

const flat = (b: Bounds, y0: number, y1: number, color: string): OutdoorPart => ({
  p: [(b.minX + b.maxX) / 2, (y0 + y1) / 2, (b.minZ + b.maxZ) / 2],
  s: [b.maxX - b.minX, y1 - y0, b.maxZ - b.minZ],
  color,
});

/** Ground pieces outside the town terrain (which already turns dry where coastDistance says land). */
const GROUND = JAKARTA_LAND.flatMap((l) => subtract(l, BEACH_BOUNDS));
const SEAWALL = JAKARTA_LAND.flatMap((l) =>
  edgeRuns(l, (x, z) => coastDistance(x, z) > 0 && !contains(BEACH_BOUNDS, { x, z })),
).map((w): OutdoorPart => ({
  p: [w.x, (GROUND_Y + SEABED_Y) / 2, w.z],
  s: [Math.max(w.w, 1), GROUND_Y - SEABED_Y, Math.max(w.d, 1)],
  color: "#b9b2a3",
}));

function roadParts() {
  const asphalt: OutdoorPart[] = JAKARTA_GROUND_ROADS.map(({ road, bounds }) =>
    flat(
      bounds,
      GROUND_Y,
      ASPHALT_Y - (road.kind === "gang" ? 0.005 : road.kind ? 0.002 : 0),
      road.kind === "gang" ? "#787773" : road.kind ? "#555958" : "#3a4148",
    ),
  );
  const walks: OutdoorPart[] = JAKARTA_SIDEWALKS.map((b) =>
    flat(b, GROUND_Y, SIDEWALK_Y, "#b7b1a5"),
  );
  const marks: OutdoorPart[] = [];
  const median: OutdoorPart[] = [];
  const crossing = (x: number, z: number, self: number) =>
    (JAKARTA_ROADS[self]!.id === "gatsu" && Math.abs(x - SEMANGGI.x) < BRIDGE_HALF_LENGTH + 2) ||
    JAKARTA_GROUND_ROADS.some(
      ({ road, bounds }) => road !== JAKARTA_ROADS[self] && contains(bounds, { x, z }, -2),
    );
  JAKARTA_ROADS.forEach((r, i) => {
    if (r.kind === "gang") return;
    const along = (t: number, off: number) =>
      r.axis === "x" ? { x: r.x + t, z: r.z + off } : { x: r.x + off, z: r.z + t };
    const sized = (len: number, wide: number) =>
      (r.axis === "x" ? [len, 0.01, wide] : [wide, 0.01, len]) as [number, number, number];
    const bus = r.busway ? 4 : 0;
    const perSide = r.lanes / 2;
    const offsets: number[] = r.lanes === 2 ? [0] : [];
    for (let k = 1; k < perSide; k++) offsets.push(bus / 2 + k * 3.2, -(bus / 2 + k * 3.2));
    for (let t = -r.length / 2 + 2; t < r.length / 2 - 2; t += 6)
      for (const off of offsets) {
        const p = along(t, off);
        if (!crossing(p.x, p.z, i))
          marks.push({ p: [p.x, ASPHALT_Y + 0.006, p.z], s: sized(3, 0.15), color: "#f2efe4" });
      }
    // Wide roads get a raised concrete median; Rasuna Said a red busway between low separators.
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
      if (r.busway) {
        marks.push({ p: [p.x, ASPHALT_Y + 0.004, p.z], s: sized(12, bus), color: "#8e3b32" });
        for (const side of [-1, 1]) {
          const q = along(t + 6, side * (bus / 2 + 0.2));
          median.push({
            p: [q.x, 0.15, q.z],
            s: (r.axis === "x" ? [11, 0.25, 0.4] : [0.4, 0.25, 11]) as [number, number, number],
            color: "#d9d4c8",
          });
        }
      } else if (r.lanes >= 6) {
        median.push({
          p: [p.x, 0.17, p.z],
          s: (r.axis === "x" ? [12, 0.3, 1.4] : [1.4, 0.3, 12]) as [number, number, number],
          color: "#cfc9bb",
        });
      }
    }
  });
  return { asphalt, walks, marks, median };
}

/** Street lamps and trees along the outer sidewalk edge, every 30 m. */
function streetParts() {
  const poles: OutdoorPart[] = [],
    heads: OutdoorPart[] = [],
    trunks: OutdoorPart[] = [],
    crowns: OutdoorPart[] = [];
  JAKARTA_ROADS.forEach((r, i) => {
    if (r.kind === "gang") return;
    for (const side of [-1, 1])
      for (let t = -r.length / 2 + 8, k = 0; t < r.length / 2 - 8; t += r.kind ? 32 : 15, k++) {
        const off = side * (r.width / 2 + (r.kind ? 1.1 : 3.2));
        const p = r.axis === "x" ? { x: r.x + t, z: r.z + off } : { x: r.x + off, z: r.z + t };
        if (JAKARTA_ROAD_RECTS.some((b, j) => j !== i && contains(b, p, -3))) continue;
        if (r.id === "gatsu" && Math.abs(p.x - SEMANGGI.x) <= BRIDGE_HALF_LENGTH + 4) continue;
        if (r.id === "sudirman" && Math.abs(p.z - SEMANGGI.z) <= 14) continue;
        if (nearSemanggiRamp(p.x, p.z, RAMP_WIDTH)) continue;
        if (k % 2 === 0) {
          poles.push({ p: [p.x, 4, p.z], s: [0.18, 8, 0.18], color: "#59636a" });
          heads.push({ p: [p.x, 8, p.z], s: [0.5, 0.2, 0.9], color: "#e9e4d4" });
        } else {
          trunks.push({ p: [p.x, 1.6, p.z], s: [0.35, 3.2, 0.35], color: "#6b5440" });
          crowns.push({
            p: [p.x, 4.4, p.z],
            s: [4.2, 3.4, 4.2],
            color: k % 4 === 1 ? "#4d7a3c" : "#5f8a45",
          });
        }
      }
  });
  return { poles, heads, trunks, crowns };
}

/** Monas: stepped plinth, the "cup", the obelisk, the top deck and the gold flame. */
function monasParts() {
  const stone: OutdoorPart[] = [],
    flame: OutdoorPart[] = [];
  const box = (y0: number, y1: number, w: number, color = "#ece6d6") =>
    stone.push({ p: [MONAS.x, (y0 + y1) / 2, MONAS.z], s: [w, y1 - y0, w], color });
  box(0, 1.2, 48);
  box(1.2, 5, 36);
  box(5, 9, 30);
  box(9, 10.5, 40); // the flared rim of the cup
  for (let k = 0; k < 8; k++) box(10.5 + k * 13, 10.5 + (k + 1) * 13, 8.4 - k * 0.45);
  box(114.5, 116.5, 10, "#d9d2c0");
  box(116.5, 120, 3.4, "#6f6a5f");
  for (let k = 0; k < 4; k++) {
    const w = 3.6 - k * 0.8;
    flame.push({
      p: [MONAS.x, 121 + k * 2.4, MONAS.z],
      s: [w, 2.6, w],
      color: "#e7b640",
      ry: (k * Math.PI) / 8,
    });
  }
  // Paths across the Medan Merdeka park.
  const paving: OutdoorPart[] = [
    {
      p: [MONAS.x, 0.02, (MERDEKA.minZ + MERDEKA.maxZ) / 2],
      s: [8, 0.12, MERDEKA.maxZ - MERDEKA.minZ - 12],
      color: "#d4cdb9",
    },
    {
      p: [MONAS.x, 0.02, MONAS.z],
      s: [MERDEKA.maxX - MERDEKA.minX - 12, 0.12, 8],
      color: "#d4cdb9",
    },
  ];
  return { stone, flame, paving };
}

/** Transjakarta halte shells on the Rasuna Said busway. */
const HALTE: OutdoorPart[] = [-620, -860].flatMap((z) => [
  { p: [RASUNA_X, 1.6, z], s: [3.6, 3.2, 26], color: "#9fc3cf" },
  { p: [RASUNA_X, 3.4, z], s: [4.4, 0.35, 28], color: "#d24c3c" },
]);

export function Jakarta() {
  const ground = useMemo(() => naturalGroundMaterial(), []);
  const roads = useMemo(roadParts, []);
  const street = useMemo(streetParts, []);
  const monas = useMemo(monasParts, []);
  const groundParts = useMemo(
    () => GROUND.map((b) => flat(b, GROUND_Y - 0.4, GROUND_Y, "#ffffff")),
    [],
  );
  useEffect(() => () => ground.dispose(), [ground]);
  return (
    <group name="Jakarta">
      <OutdoorBatch items={groundParts} shadows={false} material={ground} />
      <OutdoorBatch items={SEAWALL} shadows={false} />
      <OutdoorBatch items={roads.asphalt} shadows={false} />
      <OutdoorBatch items={roads.walks} shadows={false} />
      <OutdoorBatch items={roads.marks} shadows={false} />
      <OutdoorBatch items={roads.median} />
      <OutdoorBatch items={street.poles} />
      <OutdoorBatch items={street.heads} shadows={false} />
      <OutdoorBatch items={street.trunks} shape="round" />
      <OutdoorBatch items={street.crowns} shape="foliage" />
      <JakartaBuildings />
      <OutdoorBatch items={monas.stone} />
      <OutdoorBatch items={monas.paving} shadows={false} />
      <OutdoorBatch items={monas.flame} material={gold} />
      <Semanggi />
      <OutdoorBatch items={HALTE} />
      <RigidBody type="fixed" colliders={false} name="JakartaGround">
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
        {JAKARTA_SIDEWALKS.map((b, i) => (
          <CuboidCollider
            key={`s${i}`}
            args={[(b.maxX - b.minX) / 2, (SIDEWALK_Y - GROUND_Y) / 2, (b.maxZ - b.minZ) / 2]}
            position={[(b.minX + b.maxX) / 2, (SIDEWALK_Y + GROUND_Y) / 2, (b.minZ + b.maxZ) / 2]}
          />
        ))}
        {[...monas.stone.slice(0, 4), ...HALTE.filter((_, i) => i % 2 === 0)].map((b, i) => (
          <CuboidCollider
            key={`b${i}`}
            args={[b.s[0] / 2, b.s[1] / 2, b.s[2] / 2]}
            position={b.p}
          />
        ))}
        <CuboidCollider args={[4.2, 60, 4.2]} position={[MONAS.x, 70, MONAS.z]} />
      </RigidBody>
    </group>
  );
}
