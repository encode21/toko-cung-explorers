import { useEffect } from "react";
import { useAccount } from "@/auth/useSession";
import { loadPlaceStamps } from "@/game/adventure/place-stamps";
import { useStory } from "@/game/story/store";
import { loadMissions, useWorldMissions } from "@/game/world-missions/store";

const REFRESH_MS = 15_000;

/** Keeps the goal card and the Misi dot current. StoryRuntime already refreshes after warung/ojek/usaha changes. */
export function JourneyRuntime() {
  const account = useAccount((s) => s.user?.id);
  useEffect(() => {
    useWorldMissions.setState({ board: null, error: "" });
    if (!account) return;
    let timer: number | undefined;
    let last = 0;
    const refresh = () => {
      if (timer !== undefined || document.visibilityState !== "visible") return;
      timer = window.setTimeout(
        () => {
          timer = undefined;
          last = Date.now();
          void loadMissions();
        },
        Math.max(0, last + REFRESH_MS - Date.now()),
      );
    };
    refresh();
    void loadPlaceStamps();
    const off = useStory.subscribe((s, old) => {
      if (s.data !== old.data) refresh();
    });
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      off();
      window.removeEventListener("focus", refresh);
    };
  }, [account]);
  return null;
}
