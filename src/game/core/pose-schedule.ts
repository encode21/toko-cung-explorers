type Position = readonly number[];

/** Checked every 500 ms: walkers report every 2.5 s, players standing still every 4.5 s. */
export const POSE_TICK_MS = 500;
const MOVING_MS = 2250;
// The server needs a pose under 8 s old, and counts VISIT missions only from poses at most 5 s apart.
const STILL_MS = 4250;

/** `saved` is the last position the server accepted, or null after a failed report. */
export function poseDue(age: number, saved: Position | null, now: Position, arrived = false) {
  // A completed teleport takes priority, respecting the server's one-second minimum.
  if (arrived) return age >= 1250;
  const still = !!saved && now.every((v, i) => Math.abs(v - saved[i]!) < 0.25);
  return age >= (still ? STILL_MS : MOVING_MS);
}
