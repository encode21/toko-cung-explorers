import type { PrologData, PrologStep } from "./types";

/** Remembers on this device that a guest finished the prolog, so the registered account can skip the replay. */
const KEY = "tc:guest-prolog-done";
const BEFORE_PATH: Record<number, PrologStep[]> = {
  1: ["meet", "book", "reveal", "map"],
  2: ["wake", "window", "box", "phone"],
};
export const beforePath = (d: Pick<PrologData, "version" | "step">) =>
  !!BEFORE_PATH[d.version]?.includes(d.step);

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
