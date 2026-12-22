import { create } from "zustand";
import type { FishingRod, FishTier } from "@/game/fishing/model";
import { useFishing } from "@/game/fishing/store";
import { takeEnergy } from "@/game/energy/store";
import { createId } from "@/lib/id";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { useWarung } from "@/game/warung/store";
import {
  FRUIT_REGROW_MS,
  harvestRound,
  nearTree,
  treeReady,
  KULI_TIME_MS,
  kuliExpired,
  type FruitTree,
  type KuliJob,
} from "./model";
import { timingZone } from "../timing-ring";
import { tradeConnection } from "@/game/pasar/store";
import { trackActivity } from "@/game/town-events/focus";

export type ShopRod = FishingRod & {
  price: number;
  tier: FishTier;
  waitMin: number;
  waitMax: number;
};
export interface TackleCatalog {
  rods: ShopRod[];
  ownedRods: string[];
  fishNames: Record<string, string>;
  remaining: number;
}
export interface JobsResponse {
  shop?: TackleCatalog;
  jobs: {
    basket: Record<string, number>;
    fruitValue?: number | undefined;
    regrowMs?: Record<string, number>;
    kuli: { delivered: number; endsAt: number } | null;
    fishForSale: { id: string; price: number; fishId: string; sizeCm: number; tier: FishTier }[];
  };
  paid: number;
  kas: { cash: number | null; savings: number };
}
interface EasyJobs {
  busy: boolean;
  basket: Record<string, number>;
  fruitValue?: number | undefined;
  /** Price of each unsold fish, from the server. */
  fishBag: number[];
  /** Species id of each unsold fish (same order as fishBag), for the kiosk list. */
  fishIds: string[];
  pickedAt: Record<string, number>;
  harvest: ReturnType<typeof harvestRound> | null;
  lastPickAt: number;
  kuli: KuliJob | null;
}
// Older job snapshots omit the quote. Use the original kiosk rates until refreshed.
export function fruitSaleValue(jobs: EasyJobs) {
  return (
    jobs.fruitValue ?? (jobs.basket["mangga"] ?? 0) * 3000 + (jobs.basket["rambutan"] ?? 0) * 2000
  );
}
export function fishSaleValue(jobs: EasyJobs) {
  return jobs.fishBag.reduce((sum, price) => sum + price, 0);
}
export const useEasyJobs = create<EasyJobs>(() => ({
  busy: false,
  basket: {},
  fishBag: [],
  fishIds: [],
  pickedAt: {},
  harvest: null,
  lastPickAt: 0,
  kuli: null,
}));
const toast = (m: string) => useGame.getState().setToast(m);
const rp = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

let mutationRevision = 0;
async function jobs(action: string, extra: Record<string, unknown> = {}) {
  if (useEasyJobs.getState().busy) return null;
  const read = action === "read" || action === "tackle_shop";
  const revision = read ? mutationRevision : ++mutationRevision;
  if (!read) useEasyJobs.setState({ busy: true });
  try {
    const r = await worldRequest<JobsResponse>("jobs", {
      action,
      requestId: createId(),
      ...extra,
      // The quest pose stays stuck after flying or driving far, so trades prove the live position.
      ...(read ? {} : tradeConnection()),
    });
    if (revision !== mutationRevision) return null;
    takeEnergy(r);
    const { cash } = r.kas;
    useWarung.setState(({ data }) =>
      data
        ? {
            data: {
              ...data,
              savings: r.kas.savings ?? data.savings,
              warung: data.warung && cash != null ? { ...data.warung, cash } : data.warung,
            },
          }
        : {},
    );
    const now = Date.now();
    useEasyJobs.setState((s) => ({
      basket: r.jobs.basket,
      fruitValue: r.jobs.fruitValue,
      pickedAt: r.jobs.regrowMs
        ? Object.fromEntries(
            Object.entries(r.jobs.regrowMs).map(([id, ms]) => [id, now - FRUIT_REGROW_MS + ms]),
          )
        : s.pickedAt,
      fishBag: r.jobs.fishForSale.map((f) => f.price),
      fishIds: r.jobs.fishForSale.map((f) => f.fishId),
      kuli: r.jobs.kuli && {
        startedAt: r.jobs.kuli.endsAt - KULI_TIME_MS,
        done: r.jobs.kuli.delivered,
        carrying: s.kuli?.done === r.jobs.kuli.delivered && s.kuli.carrying,
      },
    }));
    return r;
  } catch (e) {
    if (["buy_rod", "sell_selected", "tackle_shop"].includes(action)) throw e;
    if (!read) toast(e instanceof Error ? e.message : "Gagal, coba lagi.");
    return null;
  } finally {
    if (!read) {
      mutationRevision++;
      useEasyJobs.setState({ busy: false });
    }
  }
}
export async function tackleRequest(
  action: "tackle_shop" | "buy_rod" | "sell_selected",
  extra: Record<string, unknown> = {},
) {
  const result = await jobs(action, extra);
  if (!result?.shop) throw new Error("Toko belum siap. Coba lagi.");
  return { ...result, shop: result.shop };
}
export const loadJobs = () => jobs("read");

export async function pickFruit(tree: FruitTree) {
  const { busy, harvest, pickedAt } = useEasyJobs.getState();
  const now = Date.now();
  if (busy || !nearTree(useGame.getState().playerPos, tree) || !treeReady(pickedAt[tree.id], now))
    return;
  if (harvest?.tree !== tree) {
    useEasyJobs.setState({ harvest: harvestRound(tree, now) });
    return;
  }
  useEasyJobs.setState({ harvest: null });
  const zone = timingZone(harvest, now);
  if (zone !== "green") {
    toast(zone === "yellow" ? "Hampir! Petik di hijau." : "Buah terlepas. Coba petik lagi.");
    return;
  }
  const r = await jobs("pick", { treeId: tree.id });
  if (!r) {
    void loadJobs();
    return;
  }
  const picked = Date.now();
  useEasyJobs.setState((s) => ({
    pickedAt: r.jobs.regrowMs ? s.pickedAt : { ...s.pickedAt, [tree.id]: picked },
    lastPickAt: picked,
  }));
  toast(`${tree.fruit} dipetik · ${r.jobs.basket[tree.fruit.toLowerCase()]} di keranjang`);
}
export async function sellFruit() {
  const r = await jobs("sell_fruit");
  if (r) toast(`Buah terjual +${rp(r.paid)}`);
}
export async function sellFish() {
  const r = await jobs("sell_fish");
  if (r) toast(`Ikan terjual +${rp(r.paid)}`);
}
export async function startKuli() {
  if (await jobs("kuli_start")) {
    trackActivity("kuli");
    toast("Kuli angkut: ambil karung di truk, antar ke kios yang bertanda");
  }
}
export function pickupKarung() {
  useEasyJobs.setState((s) => ({ kuli: s.kuli && { ...s.kuli, carrying: true } }));
}
export async function dropKarung() {
  const r = await jobs("kuli_deliver");
  if (r) toast(r.jobs.kuli ? `Antar sukses +${rp(r.paid)}` : `Kerja selesai! +${rp(r.paid)}`);
}
export async function cancelKuli() {
  const r = await jobs("kuli_cancel");
  if (r) toast("Kerja kuli dibatalkan. Upah yang sudah diterima tetap tersimpan.");
  return !!r;
}
export function tickKuli() {
  const job = useEasyJobs.getState().kuli;
  if (job && kuliExpired(job, Date.now())) {
    useEasyJobs.setState({ kuli: null });
    toast("Waktu habis, kerja kuli dibatalkan");
  }
}
/** Avatar clip for the local player while an easy job is active. */
export function easyJobAnimation() {
  const s = useEasyJobs.getState();
  if (Date.now() - s.lastPickAt < 900) return "PickItem";
  return s.kuli?.carrying ? "CarryBox" : undefined;
}

// A fresh catch is stored by the server: reload so it shows up for sale at the fish stall.
let lastCast = "";
useFishing.subscribe((s) => {
  const cast = s.data?.cast;
  if (cast?.status !== "caught" || !s.data?.catch || cast.id === lastCast) return;
  lastCast = cast.id;
  void loadJobs();
});
