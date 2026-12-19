import { BEACH, coastDistance, waterAt } from "../swimming/model.ts";
import { CITY_LAKE, playOutside } from "../world/expansion-plan.ts";
import { JAKARTA_GROUND_ROADS } from "../world/jakarta.ts";
import type { RidePose } from "./model";

/** Seconds under water before the screen darkens, and before the vehicle is back on the road. */
const SINK = 1.5;
const DARK = 0.35;
/** The sea goes on past the city's edge, but `waterAt` stops there. Other maps lie further out. */
const SEA_REACH = 150;
const SAFE_SHORE = 12;

export function tooDeep(x: number, z: number) {
  const outside = playOutside(x, z);
  return (outside > 0 && outside < SEA_REACH) || (waterAt(x, z)?.depth ?? 0) > 0.5;
}
export const overCityWater = (x: number, z: number) =>
  playOutside(x, z) < SEA_REACH && tooDeep(x, z);

export type Plunge = { surface: number; vy: number; wet: number; pitch: number };
export function startPlunge(p: RidePose): Plunge {
  return { surface: waterAt(p.x, p.z)?.surface ?? BEACH.surface, vy: 0, wet: 0, pitch: 0 };
}

/** Fall with the speed the vehicle left the edge with, then sink. Moves `p` in place. */
export function stepPlunge(s: Plunge, p: RidePose, dt: number) {
  let splash = false;
  if (p.y > s.surface) {
    s.vy -= 14 * dt;
    s.pitch = Math.max(-0.6, Math.min(0.6, s.pitch + Math.sign(p.speed) * 1.1 * dt));
  } else {
    splash = s.wet === 0;
    s.wet += dt;
    s.vy += (-1.2 - s.vy) * (1 - Math.exp(-6 * dt));
    p.speed *= Math.exp(-3.5 * dt);
  }
  p.x += Math.sin(p.yaw) * p.speed * dt;
  p.z += Math.cos(p.yaw) * p.speed * dt;
  // Peers and the server reject vehicle heights below -4.
  p.y = Math.max(-3.6, p.y + s.vy * dt);
  return { splash, dark: s.wet > SINK, done: s.wet > SINK + DARK };
}

/** Metres of dry land around a point. */
const shore = (x: number, z: number) =>
  Math.min(
    -coastDistance(x, z),
    Math.hypot(x - CITY_LAKE.x, z - CITY_LAKE.z) - Math.max(CITY_LAKE.rx, CITY_LAKE.rz),
  );

/** Remember the last few places on an ordinary road, well clear of any water. */
export function trackRoad(trail: RidePose[], p: RidePose) {
  const last = trail.at(-1);
  if (
    Math.abs(p.y) > 0.3 ||
    (last && Math.hypot(p.x - last.x, p.z - last.z) < 8) ||
    shore(p.x, p.z) < SAFE_SHORE ||
    !JAKARTA_GROUND_ROADS.some(
      ({ bounds: b }) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ,
    )
  )
    return;
  trail.push({ ...p, speed: 0 });
  if (trail.length > 8) trail.shift();
}

/** The latest free place on the way here, else the nearest free road. Never facing the water. */
export function leaveWater(
  trail: RidePose[],
  from: RidePose,
  clear: (p: RidePose) => boolean,
): RidePose {
  const roads = JAKARTA_GROUND_ROADS.flatMap(({ bounds: b }) => {
    const alongX = b.maxX - b.minX > b.maxZ - b.minZ;
    const [ix, iz] = alongX ? [15, 3] : [3, 15];
    if (b.maxX - b.minX < 2 * ix || b.maxZ - b.minZ < 2 * iz) return [];
    const x = Math.max(b.minX + ix, Math.min(b.maxX - ix, from.x));
    const z = Math.max(b.minZ + iz, Math.min(b.maxZ - iz, from.z));
    if (shore(x, z) < SAFE_SHORE) return [];
    return [{ x, y: 0, z, yaw: alongX ? Math.PI / 2 : 0, speed: 0, gang: null }];
  }).sort(
    (a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z),
  );
  const choices = [...trail].reverse().concat(roads);
  const spot = { ...(choices.find(clear) ?? choices[0]!) };
  if (
    shore(spot.x + 25 * Math.sin(spot.yaw), spot.z + 25 * Math.cos(spot.yaw)) <
    shore(spot.x, spot.z) - 12
  )
    spot.yaw = Math.atan2(-Math.sin(spot.yaw), -Math.cos(spot.yaw));
  return spot;
}
