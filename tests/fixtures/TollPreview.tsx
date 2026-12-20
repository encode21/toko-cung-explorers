import { useEffect } from "react";
import { useSceneTravel } from "@/game/engine/use-scene-travel";
import { TravelLoader } from "@/ui/hud/TravelLoader";
import { useLoader, markLocationReady, sceneReleased, sceneRendered } from "@/ui/hud/travel-loader";

// The fixtures mount their own scenes. Signal the scene coordinator when a fixture is ready.
export function TollPreview() {
  const mounted = useSceneTravel();
  const loader = useLoader((s) => s.loader);
  useEffect(() => {
    if (mounted) markLocationReady(mounted.key);
    if (loader?.phase === "releasing") sceneReleased(loader.id);
    if (mounted && loader?.phase === "mounting") {
      sceneRendered(loader.id, mounted.key, false);
      sceneRendered(loader.id, mounted.key, false);
    }
  }, [mounted, loader]);
  return <TravelLoader />;
}
