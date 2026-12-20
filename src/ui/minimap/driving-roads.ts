import { inBromo, routes } from "@/game/bromo/model";
import { LAND_START } from "@/game/gang/beach";
import { housePose, type GangData } from "@/game/gang/model";
import { inMandalika, MX, MZ } from "@/game/mandalika/model";
import { access, circuit } from "@/game/mandalika/track";
import { GANG_BRIDGE_LENGTH } from "@/game/world/bridges";
import { HI } from "@/game/world/bundaran-hi";
import { JAKARTA_ROADS } from "@/game/world/jakarta";
import { ROAD_SEGMENTS } from "@/game/world/outdoor-layout";
import { SEMANGGI_BRIDGE, SEMANGGI_RAMPS } from "@/game/world/semanggi";

// Build paths lazily in the browser. All coordinates are in world metres,
// including the elevated lanes and the four entrances to Bundaran HI.
function jakarta() {
  const main = new Path2D(),
    local = new Path2D(),
    alley = new Path2D();
  for (const road of [...ROAD_SEGMENTS, ...JAKARTA_ROADS]) {
    if (road.id.startsWith("bus-")) continue;
    const path = road.width < 6 ? alley : road.width < 10 ? local : main;
    const dx = road.axis === "x" ? road.length / 2 : 0;
    const dz = road.axis === "z" ? road.length / 2 : 0;
    let x0 = road.x - dx,
      x1 = road.x + dx,
      z0 = road.z - dz,
      z1 = road.z + dz;
    const radius = (HI.island + HI.outer) / 2;
    if (road.id === "sudirman") z0 = HI.z + radius;
    if (road.id === "thamrin") z1 = HI.z - radius;
    if (road.id === "bonjol") x0 = HI.x + radius;
    if (road.id === "kebon-kacang") x1 = HI.x - radius;
    path.moveTo(x0, z0);
    path.lineTo(x1, z1);
  }
  const ring = new Path2D();
  ring.arc(HI.x, HI.z, (HI.island + HI.outer) / 2, 0, Math.PI * 2);
  const ramps = new Path2D();
  for (const ramp of SEMANGGI_RAMPS) addLine(ramps, ramp.points);
  const bridge = new Path2D();
  addLine(bridge, SEMANGGI_BRIDGE.points);
  return { main, local, alley, ring, ramps, bridge };
}
function addLine(path: Path2D, points: [number, number][]) {
  points.forEach(([x, z], i) => (i ? path.lineTo(x, z) : path.moveTo(x, z)));
}
function bromo() {
  const road = new Path2D(),
    trail = new Path2D();
  for (const [id, points] of Object.entries(routes)) addLine(id === "walk" ? trail : road, points);
  return { road, trail };
}
function mandalika() {
  const path = new Path2D();
  for (const line of [circuit, access])
    line.forEach(({ x, z }, i) => (i ? path.lineTo(MX + x, MZ + z) : path.moveTo(MX + x, MZ + z)));
  return path;
}
let city: ReturnType<typeof jakarta> | undefined;
let mountain: ReturnType<typeof bromo> | undefined;
let track: Path2D | undefined;
const neighbourhoods = new WeakMap<GangData, { access: Path2D; road: Path2D }>();

function kampung(gang: GangData) {
  const existing = neighbourhoods.get(gang);
  if (existing) return existing;
  const [ox, , oz] = gang.layout.origin;
  const end = Math.ceil(gang.houses.length / 2) * gang.layout.house_spacing + 10;
  const access = new Path2D();
  const road = new Path2D();
  road.moveTo(ox, oz + LAND_START - GANG_BRIDGE_LENGTH);
  road.lineTo(ox, oz + end + GANG_BRIDGE_LENGTH);
  for (const house of gang.houses) {
    const p = housePose(house.number, gang.layout);
    access.moveTo(ox, oz + p.z);
    access.lineTo(ox + p.x, oz + p.z);
  }
  const paths = { access, road };
  neighbourhoods.set(gang, paths);
  return paths;
}

export function drawDrivingRoads(
  ctx: CanvasRenderingContext2D,
  x: number,
  z: number,
  scale: number,
  gang: GangData | null,
) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const stroke = (path: Path2D, width: number, color: string) => {
    ctx.lineWidth = width / scale;
    ctx.strokeStyle = color;
    ctx.stroke(path);
  };
  const highway = "#fffef5";
  const street = "#e1f3f3";
  const casing = "#153746a6";
  if (gang) {
    const { access, road } = kampung(gang);
    stroke(access, 2, "#e1f3f39c");
    stroke(road, 9, casing);
    stroke(road, 6, highway);
  } else if (inBromo(x, z)) {
    const { road, trail } = (mountain ??= bromo());
    stroke(trail, 2, "#ffdf9c");
    stroke(road, 9, casing);
    stroke(road, 6, highway);
  } else if (inMandalika(x, z)) {
    track ??= mandalika();
    stroke(track, 11, casing);
    stroke(track, 8, highway);
    ctx.fillStyle = "#dc513c";
    ctx.fillRect(MX + 90 - 1.5 / scale, MZ - 5 / scale, 3 / scale, 10 / scale);
  } else {
    const { main, local, alley, ring, ramps, bridge } = (city ??= jakarta());
    stroke(alley, 2.5, "#d1e6ecad");
    stroke(local, 6.5, casing);
    stroke(main, 10, casing);
    stroke(ramps, 6, casing);
    stroke(local, 4, street);
    stroke(main, 7, highway);
    stroke(ring, 5, highway);
    stroke(ramps, 3.5, street);
    stroke(bridge, 10, casing);
    stroke(bridge, 7, highway);
  }
}
