import { RingGeometry } from "three";
import type { Puddle } from "../weather/Puddles";
import { roadWater } from "../weather/road-water";
import { HI } from "./bundaran-hi";
import { JAKARTA_GROUND_ROADS } from "./jakarta";
import { contains, rect, ROAD_SEGMENTS, type Bounds } from "./outdoor-layout";
import { ASPHALT_Y } from "./semanggi-mesh";
import { roadEdge } from "./transjakarta";

const Y = ASPHALT_Y + 0.007;
const STRIP = 20;
/** The crowded district around Toko Cung is too heavy for a second view of the scene. */
const QUIET = 260;

const roads = [
  ...new Map(
    [...JAKARTA_GROUND_ROADS.map(({ road }) => road), ...ROAD_SEGMENTS].map((r) => [r.id, r]),
  ).values(),
].map((r) => ({
  r,
  x: r.axis === "x",
  bounds: rect(r.x, r.z, r.axis === "x" ? r.length : r.width, r.axis === "z" ? r.length : r.width),
}));
const ground: Bounds[] = [
  ...JAKARTA_GROUND_ROADS.map(({ bounds }) => bounds),
  ...roads.filter(({ r }) => ROAD_SEGMENTS.some((q) => q.id === r.id)).map(({ bounds }) => bounds),
];

/** Water stands in the ruts of each lane and against the kerb. Crossings are paved flat and drain. */
const strips = roads
  .filter(({ r }) => r.length > 30)
  .flatMap(({ r, x }, n) => {
    const count = Math.floor(r.length / STRIP),
      length = r.length / count;
    return Array.from({ length: count }, (_, i): Puddle | undefined => {
      const from = (i / count - 0.5) * r.length,
        middle = r[r.axis] + from + length / 2;
      const right = roadEdge(r, 1, middle),
        left = roadEdge(r, -1, middle);
      const half = (right + left) / 2,
        shift = (right - left) / 2;
      const at = (along: number) =>
        x ? { x: r.x + along, z: r.z + shift } : { x: r.x + shift, z: r.z + along };
      const centre = at(from + length / 2);
      const ends = [from, from + length / 2, from + length].map(at);
      if (
        Math.hypot(centre.x - HI.x, centre.z - HI.z) < HI.outer + 14 ||
        !ground.some((b) => contains(b, centre)) ||
        roads.some((q) => q.r !== r && ends.some((p) => contains(q.bounds, p)))
      )
        return;
      return roadWater(
        [from, from + length].map((along) => ({
          ...at(along),
          y: Y,
          nx: x ? 0 : 1,
          nz: x ? -1 : 0,
          along: ((n * 37) % 300) + ((along + r.length / 2) % 1000),
        })),
        half - 0.05,
        3.2,
        { sky: Math.hypot(centre.x, centre.z) < QUIET },
      );
    }).filter((p) => !!p);
  });

/** The road around the Bundaran HI pool, and the streets of the city. */
export const cityPuddles: Puddle[] = [
  {
    geometry: new RingGeometry(HI.island, HI.outer, 96).rotateX(-Math.PI / 2),
    position: [HI.x, Y, HI.z],
  },
  ...strips,
];
