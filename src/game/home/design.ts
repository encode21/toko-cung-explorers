import type { FishCatch } from "../fishing/model";
import type { GarageVehicle } from "../garasi/collection";
import type { Finishes } from "./finishes.ts";
import type { KasSnapshot } from "../warung/publish-kas";
import catalog from "./decor.json" with { type: "json" };
import { HOME_ORIGIN, HOME_SPOTS, homeRoom, homeWorld, insideHomeBounds } from "./model.ts";
import { insideLoftWall, loftPlan, type LoftWall } from "./loft-rooms.ts";

/** Indexed by the quarter turn that points a model's +Z face into the room. */
export const HOME_WALLS = ["back", "left", "front", "right"] as const;
type OuterWall = (typeof HOME_WALLS)[number];
export type HomeWall = OuterWall | LoftWall | "stairs";

function innerFace(level: number, wall: HomeWall) {
  if (wall === "stairs") {
    const loft = homeRoom(level).loft;
    if (!loft) return;
    return {
      rotation: 3,
      plane: loft.stairsX - loft.stairsWidth / 2,
      min: loft.frontZ,
      max: loft.bottomZ,
      lampX: undefined,
    };
  }
  return loftPlan(level).faces.find((face) => face.wall === wall);
}
export type Placement = {
  id: string;
  itemId: string;
  x: number;
  z: number;
  rotation: number;
  floor: 0 | 1;
  /** Local shop preview or unpaid placement. Never part of the wire layout. */
  pending?: true;
  /** Only an ownership ID goes on the wire. Appearance comes from the host's garage. */
  vehicleId?: string;
  /** Cast IDs only. The server resolves the host's unsold catches. */
  catchIds?: string[];
  wall?: HomeWall;
  /** Placement ID of the supporting table, never a catalogue ID. */
  tableId?: string;
  /** Height of the object's bottom above its storey, only for mounted objects. */
  height?: number;
};
export type Layout = Finishes & { placements: Placement[] };
export type StandVehicle = Pick<GarageVehicle, "model" | "stockColor" | "color" | "tuning">;
export type HomeSnapshot = Layout & {
  displayVehicles?: Record<string, StandVehicle>;
  displayFish?: Record<string, Omit<FishCatch, "proof">>;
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
export const isKitchenItem = (item?: HomeItem) =>
  item?.section === "kitchen" || item?.section === "appliances";
export const isWallItem = (id: string) => homeItem(id)?.mount === "wall";
export const STARTER_LAYOUT: Layout = {
  wall: "plaster",
  flooring: "oak",
  placements: catalog.initial as Placement[],
};
export const BUILTINS = STARTER_LAYOUT.placements.filter((p) => homeItem(p.itemId)?.builtin);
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
  for (const { wall, flooring } of [s, ...Object.values(s.roomFinishes ?? {})])
    for (const id of [wall, flooring]) {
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
function rotated(x: number, z: number, turn: number): [number, number] {
  switch ((turn + 4) % 4) {
    case 1:
      return [z, -x];
    case 2:
      return [-x, -z];
    case 3:
      return [-z, x];
    default:
      return [x, z];
  }
}

/** Match both orientations when shopping for a supporting table. */
export function tableFitsItem(table: HomeItem, item: HomeItem) {
  if (!table.tabletop || item.mount !== "table" || !item.size) return false;
  const [w, d] = table.tabletop;
  const [a, b] = item.size;
  return (a! <= w! + EPS && b! <= d! + EPS) || (a! <= d! + EPS && b! <= w! + EPS);
}

/** Usable rectangle, excluding integrated seats, lights and speakers. */
export function tableSurface(table: Placement) {
  const top = homeItem(table.itemId)?.tabletop;
  if (!top) return null;
  const [width, depth, height, dx = 0, dz = 0] = top;
  const [x, z] = rotated(dx, dz, table.rotation);
  const side = table.rotation % 2;
  return {
    x: table.x + x,
    z: table.z + z,
    height: height!,
    w: (side ? depth : width)!,
    d: (side ? width : depth)!,
  };
}

function onSupport(p: Placement, table: Placement) {
  const surface = tableSurface(table);
  if (
    !surface ||
    table.floor !== p.floor ||
    !Number.isFinite(p.height) ||
    Math.abs(p.height! - surface.height) > EPS
  )
    return false;
  const [w, d] = footprint(p);
  return (
    Math.abs(p.x - surface.x) + w / 2 <= surface.w / 2 + EPS &&
    Math.abs(p.z - surface.z) + d / 2 <= surface.d / 2 + EPS
  );
}

/** Use the original pose every frame so repeated rotations don't drift. */
export function moveTableContents(next: Placement, placements: Placement[]) {
  if (!homeItem(next.itemId)?.tabletop) return placements;
  const from = placements.find((p) => p.id === next.id);
  if (!from || from === next) return placements;
  const turn = next.rotation - from.rotation;
  return placements.map((p) => {
    if (p.tableId !== next.id) return p;
    const [dx, dz] = rotated(p.x - from.x, p.z - from.z, turn);
    return {
      ...p,
      x: next.x + dx,
      z: next.z + dz,
      floor: next.floor,
      rotation: (p.rotation + turn + 4) % 4,
    };
  });
}

export function placeOnTable(p: Placement, table: Placement, x: number, z: number): Placement {
  const surface = tableSurface(table)!;
  const [w, d] = footprint(p);
  const align = (value: number, center: number, space: number) => {
    const edge = Math.max(0, space / 2);
    const delta = Math.round((value - center) * 20) / 20;
    return center + Math.max(-edge, Math.min(edge, delta));
  };
  return {
    ...p,
    tableId: table.id,
    height: surface.height,
    x: align(x, surface.x, surface.w - w),
    z: align(z, surface.z, surface.d - d),
  };
}

// Only the restaurant prep tables have a slot limit in addition to the usable area.
function tableFull(table: Placement, placements: Placement[], movingId?: string) {
  const slots = homeItem(table.itemId)?.tableSlots;
  return (
    slots !== undefined &&
    placements.filter((p) => p.tableId === table.id && p.id !== movingId).length >= slots
  );
}

// Search from the centre, including the edges for tight fits beside other devices.
function offsets(room: number) {
  const values = [0];
  for (let n = 1; n / 10 < room / 2 - EPS; n++) values.push(n / 10, -n / 10);
  if (room > EPS) values.push(room / 2, -room / 2);
  return values;
}

export function suggestTable(
  itemId: string,
  floor: 0 | 1,
  level: number,
  placements: Placement[],
  player: readonly number[],
  afterId?: string,
  target?: PlacementTarget,
): Placement | null {
  const tables = placements.filter((p) => p.floor === floor && homeItem(p.itemId)?.tabletop);
  if (isKitchenItem(homeItem(itemId))) {
    const inKitchen = (p: Placement) => Number(isKitchenItem(homeItem(p.itemId)));
    tables.sort((a, b) => inKitchen(b) - inKitchen(a));
  }
  if (target && !afterId) tables.sort((a, b) => distanceTo(a, target) - distanceTo(b, target));
  const start = tables.findIndex((p) => p.id === afterId) + 1;
  for (let i = 0; i < tables.length; i++) {
    const table = tables[(start + i) % tables.length]!;
    if (table.id === afterId || tableFull(table, placements)) continue;
    const top = tableSurface(table)!;
    for (let side = 0; side < 2; side++) {
      const p = {
        id: "preview",
        itemId,
        floor,
        tableId: table.id,
        x: top.x,
        z: top.z,
        height: top.height,
        rotation: (table.rotation + side) % 4,
      };
      const [w, d] = footprint(p);
      if (w > top.w + EPS || d > top.d + EPS) continue;
      // Start in one half of an empty double counter, leaving the other half usable.
      if (homeItem(table.itemId)?.tableSlots === 2 && !side) {
        for (const dir of [-1, 1]) {
          const [dx, dz] = rotated((dir * Math.max(top.w, top.d)) / 4, 0, table.rotation);
          const spot = { ...p, x: top.x + dx, z: top.z + dz };
          if (!placementIssue(spot, level, placements, player)) return spot;
        }
      }
      const across = offsets(top.w - w);
      for (const dz of offsets(top.d - d)) {
        for (const dx of across) {
          const spot = { ...p, x: top.x + dx, z: top.z + dz };
          if (!placementIssue(spot, level, placements, player)) return spot;
        }
      }
    }
  }
  return null;
}

export function wallHeights(itemId: string, level: number, floor: 0 | 1, wall?: HomeWall, z = 0) {
  const room = homeRoom(level);
  const loft = room.loft;
  const [span, depth, height] = homeItem(itemId)?.size ?? [0, 0, 0];
  let min = 0.2,
    top = floorArea(level, floor).h - 0.35;
  if (!floor && loft) {
    const start = z - span! / 2,
      end = z + span! / 2;
    const rise = (along: number) =>
      (loft.y * (loft.bottomZ - along)) / (loft.bottomZ - loft.frontZ);
    // Check the downhill corner on the closed stair side, the uphill corner over the handrail.
    if (wall === "stairs") top = Math.min(top, rise(end) - 0.12);
    if (wall === "right") {
      if (start >= loft.frontZ) top = room.h - 0.35;
      if (
        room.w / 2 - depth! - 0.01 < loft.stairsX + loft.stairsWidth / 2 + 0.1 &&
        end > loft.frontZ &&
        start < loft.bottomZ
      )
        min = Math.max(min, rise(Math.max(start, loft.frontZ)) + 1.1);
    }
  }
  return { min, max: top - height! };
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
  const face = innerFace(level, wall);
  const rotation = face?.rotation ?? HOME_WALLS.indexOf(wall as OuterWall);
  const sign = rotation < 2 ? 1 : -1;
  const plane = face?.plane ?? (-sign * (rotation % 2 ? w : d)) / 2;
  const normal = plane + sign * inset;
  return {
    id,
    itemId,
    floor,
    wall,
    rotation,
    height: snap(height),
    x: rotation % 2 ? normal : snap(along),
    z: rotation % 2 ? snap(along) : normal,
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

// The pet bed or tub must fit completely between the rails, even after a quarter turn.
function fitsPetPen([x, z, w, d]: Rect, [cx, cz, width, depth]: Rect, inset: number) {
  return (
    Math.abs(x - cx) + w / 2 + inset <= width / 2 + EPS &&
    Math.abs(z - cz) + d / 2 + inset <= depth / 2 + EPS
  );
}

function wallIssue(p: Placement, level: number, [width, depth, h]: [number, number, number]) {
  const { wall, height, floor, itemId, x, z } = p;
  const face =
    wall && (floor ? wall !== "stairs" : wall === "stairs") ? innerFace(level, wall) : undefined;
  if (
    !wall ||
    (!face && !HOME_WALLS.includes(wall as OuterWall)) ||
    height === undefined ||
    !Number.isFinite(height)
  )
    return "Barang ini harus dipasang di dinding.";
  if (floor && wall === "front") return "Pilih dinding di sisi mezanin.";
  const side = p.rotation % 2;
  const anchor = onWall(itemId, floor, level, wall, side ? z : x, height);
  if (anchor.rotation !== p.rotation || Math.abs(side ? x - anchor.x : z - anchor.z) > EPS)
    return "Tempelkan bagian belakang barang ke dinding.";
  const { w, back, front } = floorArea(level, floor);
  const { min, max } = wallHeights(itemId, level, floor, wall, z);
  if (height < min - EPS || height > max + EPS) return "Sesuaikan tinggi barang di dinding.";
  if (
    side
      ? z - depth / 2 < back + EDGE - EPS || z + depth / 2 > front - EDGE + EPS
      : Math.abs(x) + width / 2 > w / 2 - EDGE + EPS
  )
    return "Geser menjauh dari tepi dinding.";

  if (face) {
    const center = side ? z : x;
    const half = (side ? depth : width) / 2;
    if (center - half < face.min + EDGE - EPS || center + half > face.max - EDGE + EPS)
      return "Geser menjauh dari tepi sekat.";
    if (
      face.lampX !== undefined &&
      overlaps([x, height + h / 2, width, h], [face.lampX, 2.14, 0.32, 0.44])
    )
      return "Hindari lampu di samping pintu.";
  }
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

// Only a matching door, aligned exactly with the existing casing, may use the bedroom opening.
export function atRoomDoor(p: Placement, level: number) {
  if (p.floor !== 1 || p.rotation % 2 !== 0) return;
  const width = homeItem(p.itemId)?.doorWidth;
  if (!width) return;
  return loftPlan(level).rooms.find(
    ({ door }) =>
      door.width === width && Math.abs(p.x - door.x) < EPS && Math.abs(p.z - door.z) < EPS,
  );
}

export function snapToDoor(p: Placement, level: number) {
  if (!p.floor) return p;
  const width = homeItem(p.itemId)?.doorWidth;
  const match =
    width &&
    loftPlan(level).rooms.find(
      ({ door }) => door.width === width && Math.hypot(p.x - door.x, p.z - door.z) <= 0.65,
    );
  return match ? { ...p, x: match.door.x, z: match.door.z, rotation: p.rotation === 2 ? 2 : 0 } : p;
}

// A clear path can also be used to get up from a chair. Only solid geometry
// blocks that action. Rugs and wall hangings do not consume a walking lane.
function obstacles(level: number, floor: 0 | 1, use: "piece" | "wall" | "rug" | "access"): Rect[] {
  const { d, loft } = homeRoom(level);
  if (floor) {
    const plan = loftPlan(level);
    if (use === "piece") return plan.reserved;
    return plan.rooms.flatMap((r) =>
      use === "access" ? [r.walls[0]!, r.front] : [r.walls[0]!, r.front, r.threshold],
    );
  }
  const door: Rect = [3.6, d / 2 - 1, 2.4, 2];
  if (use === "wall") return [door];
  const solid: Rect[] = [catalog.reserved[0] as Rect];
  if (loft)
    solid.push([
      loft.stairsX,
      (loft.bottomZ + loft.frontZ) / 2,
      loft.stairsWidth + 0.12,
      loft.bottomZ - loft.frontZ,
    ]);
  if (use === "access") return solid;
  if (use === "piece") {
    solid.push(catalog.reserved[1] as Rect, [-3.6, -d / 2 + 0.75, 1, 1.5]);
    if (loft) solid.push([loft.stairsX, loft.bottomZ + 0.65, loft.stairsWidth, 1.3]);
  }
  return [...solid, door];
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
  if (!fitsAccess(area, level, floor, obstacles(level, floor, "access"))) return false;
  return !placements.some((p) => {
    if (
      homeItem(p.itemId)?.rug ||
      p.floor !== floor ||
      (p.height ?? 0) >= 1.66 ||
      !homeItem(p.itemId)?.size
    )
      return false;
    const [w, d] = footprint(p);
    return overlaps(area, [p.x, p.z, w, d]);
  });
}

export function blockedByPlayer(p: Placement, player: readonly number[], level: number) {
  if (homeItem(p.itemId)?.rug) return false;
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

/** A reconnect may still have a city pose or a position from an older layout. */
export function homeSpawn(
  position: [number, number, number],
  { ready, level, placements }: { ready: boolean; level: number; placements: Placement[] },
) {
  return ready &&
    insideHomeBounds(position, homeRoom(level)) &&
    !insideLoftWall(level, position) &&
    !placements.some((p) => blockedByPlayer(p, position, level))
    ? position
    : homeWorld(HOME_SPOTS.spawn);
}

/** Same clearance and footprint rules as WorldHomeLayout. Only the current avatar is client-local. */
export function placementIssue(
  p: Placement,
  level: number,
  placements: Placement[],
  player?: readonly number[],
): string {
  const item = homeItem(p.itemId);
  if (!item?.size || !["wall", "floor", "table"].includes(item.mount))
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
  if (item.mount !== "table" && "tableId" in p) return "Barang ini tidak bisa ditaruh di meja.";
  if (item.mount === "table") {
    const table = placements.find((t) => t.id === p.tableId);
    if ("wall" in p || !table || !onSupport(p, table)) return "Pilih meja yang cukup luas.";
    if (tableFull(table, placements, p.id)) return "Slot meja penuh. Pilih meja lain.";
  } else if (item.mount === "wall") {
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
  const room = atRoomDoor(p, level);
  const fixed = obstacles(
    level,
    p.floor,
    item.rug ? "rug" : item.mount === "wall" ? "wall" : "piece",
  );
  const reserved = room
    ? fixed.filter((area) => area !== room.front && area !== room.threshold)
    : fixed;
  if (reserved.some((area) => overlaps(bounds, area))) return "Sisakan ruang untuk akses jalan.";
  const access = homeAccess(p);
  const blocked = "Sisakan ruang untuk menggunakan perabot.";
  // The existing threshold already reserves both approaches, including their corridor overlap.
  if (
    !room &&
    access.some((area) => !fitsAccess(area, level, p.floor, obstacles(level, p.floor, "access")))
  )
    return blocked;
  const bottom = p.height ?? 0;
  for (const other of placements) {
    if (p.id === other.id) continue;
    if (item.builtin && p.itemId === other.itemId) return "Perabot bawaan sudah terpasang.";
    if (other.id === p.tableId) continue;
    if (other.tableId === p.id) {
      if (!onSupport(other, p)) return "Barang harus tetap di atas meja.";
      continue;
    }
    if (p.floor !== other.floor) continue;
    // Textiles occupy a separate layer beneath furniture and its standing areas.
    const neighbor = homeItem(other.itemId);
    if (!!item.rug !== !!neighbor?.rug) continue;
    const [ow, od, oh] = footprint(other);
    const otherBottom = other.height ?? 0;
    const otherBounds: Rect = [other.x, other.z, ow, od];
    if (item.category === "pet" && neighbor?.category === "pet") {
      if (item.penInset && !neighbor.penInset && fitsPetPen(otherBounds, bounds, item.penInset))
        continue;
      if (neighbor.penInset && !item.penInset && fitsPetPen(bounds, otherBounds, neighbor.penInset))
        continue;
    }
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

type PlacementTarget = { x: number; z: number; yaw: number };
function distanceTo(p: { x: number; z: number }, target: PlacementTarget) {
  return Math.hypot(p.x - target.x, p.z - target.z);
}

export function suggestPlacement(
  itemId: string,
  floor: 0 | 1,
  level: number,
  placements: Placement[],
  player: readonly number[],
  rotation = 0,
  target?: PlacementTarget,
): Placement | null {
  const item = homeItem(itemId);
  if (!item?.size || (floor && !homeRoom(level).loft)) return null;
  if (item.builtin && placements.some((p) => p.itemId === itemId)) return null;
  const { center, w, front, back } = floorArea(level, floor);
  if (item.mount === "wall") {
    const walls: HomeWall[] = HOME_WALLS.map((_, i) => HOME_WALLS[(rotation + i) % 4]!).filter(
      (wall) => !floor || wall !== "front",
    );
    if (floor) walls.push(...loftPlan(level).faces.map((face) => face.wall));
    else {
      const loft = homeRoom(level).loft;
      if (loft && (!target || (target.z >= loft.frontZ && target.z <= loft.bottomZ)))
        walls.push("stairs");
    }
    // Prefer a wall in front of the camera. A nearby side wall still wins at a corner.
    if (target) {
      const score = (wall: HomeWall) => {
        const face = innerFace(level, wall);
        const side = face ? face.rotation % 2 : wall === "left" || wall === "right";
        const along = side ? target.z : target.x;
        const edge = onWall(
          itemId,
          floor,
          level,
          wall,
          face ? Math.max(face.min, Math.min(along, face.max)) : along,
          1,
        );
        const behind =
          face && ((side ? target.x : target.z) - face.plane) * (face.rotation < 2 ? 1 : -1) < 0;
        return (
          (behind ? 100 : 0) +
          distanceTo(edge, target) -
          2 * Math.cos(target.yaw - (edge.rotation * Math.PI) / 2)
        );
      };
      walls.sort((a, b) => score(a) - score(b));
    }
    for (const height of [item.mountHeight ?? 1.2, 2.2, 0.3, 3.1]) {
      for (const wall of walls) {
        const face = innerFace(level, wall);
        const side = face ? face.rotation % 2 : wall === "left" || wall === "right";
        const aim = side ? (target?.z ?? center) : (target?.x ?? 0);
        const mid = face ? Math.max(face.min, Math.min(aim, face.max)) : aim;
        const span = face ? face.max - face.min : side ? front - back : w;
        for (let i = 0; i <= span * (target || face ? 4 : 2); i++) {
          const along = mid + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5;
          const p = onWall(itemId, floor, level, wall, along, height);
          if (!placementIssue(p, level, placements, player)) return p;
        }
      }
    }
    return null;
  }
  if (item.mount === "table")
    return suggestTable(itemId, floor, level, placements, player, undefined, target);
  if (item.mount !== "floor") return null;
  if (floor && item.doorWidth) {
    const rooms = [...loftPlan(level).rooms];
    if (target) rooms.sort((a, b) => distanceTo(a.door, target) - distanceTo(b.door, target));
    for (const { door } of rooms) {
      if (door.width !== item.doorWidth) continue;
      const p = {
        id: "preview",
        itemId,
        floor,
        x: door.x,
        z: door.z,
        rotation: rotation === 2 ? 2 : 0,
      };
      if (!placementIssue(p, level, placements, player)) return p;
    }
  }
  // Search around the visible room target first, then cover even the farthest corner.
  const x0 = snap(target?.x ?? 0),
    z0 = snap(target?.z ?? center);
  // A long glass case can fit across a narrow mezzanine. The starting room
  // sometimes has only one clear snap position beside the door.
  const display = item.category === "showcase";
  const grid = display && level <= 2 ? 10 : 2;
  const turns =
    item.stand && item.size[0] !== item.size[1] ? [rotation, (rotation + 1) % 4] : [rotation];
  const rings = Math.ceil(grid * Math.max(w / 2 + Math.abs(x0), z0 - back, front - z0));
  for (let r = 0; r <= rings; r++) {
    let best: Placement | null = null;
    let nearest = Infinity;
    for (let i = -r; i <= r; i++) {
      for (const [dx, dz] of [
        [r, i],
        [i, -r],
        [-r, -i],
        [-i, r],
      ] as [number, number][]) {
        if (dx * dx + dz * dz >= nearest) continue;
        const x = snap(x0 + dx / grid),
          z = snap(z0 + dz / grid);
        if (Math.abs(x) > w / 2 || z < back || z > front) continue;
        for (const turn of turns) {
          const p = { id: "preview", itemId, floor, x, z, rotation: turn };
          if (placementIssue(p, level, placements, player)) continue;
          if (!r) return p;
          best = p;
          nearest = dx * dx + dz * dz;
          break;
        }
      }
    }
    if (best) return best;
  }
  return null;
}
