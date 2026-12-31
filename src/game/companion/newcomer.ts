import { useProlog } from "@/game/prolog/store";
import { useWorldMissions } from "@/game/world-missions/store";

/** Still in the prolog, or in the first journey phase (Pendatang). */
export function useNewcomer() {
  const prolog = useProlog((s) => !!s.data && !s.data.completedAt);
  const first = useWorldMissions((s) => s.board?.journey?.phase === 1);
  return prolog || first;
}
