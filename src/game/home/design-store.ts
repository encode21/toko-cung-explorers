import { create } from "zustand";
import { useProfile } from "@/identity/profile-store";
import { useGameCore } from "@/game/core/store";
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
  balance: 0,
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

let generation = 0;
useProfile.subscribe((current, previous) => {
  if (current.profile?.id === previous.profile?.id) return;
  generation++;
  set(initial);
});

function publish(data: HomeSnapshot) {
  useGameCore.setState(({ snapshot }) =>
    snapshot
      ? {
          snapshot: { ...snapshot, wallet: { ...snapshot.wallet, current_balance: data.balance } },
        }
      : {},
  );
}

function accept(data: HomeSnapshot) {
  set({
    ...layout(data),
    ...clearSelection,
    level: data.level,
    revision: data.revision,
    prices: data.prices,
    owned: data.owned,
    balance: data.balance,
    saved: layout(data),
    ready: true,
    conflict: false,
    history: [],
    error: "",
    busy: false,
    floor: homeRoom(data.level).loft ? read().floor : 0,
  });
  publish(data);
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
  set({ floor, moving: { ...spot, id: moving.id }, surfaceError: "", error: "" });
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
  if (!moving || busy || panel || isWallItem(moving.itemId)) return;
  set({
    surfaceError: "",
    moving: { ...moving, x: snap(x), z: snap(z), rotation: (moving.rotation + turn + 4) % 4 },
  });
}

export function positionPiece(surface: Surface | null) {
  const { moving: p, level, busy, panel } = read();
  if (!p || busy || panel) return;
  if (isWallItem(p.itemId)) {
    if (surface?.kind !== "wall") {
      set({ surfaceError: "Ketuk dinding untuk memasang barang ini." });
      return;
    }
    const bottom = surface.centerY - footprint(p)[2] / 2;
    set({
      surfaceError: "",
      moving: onWall(p.itemId, p.floor, level, surface.wall, surface.along, bottom, p.id),
    });
  } else if (surface?.kind === "floor") {
    movePiece(surface.x, surface.z);
  } else {
    set({ surfaceError: "Ketuk lantai untuk menaruh barang ini." });
  }
}

export function nextWall() {
  const s = read();
  const p = s.moving;
  if (!p?.wall || p.height === undefined || s.panel || s.busy) return;
  const spot = suggestPlacement(
    p.itemId,
    p.floor,
    s.level,
    s.placements.filter((item) => item.id !== p.id),
    useGame.getState().playerPos,
    (p.rotation + 1) % 4,
  );
  if (!spot || spot.wall === p.wall) return;
  const moved = { ...spot, id: p.id, height: p.height };
  set({
    moving: placementIssue(moved, s.level, s.placements, useGame.getState().playerPos)
      ? { ...spot, id: p.id }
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
    moving,
    surfaceError: "",
    previewWall: item?.mount === "paint" ? item.id : null,
    previewFloor: item?.mount === "flooring" ? item.id : null,
    error: "",
  });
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
    if (s.moving?.itemId === item.id) selectPlacement({ ...s.moving, id: createId() });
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
  if (!s.moving || s.panel || placementWarning(s)) return false;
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

export async function buyHomeItem(item: HomeItem, requestId: string, expectedPrice: number) {
  const s = read();
  if (
    s.busy ||
    !s.ready ||
    s.conflict ||
    item.builtin ||
    expectedPrice > s.balance ||
    expectedPrice !== s.prices[item.id]
  )
    return false;
  const data = await submit({ action: "buy", itemId: item.id, expectedPrice, requestId });
  if (!data) return false;
  // Buying does not commit edits. Keep the entire current layout draft intact.
  publish(data);
  const conflict = data.revision !== s.revision || data.level !== s.level;
  set({
    balance: data.balance,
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
    if (draft.conflict || !draft.ready) return;
    const data = await submit({ action: "save", revision: draft.revision, ...layout(draft) });
    if (!data) return;
    accept(data);
    useGame.getState().setToast("Tata letak rumah tersimpan.");
  }
  stopDesign();
}
