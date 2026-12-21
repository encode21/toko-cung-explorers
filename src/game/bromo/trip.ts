import { create } from "zustand";
import type { CampSite } from "./camping";
import type { Stall } from "./places";

export const useBromoTrip = create(() => ({
  vehicleId: null as string | null,
  panorama: false,
  campDraft: null as { color: string; turn: number; site?: CampSite; error?: string } | null,
  panel: null as "home" | "rental" | "board" | "menu" | "horse" | "checkpoint" | "seats" | null,
  talk: null as { id: string; name: string; turn: number; text: string } | null,
  /** Sips left in the mug that the player bought. */
  sips: 0,
  ordering: false,
  orderError: "",
  /** Watching the ride between the parking area and the crater stairs. */
  horse: false,
  stall: null as Stall | null,
}));
