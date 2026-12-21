import { create } from "zustand";
import type { MealPose } from "../avatar/meal";
import type { CampSite } from "./camping";
import type { Stall } from "./places";

export const useBromoTrip = create(() => ({
  vehicleId: null as string | null,
  panorama: false,
  campDraft: null as { color: string; turn: number; site?: CampSite; error?: string } | null,
  panel: null as "home" | "rental" | "board" | "menu" | "horse" | "checkpoint" | "seats" | null,
  talk: null as { id: string; name: string; turn: number; text: string } | null,
  portions: [] as { meal: MealPose; left: number }[],
  ordering: false,
  orderError: "",
  /** Watching the ride between the parking area and the crater stairs. */
  horse: false,
  stall: null as Stall | null,
}));

// Show just the newest dish on the HUD. Previous orders return when it's finished.
export function serveMeal(meal: MealPose, count: number) {
  useBromoTrip.setState(({ portions }) => ({
    portions: [
      { meal, left: count + (portions.find((p) => p.meal === meal)?.left ?? 0) },
      ...portions.filter((p) => p.meal !== meal),
    ],
  }));
}
