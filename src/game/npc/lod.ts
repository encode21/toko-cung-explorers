/** Pure near/far LOD selection for NPC avatars: hysteresis, cap, nearest-first. */
export const LOD_ENTER = 12;
export const LOD_LEAVE = 15;

export type LodTier = "LOW" | "MEDIUM" | "HIGH";
/** One rich rig costs 30-65 draws, and a crowd stands in front of Toko Cung. */
export function lodCap(tier: LodTier, tablet = false, sharp = true) {
  return tier === "LOW" || (tablet && !sharp) ? 1 : 3;
}

export interface LodCandidate {
  id: string;
  x: number;
  z: number;
  speaking?: boolean;
}

/** Ids that should use the rich rig now. Previous members stay until beyond `leave`; the cap keeps the nearest,
 * with a 2 m head start so two neighbours do not keep swapping rigs. */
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
        lead: previous.has(c.id) ? 2 : 0,
      }))
      .filter((c) => c.d < (previous.has(c.id) ? leave : enter))
      .sort((a, b) => Number(!!b.speaking) - Number(!!a.speaking) || a.d - a.lead - (b.d - b.lead))
      .slice(0, Math.max(0, cap))
      .map((c) => c.id),
  );
}
