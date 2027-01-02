import {
  atStop,
  biome,
  nearJunction,
  pointAt,
  segments,
  type Point,
  type Route,
} from "../model.ts";
import { bend } from "../curve.ts";
import { lots } from "../estate.ts";
import { carAt, travelAt } from "../traffic.ts";

/** Incidents follow server time, so everyone in the channel meets the same one. */
export const WINDOW = 480;
export type EventKind = "sapi" | "longsor" | "mogok";
export type Site = {
  id: number;
  route: Route;
  i: number;
  p: Point;
  yaw: number;
  /** Climb per metre, so that props far up and down the road still touch it. */
  grade: number;
  /** Lane that a landslide or a stranded bike blocks: 1 is the lane away from Jakarta. */
  side: 1 | -1;
  /** Steep country where the hillside can come down. */
  slide: boolean;
  /** Position along the traffic line. */
  travel: number;
};
export const sites: Site[] = [];
let route: Route | undefined,
  run = 0;
for (const s of segments) {
  if (s.route !== route) {
    route = s.route;
    run = 1150;
  }
  run += s.len;
  if (run < 1900 || s.route === "town" || s.route === "pakis") continue;
  const [x, y, z] = pointAt(s, 0);
  const a = bend(s.route, s.i, 0),
    before = segments.find((q) => q.route === s.route && q.i === s.i - 5),
    after = segments.find((q) => q.route === s.route && q.i === s.i + 5);
  if (!before || !after) continue;
  // Queues need a straight approach that a rider can see in time.
  const straight = [before, after].every(
    (q) => (q.dx * a.nz - q.dz * a.nx) ** 2 > 0.94 * q.len ** 2,
  );
  if (
    !straight ||
    nearJunction(x, z, 170) ||
    // A slide or a queue must not bury somebody's porch.
    lots.some((l) => Math.hypot(l.p[0] - x, l.p[2] - z) < 38) ||
    [before, s, after].some((q) => atStop(q.a[0], q.a[2]))
  )
    continue;
  run = 0;
  const slide = !["village", "lake"].includes(biome(s)!);
  sites.push({
    id: sites.length,
    route: s.route,
    i: s.i,
    p: [x, y, z],
    yaw: Math.atan2(s.dx, s.dz),
    grade:
      (after.a[1] - before.a[1]) / Math.hypot(after.a[0] - before.a[0], after.a[2] - before.a[2]),
    // The hill rises on the left of the survey line, except above the sea.
    side: slide ? (biome(s) === "coast" ? 1 : -1) : sites.length % 2 ? 1 : -1,
    slide,
    travel: travelAt(s.route, s.i),
  });
}

/** Mirrors WorldRoadside::event on the server. */
export function eventKind(site: number, window: number, slide: boolean): EventKind | null {
  const h = (site * 37 + window * 53) % 97;
  if (h % 2) return null;
  const kind = (["sapi", "longsor", "mogok"] as const)[h % 3]!;
  return kind === "longsor" && !slide ? "mogok" : kind;
}
export type RoadEvent = { site: Site; kind: EventKind; window: number };
export function eventAt(site: Site, seconds: number): RoadEvent | null {
  const window = Math.floor(seconds / WINDOW);
  const kind = eventKind(site.id, window, site.slide);
  return kind && { site, kind, window };
}

/** Half the length of the blocked stretch, and where the first car stops before it. */
export const reach = { sapi: 6, longsor: 15, mogok: 5 };
/** Metres a car takes to steer from one lane into the other. */
const CHANGE = 17;
/** Oncoming cars need that distance past the obstacle to return to their own lane, and some air. */
export const stopLine = (kind: EventKind) => reach[kind] + (kind === "sapi" ? 4 : 22);
const COWS = 48;
const TURN = { longsor: 52, mogok: 36 };

/** Whether traffic in this direction may enter the blocked stretch now. */
export function mayPass({ kind, site }: RoadEvent, direction: number, seconds: number) {
  // Closed again a moment early: the first cow is on the lane within three seconds.
  if (kind === "sapi") return seconds % COWS > 30 && seconds % COWS < COWS - 1.5;
  const turn = (seconds % TURN[kind]) / TURN[kind];
  return direction === site.side ? turn < 0.34 : turn >= 0.5 && turn < 0.84;
}
type Mover = { x: number; z: number } & ({ yaw: number } | { dx: number; dz: number });
/** Somebody coming the other way is still in the single lane, whatever the flagman shows. */
export function oncoming({ kind, site }: RoadEvent, direction: number, others: Iterable<Mover>) {
  if (kind === "sapi") return false;
  const dx = Math.sin(site.yaw) * direction,
    dz = Math.cos(site.yaw) * direction;
  for (const v of others) {
    const [hx, hz] = "dx" in v ? [v.dx, v.dz] : [Math.sin(v.yaw), Math.cos(v.yaw)];
    if (hx * dx + hz * dz > -0.3) continue;
    const u = v.x - site.p[0],
      w = v.z - site.p[2];
    if (Math.abs(u * dx + w * dz) < stopLine(kind) - 2.5 && Math.abs(u * dz - w * dx) < 5)
      return true;
  }
  return false;
}
/** Metres a car may still drive before it has to wait for its turn, `left` being its distance to
 *  the site. Undefined once it may go, or has gone too far in to stop. */
export function holdBefore(
  event: RoadEvent,
  direction: number,
  left: number,
  speed: number,
  seconds: number,
  others: Iterable<Mover>,
) {
  const line = stopLine(event.kind);
  // A car already rolling over the line clears the lane instead of blocking it.
  if (left <= line - (speed < 1 ? 2 : 0)) return;
  if (mayPass(event, direction, seconds) && !oncoming(event, direction, others)) return;
  return left - line;
}
/** A spot on the real curve of the road, metres before (-) or past (+) the site. */
export const besideRoad = ({ travel, route }: Site, along: number, lateral: number) =>
  carAt({ direction: 1, seaside: route === "coast" }, travel + along, lateral)!;
const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};
/** Cars in the blocked lane use the other one past the obstacle. `along` is metres from the site. */
export function laneAt({ kind, site }: RoadEvent, direction: number, along: number) {
  if (kind === "sapi" || direction !== site.side) return 2.55;
  return 2.55 - 5.1 * smooth(1 - (Math.abs(along) - reach[kind]) / CHANGE);
}

export const HERD = 6;
/** Metres per second, slow enough for the stride of the Walk clip. */
const AMBLE = 0.95;
/** The herd crosses in file, turns round on the other verge, grazes, then walks back. */
export function cowAt(n: number, seconds: number) {
  const turn = Math.floor(seconds / COWS),
    t = seconds - turn * COWS - n * 2.6;
  // Neighbours wait one step further back, so that nobody stands inside another.
  const verge = 7.9 + (n % 2) * 1.2;
  const walked = Math.min(2 * verge, Math.max(0, t * AMBLE));
  const way = turn % 2 ? -1 : 1;
  const arrived = t - (2 * verge) / AMBLE;
  return {
    lateral: way * (walked - verge),
    along: (n - 2.5) * 1.8,
    /** Away from the line of the road, in radians. */
    heading: way * (Math.PI / 2) + Math.PI * smooth((arrived - 0.5) / 3.5),
    walked,
    moving: walked > 0 && arrived < 0,
  };
}
/** Road edges without a rail or shrubs, where the herd steps on and off: route and segment. */
export const herdGaps = new Set(sites.flatMap((s) => [s.route + s.i, s.route + (s.i - 1)]));
