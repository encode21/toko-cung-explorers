import { useGuidanceActive } from "@/game/core/use-world-guidance";
import { resolveObjective } from "@/game/editor/resolve";
import { worldLandmarkFor } from "@/game/world/landmarks";
import type { GuidanceTarget } from "@/game/core/quest-guidance";

/** Where a target stands on the map. Hidden/secret clues stay discoverable in the world only. */
export function mapTargetPosition(target: GuidanceTarget | null) {
  const objective = target?.objective;
  if (target?.realm !== "WORLD" || objective?.hidden || objective?.secret) return null;
  const resolved = objective ? resolveObjective(objective) : null;
  const position = resolved
    ? resolved.targetId
      ? resolved.position
      : worldLandmarkFor(resolved.target, resolved.position)
    : target.position;
  return position.every(Number.isFinite) ? position : null;
}

/** The place the ground arrows point at right now; null when guidance is off. */
export function useMapGuide() {
  const { active, target } = useGuidanceActive();
  return active ? mapTargetPosition(target) : null;
}
