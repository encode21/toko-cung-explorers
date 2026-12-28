import type { FishingCast, FishTier } from "./model";

// Older float snapshots only specify the fish tier. Shadow taps are nibbles, not pulls.
const tapsByTier: Record<FishTier, number> = {
  Basic: 4,
  Uncommon: 5,
  Rare: 6,
  Epic: 7,
  Legendary: 8,
};
const minTapMs = 70;

export function reelTarget(cast: FishingCast) {
  return cast.reelTarget ?? tapsByTier[cast.shadow?.tier ?? "Basic"];
}

export function reelTap(cast: FishingCast, previous: readonly number[], pulledAt: number) {
  const last = previous.at(-1);
  const target = reelTarget(cast);
  if (
    !cast.shadow ||
    cast.status !== "waiting" ||
    pulledAt < cast.biteAt ||
    pulledAt > cast.expiresAt ||
    previous.length >= target ||
    (last !== undefined && pulledAt - last < minTapMs)
  )
    return null;
  const tapTimes = [...previous, pulledAt];
  return { tapTimes, complete: tapTimes.length === target };
}
