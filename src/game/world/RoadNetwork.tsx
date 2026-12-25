import { TOWN_PARKING } from "./visitor-parking";
import { VISITOR_PARKING } from "./jakarta";
import { DistrictRoadColliders } from "./DistrictRoadColliders";
import { SIDEWALK_COLOR, plazaMaterial } from "./PavingMaterial";
/** @jsxImportSource @/game/jsx */
import { smoothRoadPath } from "./road-path";
import { RoadSurface } from "./RoadSurface";
import { ASPHALT_CONTOURS, WALK_CONTOURS, DRIVE_CONTOURS, ROAD_STYLE } from "./road-surfaces";
import { contourEdges } from "./road-geometry";
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { CulledOutdoorBatch, OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import {
  ROADS,
  ROAD_SEGMENTS,
  SIDEWALKS,
  PARKING,
  PEDESTRIAN,
  PEDESTRIAN_PAVING_Y,
  CLUB_FORECOURT,
  SHOWROOM_FORECOURT,
  NIAGA_FORECOURT,
  DRIVEWAYS,
  GREEN,
  CROSSWALKS,
  INTERSECTIONS,
  contains,
  pathLength,
  samplePath,
  type Bounds,
} from "./outdoor-layout";

const part = (b: Bounds, y: number, h: number, color: string): OutdoorPart => ({
  p: [(b.minX + b.maxX) / 2, y, (b.minZ + b.maxZ) / 2],
  s: [b.maxX - b.minX, h, b.maxZ - b.minZ],
  color,
});
// Above the driveways (0.0495) and just below the sidewalk (0.085).
const pedestrianPaving = (b: Bounds) => part(b, PEDESTRIAN_PAVING_Y - 0.025, 0.05, "#dbd3bf");
const entrancePaving = [CLUB_FORECOURT, SHOWROOM_FORECOURT, NIAGA_FORECOURT].map(pedestrianPaving);
const surfaces: OutdoorPart[] = [
  ...GREEN.map((b) => part(b, 0.018, 0.03, "#8ca87b")),
  ...PEDESTRIAN.map(pedestrianPaving),
];
const plazaTiles = plazaMaterial();
const markings: OutdoorPart[] = [];
const curbs: OutdoorPart[] = [];
for (const r of ROAD_SEGMENTS) {
  if (r.id === "bus-turnaround" || r.id === "bus-merge") continue;
  for (let a = -r.length / 2 + 1; a < r.length / 2 - 1; a += 3) {
    const x = r.x + (r.axis === "x" ? a : 0),
      z = r.z + (r.axis === "z" ? a : 0);
    if (
      INTERSECTIONS.some((p) => Math.hypot(p.x - x, p.z - z) < 5.5) ||
      [...CROSSWALKS, ...DRIVEWAYS].some((b) => contains(b, { x, z }, -0.8))
    )
      continue;
    // 2-lane roads: one dashed centre line. 4-lane roads: double solid centre + dashed lane lines.
    const wide = r.width >= 12;
    const lines: [number, boolean][] = wide
      ? [
          [-0.15, true],
          [0.15, true],
          [-r.width / 4, false],
          [r.width / 4, false],
        ]
      : [[0, false]];
    for (const [off, solid] of lines)
      markings.push({
        p: [x + (r.axis === "z" ? off : 0), 0.05, z + (r.axis === "x" ? off : 0)],
        s: r.axis === "x" ? [solid ? 3 : 1.5, 0.012, 0.12] : [0.12, 0.012, solid ? 3 : 1.5],
        color: solid ? "#f2c94c" : "#eceeea",
      });
  }
}
// A two-arm bend gets a dashed curved divider; T/cross junctions stay unmarked.
for (const corner of INTERSECTIONS.filter((p) => p.type === "corner")) {
  const arms = ROAD_SEGMENTS.filter((r) =>
    r.axis === "x"
      ? r.z === corner.z && Math.abs(r.x - corner.x) <= r.length / 2
      : r.x === corner.x && Math.abs(r.z - corner.z) <= r.length / 2,
  ).map((r) =>
    r.axis === "x"
      ? { x: corner.x + Math.sign(r.x - corner.x) * 6, z: corner.z }
      : { x: corner.x, z: corner.z + Math.sign(r.z - corner.z) * 6 },
  );
  const curve = smoothRoadPath([arms[0]!, corner, arms[1]!], 4);
  for (let d = 2; d < pathLength(curve) - 1; d += 3) {
    const p = samplePath(curve, d);
    markings.push({
      p: [p.x, 0.05, p.z],
      s: [1.5, 0.012, 0.12],
      ry: -Math.atan2(p.dz, p.dx),
      color: "#eceeea",
    });
  }
}
// Curbs follow the same chamfered union outline, never internal module joins.
for (const { a, b } of contourEdges(ASPHALT_CONTOURS)) {
  const length = Math.hypot(b.x - a.x, b.z - a.z),
    count = Math.ceil(length);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count,
      x = a.x + (b.x - a.x) * t,
      z = a.z + (b.z - a.z) * t;
    if ((z <= -67.99 || z >= 107.99) && Math.abs(x + 30) <= 3.2) continue;
    if ((x <= -67.99 || x >= 151.99) && Math.abs(z - 20) <= 6.4) continue;
    if (Math.abs(z - 132) < 0.01 && Math.abs(x - 72) <= 3.2) continue;
    if (
      z <= -33.39 &&
      z >= -33.41 &&
      [72, 104, 136].some((center) => Math.abs(x - center) < (center === 104 ? 6.4 : 3.2))
    )
      continue;
    if ([...DRIVEWAYS, ...CROSSWALKS].some((c) => contains(c, { x, z }, -0.6))) continue;
    if (TOWN_PARKING.some(({ entrance: p }) => Math.abs(z - p.z) < 0.1 && Math.abs(x - p.x) < 2.1))
      continue;
    if (VISITOR_PARKING.some(({ access }) => contains(access, { x, z }, -0.5))) continue;
    curbs.push({
      p: [x, ROAD_STYLE.curbY, z],
      s: [length / count + 0.002, ROAD_STYLE.curbHeight, 0.13],
      ry: -Math.atan2(b.z - a.z, b.x - a.x),
      color: i % 2 === 0 ? "#e7e6df" : "#242c31",
    });
  }
}
for (const cross of CROSSWALKS) {
  const width = cross.maxX - cross.minX;
  const depth = cross.maxZ - cross.minZ;
  const acrossZ = depth > width;
  const span = acrossZ ? depth : width;
  const stripeCount = Math.max(1, Math.round(span / 0.8));
  const pitch = span / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const offset = (i + 0.5) * pitch;
    markings.push({
      p: [
        acrossZ ? (cross.minX + cross.maxX) / 2 : cross.minX + offset,
        0.06,
        acrossZ ? cross.minZ + offset : (cross.minZ + cross.maxZ) / 2,
      ],
      s: acrossZ ? [width, 0.015, pitch / 2] : [pitch / 2, 0.015, depth],
      color: "#f7efdd",
    });
  }
}
for (const x of [-14, -11.5, -9, -4])
  markings.push({ p: [x, 0.058, 7.8], s: [0.09, 0.015, 5.6], color: "#f3ead4" });
for (let i = 0; i < 3; i++)
  markings.push({ p: [10 + i * 2.2, 0.058, 5.7], s: [0.055, 0.015, 2.4], color: "#f3ead4" });

/** One shared plan supplies straight segments, junction clearance, curb gaps and ramps. */
export function RoadNetwork() {
  const debug =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("worldDebug") === "1";
  const debugParts: OutdoorPart[] = debug
    ? [
        ...ROADS.map((b) => part(b, 0.09, 0.015, "#d85b5b")),
        ...SIDEWALKS.map((b) => part(b, 0.1, 0.012, "#67a5d4")),
        ...PARKING.map((b) => part(b, 0.11, 0.012, "#d2b765")),
      ]
    : [];
  return (
    <group name="RoadNetwork">
      <RoadSurface
        colliders={false}
        name="ConnectedAsphalt"
        contours={ASPHALT_CONTOURS}
        height={ROAD_STYLE.asphaltY}
        color={ROAD_STYLE.asphalt}
      />
      <RoadSurface
        colliders={false}
        name="ConnectedSidewalks"
        contours={WALK_CONTOURS}
        height={ROAD_STYLE.sidewalkY}
        color={SIDEWALK_COLOR}
      />
      <RoadSurface
        colliders={false}
        name="ConnectedDriveways"
        contours={DRIVE_CONTOURS}
        height={0.0495}
        color="#929990"
      />
      <DistrictRoadColliders />
      <RigidBody type="fixed" colliders={false}>
        {entrancePaving.map(({ p, s }) => (
          <CuboidCollider
            key={p[0]}
            args={[s[0] / 2, 0.1, s[2] / 2]}
            position={[p[0], PEDESTRIAN_PAVING_Y - 0.1, p[2]]}
          />
        ))}
      </RigidBody>
      <OutdoorBatch items={surfaces} material={plazaTiles} shadows={false} />
      <OutdoorBatch items={markings} shadows={false} />
      <CulledOutdoorBatch items={curbs} shape="bevel" shadows={false} />
      {debug && <OutdoorBatch items={debugParts} shadows={false} />}
      <Text position={[-9, 0.075, 9.7]} rotation-x={-Math.PI / 2} fontSize={0.48} color="#fff1d4">
        PARKIR
      </Text>
      <Text position={[12, 0.075, 14]} rotation-x={-Math.PI / 2} fontSize={0.36} color="#fff1d4">
        DROP-OFF · KURIR
      </Text>
      <Text position={[12.5, 0.075, 6.6]} rotation-x={-Math.PI / 2} fontSize={0.24} color="#f9f0dd">
        MOTOR
      </Text>
    </group>
  );
}
