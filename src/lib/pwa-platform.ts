/** Import-free install helpers (unit-tested). iOS has no install API: only Share → Add to Home Screen. */
export type InstallPlatform = "ios" | "ios-inapp" | "other";

/** In-app browsers (Threads = "Barcelona", Instagram, Facebook, LINE, X, TikTok) cannot add to the home screen. */
const IN_APP = /FBAN|FBAV|Instagram|Barcelona|Line\/|Twitter|TikTok|musical_ly/i;

export function installPlatform(ua: string, touchPoints: number): InstallPlatform {
  // iPadOS reports a Mac user agent; touch support tells them apart.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  if (!ios) return "other";
  return IN_APP.test(ua) ? "ios-inapp" : "ios";
}

export const DISMISS_DAYS = 7;

/** Stored value: "installed", or the epoch ms until which "Nanti" hides the card. */
export function installCardHidden(stored: string | null, now: number) {
  if (stored === "installed") return true;
  const until = Number(stored);
  return Number.isFinite(until) && until > now;
}
