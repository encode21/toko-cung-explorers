export type CrossingPhase = {
  readonly vehicle: "green" | "amber" | "red";
  readonly pedestrian: "stop" | "walk";
};

const drive = { vehicle: "green", pedestrian: "stop" } as const;
const slow = { vehicle: "amber", pedestrian: "stop" } as const;
const clear = { vehicle: "red", pedestrian: "stop" } as const;
const walk = { vehicle: "red", pedestrian: "walk" } as const;
/** One green for each road: 12 s of red on Jalan Utama, 16 s on the roads across it. */
const round = 24_000,
  walkAt = 3 * round,
  cycle = walkAt + 15_000;

/** Adjacent crossings share a clock; perpendicular roads never receive green together.
 * Pedestrians get every third round, so ordinary reds stay short. */
export function crossingPhase(nowMs: number, axis: "x" | "z" = "x"): CrossingPhase {
  const elapsed = nowMs % cycle;
  if (elapsed >= walkAt)
    // After the walk light, allow a pedestrian already crossing the 4-lane road to reach the far curb.
    return elapsed < walkAt + 2_500 ? walk : clear;
  const t = elapsed % round;
  if (t < 10_000) return axis === "x" ? drive : clear;
  if (t < 12_000) return axis === "x" ? slow : clear;
  if (t < 14_000) return clear;
  if (t < 20_000) return axis === "z" ? drive : clear;
  if (t < 22_000) return axis === "z" ? slow : clear;
  return clear;
}
