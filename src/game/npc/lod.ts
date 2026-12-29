/** Pure near/far LOD selection for NPC avatars: hysteresis, cap, nearest-first. */
export const LOD_ENTER = 12;
export const LOD_LEAVE = 15;

export type LodTier = "LOW" | "MEDIUM" | "HIGH";
export function lodCap(tier: LodTier, constrained = false, tablet = false, sharp = true) {
  const cap = tier === "LOW" ? (constrained ? 2 : 4) : tier === "MEDIUM" ? 6 : 10;
  return tablet ? Math.min(cap, tier === "LOW" || !sharp ? 1 : 3) : cap;
}

export interface LodCandidate {
  id: string;
  x: number;
  z: number;
  speaking?: boolean;
}

/** Ids that should use the rich rig now. Previous members stay until beyond `leave`; the cap keeps the nearest. */
export function selectNear(
  player: { x: number; z: number },
  candidates: readonly LodCandidate[],
  previous: ReadonlySet<string>,
  cap: number,
  enter = LOD_ENTER,
  leave = LOD_LEAVE,
): Set<string> {
  return new Set(
    candidates
      .map((c) => ({
        id: c.id,
        speaking: c.speaking,
        d: Math.hypot(c.x - player.x, c.z - player.z),
      }))
      .filter((c) => c.d < (previous.has(c.id) ? leave : enter))
      .sort((a, b) => Number(!!b.speaking) - Number(!!a.speaking) || a.d - b.d)
      .slice(0, Math.max(0, cap))
      .map((c) => c.id),
  );
}
