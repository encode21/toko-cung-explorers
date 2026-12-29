import { allFinishes, areas, finishOf, roomAt, withFinish, type RoomId } from "./finishes";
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
  atRoomDoor,
  snapToDoor,
  suggestPlacement,
  moveTableContents,
  placeOnTable,
  suggestTable,
  snap,
} from "./design";
import { HOME_SPOTS, homeRoom, homeWorld } from "./model";
import { useEditView, type Surface } from "./edit-view";

type Panel = "inventory" | "shop";
type DesignState = HomeSnapshot & {
  finishRoom: RoomId;
  editing: boolean;
  floor: 0 | 1;
  panel: Panel | null;
  moving: Placement | null;
  surfaceError: string;
  shopSelection: string | null;
  previewWall: string | null;
  previewFloor: string | null;
  history: Layout[];
  saved: Layout;
  ready: boolean;
  busy: boolean;
  error: string;
  conflict: boolean;
};
const clearSelection = {
  shopSelection: null,
  surfaceError: "",
  moving: null,
  previewWall: null,
  previewFloor: null,
};
const initial: DesignState = {
  ...STARTER_LAYOUT,
  ...clearSelection,
  finishRoom: "main",
  roomFinishes: {},
  level: 1,
  revision: 0,
  owned: {},
  prices: {},
  displayFish: {},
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
const layout = ({ wall, flooring, placements, roomFinishes = {} }: Layout): Layout => ({
  wall,
  flooring,
  placements,
  roomFinishes,
});
export function selectFinishRoom(id: RoomId, focus = true) {
  const s = read();
  if (s.busy || s.conflict || !areas(s.level).some((r) => r.id === id)) return;
  set({ finishRoom: id, floor: id === "main" ? 0 : 1 });
  if (focus) focusFinishRoom();
}
export function focusFinishRoom() {
  const s = read();
  const r = areas(s.level).find((a) => a.id === s.finishRoom);
  if (!r) return;
  useEditView.setState({
    x: r.x,
    z: r.z,
    y: s.previewWall ? 1.6 : 0.66,
    yaw: r.x < 0 ? -0.45 : 0.45,
    pitch: s.previewWall ? 0.22 : 0.65,
    zoom: 1.1,
    standFocus: false,
  });
}
export function targetCurrentRoom() {
  const { level, floor } = read();
  const { x, z } = useEditView.getState();
  selectFinishRoom(roomAt(level, floor, x, z), false);
}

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

function accept(data: HomeSnapshot, savedEdit = false) {
  // Kiosks cache the sellable catches. Refresh only when occupancy changes.
  if (savedEdit) {
    const before = new Set(read().saved.placements.flatMap((p) => p.catchIds ?? []));
    const after = data.placements.flatMap((p) => p.catchIds ?? []);
    // The jobs store subscribes to fishing, which loads home state during startup.
    if (before.size !== after.length || after.some((id) => !before.has(id)))
      void import("../easyjobs/store").then(({ loadJobs }) => loadJobs());
  }
  const next = { ...layout(data), roomFinishes: allFinishes(data, data.level) };
  set({
    ...next,
    finishRoom: areas(data.level).some((r) => r.id === read().finishRoom)
      ? read().finishRoom
      : "main",
    ...clearSelection,
    level: data.level,
    revision: data.revision,
    prices: data.prices,
    displayVehicles: data.displayVehicles ?? {},
    displayFish: data.displayFish ?? {},
    owned: data.owned,
    kas: data.kas,
    saved: next,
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
export async function loadHomeDesign(level = read().level, timeoutMs?: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const ticket = ++generation;
  set({ level, busy: true, ready: false, error: "", conflict: false });
  try {
    const response = worldRequest<HomeSnapshot>("home", { action: "state" });
    // Let entry fall back to the last layout before the travel request expires.
    const data = await (timeoutMs
      ? Promise.race([
          response,
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error("Rumah belum bisa dimuat.")), timeoutMs);
          }),
        ])
      : response);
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
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export function showGuestLayout(
  layout: Layout & Pick<HomeSnapshot, "level" | "displayVehicles" | "displayFish">,
) {
  generation++;
  set({ ...initial, ...layout, saved: layout, ready: true });
}

export function beginDesign() {
  const loft = homeRoom(read().level).loft;
  const floor = loft && useGame.getState().playerPos[1] >= loft.y ? 1 : 0;
  set({
    editing: true,
    floor,
    finishRoom: floor ? "loft" : "main",
    panel: null,
    ...clearSelection,
  });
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
    set({ floor, finishRoom: floor ? "loft" : "main", ...clearSelection, error: "" });
    return;
  }
  const spot = suggestPlacement(
    moving.itemId,
    floor,
    s.level,
    s.placements.filter((p) => p.id !== moving.id && p.tableId !== moving.id),
    useGame.getState().playerPos,
    moving.rotation,
  );
  if (!spot) {
    useGame
      .getState()
      .setToast(
        moving.tableId
          ? "Perlu meja kosong di lantai itu."
          : "Tidak ada ruang kosong di lantai itu.",
      );
    return;
  }
  set({ floor, moving: { ...moving, ...spot, id: moving.id }, surfaceError: "", error: "" });
}
export function selectPlacement(moving: Placement | null, panel: "shop" | null = null) {
  if (!read().busy)
    set({
      ...clearSelection,
      moving,
      panel,
      floor: moving?.floor ?? read().floor,
      error: "",
    });
}
export function movePiece(x: number, z: number, turn = 0) {
  const { moving, busy, panel } = read();
  if (!moving || busy || panel === "inventory" || isWallItem(moving.itemId)) return;
  const angle = turn && atRoomDoor(moving, read().level) ? 2 : turn;
  const turned = { ...moving, rotation: (moving.rotation + angle + 4) % 4 };
  if (moving.tableId) {
    const table = read().placements.find((t) => t.id === moving.tableId);
    if (table) set({ surfaceError: "", moving: placeOnTable(turned, table, x, z) });
    return;
  }
  set({ surfaceError: "", moving: { ...turned, x: snap(x), z: snap(z) } });
}

export function positionPiece(surface: Surface | null) {
  const { moving: p, level, busy, panel } = read();
  if (!p || busy || panel === "inventory") return;
  if (homeItem(p.itemId)?.mount === "table") {
    if (surface?.kind !== "table") {
      set({ surfaceError: "Ketuk permukaan meja untuk menaruh barang ini." });
      return;
    }
    const table = read().placements.find((t) => t.id === surface.tableId && t.floor === p.floor);
    if (table && homeItem(table.itemId)?.tabletop)
      set({ surfaceError: "", moving: placeOnTable(p, table, surface.x, surface.z) });
  } else if (isWallItem(p.itemId)) {
    if (surface?.kind !== "wall") {
      set({ surfaceError: "Ketuk dinding untuk memasang barang ini." });
      return;
    }
    const bottom = surface.centerY - footprint(p)[2] / 2;
    const moving = onWall(p.itemId, p.floor, level, surface.wall, surface.along, bottom, p.id);
    if (p.pending) moving.pending = true;
    set({ surfaceError: "", moving });
  } else if (surface?.kind === "floor") {
    const moved = { ...p, x: snap(surface.x), z: snap(surface.z) };
    const anchored = snapToDoor(moved, level);
    // Rounding to 10 cm can put an otherwise clear foot just inside a wall or
    // another footprint. Try only the neighbouring grid points, never a different room.
    const state = read();
    const fits = (moving: Placement) => !placementWarning({ ...state, moving, surfaceError: "" });
    if (anchored === moved && !fits(moved)) {
      const nearby: Placement[] = [];
      for (const dx of [-0.1, 0, 0.1]) {
        for (const dz of [-0.1, 0, 0.1]) {
          if (dx || dz) nearby.push({ ...moved, x: snap(moved.x + dx), z: snap(moved.z + dz) });
        }
      }
      const distance = (p: Placement) => Math.hypot(p.x - surface.x, p.z - surface.z);
      const valid = nearby.sort((a, b) => distance(a) - distance(b)).find(fits);
      if (valid) {
        set({ surfaceError: "", moving: valid });
        return;
      }
    }
    set({ surfaceError: "", moving: anchored });
  } else {
    set({ surfaceError: "Ketuk lantai untuk menaruh barang ini." });
  }
}

export function nextTable() {
  const s = read();
  const p = s.moving;
  if (!p?.tableId || s.panel === "inventory" || s.busy) return;
  const spot = suggestTable(
    p.itemId,
    p.floor,
    s.level,
    s.placements.filter((other) => other.id !== p.id),
    useGame.getState().playerPos,
    p.tableId,
  );
  if (!spot) {
    useGame.getState().setToast("Belum ada meja lain yang muat.");
    return;
  }
  set({ moving: { ...p, ...spot, id: p.id }, surfaceError: "" });
}

export function nudgePiece(dx: number, dz: number) {
  const { moving: p } = read();
  if (!p) return;
  if (!p.wall) return movePiece(p.x + dx, p.z + dz);
  const along = p.rotation % 2 ? p.z : p.x;
  const direction = p.rotation === 1 || p.rotation === 2 ? -1 : 1;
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
    ? suggestPlacement(
        item.id,
        s.floor,
        s.level,
        s.placements,
        useGame.getState().playerPos,
        0,
        useEditView.getState(),
      )
    : null;
  set({
    shopSelection: s.panel === "shop" && item ? item.id : null,
    moving: moving && s.panel === "shop" ? { ...moving, id: createId(), pending: true } : moving,
    surfaceError: "",
    previewWall: item?.mount === "paint" ? item.id : null,
    previewFloor: item?.mount === "flooring" ? item.id : null,
    error: "",
  });
  // Frame the surface on entry, then keep the user's camera while browsing motifs.
  if (
    (item?.mount === "paint" && !s.previewWall) ||
    (item?.mount === "flooring" && !s.previewFloor)
  )
    focusFinishRoom();
}

export function applyShopFinish() {
  const s = read();
  const id = s.previewWall ?? s.previewFloor;
  if (s.busy || s.conflict || s.panel !== "shop" || !id || (!s.owned[id] && !s.prices[id])) return;
  update(withFinish(layout(s), s.finishRoom, s.previewWall ? "wall" : "flooring", id));
}

// Stored devices return to inventory. Unpaid devices leave the basket along with their table.
function withoutPieces(placements: Placement[], remove: (p: Placement) => boolean) {
  const removed = new Set(placements.filter(remove).map((p) => p.id));
  const rest = placements.filter(
    (p) => !removed.has(p.id) && !(p.tableId && removed.has(p.tableId)),
  );
  if (rest.length + removed.size < placements.length)
    useGame.getState().setToast("Barang di atas meja ikut dilepas.");
  return rest;
}

export function removeFromCart(itemId: string) {
  const s = read();
  if (s.busy || s.conflict || !homeCart(s).lines.some((line) => line.itemId === itemId)) return;
  let next = layout(s);
  const mount = homeItem(itemId)?.mount;
  if (mount === "paint" || mount === "flooring") {
    const key = mount === "paint" ? "wall" : "flooring";
    for (const { id } of areas(s.level)) {
      if (finishOf(s, id)[key] !== itemId) continue;
      const previous = [...s.history].reverse().find((entry) => s.owned[finishOf(entry, id)[key]]);
      next = withFinish(next, id, key, finishOf(previous ?? s.saved, id)[key]);
    }
  } else {
    next.placements = withoutPieces(s.placements, (p) => !!p.pending && p.itemId === itemId);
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
    panel: s.panel === "shop" ? "shop" : null,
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
    update(
      withFinish(layout(s), s.finishRoom, item.mount === "paint" ? "wall" : "flooring", item.id),
    );
  }
}
export function storePiece() {
  const s = read();
  if (
    s.moving &&
    s.panel !== "inventory" &&
    s.placements.some((p) => p.id === s.moving!.id) &&
    !homeItem(s.moving.itemId)?.builtin
  )
    update({ ...layout(s), placements: withoutPieces(s.placements, (p) => p.id === s.moving!.id) });
}
export function placementWarning(s: DesignState) {
  if (s.surfaceError || !s.moving) return s.surfaceError;
  const moving = s.moving;
  const contents = moveTableContents(moving, s.placements);
  const player = useGame.getState().playerPos;
  const issue = placementIssue(moving, s.level, contents, player);
  if (issue || contents === s.placements) return issue;
  const draft = contents.map((p) => (p.id === moving.id ? moving : p));
  for (const p of draft) {
    if (p.tableId !== moving.id) continue;
    const blocked = placementIssue(p, s.level, draft, player);
    if (blocked) return homeItem(p.itemId)!.label + " · " + blocked;
  }
  return "";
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
  if (
    s.panel === "shop" &&
    !s.moving.pending &&
    !s.placements.some((p) => p.id === s.moving!.id && p.itemId === s.moving!.itemId)
  )
    return false;
  if (s.moving.pending && !s.prices[s.moving.itemId]) return false;
  const rest = moveTableContents(s.moving, s.placements).filter((p) => p.id !== s.moving!.id);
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
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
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
  // A shop purchase outside the editor has no draft to protect. Even a newer layout
  // in the receipt is a successful purchase, so never ask the player to pay again.
  if (!s.editing && !read().editing) {
    accept(data);
    return true;
  }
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
    s.panel === "inventory" ||
    (s.moving && s.panel !== "shop") ||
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
  accept(data, true);
  // A shop preview is not part of the confirmed layout or invoice.
  if (s.panel === "shop" && s.shopSelection && s.level === data.level) {
    set({
      shopSelection: s.shopSelection,
      displayFish: { ...s.displayFish, ...data.displayFish },
      moving: s.moving,
      previewWall: s.previewWall,
      previewFloor: s.previewFloor,
      surfaceError: s.surfaceError,
    });
  }
  useGame.getState().setToast("Perabot dibeli dan tata letak tersimpan.");
  return true;
}

export function designChanged(s: DesignState) {
  return (
    s.placements !== s.saved.placements ||
    s.wall !== s.saved.wall ||
    s.flooring !== s.saved.flooring ||
    s.roomFinishes !== s.saved.roomFinishes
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
    accept(data, true);
    useGame.getState().setToast("Tata letak rumah tersimpan.");
  }
  stopDesign();
}
