import { create } from "zustand";
import { useAccount } from "@/auth/useSession";
import { playVehicleDoor } from "@/game/audio/sound-palette";
import { playWarungSfx } from "@/game/audio/sfx";
import { garasiCommand } from "@/game/garasi/store";
import { tradeConnection } from "@/game/pasar/store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { takenMessage, type BarnData, type BarnPartId, type BarnSnapshot } from "./model";

type State = {
  data: BarnData | null;
  busy: boolean;
  /** performance.now() when the doors slid open in this session; the car stays on show until reload. */
  openedAt: number | null;
  panel: boolean;
};
const empty: State = { data: null, busy: false, openedAt: null, panel: false };
export const useBarn = create<State>(() => empty);

let generation = 0;
export function resetBarn() {
  generation++;
  useBarn.setState(empty);
}
export const closeBarnPanel = () => useBarn.setState({ panel: false });

async function request(action: "read" | "take" | "open", part?: BarnPartId) {
  const read = action === "read";
  if (!read && useBarn.getState().busy) return null;
  const ticket = generation;
  const user = useAccount.getState().user?.id;
  const current = () => ticket === generation && user === useAccount.getState().user?.id;
  if (!read) useBarn.setState({ busy: true });
  try {
    const next = await worldRequest<BarnSnapshot>("barn", {
      action,
      ...(part && { part }),
      ...(!read && tradeConnection()),
    });
    if (!current()) return null;
    const data = next.enabled ? next : null;
    useBarn.setState({ data });
    return data;
  } catch (e) {
    // A server without this feature simply has no parts to find.
    if (current() && !read)
      useGame.getState().setToast(e instanceof Error ? e.message : "Belum bisa. Coba lagi.");
    return null;
  } finally {
    if (current() && !read) useBarn.setState({ busy: false });
  }
}

export const loadBarn = () => request("read");
export async function takePart(id: BarnPartId) {
  const data = await request("take", id);
  if (!data) return;
  playWarungSfx("chapter");
  useGame.getState().setToast(takenMessage(data, id));
}
export async function openBarn() {
  const data = await request("open");
  if (!data?.opened) return;
  playVehicleDoor(true, 1);
  useBarn.setState({ openedAt: performance.now() });
  void garasiCommand("read");
  const ticket = generation;
  // Let the doors slide and the car be seen before the panel covers it.
  window.setTimeout(() => {
    if (ticket !== generation) return;
    playWarungSfx("chapter");
    useBarn.setState({ panel: true });
  }, 4200);
}
