import { startBuildingWalk } from "@/game/interactions/building-walk";
import { lotFront } from "@/game/warung/lots";
import { useWarung } from "@/game/warung/store";
import { USAHA_LOTS, usahaOpen, type UsahaKind } from "./model";
import { enterUsaha, useUsaha } from "./store";

export function canEnterUsaha(kind: UsahaKind) {
  const { inside, panel } = useUsaha.getState();
  return usahaOpen(kind) && !inside && !panel && !useWarung.getState().inside;
}

/** Both owners and visitors can look inside. Buying still requires the separate purchase panel. */
export function startUsahaEntry(kind: UsahaKind) {
  if (!canEnterUsaha(kind)) return;
  const [x, z] = lotFront(USAHA_LOTS[kind], 0.55);
  startBuildingWalk(
    [x, 0.83, z],
    () => enterUsaha(kind),
    () => canEnterUsaha(kind),
  );
}
