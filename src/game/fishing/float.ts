import { coastalCast } from "./coast.ts";
import { fishingExtraSpot, type FishTier, type FishingCast } from "./model.ts";

export const glow: Partial<Record<FishTier, string>> = {
  Rare: "#65caff",
  Epic: "#c692ff",
  Legendary: "#ffce56",
};
const ranks = { Basic: 0, Uncommon: 1, Rare: 2, Epic: 3, Legendary: 4 };
export function shadowLength(tier: FishTier, size: number) {
  return 0.56 + 0.105 * ranks[tier] + 0.012 * Math.min(size, 130);
}
export const escapeMs = 950;
// A late tap during the escape must not spend energy on a new cast.
export function escapeProgress(cast: FishingCast, receivedAt: number, now: number) {
  const start = cast.status === "missed" ? receivedAt : cast.expiresAt;
  return clamp01((now - start) / escapeMs);
}
export const castMs = 740;
export function fightMs(tier: FishTier) {
  return 1350 + 550 * ranks[tier];
}
export const flightMs = 910;
export const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

// Each pass touches the float on a different bearing, then retreats. Only biteAt can start a strike.
export function approach(cast: FishingCast, now: number) {
  const shadow = cast.shadow!;
  const remaining = cast.biteAt - now;
  const interval = 1800;
  const start = cast.biteAt - (shadow.taps + 1) * interval;
  const t = clamp01((now - start) / (cast.biteAt - start)) * (shadow.taps + 1);
  const pass = Math.min(shadow.taps, Math.floor(t));
  const u = t - pass;
  const distance = pass === 0 ? (1 - u) ** 2 * 2.4 : Math.sin(u * Math.PI) ** 2 * 1.07;
  const contact = Math.round(t) <= shadow.taps && t >= 0.9 && Math.abs(t - Math.round(t)) < 0.095;
  return {
    angle: t * 2.38 + shadow.sizeCm,
    distance,
    contact,
    pass: Math.round(t),
    fade: clamp01((now - start) / 380),
    visible: now >= start && remaining >= 0,
  };
}
export function fishingSite(x: number, z: number) {
  const pond = fishingExtraSpot();
  if (!pond || Math.hypot(pond[0] - x, pond[2] - z) >= 4) return coastalCast(x, z);
  const dx = pond[0] + 6.2 - x,
    dz = pond[2] - z;
  return { yaw: Math.atan2(dx, dz), distance: Math.hypot(dx, dz) };
}
