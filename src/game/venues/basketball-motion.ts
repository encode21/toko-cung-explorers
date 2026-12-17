import type { Athlete, Match } from "./sports";

// Both teams use the same basket. Keep the horizon level and pan with the
// ball, leaving the arc, the nearest player and the clock over the rim in shot.
export function basketballCamera(
  players: Athlete[],
  me: Athlete,
  ball: Match["ball"],
  aspect: number,
) {
  const near = Math.max(...players.map((p) => p.z));
  const width = Math.max(0, 1.82 / aspect - 1);
  const offset = Math.max(0, near + 4.35);
  const push = Math.min(2.35, Math.max(0, -near - 4.35) * 0.58);
  // Near the camera, keep the controlled athlete clear of both thumb zones
  // even when the ball crosses to the opposite wing.
  const pan = (ball.x * 0.31 + me.x * 0.24) / (1 + width);
  const close = Math.min(1, Math.max(0, (me.z + 11.5) / 4));
  const limit = aspect * 0.96;
  const x = pan + close * Math.sign(me.x - pan) * Math.max(0, Math.abs(me.x - pan) - limit);
  const focusX = x * 0.84;
  let z = 1.35 + offset * 1.07 - push + width * 6.9;
  // Pull back on wide passes so the opposite wing remains visible.
  for (const p of players) z = Math.max(z, p.z + (Math.abs(p.x - x) + 0.58) / (0.5 * aspect) - 0.3);
  const height = 4.58 + offset * 0.19 - push * 0.17 + width * 2.7;
  const pitch = Math.atan2(height - 4.65, z + 12.88) + 0.32;
  return { x, z, height, focusX, focusY: height - (z + 7.8) * Math.tan(pitch) };
}

export function basketballJump(p: Athlete, remaining: number) {
  const shot = p.stroke === "shot" || p.stroke === "layup";
  if (!shot && p.stroke !== "board" && p.stroke !== "block") return 0;
  const phase = Math.min(1, remaining / (shot ? 22 : 21));
  const height = p.stroke === "shot" ? 0.48 : 0.79;
  return 4 * phase * (1 - phase) * height;
}

export const basketballTime = (seconds: number) =>
  Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
