import { create } from "zustand";
import type { Stall } from "./places";

export const useBromoTrip = create(() => ({
  vehicleId: null as string | null,
  panorama: false,
  /** Opened from a counter or the notice board at Pos Jemplang. */
  panel: null as "rental" | "board" | "menu" | null,
  talk: null as { id: string; name: string; turn: number; text: string } | null,
  /** Sips left in the mug that the player bought. */
  sips: 0,
  ordering: false,
  /** Watching the filmed pony ride to the crater stairs. */
  horse: false,
  stall: null as Stall | null,
}));
