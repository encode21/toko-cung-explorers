import { WORK_GREETINGS } from "@/game/npc/crew";
import { NPC_SCRIPTS, openNpcScript } from "@/game/npc/scripts";
import {
  dailyGiver,
  openDailyNpc,
  dailyNpcTalk,
  dailyEntityAction,
  useDaily,
} from "@/game/daily/store";
import { interactMission } from "@/game/missions/runtime";
import { playCue } from "@/game/audio/sound-palette";
import { WORLD_POINTS } from "@/game/world/building/plan";
import { create } from "zustand";
import { productBySku, type Product } from "@/commerce/products/catalog";
import type { WaypointId } from "@/game/navigation/map-destinations";
import type { ShelfId } from "@/game/world/layout";
import { useOps } from "@/state/ops-store";
import { HOME_COMPUTER_SEAT, HOME_SOFA_SEATS } from "@/game/home/seats";
import { useHud } from "@/state/hud-store";
import { availableBenchSeat, benchSeatClaims, SHARED_SEATS } from "@/game/world/bench-occupancy";
import { remoteStates } from "@/net/net-store";
import { isBerthSeat, isLaunchSeat } from "@/game/touring/launch";

export type Overlay = "none" | "dialogue" | "shelf" | "pos" | "payment" | "success" | "kiosk";

export interface CartLine {
  sku: string;
  name: string;
  price: number;
  qty: number;
}

export interface DialogueTurn {
  role: "player" | "npc";
  text: string;
}

export interface NearbyTarget {
  id: string;
  label: string;
  kind: "npc" | "shelf" | "cashier" | "bench" | "player" | "world" | "kiosk" | "mission";
}

export interface OrderReceipt {
  id: string;
  method: "QRIS" | "VA";
  total: number;
  paidAt: string;
}

interface GameState {
  overlay: Overlay;
  nearby: NearbyTarget | null;
  cart: CartLine[];
  waypoint: WaypointId | null;
  /** Hide ground quest/Jelajah arrows until the guidance target changes. */
  guidanceMuted: boolean;
  activeShelf: ShelfId | null;
  activeNpc: string | null;
  dialogue: DialogueTurn[];
  npcThinking: boolean;
  order: OrderReceipt | null;
  toast: string | null;
  playerPos: [number, number, number];
  /** True only for a physics sample taken while standing or walking on solid ground. */
  playerGrounded: boolean;
  playerYaw: number;
  inside: boolean;
  /** Sedang duduk di bangku (animasi Sit). */
  sitting: boolean;
  sittingBenchId: string | null;
  /** DEV/world helper: Player rigidbody consumes then clears. */
  mapSpawn: boolean;
  pendingTeleport: [number, number, number] | null;

  setNearby: (t: NearbyTarget | null) => void;
  setSitting: (sitting: boolean, benchId?: string | null) => void;
  interact: () => void;
  /** Aksi sosial ke pemain terdekat: sapa (default F) atau pukul. */
  socialAct: (kind: "wave" | "punch") => void;
  closeOverlay: () => void;
  openPos: () => void;
  openKiosk: () => void;
  setOverlay: (o: Overlay) => void;
  addToCart: (product: Product, qty?: number) => void;
  changeQty: (sku: string, delta: number) => void;
  clearCart: () => void;
  setWaypoint: (id: WaypointId | null) => void;
  setGuidanceMuted: (muted: boolean) => void;
  pushDialogue: (turn: DialogueTurn) => void;
  setNpcThinking: (v: boolean) => void;
  completeOrder: (receipt: OrderReceipt) => void;
  setToast: (msg: string | null) => void;
  setPlayerPos: (
    p: [number, number, number],
    inside: boolean,
    yaw?: number,
    grounded?: boolean,
  ) => void;
  requestTeleport: (p: [number, number, number]) => void;
}

export const cartTotal = (cart: CartLine[]) => cart.reduce((sum, l) => sum + l.price * l.qty, 0);
export const cartCount = (cart: CartLine[]) => cart.reduce((sum, l) => sum + l.qty, 0);

/** Choose nearby visuals at the destination even before Rapier moves the player. */
export function arrivalPosition() {
  const { pendingTeleport, playerPos } = useGame.getState();
  return pendingTeleport ?? playerPos;
}

export const useGame = create<GameState>((set, get) => ({
  overlay: "none",
  nearby: null,
  cart: [],
  waypoint: null,
  guidanceMuted: false,
  activeShelf: null,
  activeNpc: null,
  dialogue: [],
  npcThinking: false,
  order: null,
  toast: null,
  playerPos: [0, 0, 12],
  playerGrounded: false,
  playerYaw: 0,
  inside: false,
  sitting: false,
  sittingBenchId: null,
  mapSpawn: false,
  pendingTeleport: null,

  setNearby: (t) => {
    const cur = get().nearby;
    if (cur?.id === t?.id && cur?.kind === t?.kind) return;
    set({ nearby: t });
  },

  setSitting: (sitting, benchId = null) =>
    set({ sitting, sittingBenchId: sitting ? benchId : null }),

  interact: () => {
    const { nearby, overlay, sitting } = get();
    if (overlay !== "none") return;
    if (sitting) {
      playCue("interact");
      set({ sitting: false, sittingBenchId: null, toast: null });
      return;
    }
    if (!nearby) return;
    if (nearby.kind === "npc" && nearby.id.startsWith("working-")) {
      playCue("greeting");
      get().setToast(
        `${nearby.label} · ${WORK_GREETINGS[nearby.id.slice(8)] ?? "Halo! Lagi antar barang, nih."}`,
      );
      return;
    }
    if (nearby.kind === "npc" && useDaily.getState().enabled) {
      if (dailyGiver(nearby.id)) {
        void openDailyNpc(nearby.id);
        return;
      }
      if (dailyNpcTalk(nearby.id)) return;
    }
    if (
      useDaily.getState().enabled &&
      ["cashier", "kiosk", "shelf", "world"].includes(nearby.kind)
    ) {
      void dailyEntityAction(nearby.id, nearby.kind === "cashier" ? "SCAN" : "INTERACT");
    }
    if (nearby.kind === "mission") {
      interactMission(nearby.id);
      return;
    }
    if (nearby.kind === "kiosk") {
      get().openKiosk();
      return;
    }
    playCue(nearby.kind === "cashier" ? "scan" : nearby.kind === "npc" ? "greeting" : "interact");
    if (nearby.kind === "world") {
      set({ toast: WORLD_POINTS.find((point) => point.id === nearby.id)?.message ?? null });
      return;
    }
    if (nearby.kind === "player") {
      get().socialAct("wave");
      return;
    }
    if (nearby.kind === "bench") {
      const seat = SHARED_SEATS.find((entry) => entry.id === nearby.id);
      const available = seat && availableBenchSeat(seat, benchSeatClaims(remoteStates.values()));
      if (seat && !available) {
        set({ toast: "Bangku ini sudah penuh." });
        return;
      }
      const computer = nearby.id === HOME_COMPUTER_SEAT.id;
      set({
        sitting: true,
        sittingBenchId: available?.id ?? nearby.id,
        toast: computer
          ? null
          : HOME_SOFA_SEATS.some((entry) => entry.id === nearby.id)
            ? "Duduk di sofa · tekan lompat untuk berdiri"
            : isBerthSeat(nearby.id)
              ? "Perahu ini sedang sandar · perahu keliling pulau singgah di ujung dermaga tengah"
              : isLaunchSeat(nearby.id)
                ? "Perahu keliling pulau · tekan lompat untuk kembali ke dermaga"
                : "Duduk di bangku · tekan lompat untuk berdiri",
      });
      if (computer) useHud.getState().setSheet("home-computer");
      return;
    }
    if (nearby.kind === "shelf") {
      set({ toast: "Belanja tetap di Toko Cung App. Lihat Quest Board untuk bermain." });
    } else if (nearby.kind === "cashier") {
      set({
        toast:
          "Belum ada belanjaan. Pemilik warung bisa ambil barang dari rak, lalu bayar di sini.",
      });
    } else if (nearby.kind === "npc" && NPC_SCRIPTS[nearby.id]) {
      // Scripted, memorable small talk; free-text AI chat stays for NPCs without a script.
      openNpcScript(nearby.id);
    } else {
      set({ overlay: "dialogue", activeNpc: nearby.id, dialogue: [] });
    }
  },

  socialAct: (kind) => {
    const { nearby, overlay } = get();
    if (!nearby || nearby.kind !== "player" || overlay !== "none") return;
    // Dynamic import menghindari cyclic dep dengan social-actions → useGame.
    void import("@/game/social/social-actions").then(({ performSocialAct }) => {
      performSocialAct(kind, nearby.id, nearby.label);
    });
  },

  closeOverlay: () =>
    set({ overlay: "none", activeShelf: null, activeNpc: null, npcThinking: false }),
  openPos: () => get().openKiosk(),
  openKiosk: () => {
    if (get().overlay !== "none") return;
    playCue("interact");
    set({ overlay: "kiosk", sitting: false, sittingBenchId: null });
  },
  setOverlay: (o) =>
    set({ overlay: ["shelf", "pos", "payment", "success"].includes(o) ? "kiosk" : o }),

  addToCart: () => set({ toast: "Belanja tetap di Toko Cung App." }),

  changeQty: (sku, delta) =>
    set((s) => ({
      cart: s.cart
        .map((l) => (l.sku === sku ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0),
    })),

  clearCart: () => set({ cart: [] }),
  setWaypoint: (id) => set({ waypoint: id, ...(id ? { guidanceMuted: false } : {}) }),
  setGuidanceMuted: (muted) => set({ guidanceMuted: muted }),
  pushDialogue: (turn) => set((s) => ({ dialogue: [...s.dialogue, turn] })),
  setNpcThinking: (v) => set({ npcThinking: v }),

  completeOrder: (receipt) => {
    useOps.getState().queueOrder(`Order ${receipt.id} masuk — staf mulai packing`);
    set({ order: receipt, overlay: "success", cart: [] });
  },
  setToast: (msg) => set({ toast: msg }),
  setPlayerPos: (p, inside, yaw, grounded = false) =>
    set({
      playerPos: p,
      playerGrounded: grounded,
      inside,
      ...(yaw === undefined ? {} : { playerYaw: yaw }),
    }),
  requestTeleport: (p) => set({ pendingTeleport: p }),
}));

/** Dipakai AI action handler: tambah produk by SKU. */
export function addSkuToCart(sku: string) {
  const p = productBySku(sku);
  if (p) useGame.getState().addToCart(p);
}

// Debug hook (dev only): akses state dunia dari console browser.
if (import.meta.env.DEV && typeof window !== "undefined") {
  (window as unknown as { __game?: typeof useGame }).__game = useGame;
}
