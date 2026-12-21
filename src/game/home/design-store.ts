import { create } from "zustand";
import { useProfile } from "@/identity/profile-store";
import { publishKas } from "@/game/warung/publish-kas";
import { useGame } from "@/state/game-store";
import { createId } from "@/lib/id";
import { worldRequest, WorldApiError } from "@/services/world/client";
import {
  type HomeSnapshot,
  type Layout,
  type Placement,
  type HomeItem,
  STARTER_LAYOUT,
  BUILTINS,
  footprint,
  isWallItem,
  onWall,
  blockedByPlayer,
  homeItem,
  homeCart,
  placementIssue,
  inStorage,
  suggestPlacement,
  snap,
} from "./design";
import { HOME_SPOTS, homeRoom, homeWorld } from "./model";
import type { Surface } from "./edit-view";

type Panel = "inventory" | "shop";
type DesignState = HomeSnapshot & {
  editing: boolean;
  floor: 0 | 1;
  panel: Panel | null;
  moving: Placement | null;
  surfaceError: string;
  previewWall: string | null;
  previewFloor: string | null;
  history: Layout[];
  saved: Layout;
  ready: boolean;
  busy: boolean;
  error: string;
  conflict: boolean;
};
const clearSelection = { surfaceError: "", moving: null, previewWall: null, previewFloor: null };
const initial: DesignState = {
  ...STARTER_LAYOUT,
  ...clearSelection,
  level: 1,
  revision: 0,
  owned: {},
  prices: {},
  kas: { cash: null, savings: 0 },
  saved: STARTER_LAYOUT,
  history: [],
  floor: 0,
  panel: null,
  busy: false,
  ready: false,
  editing: false,
  error: "",
  conflict: false,
};

export const useHomeDesign = create<DesignState>(() => initial);
const { getState: read, setState: set } = useHomeDesign;
const layout = ({ wall, flooring, placements }: Layout): Layout => ({ wall, flooring, placements });

export function useHomeFunds() {
  const kas = useHomeDesign((s) => s.kas);
  return {
    balance: kas.cash ?? kas.savings,
    wallet: kas.cash === null ? "Tabungan modal" : "Kas usaha",
  };
}

let generation = 0;
useProfile.subscribe((current, previous) => {
  if (current.profile?.id === previous.profile?.id) return;
  generation++;
  set(initial);
});

function accept(data: HomeSnapshot) {
  set({
    ...layout(data),
    ...clearSelection,
    level: data.level,
    revision: data.revision,
    prices: data.prices,
    owned: data.owned,
    kas: data.kas,
    saved: layout(data),
    ready: true,
    conflict: false,
    history: [],
    error: "",
    busy: false,
    floor: homeRoom(data.level).loft ? read().floor : 0,
  });
  publishKas(data.kas);
}

/** Ownership and price quotes always come from the signed-in player's wallet. */
export async function loadHomeDesign(level = read().level) {
  const ticket = ++generation;
  set({ level, busy: true, ready: false, error: "", conflict: false });
  try {
    const data = await worldRequest<HomeSnapshot>("home", { action: "state" });
    if (ticket !== generation) return;
    if (
      !data?.owned ||
      !data.prices ||
      !data.kas ||
      !Array.isArray(data.placements) ||
      BUILTINS.some((b) => !data.placements.some((p) => p.id === b.id && p.itemId === b.itemId)) ||
      data.placements.some((p) => !homeItem(p.itemId)?.size) ||
      homeItem(data.wall)?.category !== "wall" ||
      homeItem(data.flooring)?.category !== "floor"
    )
      throw new Error("Data rumah belum tersedia.");
    accept(data);
  } catch (error) {
    if (ticket !== generation) return;
    set({
      busy: false,
      error: error instanceof Error ? error.message : "Rumah belum bisa dimuat.",
    });
  }
}

export function showGuestLayout(layout: Layout & { level: number }) {
  generation++;
  set({ ...initial, ...layout, saved: layout, ready: true });
}

export function beginDesign() {
  const loft = homeRoom(read().level).loft;
  const floor = loft && useGame.getState().playerPos[1] >= loft.y ? 1 : 0;
  set({ editing: true, floor, panel: null, ...clearSelection });
  if ((!read().ready || read().conflict) && !read().busy) void loadHomeDesign();
}

// A player can stand where an item used to be. Restoring an old layout must never trap them.
function protectPlayer(next: Layout) {
  const s = read();
  if (!s.editing || s.placements === next.placements) return;
  if (next.placements.some((p) => blockedByPlayer(p, useGame.getState().playerPos, s.level))) {
    useGame.setState({ pendingTeleport: homeWorld(HOME_SPOTS.spawn) });
  }
}

export function stopDesign() {
  const s = read();
  protectPlayer(s.saved);
  set({
    ...s.saved,
    ...clearSelection,
    error: "",
    editing: false,
    history: [],
    panel: null,
    floor: 0,
  });
}

export function openCatalog(panel: Panel | null) {
  if (read().busy) return;
  set({ panel, ...clearSelection, error: "" });
}
export function changeFloor(floor: 0 | 1) {
  const s = read();
  if (s.busy || s.panel || s.conflict || floor === s.floor || (floor && !homeRoom(s.level).loft))
    return;
  const { moving } = s;
  if (!moving) {
    set({ floor, ...clearSelection, error: "" });
    return;
  }
  const spot = suggestPlacement(
    moving.itemId,
    floor,
    s.level,
    s.placements.filter((p) => p.id !== moving.id),
    useGame.getState().playerPos,
    moving.rotation,
  );
  if (!spot) {
    useGame.getState().setToast("Tidak ada ruang kosong di lantai itu.");
    return;
  }
  set({ floor, moving: { ...moving, ...spot, id: moving.id }, surfaceError: "", error: "" });
}
export function selectPlacement(moving: Placement | null) {
  if (!read().busy)
    set({
      ...clearSelection,
      moving,
      panel: null,
      floor: moving?.floor ?? read().floor,
      error: "",
    });
}
export function movePiece(x: number, z: number, turn = 0) {
  const { moving, busy, panel } = read();
  if (!moving || busy || panel === "inventory" || isWallItem(moving.itemId)) return;
  set({
    surfaceError: "",
    moving: { ...moving, x: snap(x), z: snap(z), rotation: (moving.rotation + turn + 4) % 4 },
  });
}

export function positionPiece(surface: Surface | null) {
  const { moving: p, level, busy, panel } = read();
  if (!p || busy || panel === "inventory") return;
  if (isWallItem(p.itemId)) {
    if (surface?.kind !== "wall") {
      set({ surfaceError: "Ketuk dinding untuk memasang barang ini." });
      return;
    }
    const bottom = surface.centerY - footprint(p)[2] / 2;
    const moving = onWall(p.itemId, p.floor, level, surface.wall, surface.along, bottom, p.id);
    if (p.pending) moving.pending = true;
    set({ surfaceError: "", moving });
  } else if (surface?.kind === "floor") {
    movePiece(surface.x, surface.z);
  } else {
    set({ surfaceError: "Ketuk lantai untuk menaruh barang ini." });
  }
}

export function nextWall() {
  const s = read();
  const p = s.moving;
  if (!p?.wall || p.height === undefined || s.panel === "inventory" || s.busy) return;
  const spot = suggestPlacement(
    p.itemId,
    p.floor,
    s.level,
    s.placements.filter((item) => item.id !== p.id),
    useGame.getState().playerPos,
    (p.rotation + 1) % 4,
  );
  if (!spot || spot.wall === p.wall) return;
  const moved = { ...p, ...spot, id: p.id, height: p.height };
  set({
    moving: placementIssue(moved, s.level, s.placements, useGame.getState().playerPos)
      ? { ...p, ...spot, id: p.id }
      : moved,
    surfaceError: "",
  });
}

export function nudgePiece(dx: number, dz: number) {
  const { moving: p } = read();
  if (!p) return;
  if (!p.wall) return movePiece(p.x + dx, p.z + dz);
  const along = p.wall === "left" || p.wall === "right" ? p.z : p.x;
  const direction = p.wall === "left" || p.wall === "front" ? -1 : 1;
  positionPiece({
    kind: "wall",
    wall: p.wall,
    along: along + dx * direction,
    centerY: (p.height ?? 0) + footprint(p)[2] / 2 - dz,
  });
}

export function previewItem(item: HomeItem | null) {
  const s = read();
  if (s.busy) return;
  const moving = item?.size
    ? suggestPlacement(item.id, s.floor, s.level, s.placements, useGame.getState().playerPos)
    : null;
  set({
    moving: moving && s.panel === "shop" ? { ...moving, id: createId(), pending: true } : moving,
    surfaceError: "",
    previewWall: item?.mount === "paint" ? item.id : null,
    previewFloor: item?.mount === "flooring" ? item.id : null,
    error: "",
  });
}

export function applyShopFinish() {
  const s = read();
  const id = s.previewWall ?? s.previewFloor;
  if (s.busy || s.conflict || s.panel !== "shop" || !id || (!s.owned[id] && !s.prices[id])) return;
  update({ ...layout(s), [s.previewWall ? "wall" : "flooring"]: id });
}

export function removeFromCart(itemId: string) {
  const s = read();
  if (s.busy || s.conflict || !homeCart(s).lines.some((line) => line.itemId === itemId)) return;
  const next = layout(s);
  if (itemId === s.wall || itemId === s.flooring) {
    const key = itemId === s.wall ? "wall" : "flooring";
    next[key] =
      [...s.history].reverse().find((entry) => s.owned[entry[key]])?.[key] ?? s.saved[key];
  } else {
    next.placements = s.placements.filter((p) => !p.pending || p.itemId !== itemId);
  }
  update(next);
}

function update(next: Layout) {
  const s = read();
  if (s.busy || !s.ready) return;
  set({
    ...next,
    ...clearSelection,
    history: [...s.history.slice(-29), layout(s)],
    panel: null,
    error: "",
  });
}
export function undoDesign() {
  const { history, busy } = read();
  if (!busy && history.length) {
    protectPlayer(history[history.length - 1]!);
    set({
      ...history[history.length - 1]!,
      ...clearSelection,
      history: history.slice(0, -1),
      error: "",
    });
  }
}
export function applyHomeItem(item: HomeItem) {
  const s = read();
  if (s.busy || !s.ready || item.builtin || inStorage(s, item.id) < 1) return;
  if (item.size) {
    if (s.moving?.itemId === item.id && !s.moving.pending)
      selectPlacement({ ...s.moving, id: createId() });
  } else {
    update({ ...layout(s), [item.mount === "paint" ? "wall" : "flooring"]: item.id });
  }
}
export function storePiece() {
  const s = read();
  if (s.moving && !s.panel && !homeItem(s.moving.itemId)?.builtin)
    update({ ...layout(s), placements: s.placements.filter((p) => p.id !== s.moving!.id) });
}
export function placementWarning(s: DesignState) {
  return (
    s.surfaceError ||
    (s.moving ? placementIssue(s.moving, s.level, s.placements, useGame.getState().playerPos) : "")
  );
}
export function commitPiece() {
  const s = read();
  if (
    !s.moving ||
    s.busy ||
    !s.ready ||
    s.conflict ||
    s.panel === "inventory" ||
    placementWarning(s)
  )
    return false;
  if (s.panel === "shop" && !s.moving.pending) return false;
  if (s.moving.pending && !s.prices[s.moving.itemId]) return false;
  const rest = s.placements.filter((p) => p.id !== s.moving!.id);
  update({ ...layout(s), placements: [...rest, s.moving] });
  return true;
}

async function submit(payload: Record<string, unknown>) {
  const ticket = ++generation;
  set({ busy: true, error: "" });
  try {
    const data = await worldRequest<HomeSnapshot>("home", payload);
    if (ticket !== generation) return null;
    return data;
  } catch (error) {
    if (ticket === generation)
      set({
        error: error instanceof Error ? error.message : "Koneksi terputus. Coba lagi.",
        conflict: error instanceof WorldApiError && error.status === 409,
        busy: false,
      });
    return null;
  }
}

export async function buyHomeItem(
  item: HomeItem,
  requestId: string,
  expectedPrice: number,
  quantity = 1,
) {
  const s = read();
  if (
    s.busy ||
    !s.ready ||
    s.conflict ||
    item.builtin ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 50 ||
    (!item.size && (quantity !== 1 || s.owned[item.id])) ||
    expectedPrice <= 0 ||
    expectedPrice * quantity > (s.kas.cash ?? s.kas.savings) ||
    expectedPrice !== s.prices[item.id]
  )
    return false;
  const data = await submit({
    action: "buy",
    itemId: item.id,
    expectedPrice,
    quantity,
    wallet: s.kas.cash === null ? "savings" : "cash",
    requestId,
  });
  if (!data) return false;
  // Buying does not commit edits. Keep the entire current layout draft intact.
  publishKas(data.kas);
  const conflict = data.revision !== s.revision || data.level !== s.level;
  set({
    kas: data.kas,
    prices: data.prices,
    owned: data.owned,
    busy: false,
    conflict,
    error: conflict
      ? "Pembelian berhasil. Muat ulang tata letak yang berubah di perangkat lain."
      : "",
  });
  return !conflict;
}

/** Freeze the line receipts for every retry of the same confirmation. */
export function quoteHomeCart() {
  return homeCart(read()).lines.map((line) => ({ ...line, requestId: createId() }));
}

export async function checkoutHomeCart(items: ReturnType<typeof quoteHomeCart>) {
  const s = read();
  const { lines, total } = homeCart(s);
  if (
    !s.editing ||
    !s.ready ||
    s.busy ||
    s.conflict ||
    s.panel ||
    s.moving ||
    !lines.length ||
    lines.length !== items.length ||
    total > (s.kas.cash ?? s.kas.savings) ||
    lines.some(({ itemId, quantity, expectedPrice }, i) => {
      const quote = items[i];
      return (
        !quote ||
        expectedPrice <= 0 ||
        quote.itemId !== itemId ||
        quote.quantity !== quantity ||
        quote.expectedPrice !== expectedPrice
      );
    })
  )
    return false;
  const placements = s.placements.map((piece) => {
    const copy = { ...piece };
    delete copy.pending;
    return copy;
  });
  const data = await submit({
    action: "checkout",
    wallet: s.kas.cash === null ? "savings" : "cash",
    items,
    revision: s.revision,
    ...layout(s),
    placements,
  });
  if (!data) return false;
  accept(data);
  useGame.getState().setToast("Perabot dibeli dan tata letak tersimpan.");
  return true;
}

export function designChanged(s: DesignState) {
  return (
    s.placements !== s.saved.placements ||
    s.wall !== s.saved.wall ||
    s.flooring !== s.saved.flooring
  );
}

export async function finishDesign() {
  const s = read();
  if (s.busy || s.panel || (s.moving && !commitPiece())) return;
  const draft = read();
  if (designChanged(draft)) {
    if (draft.conflict || !draft.ready || homeCart(draft).count) return;
    const data = await submit({ action: "save", revision: draft.revision, ...layout(draft) });
    if (!data) return;
    accept(data);
    useGame.getState().setToast("Tata letak rumah tersimpan.");
  }
  stopDesign();
}
