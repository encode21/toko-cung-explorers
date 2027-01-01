import { create } from "zustand";
import { syncMobilityPosition } from "@/game/mobility/store";
import { syncWallet } from "@/game/bromo/actions";
import { playWarungSfx } from "@/game/audio/sfx";
import { connectionId, useChannels } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import type { TimingTarget } from "@/game/timing-ring";
import { PATCH_PRICE, type Workshop } from "./places";
import type { RoadEvent } from "./events";

export type Parcel = { from: string; to: string; pay: number; until: number };
type State = {
  parcel: Parcel | null;
  cash: number | null;
  savings: number;
  paid?: number;
  /** The incident window that was paid for. */
  window?: number;
};
type Patch = { job: "own" | "help"; round: number; start: number; target: TimingTarget };
export const PATCH_ROUNDS = 3;

export const useRoadside = create(() => ({
  /** Own vehicle with a punctured tyre. Lasts until it is patched or the game reloads. */
  flat: null as string | null,
  patch: null as Patch | null,
  parcel: null as Parcel | null,
  busy: false,
  /** Riders this player already got moving: "site:window". */
  helped: [] as string[],
  helping: null as RoadEvent | null,
}));
export const eventKey = (e: RoadEvent) => `${e.site.id}:${e.window}`;

async function send(data: Record<string, unknown>, locate = true) {
  const room = useChannels.getState().lease?.channel;
  if (!room) throw new Error("Koneksi belum tersambung.");
  if (locate && (await syncMobilityPosition())?.channel !== room)
    throw new Error("Posisi belum tersambung. Coba lagi sebentar.");
  const r = await worldRequest<State>("roadside", { ...data, room, connectionId });
  useRoadside.setState({ parcel: r.parcel });
  return r;
}

/** One request at a time, with the server's own words on failure. */
async function run(
  data: Record<string, unknown>,
  done: (r: State) => string | void,
  fail?: () => void,
) {
  if (useRoadside.getState().busy) return;
  useRoadside.setState({ busy: true });
  const toast = useGame.getState().setToast;
  try {
    const r = await send(data);
    syncWallet(r);
    const message = done(r);
    if (message) toast(message);
  } catch (e) {
    fail?.();
    toast(e instanceof Error ? e.message : "Belum berhasil. Coba lagi.");
  } finally {
    useRoadside.setState({ busy: false });
  }
}
const money = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

export const readRoadside = () => void send({ action: "read" }, false).catch(() => undefined);
export const payPatch = (shop: Workshop) =>
  run({ action: "patch", workshop: shop.id, amount: PATCH_PRICE }, () => {
    useRoadside.setState({ flat: null, patch: null });
    playWarungSfx("cash");
    return "Ban sudah ditambal. Hati-hati di jalan!";
  });
export const takeParcel = (stall: string) =>
  run({ action: "take", stall }, ({ parcel }) => {
    return parcel
      ? `Titipan diterima. Antar sebelum 30 menit, upahnya ${money(parcel.pay)}.`
      : undefined;
  });
export const dropParcel = () => run({ action: "drop" }, () => "Titipan dikembalikan ke warga.");
export const deliverParcel = (stall: string) =>
  run({ action: "deliver", stall }, ({ paid }) => {
    playWarungSfx("cash");
    return `Titipan sampai! Upah ${money(paid ?? 0)} masuk.`;
  });

function ring(job: Patch["job"], round: number): Patch {
  const start = Date.now();
  const greenAt = start + 900 + Math.random() * 1000;
  return { job, round, start, target: { greenAt, tolerance: 130, expiresAt: start + 2400 } };
}
export const startPatch = (event?: RoadEvent) =>
  useRoadside.setState({ patch: ring(event ? "help" : "own", 0), helping: event ?? null });
export const stopPatch = () => useRoadside.setState({ patch: null, helping: null });

/** A press in green moves to the next step. Anything else repeats the step. */
export function pressPatch(now = Date.now()) {
  const { patch, helping } = useRoadside.getState();
  if (!patch) return;
  const hit = Math.abs(now - patch.target.greenAt) <= patch.target.tolerance;
  if (!hit || patch.round + 1 < PATCH_ROUNDS) {
    useRoadside.setState({ patch: ring(patch.job, patch.round + (hit ? 1 : 0)) });
    return;
  }
  useRoadside.setState({ patch: null, helping: null });
  if (!helping) {
    useRoadside.setState({ flat: null });
    useGame.getState().setToast("Tambalan darurat terpasang. Lanjut jalan!");
    return;
  }
  void run({ action: "help", site: helping.site.id }, ({ paid, window = helping.window }) => {
    useRoadside.setState(({ helped }) => ({
      helped: [...helped, eventKey({ ...helping, window })],
    }));
    playWarungSfx("cash");
    return `Makasih, Mas! Motornya jalan lagi. Kamu diberi ${money(paid ?? 0)}.`;
  });
}
/** A ring that nobody pressed starts over. */
export function repeatPatch() {
  const { patch } = useRoadside.getState();
  if (patch && Date.now() > patch.target.expiresAt)
    useRoadside.setState({ patch: ring(patch.job, patch.round) });
}
