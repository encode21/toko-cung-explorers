import { tourRegion } from "../touring/model";
import { useGame } from "@/state/game-store";
import { useGameSettings } from "@/state/game-settings";
import { MANDALIKA_VIEW } from "../mandalika/model";
import { selectBudgetTier, useRenderBudget } from "./AdaptiveQuality";
import { FAST_TABLET, LOW_QUALITY, outdoorViewDistance } from "./quality";

export type ViewProps = { runtime: boolean; area: string | undefined };

export function useSceneView({ runtime, area }: ViewProps) {
  const tier = useRenderBudget(selectBudgetTier);
  const low = runtime ? tier === "LOW" : LOW_QUALITY;
  // Removing the environment or the sun shadow recompiles the whole fleet mid-drive.
  const stableLighting = useGameSettings((s) => FAST_TABLET && s.graphics === "AUTO") && runtime;
  const highView = useGame((s) => s.playerPos[1] > 110);
  const touring=useGame(s=>area==="kota" && tourRegion(s.playerPos[0],s.playerPos[2]));
  const view =
    touring ? {far:460,fogNear:96,fogFar:354} :
    area === "seribu"
      ? { far: 700, fogNear: 150, fogFar: 420 }
      : area === "mandalika"
        ? MANDALIKA_VIEW
        : area === "bromo"
          ? { far: 28500, fogNear: 1000, fogFar: 21200 }
          : outdoorViewDistance(
              area === "bandara" || area === "gunung" || (area === "kota" && highView),
              low,
            );
  return { tier, low, stableLighting, view };
}
