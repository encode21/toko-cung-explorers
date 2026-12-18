import { FISHING_SPOT, FISHING_RADIUS } from "@/game/fishing/model";
import { KIOSK } from "./kiosk";
import { NPC_CONFIG } from "@/game/npc/population";
import { WORLD_POINTS } from "@/game/world/building/plan";
import {
  CASHIER_APPROACH,
  NAKAMA_PACKING_POS,
  NAKAMA_WAREHOUSE_POS,
  SHELVES,
  type Vec3,
} from "@/game/world/layout";
import { BENCH_SEATS } from "@/game/world/street-props";
import { BROMO_SEATS } from "@/game/bromo/places";
import { MOUNTAIN_SEATS } from "@/game/mountain/seats";
import { useHomeDesign } from "@/game/home/design-store";
import { homeInteractions } from "@/game/home/interaction-layout";

import { dynamicInteractableById } from "@/game/interactions/dynamic";

export type NpcRole =
  "kasir" | "owner" | "nakama-gudang" | "nakama-packing" | "kurir" | "pembeli" | "warga";

export interface Interactable {
  id: string;
  label: string;
  kind: "npc" | "shelf" | "cashier" | "bench" | "world" | "kiosk" | "fishing";
  position: Vec3;
  radius: number;
  /** Persona untuk AI NPC. */
  persona?: string;
  /** Peran NPC — menentukan konteks percakapan. */
  role?: NpcRole;
  /** Appearance preset shared by the world NPC and its dialogue portrait. */
  avatarId?: string | undefined;
  /** Yaw bangku (untuk duduk menghadap benar). */
  yaw?: number;
}

export const PEDESTRIAN_ROUTE: Vec3[] = [
  [-12, 0, 11],
  [10, 0, 11],
];

export const INTERACTABLES: Interactable[] = [
  ...[...MOUNTAIN_SEATS, ...BROMO_SEATS].map((seat) => ({ ...seat, kind: "bench" as const })),
  {
    id: "fishing-spot",
    label: "Fishing Spot",
    kind: "fishing",
    position: FISHING_SPOT,
    radius: FISHING_RADIUS,
  },
  { ...KIOSK, kind: "kiosk" },
  ...WORLD_POINTS.map((point) => ({ ...point, kind: "world" as const })),
  ...SHELVES.map<Interactable>((s) => ({
    id: s.id,
    label: s.label,
    kind: "shelf",
    position: s.position,
    radius: 2.6,
  })),
  {
    id: "cashier-station",
    label: "Kasir Toko Cung",
    kind: "cashier",
    position: CASHIER_APPROACH,
    radius: 1.5,
  },
  {
    id: "npc-nakama-warehouse",
    role: "nakama-gudang",
    label: "Staf Gudang",
    kind: "npc",
    position: NAKAMA_WAREHOUSE_POS,
    radius: 2.4,
    persona:
      "Staf gudang Toko Cung yang mengurus stok dan restock rak. Tahu stok mana yang menipis.",
  },
  {
    id: "npc-nakama-packing",
    role: "nakama-packing",
    label: "Staf Packing",
    kind: "npc",
    position: NAKAMA_PACKING_POS,
    radius: 2.4,
    persona: "Staf packing Toko Cung yang membungkus pesanan online dan menyerahkan ke kurir.",
  },
  ...BENCH_SEATS.filter((b) => !NPC_CONFIG.some((n) => n.seatBenchId === b.id)).map<Interactable>(
    (b) => ({
      id: b.id,
      label: b.label,
      kind: "bench",
      position: b.position,
      radius: b.radius,
      yaw: b.yaw,
    }),
  ),
];

export function interactableById(id: string): Interactable | undefined {
  if (id.startsWith("home-")) {
    const design = useHomeDesign.getState();
    if (!design.editing) {
      const seat = homeInteractions(design).seats.find((seat) => seat.id === id);
      if (seat) return seat;
    }
  }
  return INTERACTABLES.find((i) => i.id === id) ?? dynamicInteractableById(id);
}
