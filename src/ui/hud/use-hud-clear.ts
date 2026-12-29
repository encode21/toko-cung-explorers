import { useEasyJobs } from "@/game/easyjobs/store";
import { useFishing } from "@/game/fishing/store";
import { useGame } from "@/state/game-store";
import { useGameUi } from "@/state/game-ui-store";
import { useSpending } from "@/state/spending";

/** Floating cards wait until no other notice, panel or activity covers the world. */
export function useHudClear() {
  const toast = useGame((s) => !!s.toast);
  const spending = useSpending((s) => s.pending.length > 0);
  const blocked = useGameUi(
    (s) => s.traveling || s.panels > 0 || s.portrait || s.storeIntro || s.showroomIntro,
  );
  const fishing = useFishing((s) => s.open);
  const picking = useEasyJobs((s) => !!s.harvest);
  return !blocked && !toast && !spending && !fishing && !picking;
}
