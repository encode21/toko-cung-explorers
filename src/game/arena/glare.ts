import type { RenderTier } from "../engine/quality";

/** Light a frame may add at each graphics setting. Phones start on LOW. */
const LIMIT: Record<RenderTier, number> = { LOW: 0.5, MEDIUM: 1.2, HIGH: Infinity };

/** How brightly a monster lights up when struck. Up close its body fills the whole screen. */
export const HIT_GLOW: Record<RenderTier, number> = { LOW: 0.1, MEDIUM: 0.4, HIGH: 1 };

/**
 * Shared dimmer for the additive dungeon effects. It closes at once when casts pile up and opens
 * slowly, so a string of hits reads as one steady glow and not as flashes.
 */
export function glareGain(gain: number, glare: number, dt: number, tier: RenderTier) {
  return Math.min(LIMIT[tier] / Math.max(glare, 1e-6), gain + dt * 0.5, 1);
}
