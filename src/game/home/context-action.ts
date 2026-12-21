import type { ContextAction } from "@/game/interactions/context-action";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useProlog } from "@/game/prolog/store";
import { usePulang } from "@/game/prolog/pulang/steps";
import { useHomeDesign } from "./design-store";
import { homeDistance, homeInteractions } from "./interaction-layout";
import { useHome } from "./store";

const PROLOG_HOME_PRIORITY_STEPS = new Set(["window", "box", "sleep"]);

/** The television can also be used independently of the sofa, even on a separate storey. */
export function homeContextActions(): ContextAction[] {
  const home = useHome.getState();
  const design = useHomeDesign.getState();
  if (!home.inside || home.leaving || design.editing || usePulang.getState().sleepMotion) return [];
  const pos = useGame.getState().playerPos;
  const { wardrobe, tv } = homeInteractions(design);
  const prolog = useProlog.getState().data;
  const priorityStep =
    prolog?.version === 2 && !prolog.completedAt && PROLOG_HOME_PRIORITY_STEPS.has(prolog.step);
  const actions: ContextAction[] = [];
  const wardrobeDistance = homeDistance(pos, wardrobe, design.level);
  if (wardrobeDistance <= 1.65)
    actions.push({
      id: "home:wardrobe",
      label: "Pakaian",
      title: "Lemari",
      priority: priorityStep ? 1 : 0,
      distance: wardrobeDistance,
      busy: false,
      execute: () => useHud.getState().setSheet("appearance"),
    });
  const tvDistance = homeDistance(pos, tv, design.level);
  if (tvDistance <= 1.5)
    actions.push({
      id: "home:tv",
      label: home.tvOn ? "Matikan TV" : "Nyalakan TV",
      title: "Televisi",
      priority: priorityStep ? 1 : 0,
      distance: tvDistance,
      busy: false,
      execute: () => useHome.setState((s) => ({ tvOn: !s.tvOn })),
    });
  return actions;
}
