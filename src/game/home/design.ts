import type { KasSnapshot } from "../warung/publish-kas";
import catalog from "./decor.json" with { type: "json" };
import { HOME_ORIGIN, homeRoom } from "./model.ts";
import { loftPlan } from "./loft-rooms.ts";

/** Indexed by the quarter turn that points a model's +Z face into the room. */
export const HOME_WALLS = ["back", "left", "front", "right"] as const;
export type HomeWall = (typeof HOME_WALLS)[number];
export type Placement = {
  id: string;
  itemId: string;
  x: number;
  z: number;
  rotation: number;
  floor: 0 | 1;
  /** Local shop preview or unpaid placement. Never part of the wire layout. */
  pending?: true;
  wall?: HomeWall;
  /** Height of the object's bottom above its storey, only for mounted objects. */
  height?: number;
};
export type Layout = { wall: string; flooring: string; placements: Placement[] };
export type HomeSnapshot = Layout & {
  level: number;
  revision: number;
  owned: Record<string, number>;
  prices: Record<string, number>;
  kas: KasSnapshot;
};
export const HOME_ITEMS = catalog.items;
export type HomeItem = (typeof HOME_ITEMS)[number];
// Placement search checks the catalog for every occupied footprint.
const byId = new Map(HOME_ITEMS.map((item) => [item.id, item]));
export const homeItem = (id: string) => byId.get(id);
export const isWallItem = (id: string) => homeItem(id)?.mount === "wall";
export const STARTER_LAYOUT: Layout = {
  wall: "plaster",
  flooring: "oak",
  placements: catalog.initial as Placement[],
};
export const BUILTINS = STARTER_LAYOUT.placements.filter((p) => homeItem(p.itemId)?.builtin);
// Existing homes keep all 50 optional furniture slots.
export const MAX_PLACEMENTS = 50 + BUILTINS.length;
export const snap = (n: number) => Math.round(n * 10) / 10;
export function inStorage(design: Layout & Pick<HomeSnapshot, "owned">, itemId: string) {
  return (
    (design.owned[itemId] ?? 0) -
    design.placements.filter((p) => !p.pending && p.itemId === itemId).length
  );
}

/** Only pieces placed from the shop cost money. Owned spares stay in storage. */
export function homeCart(s: Layout & Pick<HomeSnapshot, "owned" | "prices">) {
  const counts = new Map<string, number>();
  for (const p of s.placements) {
    if (p.pending) counts.set(p.itemId, (counts.get(p.itemId) ?? 0) + 1);
  }
  for (const id of [s.wall, s.flooring]) {
    if (!s.owned[id]) counts.set(id, 1);
  }
  const lines = Array.from(counts, ([itemId, quantity]) => ({
    itemId,
    quantity,
    expectedPrice: s.prices[itemId] ?? 0,
  }));
  return {
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    total: lines.reduce((sum, line) => sum + line.quantity * line.expectedPrice, 0),
  };
}

export function footprint(p: Placement): [number, number, number] {
  const [w, d, h] = homeItem(p.itemId)!.size!;
  return p.rotation % 2 === 0 ? [w!, d!, h!] : [d!, w!, h!];
}

export function floorArea(level: number, floor: 0 | 1) {
  const { w, d, h, loft } = homeRoom(level);
  const front = floor && loft ? loft.frontZ : d / 2;
  const back = -d / 2;
  const y = floor && loft ? loft.y : 0;
  return { w, front, back, center: (front + back) / 2, y, h: loft && !floor ? loft.y : h - y };
}

const EPS = 1e-5;
const EDGE = 0.05;
export function wallHeights(itemId: string, level: number, floor: 0 | 1) {
  const { h } = floorArea(level, floor);
  // Leave space for the baseboard and for the deck or ceiling trim above.
  return { min: 0.2, max: h - 0.35 - (homeItem(itemId)?.size?.[2] ?? 0) };
}

/** Snap the two free coordinates only. Rounding the wall normal would detach thin items. */
export function onWall(
  itemId: string,
  floor: 0 | 1,
  level: number,
  wall: HomeWall,
  along: number,
  height: number,
  id = "preview",
): Placement {
  const { w, d } = homeRoom(level);
  const inset = (homeItem(itemId)?.size?.[1] ?? 0) / 2 + 0.01;
  return {
    id,
    itemId,
    floor,
    wall,
    rotation: HOME_WALLS.indexOf(wall),
    height: snap(height),
    x: wall === "left" ? -w / 2 + inset : wall === "right" ? w / 2 - inset : snap(along),
    z: wall === "back" ? -d / 2 + inset : wall === "front" ? d / 2 - inset : snap(along),
  };
}

type Rect = [number, number, number, number];
/** Interaction and exit areas in room coordinates, rotated with the object's front (+Z). */
export function homeAccess(p: Placement): Rect[] {
  const access = homeItem(p.itemId)?.access as Rect[] | undefined;
  if (!access) return [];
  const cos = [1, 0, -1, 0][p.rotation]!;
  const sin = [0, 1, 0, -1][p.rotation]!;
  return access.map(([x, z, w, d]) => [
    p.x + x * cos + z * sin,
    p.z - x * sin + z * cos,
    sin ? d : w,
    sin ? w : d,
  ]);
}

function overlaps([x, z, w, d]: Rect, [cx, cz, width, depth]: Rect) {
  return Math.abs(x - cx) < (w + width) / 2 - EPS && Math.abs(z - cz) < (d + depth) / 2 - EPS;
}

function wallIssue(p: Placement, level: number, [width, depth, h]: [number, number, number]) {
  const { wall, height, floor, itemId, x, z } = p;
  if (!wall || !HOME_WALLS.includes(wall) || height === undefined || !Number.isFinite(height))
    return "Barang ini harus dipasang di dinding.";
  if (floor && wall === "front") return "Pilih dinding di sisi mezanin.";
  const side = wall === "left" || wall === "right";
  const anchor = onWall(itemId, floor, level, wall, side ? z : x, height);
  if (anchor.rotation !== p.rotation || Math.abs(side ? x - anchor.x : z - anchor.z) > EPS)
    return "Tempelkan bagian belakang barang ke dinding.";
  const { w, back, front } = floorArea(level, floor);
  const { min, max } = wallHeights(itemId, level, floor);
  if (height < min - EPS || height > max + EPS) return "Sesuaikan tinggi barang di dinding.";
  if (
    side
      ? z - depth / 2 < back + EDGE - EPS || z + depth / 2 > front - EDGE + EPS
      : Math.abs(x) + width / 2 > w / 2 - EDGE + EPS
  )
    return "Geser menjauh dari tepi dinding.";

  // BackWall has a window and timber slats on both levels. The fixed prints are downstairs.
  if (wall === "back" && x + width / 2 > -5.5 + EPS && x - width / 2 < 1.7 - EPS)
    return "Hindari jendela dan panel kayu.";
  if (wall === "left" && !floor) {
    const face: Rect = [z, height + h / 2, depth, h];
    if (overlaps(face, [0.575, 2.45, 1.95, 1.2]) || overlaps(face, [-2.6, 2.375, 0.7, 0.95]))
      return "Geser menjauh dari lukisan bawaan.";
  }
  return "";
}

export function reservedSpace(level: number, floor: 0 | 1): Rect[] {
  const { d, loft } = homeRoom(level);
  if (floor) return loftPlan(level).reserved;
  const protectedAreas = [
    ...(catalog.reserved as Rect[]),
    [-3.6, -d / 2 + 0.75, 1, 1.5] as Rect,
    [3.6, d / 2 - 1, 2.4, 2] as Rect,
  ];
  if (loft) protectedAreas.push([8.8, 2.15, 2.4, 9.3]);
  return protectedAreas;
}

function fitsAccess(area: Rect, level: number, floor: 0 | 1, reserved: Rect[]) {
  const [x, z, w, d] = area;
  const bounds = floorArea(level, floor);
  return (
    Math.abs(x) + w / 2 <= bounds.w / 2 - EDGE + EPS &&
    z - d / 2 >= bounds.back + EDGE - EPS &&
    z + d / 2 <= bounds.front - EDGE + EPS &&
    !reserved.some((obstacle) => overlaps(area, obstacle))
  );
}

// Legacy armchairs and loveseats can face an obstruction. Preserve their saved positions
// and only offer sitting where the avatar has room to get up again.
export function freeSeatExit(
  point: readonly number[],
  floor: 0 | 1,
  level: number,
  placements: readonly Placement[],
) {
  const area: Rect = [point[0]! - HOME_ORIGIN[0], point[2]! - HOME_ORIGIN[2], 0.84, 0.84];
  if (!fitsAccess(area, level, floor, reservedSpace(level, floor))) return false;
  return !placements.some((p) => {
    if (p.floor !== floor || (p.height ?? 0) >= 1.66 || !homeItem(p.itemId)?.size) return false;
    const [w, d] = footprint(p);
    return overlaps(area, [p.x, p.z, w, d]);
  });
}

export function blockedByPlayer(p: Placement, player: readonly number[], level: number) {
  const [w, d, h] = footprint(p);
  const y = floorArea(level, p.floor).y + (p.height ?? 0);
  return (
    player[1]! + 0.83 > y &&
    player[1]! < y + h + 0.78 &&
    overlaps(
      [p.x, p.z, w, d],
      [player[0]! - HOME_ORIGIN[0], player[2]! - HOME_ORIGIN[2], 0.84, 0.84],
    )
  );
}

/** Same clearance and footprint rules as WorldHomeLayout. Only the current avatar is client-local. */
export function placementIssue(
  p: Placement,
  level: number,
  placements: Placement[],
  player?: readonly number[],
): string {
  const item = homeItem(p.itemId);
  if (!item?.size || (item.mount !== "wall" && item.mount !== "floor"))
    return "Barang ini tidak bisa ditempatkan.";
  if (
    (p.floor !== 0 && p.floor !== 1) ||
    (p.floor && !homeRoom(level).loft) ||
    !Number.isFinite(p.x) ||
    !Number.isFinite(p.z) ||
    !Number.isInteger(p.rotation) ||
    p.rotation < 0 ||
    p.rotation > 3
  )
    return "Posisi barang tidak valid.";
  const { w, back, front } = floorArea(level, p.floor);
  const size = footprint(p);
  const [width, depth, h] = size;
  const bounds: Rect = [p.x, p.z, width, depth];
  if (item.mount === "wall") {
    const issue = wallIssue(p, level, size);
    if (issue) return issue;
  } else {
    if ("wall" in p || "height" in p) return "Barang ini hanya bisa diletakkan di lantai.";
    if (
      Math.abs(p.x) + width / 2 > w / 2 - EDGE + EPS ||
      p.z - depth / 2 < back + EDGE - EPS ||
      p.z + depth / 2 > front - EDGE + EPS
    )
      return "Geser ke dalam ruangan.";
  }
  const reserved = reservedSpace(level, p.floor);
  if (reserved.some((area) => overlaps(bounds, area))) return "Sisakan ruang untuk akses jalan.";
  const access = homeAccess(p);
  const blocked = "Sisakan ruang untuk menggunakan perabot.";
  if (access.some((area) => !fitsAccess(area, level, p.floor, reserved))) return blocked;
  const bottom = p.height ?? 0;
  for (const other of placements) {
    if (p.id === other.id) continue;
    if (item.builtin && p.itemId === other.itemId) return "Perabot bawaan sudah terpasang.";
    if (p.floor !== other.floor) continue;
    const [ow, od, oh] = footprint(other);
    const otherBottom = other.height ?? 0;
    const otherBounds: Rect = [other.x, other.z, ow, od];
    if (
      bottom + h > otherBottom + EPS &&
      otherBottom + oh > bottom + EPS &&
      overlaps(bounds, otherBounds)
    )
      return "Posisi bertumpuk dengan barang lain.";
    // Two standing areas can share open floor. A low shelf or solid item cannot occupy it.
    if (
      (otherBottom < 1.66 - EPS && access.some((area) => overlaps(area, otherBounds))) ||
      (bottom < 1.66 - EPS && homeAccess(other).some((area) => overlaps(area, bounds)))
    )
      return blocked;
  }
  if (player && blockedByPlayer(p, player, level)) return "Geser menjauh dari karaktermu.";
  return "";
}

/** Prefer a wall at the item's natural height, or search outwards on the floor. */
export function suggestPlacement(
  itemId: string,
  floor: 0 | 1,
  level: number,
  placements: Placement[],
  player: readonly number[],
  rotation = 0,
): Placement | null {
  const item = homeItem(itemId);
  if (!item?.size || placements.length >= MAX_PLACEMENTS || (floor && !homeRoom(level).loft))
    return null;
  if (item.builtin && placements.some((p) => p.itemId === itemId)) return null;
  const { center, w, front, back } = floorArea(level, floor);
  if (item.mount === "wall") {
    for (const height of [item.mountHeight ?? 1.2, 2.2, 0.3, 3.1]) {
      for (let turn = 0; turn < HOME_WALLS.length; turn++) {
        const wall = HOME_WALLS[(rotation + turn) % HOME_WALLS.length]!;
        if (floor && wall === "front") continue;
        const side = wall === "left" || wall === "right";
        const mid = side ? center : 0;
        const span = side ? front - back : w;
        for (let i = 0; i <= span * 2; i++) {
          const along = mid + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5;
          const p = onWall(itemId, floor, level, wall, along, height);
          if (!placementIssue(p, level, placements, player)) return p;
        }
      }
    }
    return null;
  }
  if (item.mount !== "floor") return null;
  for (let r = 0; r <= w; r++) {
    for (let i = -r; i <= r; i++) {
      for (const [x, z] of [
        [r, i],
        [i, -r],
        [-r, -i],
        [-i, r],
      ] as [number, number][]) {
        const p = { id: "preview", itemId, floor, x: x / 2, z: snap(center + z / 2), rotation };
        if (!placementIssue(p, level, placements, player)) return p;
      }
    }
  }
  return null;
}
