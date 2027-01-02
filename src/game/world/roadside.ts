import type { OutdoorPart } from "./OutdoorBatch";
import { create } from "zustand";
type Position = { x: number; y: number; z: number };
export type Fixture = Position & {
  kind: "tree" | "lamp";
  radius: number;
  id: string;
  rooted?: boolean;
};
export type Fall = { id: string; at: number; yaw: number };
export const useFalls = create(() => ({ byId: new Map<string, Fall>() }));
const fixtures = new Map<string, Fixture>();
const grid = new Map<number, Set<Fixture>>();
const cell = (x: number, z: number) => Math.floor(x / 12) * 10000 + Math.floor(z / 12);
export function fixture(
  kind: Fixture["kind"],
  x: number,
  y: number,
  z: number,
  radius = kind === "tree" ? 0.22 : 0.12,
): Fixture {
  return {
    kind,
    x,
    y,
    z,
    radius,
    id: kind[0] + ":" + Math.round(x * 100) + ":" + Math.round(z * 100),
  };
}
export function registerFixtures(items: Fixture[]) {
  for (const it of items) {
    fixtures.set(it.id, it);
    const key = cell(it.x, it.z);
    if (!grid.has(key)) grid.set(key, new Set());
    grid.get(key)!.add(it);
  }
  return () => {
    for (const it of items) {
      fixtures.delete(it.id);
      const key = cell(it.x, it.z),
        bucket = grid.get(key)!;
      bucket.delete(it);
      if (!bucket.size) grid.delete(key);
    }
  };
}

/** Trunks and posts that never fall over, near a walker. */
export function rootedNear(x: number, z: number, y: number) {
  const list: Fixture[] = [],
    base = cell(x, z);
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (const item of grid.get(base + i * 10000 + j) ?? [])
        if (item.rooted && Math.hypot(item.x - x, item.z - z) < 9 && Math.abs(item.y - y) < 4)
          list.push(item);
  return list;
}

// Sweep the oriented bumper rather than adding thousands of fixed physics bodies.
export function roadsideHit(
  p: Position,
  dx: number,
  dz: number,
  length: number,
  half: readonly number[],
) {
  if (length < 0.0001) return null;
  const fx = dx / length,
    fz = dz / length;
  let nearest: { item: Fixture; distance: number; normal: number } | null = null;
  const base = cell(p.x, p.z),
    fallen = useFalls.getState().byId;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const bucket = grid.get(base + i * 10000 + j);
      if (!bucket) continue;
      for (const item of bucket) {
        if (Math.abs(item.y - p.y) > 1.25 || fallen.has(item.id)) continue;
        const x = item.x - p.x,
          z = item.z - p.z;
        const ahead = x * fx + z * fz;
        const side = Math.max(0, Math.abs(x * fz - z * fx) - half[0]!);
        if (ahead < 0 || side >= item.radius) continue;
        const normal = Math.sqrt(1 - (side / item.radius) ** 2);
        const d = Math.max(0, ahead - half[2]! - normal * item.radius - 0.085);
        if (d <= length && (!nearest || d < nearest.distance))
          nearest = { item, distance: d, normal };
      }
    }
  return nearest;
}
export const breakSpeed = (item: Fixture) =>
  item.rooted ? Infinity : (item.kind === "lamp" ? 25 : 45) / 3.6;
export const validFall = (f: Fall) =>
  !!f &&
  typeof f.id === "string" &&
  /^[lt]:-?\d{1,7}:-?\d{1,7}$/.test(f.id) &&
  Number.isFinite(f.at) &&
  Number.isFinite(f.yaw) &&
  Math.abs(f.yaw) <= Math.PI;
export function topple(f: Fall, from: Position) {
  if (!validFall(f)) return;
  const it = fixtures.get(f.id),
    byId = useFalls.getState().byId;
  if (
    !it ||
    byId.has(f.id) ||
    Math.abs(it.y - from.y) > 2 ||
    Math.hypot(it.x - from.x, it.z - from.z) > 15
  )
    return;
  const next = new Map(byId);
  if (next.size >= 96) next.delete(next.keys().next().value!);
  next.set(f.id, f);
  useFalls.setState({ byId: next });
}
export function syncFalls(list: Fall[], now: number) {
  const old = useFalls.getState().byId;
  const byId = new Map(list.filter((f) => f.at <= now + 5000).map((f) => [f.id, f]));
  // Keep the driver's local fall while its broadcast is in transit to the traffic host.
  for (const f of old.values()) if (!byId.has(f.id) && now - f.at < 3500) byId.set(f.id, f);
  if (byId.size !== old.size || [...byId].some(([id, f]) => old.get(id)?.at !== f.at))
    useFalls.setState({ byId });
}
export function restoreFixtures(now: number, busy: (p: Position) => boolean) {
  const old = useFalls.getState().byId;
  if (!old.size) return [];
  const list = [...old.values()].filter((f) => {
    const it = fixtures.get(f.id);
    return now - f.at < 120000 || (!!it && busy(it));
  });
  if (list.length !== old.size) useFalls.setState({ byId: new Map(list.map((f) => [f.id, f])) });
  return list;
}

/** The last `heads` parts are the lit ones. */
export type Lamp = {
  base: Fixture;
  parts: OutdoorPart[];
  heads: number;
  /** Width of the light on the ground, its slope along world X and Z on a ramp, and a dimmer
   * tint for pale paving. */
  pool?: { size: number; slope: [number, number]; tint?: string };
};
export const streetLamp = (
  x: number,
  y: number,
  z: number,
  parts: OutdoorPart[],
  heads = 1,
): Lamp => ({
  heads,
  base: fixture("lamp", x, y, z),
  parts,
});
