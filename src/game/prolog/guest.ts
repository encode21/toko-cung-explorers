import type { PrologStep } from "./types";

/** Remembers on this device that a guest finished the prolog, so the registered account can skip the replay. */
const KEY = "tc:guest-prolog-done";
const BEFORE_PATH: PrologStep[] = [
  "meet",
  "book",
  "reveal",
  "map",
  "wake",
  "window",
  "box",
  "phone",
  "gang",
  "koko",
];
export const beforePath = (step: PrologStep) => BEFORE_PATH.includes(step);

// Blocked storage (private mode) only means the new account sees the opening again.
export function rememberGuestProlog() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // See above.
  }
}
export function finishedAsGuest() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
export function forgetGuestProlog() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // See above.
  }
}
