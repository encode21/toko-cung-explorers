/** Teman kecil yang menemani pemain baru. Drawn on this client only; other players do not see him. */
export const COMPANION_NAME = "Benni";

const CONFUSED = 7;
/** Pause before he offers help again. */
const QUIET = 26;
export const ARRIVED = 3;

export interface Watch {
  key: string | null;
  /** Closest the player has been to the goal since the last hint. */
  best: number;
  lost: number;
  arrived: boolean;
}
export const createWatch = (): Watch => ({ key: null, best: Infinity, lost: 0, arrived: false });

/**
 * Says when the player seems lost: seconds without getting closer to the goal.
 * Walking elsewhere counts slower than standing still, so a detour around a block stays quiet.
 * `distance` is null when the next step is not a place on the map.
 */
export function watchPlayer(
  w: Watch,
  key: string,
  distance: number | null,
  moving: boolean,
  dt: number,
): "far" | "near" | null {
  if (key !== w.key) Object.assign(w, createWatch(), { key });
  if (distance !== null && distance < w.best - 1) {
    w.best = distance;
    w.lost = Math.min(w.lost, 0);
  }
  w.lost += dt * (moving ? 0.5 : 1);
  // Without a route the player may simply be exploring.
  if (w.lost < CONFUSED * (distance === null ? 2 : 1)) return null;
  const near = distance !== null && distance < ARRIVED;
  // Someone busy at the destination is not lost; tell them once.
  if (near && w.arrived) return null;
  if (near) w.arrived = true;
  w.lost = -QUIET;
  w.best = distance ?? Infinity;
  return near ? "near" : "far";
}
/** How long the "?" pulses, and how long an answer stays. */
export const HINT_SECONDS = 8;

/** Bubble size, and the HUD corners it must stay out of (px); keep the width in step with companion.css. */
const WIDTH = 180;
const HEIGHT = 84;
const LEFT = 270;
const RIGHT = 285;
const CORNER = 178;
const STICK = 155;
/** How far the tail can lean while the bubble still reads as his. */
const LEAN = 72;
export interface BubbleSpot {
  /** Bottom centre of the bubble. */
  x: number;
  y: number;
  /** Where the tail points, and how far it leans from the middle. */
  tail: "down" | "up" | "none";
  lean: number;
}
/** Above his head at (x, y), or over his own body from `chest` down when the HUD is up there. */
export function bubbleSpot(
  x: number,
  y: number,
  chest: number,
  behind: boolean,
  width: number,
  height: number,
): BubbleSpot {
  if (behind || x < 0 || x > width) return { x: width / 2, y: CORNER, tail: "none", lean: 0 };
  const bottom = Math.min(height - 70, Math.max(HEIGHT + 12, y - 8));
  const corner = bottom - HEIGHT < CORNER;
  const from = (corner ? LEFT : 8) + WIDTH / 2,
    to = width - (corner ? RIGHT : 8) - WIDTH / 2;
  const cx = Math.min(to, Math.max(from, x));
  if (Math.abs(x - cx) <= LEAN) return { x: cx, y: bottom, tail: "down", lean: x - cx };
  // Outward from the middle, where the player stands, but off the joystick and the action button.
  const out = x < width / 2 ? -40 : 40;
  const free = Math.min(width - STICK - WIDTH / 2, Math.max(STICK + WIDTH / 2, x + out));
  const under = Math.min(x + LEAN, Math.max(x - LEAN, free));
  return {
    x: Math.min(width - WIDTH / 2, Math.max(WIDTH / 2, under)),
    y: Math.min(height - 56, Math.max(CORNER, chest) + HEIGHT),
    tail: "up",
    lean: x - under,
  };
}

/** Bottom centre of the small "?" button: above his head, or on his body when the HUD is up there. */
export function askSpot(x: number, y: number, chest: number, width: number): [number, number] {
  const hud = y - 44 < CORNER && (x < LEFT || x > width - RIGHT);
  return [x, hud ? Math.max(CORNER, chest) + 44 : y];
}
