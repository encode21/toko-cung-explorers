import { useMobility } from "@/game/mobility/store";
import { bikeModel } from "@/game/vehicles/model";
export { attachRiderGear } from "./rider-gear-fit";

export interface RiderStyle {
  jacket?: { id?: string; color: string; trim: string } | null;
  helmet?: { id?: string; color: string; shape: "half" | "full" } | null;
}
/** Everyone on a motor wears a helmet; the Garasi one replaces this plain white. */
const DEFAULT_HELMET = { color: "#f1f1ec", shape: "half" } as const;

/** Gear key for a player seated on a bike, "" otherwise (a string keeps the selector stable). */
export function useRiderGear(id?: string) {
  return useMobility((s) => {
    const v = id ? s.vehicles?.find((v) => v.occupants.some((o) => o.connectionId === id)) : null;
    const seat = v?.occupants.find((o) => o.connectionId === id && o.status === "active");
    if (!v || !seat || !bikeModel(v.model)) return "";
    return JSON.stringify({
      helmet: seat.style?.helmet ?? DEFAULT_HELMET,
      jacket: seat.style?.jacket ?? null,
    });
  });
}
