import { useHud } from "@/state/hud-store";
import { useGame } from "@/state/game-store";
import { useDungeonDialogue } from "@/game/dungeon/dialogue-store";
import { useQuestGiverDialogue } from "@/game/daily/quest-giver-dialogue";
import { useShowroomSales } from "@/game/showroom/sales";
import { useBromoTrip } from "@/game/bromo/trip";

export function useNpcConversation() {
  const chatting = useGame((state) => state.overlay === "dialogue");
  const missionTalk = useDungeonDialogue((state) => state.script?.kind === "talk");
  const questGiverTalk = useQuestGiverDialogue((state) => state.open);
  const showroomTalk = useShowroomSales((state) => state.open);
  const horseTalk = useBromoTrip((state) => state.panel === "horse");
  const cafe = useHud((s) => s.sheet === "mall-cafe");
  return cafe || chatting || missionTalk || questGiverTalk || showroomTalk || horseTalk;
}
