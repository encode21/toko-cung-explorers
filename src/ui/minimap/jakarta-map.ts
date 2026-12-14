import { JAKARTA_LAND } from "@/game/world/expansion-plan";
import {
  BRIDGE_HALF_LENGTH,
  JAKARTA_BLOCKS,
  JAKARTA_OPEN,
  JAKARTA_ROADS,
  JAKARTA_GROUND_ROADS,
  JAKARTA_SIDEWALKS,
  MONAS,
  RAMP_WIDTH,
  SEMANGGI,
  SEMANGGI_BRIDGE,
  SEMANGGI_RAMPS,
} from "@/game/world/jakarta";
import { intersects, rect, type Bounds } from "@/game/world/outdoor-layout";
import { MAP_PALETTE as MAP } from "./map-palette";

const blocks = JAKARTA_BLOCKS.map((b) => rect(b.x, b.z, b.w, b.d));
const streets = (kind?: "local" | "gang") =>
  JAKARTA_GROUND_ROADS.filter(({ road }) => road.kind === kind).map(({ bounds }) => bounds);
const arterials = streets();
const sideStreets = streets("local");
const alleys = streets("gang");
const monas = rect(MONAS.x, MONAS.z, 12, 12);
const span = 2 * BRIDGE_HALF_LENGTH + 2 * RAMP_WIDTH;
const junction = rect(SEMANGGI.x, SEMANGGI.z, span, span);

// Build only in a browser, once. Keep the curves in metres for both the HUD and the full map.
let ramps: Path2D | undefined;
let bridge: Path2D | undefined;
let ring: Path2D | undefined;
function drawInterchange(
  ctx: CanvasRenderingContext2D,
  k: number,
  detailed: boolean,
  view: Bounds,
) {
  if (!ramps || !bridge || !ring) {
    ring = new Path2D();
    ramps = new Path2D();
    bridge = new Path2D();
    for (const road of [...SEMANGGI_RAMPS, SEMANGGI_BRIDGE]) {
      const path = road === SEMANGGI_BRIDGE ? bridge : road.kind === "ring" ? ring : ramps;
      for (const [i, [x, z]] of road.points.entries()) {
        if (i === 0) path.moveTo(x, z);
        else path.lineTo(x, z);
      }
    }
  }

  const { x, z } = SEMANGGI;
  const width = SEMANGGI_BRIDGE.width;
  // The shadow on Sudirman and uninterrupted rails across it distinguish an overpass from a tee.
  ctx.fillStyle = "#58463d55";
  ctx.fillRect(x - 14, z - width / 2 - 3, 28, width + 8);
  ctx.lineJoin = "round";
  ctx.lineCap = "butt";
  const border = Math.max(1, 0.85 / k);
  for (const [path, w] of [
    [ramps, RAMP_WIDTH],
    [bridge, width],
  ] as const) {
    ctx.strokeStyle = "#967d5a";
    ctx.lineWidth = w + 2 * border;
    ctx.stroke(path);
  }
  ctx.strokeStyle = MAP.pedestrian;
  ctx.lineWidth = RAMP_WIDTH;
  ctx.stroke(ramps);
  ctx.strokeStyle = MAP.crosswalk;
  ctx.lineWidth = width;
  ctx.stroke(bridge);
  ctx.strokeStyle = "#d9bf85";
  ctx.lineWidth = Math.max(1.1, 0.8 / k);
  ctx.stroke(bridge);

  ctx.strokeStyle = "#967d5a";
  ctx.lineWidth = RAMP_WIDTH + 2 * border;
  ctx.stroke(ring);
  ctx.strokeStyle = MAP.pedestrian;
  ctx.lineWidth = RAMP_WIDTH;
  ctx.stroke(ring);

  if (!detailed || k < 0.95) return;
  ctx.font = `700 ${12 / k}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3 / k;
  ctx.strokeStyle = MAP.crosswalk;
  ctx.fillStyle = "#79584d";
  for (const road of JAKARTA_ROADS) {
    if (road.id !== "gatsu" && road.id !== "sudirman") continue;
    const half = ctx.measureText(road.name).width / 2 + 2 / k;
    const offset = Math.max(72, half + 18);
    if (
      road.axis === "z"
        ? z + offset + half > view.maxZ || z + offset - half < view.minZ
        : x - offset - half < view.minX || x - offset + half > view.maxX
    )
      continue;
    ctx.save();
    ctx.translate(x, z);
    if (road.axis === "z") ctx.rotate(-Math.PI / 2);
    ctx.strokeText(road.name, -offset, 0);
    ctx.fillText(road.name, -offset, 0);
    ctx.restore();
  }
}

/** Draw only visible parcels so a small, moving minimap doesn't rasterize the entire city. */
export function drawJakartaMap(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cz: number,
  width: number,
  height: number,
  k: number,
  detailed: boolean,
) {
  const view = rect(cx, cz, width / k, height / k);
  if (!JAKARTA_LAND.some((land) => intersects(land, view))) return;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(k, k);
  ctx.translate(-cx, -cz);
  function fill(areas: readonly Bounds[], color: string, inset = 0) {
    ctx.fillStyle = color;
    for (const b of areas) {
      if (!intersects(view, b)) continue;
      ctx.fillRect(
        b.minX + inset,
        b.minZ + inset,
        b.maxX - b.minX - inset * 2,
        b.maxZ - b.minZ - inset * 2,
      );
    }
  }

  fill(JAKARTA_LAND, MAP.sand);
  fill(JAKARTA_LAND, MAP.ground, 2);
  fill(JAKARTA_OPEN, MAP.green);
  fill(blocks, MAP.store);
  fill(JAKARTA_SIDEWALKS, MAP.walk);
  fill(alleys, MAP.pedestrian);
  fill(sideStreets, MAP.driveway);
  fill(arterials, MAP.road);
  if (intersects(view, junction)) drawInterchange(ctx, k, detailed, view);
  fill([monas], "#d9b44a");
  ctx.restore();
}
