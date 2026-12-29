import { brtCorridor, roadEdge } from "../world/transjakarta.ts";
import { HI } from "../world/bundaran-hi.ts";
import { TOWN_PARKING } from "../world/visitor-parking.ts";
import {
  PARKING,
  ROAD_SEGMENTS,
  contains,
  type Point,
  type RoadSegment,
} from "../world/outdoor-layout.ts";
import {
  JAKARTA_ROADS,
  VISITOR_PARKING,
  SEMANGGI,
  SEMANGGI_RAMPS,
  SEMANGGI_FLYOVERS,
  bridgeY,
  BRIDGE_HALF_LENGTH,
} from "../world/jakarta.ts";

export type RoadPoint = Point & { y: number; name: string };
type Location = Point & { y?: number; yaw?: number };
type Road = RoadSegment & { name?: string; lanes?: number; kind?: string };
const roads: Road[] = [...ROAD_SEGMENTS.filter((r) => !r.id.startsWith("bus-")), ...JAKARTA_ROADS];
const nodes: RoadPoint[] = [];
const links: number[][] = [];
const lanes: [number, number][] = [];
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
function add(p: RoadPoint) {
  links.push([]);
  return nodes.push(p) - 1;
}
function join(a: number, b: number, drive = false) {
  links[a]!.push(b);
  if (drive) lanes.push([a, b]);
}
const range = (r: Road, t: number) => Math.abs(t - r[r.axis]) <= r.length / 2 + 0.01;
const crossAxis = (r: Road) => (r.axis === "x" ? "z" : "x");
const cut = roads.map((r) => new Set([r[r.axis] - r.length / 2, r[r.axis] + r.length / 2]));
const junctions: [number, number, number, number][] = [];
const gatsu = roads.findIndex((r) => r.id === "gatsu"),
  sudirman = roads.findIndex((r) => r.id === "sudirman");
for (let i = 0; i < roads.length; i++) {
  const a = roads[i]!;
  for (let j = i + 1; j < roads.length; j++) {
    const b = roads[j]!;
    if (a.axis === b.axis && a[crossAxis(a)] !== b[crossAxis(b)]) continue;
    const ts =
      a.axis === b.axis
        ? [...cut[i]!, ...cut[j]!].filter((t) => range(a, t) && range(b, t))
        : [b[a.axis]];
    for (const t of ts) {
      const u = a.axis === b.axis ? t : a[b.axis];
      if (!range(a, t) || !range(b, u)) continue;
      if (
        (i === gatsu && Math.abs(t - SEMANGGI.x) < BRIDGE_HALF_LENGTH) ||
        (j === gatsu && Math.abs(u - SEMANGGI.x) < BRIDGE_HALF_LENGTH)
      )
        continue;
      cut[i]!.add(t);
      cut[j]!.add(u);
      junctions.push([i, j, t, u]);
    }
  }
}
const ramps = [...SEMANGGI_RAMPS.filter((r) => r.kind !== "ring"), ...SEMANGGI_FLYOVERS];
function rampEnd([x, z]: [number, number]) {
  const eastWest = Math.abs(z - SEMANGGI.z) < 10;
  return {
    i: eastWest ? gatsu : sudirman,
    t: eastWest ? x : z,
    dir: eastWest ? Math.sign(SEMANGGI.z - z) : Math.sign(x - SEMANGGI.x),
  };
}
for (const r of ramps)
  for (const p of [r.points[0]!, r.points.at(-1)!]) {
    const { i, t } = rampEnd(p);
    cut[i]!.add(t);
  }
for (let d = -BRIDGE_HALF_LENGTH; d <= BRIDGE_HALF_LENGTH; d += 4) cut[gatsu]!.add(SEMANGGI.x + d);
cut[sudirman]!.add(-730).add(-770);
// Stop each of the four radial roads at its mouth. In X/Z, increasing angle is clockwise.
const arms = ["bonjol", "sudirman", "kebon-kacang", "thamrin"].map((id, quadrant) => {
  const i = roads.findIndex((r) => r.id === id);
  const center = HI[roads[i]!.axis];
  const t = center + (quadrant < 2 ? HI.outer : -HI.outer);
  cut[i]!.delete(center);
  cut[i]!.add(t);
  return { i, t, quadrant };
});
const tracks = roads.map((r, i) => {
  const positions = new Map<number, number[]>();
  // Keep arrows in the kerb lane, or the middle lane on six-lane boulevards.
  const offset = r.kind === "gang" ? 0 : r.lanes === 6 ? r.width / 4 : r.width / 2 - 1.6;
  const section = brtCorridor(r.id);
  if (section) {
    for (const t of [section.start, section.start + 18, section.end - 18, section.end])
      if (range(r, t) && (!arms.some((a) => a.i === i) || Math.abs(t - HI[r.axis]) >= HI.outer))
        cut[i]!.add(t);
  }
  let prev: number[] | undefined;
  for (const t of [...cut[i]!].sort((a, b) => a - b)) {
    // Move into the kerb lane north of Semanggi before passing the Sudirman platform.
    const lane = i === sudirman && t < -730 ? r.width / 2 - 1.6 : offset;
    const pair = [-1, 1].map((dir) => {
      const side = r.axis === "x" ? -dir : dir;
      const widened = section && t > section.start && t < section.end && side === section.side;
      const travel = widened ? roadEdge(r, side, t) - 1.6 : lane;
      return add({
        x: r.axis === "x" ? t : r.x + dir * travel,
        z: r.axis === "z" ? t : r.z - dir * travel,
        y: i === gatsu ? bridgeY(t - SEMANGGI.x) : 0,
        name:
          r.name ??
          "Jl. " +
            r.id
              .replace("-stub", "")
              .replace(
                /(^|-)(\w)/g,
                (_, space: string, c: string) => (space ? " " : "") + c.toUpperCase(),
              ),
      });
    });
    positions.set(t, pair);
    if (prev) {
      join(prev[1]!, pair[1]!, true);
      join(pair[0]!, prev[0]!, true);
    }
    prev = pair;
  }
  return positions;
});
const circle = Array.from({ length: 32 }, (_, i) => {
  const angle = (i * Math.PI) / 16;
  return add({
    x: HI.x + 17.8 * Math.cos(angle),
    z: HI.z + 17.8 * Math.sin(angle),
    y: 0,
    name: "Bundaran HI",
  });
});
circle.forEach((n, i) => join(n, circle[(i + 1) % 32]!, true));
for (const { i, t, quadrant } of arms) {
  const pair = tracks[i]!.get(t)!;
  const incoming = quadrant < 2 ? 0 : 1;
  join(pair[incoming]!, circle[quadrant * 8 + 2]!, true);
  join(circle[(quadrant * 8 + 30) % 32]!, pair[1 - incoming]!, true);
}
for (const [i, j, t, u] of junctions) {
  if (!tracks[i]!.has(t) || !tracks[j]!.has(u)) continue;
  const a = tracks[i]!.get(t)!,
    b = tracks[j]!.get(u)!;
  for (const x of a)
    for (const z of b) {
      if (roads[i]!.axis === roads[j]!.axis && a.indexOf(x) !== b.indexOf(z)) continue;
      join(x, z);
      join(z, x);
    }
}
for (const [i, track] of tracks.entries()) {
  // Turn around at an intersection or at the end of a street, never mid-viaduct.
  for (const [t, pair] of track)
    if (
      !arms.some((arm) => arm.i === i && arm.t === t) &&
      (i !== gatsu || Math.abs(t - SEMANGGI.x) >= BRIDGE_HALF_LENGTH) &&
      (i !== sudirman || Math.abs(t - SEMANGGI.z) > 140) &&
      (links[pair[0]!]!.length !== 1 || links[pair[1]!]!.length !== 1)
    ) {
      join(pair[0]!, pair[1]!);
      join(pair[1]!, pair[0]!);
    }
}
for (const r of ramps) {
  const path = r.points.map(([x, z], k) =>
    add({ x, z, y: r.heights[k]!, name: "Simpang Semanggi" }),
  );
  const end = (p: [number, number]) => {
    const { i, t, dir } = rampEnd(p);
    return tracks[i]!.get(t)![dir === 1 ? 1 : 0]!;
  };
  join(end(r.points[0]!), path[0]!);
  for (let i = 1; i < path.length; i++) join(path[i - 1]!, path[i]!, true);
  join(path.at(-1)!, end(r.points.at(-1)!));
}

function project(p: Location) {
  let best = Infinity,
    edge = 0,
    progress = 0;
  for (let i = 0; i < lanes.length; i++) {
    const [a, b] = lanes[i]!,
      u = nodes[a]!,
      v = nodes[b]!;
    const dx = v.x - u.x,
      dz = v.z - u.z,
      l2 = dx * dx + dz * dz;
    if (l2 < 1e-8) continue;
    const t = Math.max(0, Math.min(1, ((p.x - u.x) * dx + (p.z - u.z) * dz) / l2));
    const dy = u.y + (v.y - u.y) * t - (p.y ?? 0);
    // Crossing another lane should not switch the route to that perpendicular street.
    const alignment =
      p.yaw === undefined ? 1 : (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / Math.sqrt(l2);
    const penalty = alignment < -0.65 ? 100 : 16 * (1 - alignment);
    const score = (p.x - u.x - t * dx) ** 2 + (p.z - u.z - t * dz) ** 2 + dy * dy * 9 + penalty;
    if (score < best) {
      best = score;
      edge = i;
      progress = t;
    }
  }
  const [a, b] = lanes[edge]!,
    u = nodes[a]!,
    v = nodes[b]!;
  return {
    edge,
    a,
    b,
    progress,
    point: {
      x: u.x + (v.x - u.x) * progress,
      z: u.z + (v.z - u.z) * progress,
      y: u.y + (v.y - u.y) * progress,
      name: u.name,
    },
  };
}
export const streetAt = (p: Location) => project(p).point.name;

// At a near-side turn both lane nodes lie past the crossing of the two lanes.
// Trim the approach and exit to meet diagonally instead of tracing a loop.
function trimTurns(path: RoadPoint[], start: RoadPoint, end: RoadPoint) {
  for (let i = 1; i + 2 < path.length; i++) {
    const a = i === 1 ? start : path[i - 1]!;
    const b = path[i]!,
      c = path[i + 1]!;
    const d = i + 3 === path.length ? end : path[i + 2]!;
    if (b.name === c.name || a.name !== b.name || c.name !== d.name) continue;
    const along = a.x === b.x ? "z" : "x";
    const across = along === "x" ? "z" : "x";
    if (a[across] !== b[across] || c[along] !== d[along]) continue;
    const incoming = Math.sign(b[along] - a[along]);
    const outgoing = Math.sign(d[across] - c[across]);
    if (!incoming || !outgoing) continue;
    if ((b[along] - c[along]) * incoming < 0 || (b[across] - c[across]) * outgoing < 0) continue;
    const before = (c[along] - path[i - 1]![along]) * incoming;
    const after = (path[i + 2]![across] - b[across]) * outgoing;
    // Keep a short straight leg for the HUD turn cue until the car reaches the corner.
    const trim = (room: number) => (room > 0 ? Math.min(2, room / 2) : room);
    path[i] = { ...b, [along]: c[along] - incoming * trim(before) };
    path[i + 1] = { ...c, [across]: b[across] + outgoing * trim(after) };
  }
  return path.filter((p, i) => !i || distance(p, path[i - 1]!) > 0.001);
}

// A* between projections on directed lanes. A projected overlap is not a junction.
export function roadRoute(from: Location, to: Location, arrivalRadius = 0): RoadPoint[] {
  // A curbside drop-off can be reached from either lane without circling the block.
  if (arrivalRadius && Math.hypot(from.x - to.x, from.z - to.z) <= arrivalRadius) return [];
  const start = project(from);
  let end = project(to);
  if (arrivalRadius) {
    const a = nodes[end.a]!,
      b = nodes[end.b]!;
    const dx = a.x - b.x,
      dz = a.z - b.z;
    if ((to.x - from.x) * dx + (to.z - from.z) * dz > 0) {
      const opposite = project({ ...to, yaw: Math.atan2(dx, dz) });
      if (opposite.point.name === end.point.name && distance(opposite.point, to) <= arrivalRadius)
        end = opposite;
    }
  }
  if (start.edge === end.edge && start.progress <= end.progress) return [start.point, end.point];
  const open = new Set([start.b]),
    cost = new Map([[start.b, 0]]),
    parent = new Map<number, number>();
  const goal = nodes[end.a]!;
  while (open.size) {
    let current = -1,
      best = Infinity;
    for (const id of open) {
      const estimate = cost.get(id)! + distance(nodes[id]!, goal);
      if (estimate < best) {
        best = estimate;
        current = id;
      }
    }
    if (current === end.a) {
      const result = [end.point];
      for (let id: number | undefined = current; id !== undefined; id = parent.get(id))
        result.push(nodes[id]!);
      result.push(start.point);
      return trimTurns(result.reverse(), nodes[start.a]!, nodes[end.b]!);
    }
    open.delete(current);
    for (const next of links[current]!) {
      const a = nodes[current]!,
        b = nodes[next]!;
      const d = cost.get(current)! + distance(a, b) + (a.name !== b.name ? 2 : 0);
      if (d >= (cost.get(next) ?? Infinity)) continue;
      parent.set(next, current);
      cost.set(next, d);
      open.add(next);
    }
  }
  return [];
}

const lots = [...VISITOR_PARKING, ...TOWN_PARKING];

export function parkingFor(id: string, destination: Point, from: Point = destination) {
  if (id === "garasi-parkir")
    return { bounds: PARKING.find((p) => p.id === "park-parking")!, entrance: destination };
  if (["usaha-warung", "usaha-kos", "usaha-warteg", "gang-city-shop", "prolog-serve"].includes(id))
    return lots.reduce((a, b) =>
      distance(a.entrance, destination) <= distance(b.entrance, destination) ? a : b,
    );
  // A venue can have several entrances. Stay with the lot the driver is approaching.
  let nearest: (typeof lots)[number] | undefined;
  for (const lot of lots) {
    if (!lot.places.includes(id)) continue;
    if (!nearest || distance(from, lot.entrance) < distance(from, nearest.entrance)) nearest = lot;
  }
  return nearest;
}

export function parkingRoute(from: Location, destination: Point, id: string) {
  const lot = parkingFor(id, destination, from);
  if (lot && contains(lot.bounds, from, -0.5)) return [];
  // Keep the drive-through gate and workshop service triggers reachable.
  if (!lot || ["gang-gate", "prolog-gate", "bengkel-jaya", "bengkel-jaya-selatan"].includes(id))
    return roadRoute(from, destination);
  // Stay arrived while turning across the sidewalk into any bay of the same lot.
  if ("access" in lot && contains(lot.access, from, -2)) return [];
  return roadRoute(from, lot.entrance, 2);
}

export function routeSample(points: RoadPoint[], along: number) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!,
      len = distance(a, b);
    if (len > 0 && along <= len) {
      const t = along / len;
      return {
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        y: a.y + (b.y - a.y) * t,
        yaw: Math.atan2(b.x - a.x, b.z - a.z),
        slope: Math.atan2(b.y - a.y, len),
      };
    }
    along -= len;
  }
  return null;
}
export function nextTurn(points: RoadPoint[]) {
  let meters = 0,
    turn: "left" | "right" | "straight" | "back" = "straight";
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!;
    meters += distance(a, b);
    const c = points[i + 1];
    if (!c || i === 1) continue;
    if (a.name === b.name && distance(a, b) > 11) continue;
    const angle =
      Math.atan2(c.z - b.z, c.x - b.x) -
      Math.atan2(a.z - points[Math.max(0, i - 2)]!.z, a.x - points[Math.max(0, i - 2)]!.x);
    if (Math.cos(angle) < (a.name === b.name ? -0.85 : 0.8)) {
      turn = Math.cos(angle) < -0.8 ? "back" : Math.sin(angle) > 0 ? "right" : "left";
      return { turn, meters: meters - distance(a, b), street: b.name };
    }
  }
  return { turn, meters, street: points.at(-1)?.name ?? "" };
}
