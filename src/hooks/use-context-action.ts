import { useRoadside } from "@/game/touring/roadside/store";
import { usePetRide } from "@/game/pets/ride";
import { usePets } from "@/game/pets/store";
import { useJetSki } from "@/game/seribu/jet-ski-ride";
import { useDelivery } from "@/game/delivery/store";
import { useGang } from "@/game/gang/store";
import { useKebun } from "@/game/kebun/store";
import { useHome } from "@/game/home/store";
import { useHomeDesign } from "@/game/home/design-store";
import { useProlog } from "@/game/prolog/store";
import { usePulang } from "@/game/prolog/pulang/steps";
import { useWarung } from "@/game/warung/store";
import { useMountain } from "@/game/mountain/store";
import { useTruckRoom } from "@/game/missions/truck-state";
import { useMobility } from "@/game/mobility/store";
import { useChannels } from "@/net/channel-store";
import { useMissionFocus } from "@/state/mission-focus";
import { useSyncExternalStore } from "react";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useGameUi } from "@/state/game-ui-store";
import { useControls } from "@/game/player/control-state";
import { useWorldEditor } from "@/game/editor/store";
import { useGameCore } from "@/game/core/store";
import { useDaily } from "@/game/daily/store";
import { useDungeon } from "@/game/dungeon/store";
import { useDungeonDialogue } from "@/game/dungeon/dialogue-store";
import { useQuestGiverDialogue } from "@/game/daily/quest-giver-dialogue";
import { useSecretQuest } from "@/game/secret/store";
import { useClub } from "@/game/club/store";
import { useFishing } from "@/game/fishing/store";
import { useEasyJobs } from "@/game/easyjobs/store";
import { useMissions } from "@/game/missions/store";
import {
  contextActions,
  currentContextAction,
  useContextActionState,
} from "@/game/interactions/context-action";
// Subscribe without allocating an unstable snapshot on every React render.
const stores = [
  useRoadside,
  usePetRide,
  usePets,
  useJetSki,
  useGang,
  useKebun,
  useHome,
  useHomeDesign,
  useProlog,
  usePulang,
  useWarung,
  useDelivery,
  useMountain,
  useTruckRoom,
  useMobility,
  useChannels,
  useMissionFocus,
  useGame,
  useHud,
  useGameUi,
  useControls,
  useWorldEditor,
  useGameCore,
  useDaily,
  useDungeon,
  useDungeonDialogue,
  useQuestGiverDialogue,
  useSecretQuest,
  useClub,
  useFishing,
  useEasyJobs,
  useMissions,
  useContextActionState,
];
let revision = 0;
for (const store of stores)
  store.subscribe(() => {
    revision++;
  });
const subscribe = (notify: () => void) => {
  const stops = stores.map((store) => store.subscribe(notify));
  return () => stops.forEach((stop) => stop());
};
export function useContextActions() {
  useSyncExternalStore(
    subscribe,
    () => revision,
    () => 0,
  );
  return contextActions();
}
export function useContextAction() {
  return currentContextAction(useContextActions());
}
