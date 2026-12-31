import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useDaily } from "@/game/daily/store";
import { useDungeon } from "@/game/dungeon/store";
import { useGuidanceActive } from "@/game/core/use-world-guidance";
import { useGame } from "@/state/game-store";
import { HudMenuArtwork } from "./HudMenuArtwork";
import { WalkingGuidance } from "./WalkingGuidance";

/** Side shortcut below Quest — hides ground arrows / Jelajah pin without abandoning the quest. */
export function StopGuidanceButton({
  compact = false,
  walkingMap = false,
}: {
  compact?: boolean;
  walkingMap?: boolean;
} = {}) {
  const setWaypoint = useGame((s) => s.setWaypoint);
  const setGuidanceMuted = useGame((s) => s.setGuidanceMuted);
  const { active, identity, waypoint, target } = useGuidanceActive();
  // Opening a sheet remounts this button. Only a new objective should resume guidance.
  const previousIdentity = useRef(identity);

  useEffect(() => {
    if (identity && !identity.startsWith("wp:prolog-") && identity !== previousIdentity.current) {
      setGuidanceMuted(false);
    }
    previousIdentity.current = identity;
  }, [identity, setGuidanceMuted]);

  if (!active) return null;

  const stop = (
    <button
      type="button"
      className={walkingMap ? "walking-stop" : compact ? "drive-stop" : "mmo-side-button"}
      data-hud-control
      data-stop-guidance
      onClick={() => {
        if (waypoint?.startsWith("prolog-")) {
          // Keep the leg selected so unrelated quest arrows do not take over after Stop.
          setGuidanceMuted(true);
          return;
        }
        setWaypoint(null);
        useDaily.setState({ tracked: null });
        useDungeon.setState({ tracked: false });
        setGuidanceMuted(true);
      }}
      aria-label="Hentikan petunjuk"
    >
      {walkingMap ? (
        <>
          <X size={16} aria-hidden /> Hentikan
        </>
      ) : compact ? (
        <X size={18} />
      ) : (
        <>
          <HudMenuArtwork kind="stop-guidance" />
          <span className="mmo-side-label">
            Hentikan
            <br />
            Petunjuk
          </span>
        </>
      )}
    </button>
  );
  return walkingMap ? (
    <WalkingGuidance waypoint={waypoint} target={target}>
      {stop}
    </WalkingGuidance>
  ) : (
    stop
  );
}
