import { CAWANG_BASE } from "@/game/arena/gates";
import { HI } from "@/game/world/bundaran-hi";
import { GBK_FIELDS, GBK_WALKS } from "@/game/world/gbk-layout";
import { ALL_SITES } from "@/game/venues/layout";
import { BRT_LEGS, BRT_STOPS } from "@/game/world/transjakarta";
import { LRT_PATH } from "@/game/world/lrt";
import { BLOK_M, GBK, JAKARTA_LAND, PANCORAN, RAGUNAN } from "@/game/world/expansion-plan";
import {
  BRIDGE_HALF_LENGTH,
  VISITOR_PARKING,
  JAKARTA_BLOCKS,
  JAKARTA_OPEN,
  JAKARTA_ROADS,
  JAKARTA_GROUND_ROADS,
  JAKARTA_SIDEWALKS,
  MONAS,
  RAGUNAN_PATHS,
  RAGUNAN_PARK,
  RAMP_WIDTH,
  SEMANGGI,
  SEMANGGI_BRIDGE,
  SEMANGGI_RAMPS,
} from "@/game/world/jakarta";
import { intersects, rect, type Bounds } from "@/game/world/outdoor-layout";
import { surfaceContours } from "@/game/world/road-geometry";
import { mapPalette } from "./map-palette";

const blocks = [
  ...JAKARTA_BLOCKS.map((b) => rect(b.x, b.z, b.w, b.d)),
  ...ALL_SITES.filter((s) => s.size[0]).map((s) =>
    rect(s.marker[0], s.marker[1], s.size[0], s.size[1]),
  ),
];
const streets = (kind?: "local" | "gang") =>
  JAKARTA_GROUND_ROADS.filter(({ road }) => road.kind === kind).map(({ bounds }) => bounds);
const arterials = streets();
const sideStreets = streets("local");
const alleys = streets("gang");
const shoreline = surfaceContours(JAKARTA_LAND);
const station = rect(BLOK_M.x, BLOK_M.z, 26, 75);
const stadium = rect(GBK.x, GBK.z, 112, 119);
const span = 2 * BRIDGE_HALF_LENGTH + 2 * RAMP_WIDTH;
const junction = rect(SEMANGGI.x, SEMANGGI.z, span, span);

// Build only in a browser, once. Keep the curves in metres for both the HUD and the full map.
let ramps: Path2D | undefined;
let bridge: Path2D | undefined;
let ring: Path2D | undefined;
function drawInterchange(
  ctx: CanvasRenderingContext2D,
  k: number,
  MAP: ReturnType<typeof mapPalette>,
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
}

/** Draw only visible parcels so a small, moving minimap doesn't rasterize the entire city. */
export function drawJakartaMap(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cz: number,
  width: number,
  height: number,
  k: number,
  { detailed, navigation }: { detailed: boolean; navigation: boolean },
) {
  const MAP = mapPalette(navigation);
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

  // Stroke only the coastline. Adjacent land parcels have no beach between them.
  ctx.beginPath();
  for (const loop of shoreline) {
    loop.forEach(({ x, z }, i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)));
    ctx.closePath();
  }
  ctx.fillStyle = MAP.ground;
  ctx.fill("evenodd");
  ctx.lineWidth = 2;
  ctx.strokeStyle = MAP.sand;
  ctx.stroke();
  fill(JAKARTA_OPEN, MAP.green);
  fill([CAWANG_BASE], MAP.driveway);
  for (const [x, z, w, d] of GBK_WALKS) fill([rect(x, z, w, d)], MAP.walk);
  for (const [kind, x, z, w, d] of GBK_FIELDS)
    fill([rect(x, z, w, d)], kind === "hoki" ? "#4888b4" : "#5e9e54");
  fill(blocks, MAP.store);
  fill(JAKARTA_SIDEWALKS, MAP.walk);
  fill(alleys, MAP.pedestrian);
  fill(sideStreets, MAP.driveway);
  fill(arterials, MAP.road);
  for (const [r, color] of [
    [HI.outer, MAP.road],
    [HI.island, MAP.walk],
    [9.1, MAP.water],
  ] as const) {
    ctx.beginPath();
    ctx.arc(HI.x, HI.z, r, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }
  if (intersects(view, junction)) drawInterchange(ctx, k, MAP);
  const showTransit = detailed || navigation;
  if (showTransit) {
    // The same centre lines as the red pavement, including the bends at each junction.
    ctx.beginPath();
    for (const { path } of BRT_LEGS) {
      ctx.moveTo(path[0]!.x, path[0]!.z);
      for (const p of path) ctx.lineTo(p.x, p.z);
    }
    ctx.lineWidth = Math.max(1.4 / k, 1.8);
    ctx.strokeStyle = "#b66560";
    ctx.stroke();
  }
  // The elevated loop reads as a rail line: dark casing with light sleepers.
  ctx.beginPath();
  LRT_PATH.forEach((p, i) => (i ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z)));
  ctx.lineWidth = Math.max(3 / k, 2.6);
  ctx.strokeStyle = "#8f2430";
  ctx.stroke();
  ctx.lineWidth = Math.max(1.3 / k, 1.1);
  ctx.strokeStyle = "#ffe9df";
  ctx.setLineDash([7 / k, 6 / k]);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const { bounds, x, z } of VISITOR_PARKING) {
    if (!intersects(bounds, view)) continue;
    fill([bounds], MAP.parking);
    // Keep parking footprints at every scale. Their labels compete with POIs on a city overview.
    if (k < (navigation ? 0.36 : detailed ? 2 : 1.15)) continue;
    const size = (detailed ? 13 : 9) / k;
    ctx.fillStyle = "#205eaa";
    ctx.fillRect(x - size / 2, z - size / 2, size, size);
    ctx.fillStyle = "#fff";
    ctx.font = "bold " + size * 0.82 + "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("P", x, z);
  }
  if (detailed && k >= 1.25) {
    ctx.font = "700 " + 12 / k + 'px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = MAP.roadLabel;
    ctx.strokeStyle = MAP.roadHalo;
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.5 / k;
    for (const road of JAKARTA_ROADS) {
      if (road.kind || road.length < 110) continue;
      const vertical = road.axis === "z";
      const cross = vertical ? road.x - cx : road.z - cz;
      if (Math.abs(cross) > (vertical ? width : height) / (2 * k) - 9 / k) continue;
      // Label the visible section of long avenues even when the road midpoint is off screen.
      const start = Math.max(vertical ? view.minZ : view.minX, road[road.axis] - road.length / 2);
      const end = Math.min(vertical ? view.maxZ : view.maxX, road[road.axis] + road.length / 2);
      const half = ctx.measureText(road.name).width / 2;
      if ((end - start) * k < 4 * half * k + 24) continue;
      const anchor = [0.25, 0.75, 0.5]
        .map((fraction) => start + (end - start) * fraction)
        .find(
          (at) =>
            !BRT_STOPS.some(
              ({ pose }) =>
                Math.abs(pose[road.axis] - at) < half + 50 / k &&
                Math.abs(vertical ? pose.x - road.x : pose.z - road.z) < 32 / k,
            ),
        );
      if (anchor === undefined) continue;
      ctx.save();
      ctx.translate(vertical ? road.x : anchor, vertical ? anchor : road.z);
      if (vertical) ctx.rotate(-Math.PI / 2);
      const offset = Math.min(road.width * 0.35, 10 / k);
      ctx.strokeText(road.name, 0, offset);
      ctx.fillText(road.name, 0, offset);
      ctx.restore();
    }
  }
  fill([rect(MONAS.x, MONAS.z, 60, 60)], MAP.walk);
  fill([rect(MONAS.x, MONAS.z, 43, 43)], "#ded1b3");
  fill([rect(MONAS.x, MONAS.z, 11, 11)], "#d9b44a");
  fill([rect(PANCORAN.x, PANCORAN.z - 6, 21, 36)], MAP.walk);
  fill([rect(PANCORAN.x, PANCORAN.z, 13, 16)], "#968a71");
  fill([rect(BLOK_M.x, 0, 5, 486)], "#aca38f");
  fill([station], MAP.storeLine);
  fill([station], MAP.walk, 1);
  fill([rect(BLOK_M.x, BLOK_M.z, 6, 72)], "#9eafa8");
  if (intersects(view, stadium)) {
    ctx.save();
    ctx.translate(GBK.x, GBK.z);
    ctx.beginPath();
    ctx.ellipse(0, 0, GBK.rx + 1.85, GBK.rz + 1.85, 0, 0, Math.PI * 2);
    ctx.lineWidth = 3.3;
    ctx.strokeStyle = "#be654c";
    ctx.stroke();
    ctx.scale(GBK.scale, GBK.scale);
    for (const [rx, rz, color] of [
      [56, 59, "#a99f8c"],
      [54, 57, MAP.walk],
      [32, 36, "#cd8267"],
      [26, 32, "#80a954"],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, rz, 0, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.strokeStyle = MAP.crosswalk;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-17, -29, 34, 58);
    ctx.restore();
  }
  if (intersects(view, RAGUNAN_PARK)) {
    fill([RAGUNAN_PARK], "#89b36e");
    RAGUNAN_PATHS.forEach((path, i) => {
      ctx.beginPath();
      path.forEach(({ x, z }, j) => (j ? ctx.lineTo(x, z) : ctx.moveTo(x, z)));
      ctx.strokeStyle = MAP.walk;
      ctx.lineWidth = i ? 4 : 8;
      ctx.stroke();
    });
    fill([rect(RAGUNAN.x, RAGUNAN.z, 26, 4)], "#4c7945");
  }
  ctx.restore();
}
