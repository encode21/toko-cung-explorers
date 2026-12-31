import { create } from "zustand";
import { createId } from "@/lib/id";
import { worldRequest, WorldApiError } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { askRest, parseEnergy, type Energy, type Nap } from "./model";

export const useEnergy = create<
  Energy & { enabled: boolean; sleepChoice: boolean; nap: Nap | null; rest: boolean }
>(() => ({
  value: 100,
  max: 100,
  tired: false,
  enabled: false,
  sleepChoice: false,
  nap: null,
  rest: false,
}));
export function clearEnergy() {
  useEnergy.setState({
    value: 100,
    max: 100,
    tired: false,
    enabled: false,
    nap: null,
    rest: false,
  });
}
/** Picks `energy` off any response; asks the player to rest each time they reach a worse stage. */
export function takeEnergy(response: unknown) {
  const e = parseEnergy(response);
  if (!e) return;
  useEnergy.setState((before) => ({ ...e, enabled: true, rest: askRest(before, e) }));
}
/** Resolves false only when blocked (409, toasted); a missing endpoint or enabled:false hides the bar and allows. */
export async function energyCommand(
  action: "read" | "spend" | "sleep" | "nap_start" | "nap_end",
  extra: { kind?: "job_kuli" | "job_petik" | "job_jual" } = {},
) {
  try {
    const r = await worldRequest<{ enabled?: boolean; energy?: Energy; nap?: Nap | null }>(
      "energy",
      {
        action,
        requestId: createId(),
        ...extra,
      },
    );
    if (r.enabled === false) clearEnergy();
    else {
      takeEnergy(r);
      if (r.nap !== undefined) useEnergy.setState({ nap: r.nap });
    }
    return true;
  } catch (e) {
    if (e instanceof WorldApiError && e.status === 409) {
      useGame.getState().setToast(e.message);
      return false;
    }
    if (e instanceof WorldApiError && e.status === 404) clearEnergy();
    return true;
  }
}
