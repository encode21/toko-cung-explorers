import { closestRoad, onTour, pointAt, tourRegion } from "../touring/model.ts";
import { landAt, onPier } from "../touring/land.ts";
import { HI, hiDistance } from "../world/bundaran-hi.ts";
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
  if (onTour(x, z) || onPier(x, z)) return false;
  if (tourRegion(x, z)) return (waterAt(x, z)?.depth ?? 0) > 0.5;
  // The touring land overlaps the coast just outside the city.
  if ((landAt(x, z) ?? -Infinity) > -0.6) return false;
  if (hiDistance(x, z) < HI.pool) return true;
  const outside = playOutside(x, z);
  return (outside > 0 && outside < SEA_REACH) || (waterAt(x, z)?.depth ?? 0) > 0.5;
}
export const overCityWater = (x: number, z: number) =>
  (playOutside(x, z) < SEA_REACH || tourRegion(x, z)) && tooDeep(x, z);

// Ride up the grass and stone lip. Clamp a long frame at entry so even a fast
// car touches the water before reaching the plinth.
export function crossPoolRim(p: RidePose) {
  if (Math.abs(p.x - HI.x) > HI.island + 1 || Math.abs(p.z - HI.z) > HI.island + 1) return;
  const r = hiDistance(p.x, p.z);
  if (r >= HI.island + 1) return;
  p.y = HI.surface * Math.min(1, (HI.island + 1 - r) / (HI.island + 1 - HI.pool));
  if (r < HI.pool - 0.4 && r > 0) {
    p.x = HI.x + ((p.x - HI.x) * (HI.pool - 0.4)) / r;
    p.z = HI.z + ((p.z - HI.z) * (HI.pool - 0.4)) / r;
  }
}

export type Plunge = { pool?: boolean; surface: number; vy: number; wet: number; pitch: number };
export function startPlunge(p: RidePose): Plunge {
  if (hiDistance(p.x, p.z) < HI.pool)
    return { pool: true, surface: HI.surface, vy: 0, wet: 0, pitch: 0 };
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
  if (s.pool) {
    p.speed = Math.max(-9, Math.min(9, p.speed));
    s.pitch += (0.16 * Math.sign(p.speed) - s.pitch) * (1 - Math.exp(-4 * dt));
  }
  const x = p.x + Math.sin(p.yaw) * p.speed * dt;
  const z = p.z + Math.cos(p.yaw) * p.speed * dt;
  const r = s.pool ? hiDistance(x, z) : 0;
  if (s.pool && (r < 5.65 || r >= HI.pool)) p.speed = 0;
  else {
    p.x = x;
    p.z = z;
  }
  // Peers and the server reject vehicle heights below -4.
  p.y = Math.max(s.pool ? -0.46 : -3.6, p.y + s.vy * dt);
  return { splash, dark: s.wet > SINK, done: s.wet > SINK + DARK };
}

/** Metres of dry land around a point. */
const shore = (x: number, z: number) =>
  Math.min(
    hiDistance(x, z) - HI.pool,
    -coastDistance(x, z),
    Math.hypot(x - CITY_LAKE.x, z - CITY_LAKE.z) - Math.max(CITY_LAKE.rx, CITY_LAKE.rz),
  );

/** Remember the last few places on an ordinary road, well clear of any water. */
export function trackRoad(trail: RidePose[], p: RidePose) {
  const last = trail.at(-1);
  if (p.z > 892) {
    if (!onTour(p.x, p.z) || (last && Math.hypot(p.x - last.x, p.z - last.z) < 8)) return;
  } else if (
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
  if (from.z > 892) {
    const s = closestRoad(from.x, from.z);
    const [x, y, z] = pointAt(s, 2.6);
    const near = { x, y, z, yaw: Math.atan2(s.dx, s.dz), speed: 0, gang: null };
    const choices = [...trail.filter((p) => p.z > 892).reverse(), near];
    return { ...(choices.find(clear) ?? near) };
  }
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
