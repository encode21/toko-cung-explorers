export type CrossingPhase = {
  readonly vehicle: "green" | "amber" | "red";
  readonly pedestrian: "stop" | "walk";
};

const drive = { vehicle: "green", pedestrian: "stop" } as const;
const slow = { vehicle: "amber", pedestrian: "stop" } as const;
const clear = { vehicle: "red", pedestrian: "stop" } as const;
const walk = { vehicle: "red", pedestrian: "walk" } as const;
/** One green for each road: 10 s of red on Jalan Utama, 12 s across it. */
const round = 19_000,
  walkAt = 4 * round,
  cycle = walkAt + 15_000;

/** Includes the time for the last pedestrian to reach the far curb. */
export const pedestrianClearance = (nowMs: number) => nowMs % cycle >= walkAt;

/** Adjacent crossings share a clock; perpendicular roads never receive green together.
 * Pedestrians get every fourth round, so ordinary reds stay short. */
export function crossingPhase(nowMs: number, axis: "x" | "z" = "x"): CrossingPhase {
  const elapsed = nowMs % cycle;
  if (elapsed >= walkAt)
    // After the walk light, allow a pedestrian already crossing the 4-lane road to reach the far curb.
    return elapsed < walkAt + 2_500 ? walk : clear;
  const t = elapsed % round;
  if (t < 7_000) return axis === "x" ? drive : clear;
  if (t < 9_000) return axis === "x" ? slow : clear;
  if (t < 10_500) return clear;
  if (t < 15_500) return axis === "z" ? drive : clear;
  if (t < 17_500) return axis === "z" ? slow : clear;
  return clear;
}
