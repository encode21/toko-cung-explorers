import { create } from "zustand";
import { useAccount } from "@/auth/useSession";
import { command as syncGame } from "@/game/core/store";
import { loadJobs } from "@/game/easyjobs/store";
import { useGang } from "@/game/gang/store";
import { useWarung } from "@/game/warung/store";
import { createId } from "@/lib/id";
import { worldRequest, WorldApiError } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import {
  nearestPlot,
  shopPosition,
  SHOP_REACH,
  type KebunCommand,
  type KebunSnapshot,
} from "./model";

type KebunState = {
  panel: "shop" | number | null;
  equipped: string | null;
  data: KebunSnapshot | null;
  error: string | null;
  busy: boolean;
  now: number;
};
const initial: KebunState = {
  panel: null,
  equipped: null,
  data: null,
  error: null,
  busy: false,
  now: 0,
};
export const useKebun = create<KebunState>(() => initial);
let generation = 0;
let clockOffset = 0;
let retry: { key: string; requestId: string } | null = null;
export function resetKebun() {
  generation++;
  retry = null;
  useKebun.setState(initial);
}
export function tickGarden() {
  const { data, now } = useKebun.getState();
  if (data?.plots.some((p) => p?.readyAt != null && p.readyAt > now))
    useKebun.setState({ now: Date.now() + clockOffset });
}
export function closeKebun() {
  useKebun.setState({ panel: null, error: null });
}
export function equipSeed(crop: string) {
  const { busy, data, panel } = useKebun.getState();
  if (busy || typeof panel !== "number" || !data?.seeds[crop]) return;
  useKebun.setState({ panel: null, equipped: crop, error: null });
}
export function putAwaySeed() {
  useKebun.setState({ equipped: null });
}
export function openKebun(panel: "shop" | number) {
  useKebun.setState({ panel, equipped: null, error: null });
  if (panel === "shop" && useGame.getState().waypoint === "gang-kebun")
    useGame.getState().setWaypoint(null);
  void loadKebun();
}
export function guideToShop() {
  closeKebun();
  useGame.getState().setWaypoint("gang-kebun");
  useGame.getState().setToast("Ikuti penanda ke Toko Benih & Panen di seberang halte Kampung.");
}
function stillInReach(action: KebunCommand) {
  const { data, inside } = useGang.getState();
  const { playerPos: pos, pendingTeleport } = useGame.getState();
  if (!data || data.gang !== inside || pendingTeleport) return false;
  if ("plot" in action)
    return nearestPlot(data, pos, useKebun.getState().data)?.index === action.plot;
  const [x, y, z] = shopPosition(data.layout);
  return Math.hypot(x - pos[0], z - pos[2]) <= SHOP_REACH && Math.abs(y - pos[1]) < 1.8;
}
async function request(action?: KebunCommand) {
  const s = useKebun.getState();
  if (s.busy) return false;
  if (
    action?.action === "plant" &&
    (action.crop !== s.equipped || !s.data?.seeds[action.crop] || s.data.plots[action.plot])
  )
    return false;
  const ticket = generation;
  const user = useAccount.getState().user?.id;
  const current = () => ticket === generation && user === useAccount.getState().user?.id;
  useKebun.setState({ busy: true, error: null });
  try {
    let payload: Record<string, unknown> = { action: "state" };
    if (action) {
      // A retry after a lost purchase response must use the original idempotency key.
      const key = JSON.stringify(action);
      if (retry?.key !== key) retry = { key, requestId: createId() };
      payload = { ...action, requestId: retry.requestId };
      await syncGame("pose");
      if (!current()) return false;
      if (!stillInReach(action))
        throw new WorldApiError(422, "Dekati kembali petak atau toko untuk melanjutkan.");
    }
    const data = await worldRequest<KebunSnapshot>("kebun", payload).catch(async (error) => {
      // Pose updates are rate-limited to one per second. Players may just have
      // reached the counter or crossed over from an adjacent bed.
      if (
        !action ||
        !(error instanceof WorldApiError) ||
        error.status !== 422 ||
        !/^(Tunggu posisi tersinkron|Dekati toko benih|Dekati petak)/.test(error.message)
      )
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 1050));
      if (!current() || !stillInReach(action)) throw error;
      await syncGame("pose");
      if (!current() || !stillInReach(action)) throw error;
      return worldRequest<KebunSnapshot>("kebun", payload);
    });
    if (!current()) return false;
    clockOffset = data.serverTime - Date.now();
    useKebun.setState((state) => ({
      data,
      now: data.serverTime,
      equipped: state.equipped && data.seeds[state.equipped] ? state.equipped : null,
    }));
    if (action) {
      retry = null;
      if (action.action === "buy" || action.action === "sell") {
        const { cash } = data.kas;
        if (cash != null)
          useWarung.setState((w) =>
            w.data?.warung ? { data: { ...w.data, warung: { ...w.data.warung, cash } } } : w,
          );
        void loadJobs();
      }
      if (action.action === "harvest") {
        const id = s.data?.plots[action.plot]?.crop;
        const crop = data.catalog.find((c) => c.id === id);
        if (crop)
          useGame
            .getState()
            .setToast("Panen +" + crop.yield + " " + crop.name + " · Jual di Toko Benih & Panen.");
      }
    }
    return true;
  } catch (e) {
    if (!current()) return false;
    if (action && e instanceof WorldApiError && e.status < 500) retry = null;
    const error = e instanceof Error ? e.message : "Kebun belum bisa dimuat. Coba lagi.";
    useKebun.setState({ error });
    if (action && useKebun.getState().panel == null) useGame.getState().setToast(error);
    return false;
  } finally {
    if (current()) useKebun.setState({ busy: false });
  }
}
export const loadKebun = () => request();
export const transactKebun = (action: KebunCommand) => request(action);
