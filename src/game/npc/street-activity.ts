import type { AvatarAnimation } from "../avatar/avatar-source.ts";

export type Routine = "commute" | "exercise" | "shop" | "delivery" | "pit";

/** Choose a gesture or gait for each leg and stop of the trip. */
export function streetActivity(
  routine: Routine,
  returning: boolean,
  stoppedFor: number,
  minutes: number,
  lap: number,
): AvatarAnimation {
  const moving = stoppedFor < 0;
  const early = minutes >= 300 && minutes < 600;
  const evening = minutes >= 960 && minutes < 1140;
  if (routine === "delivery" || routine === "pit") {
    // Lift before leaving the counter. Lower the load after reaching the far end.
    if (moving) return returning ? "Walk" : "CarryBox";
    if (returning && stoppedFor > 3) return "CarryBox";
    if (!returning && stoppedFor < 0.55) return "CarryBox";
    if (routine === "pit" && returning) return "Checkout";
    if (!returning && lap % 2) return stoppedFor < 2 ? "PickItem" : "UsePhone";
    return returning ? "PickItem" : "UsePhone";
  }
  if (routine === "exercise" && (early || evening)) {
    if (moving) return "Run";
    if (returning) return lap % 2 ? "UsePhone" : "Idle";
    return stoppedFor < 2.6 ? "Drink" : "Idle";
  }
  if (moving) return "Walk";
  if (routine === "shop") {
    if (minutes < 420 || minutes >= 1260) return returning ? "Idle" : "UsePhone";
    if (returning) return lap % 2 ? "UsePhone" : "Drink";
    if (stoppedFor >= 1.75) return lap % 2 ? "Idle" : "PickItem";
    return lap % 2 ? "UsePhone" : "Wave";
  }
  if (returning) return lap % 2 ? "Wave" : "Idle";
  if (lap % 3 === 2 && stoppedFor > 1.6) return "Wave";
  return minutes >= 660 && minutes < 900 ? "Drink" : "UsePhone";
}
