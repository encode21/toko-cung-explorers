import { FlightPicker, PilotHud, YachtPicker } from "./FlightPicker";
import { MOUNTAIN_CHECKPOINT_COUNT } from "@/game/mountain/model";
import { MountainCompletion } from "./MountainCompletion";
import { nearMountainOutfits } from "@/game/mountain/outfits";
import { Flag, Shirt, Ship } from "lucide-react";
import { useMountain } from "@/game/mountain/store";
import { isMountainPosition } from "@/game/mountain/model";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useGameUi } from "@/state/game-ui-store";
import { useChannels } from "@/net/channel-store";
import { useWorldEditor } from "@/game/editor/store";
import { useNpcConversation } from "@/hooks/use-npc-conversation";
import "./mountain-hud.css";

/** Trail progress stays near movement controls; equipment lives above chat. */
export function MountainHud() {
  const state = useMountain();
  const position = useGame((s) => s.playerPos);
  const overlay = useGame((s) => s.overlay);
  const sheet = useHud((s) => s.sheet);
  const blocked = useGameUi((s) => s.panels > 0 || s.portrait);
  const playing = useChannels((s) => s.playing);
  const editor = useWorldEditor((s) => s.mode !== "PLAYER");
  const talking = useNpcConversation();
  if (!playing || editor) return null;
  if (state.yachtPicker) return <YachtPicker />;
  if (state.boarding) return <FlightPicker from={state.boarding.from} />;
  if (state.flight?.pilot) return sheet ? null : <PilotHud pilot={state.flight.pilot} />;
  if (state.flight)
    return (
      <div className="mountain-flight" data-yacht-crossing role="status" aria-live="polite">
        <div className="mountain-flight-card">
          <Ship size={56} />
          <strong>
            Berlayar ke{" "}
            {state.flight.to === "mandalika"
              ? "Mandalika"
              : state.flight.to === "mountain"
                ? "Gunung Cung"
                : "Dermaga Cung"}
          </strong>
        </div>
      </div>
    );
  if (
    state.summitOpen &&
    !sheet &&
    !talking &&
    overlay === "none" &&
    isMountainPosition(position[0], position[2])
  )
    return <MountainCompletion />;
  if (
    sheet ||
    overlay !== "none" ||
    blocked ||
    talking ||
    !isMountainPosition(position[0], position[2])
  )
    return null;
  return (
    <div className="mountain-hud" data-mountain-hud data-hud-control>
      <div className="mountain-hud-status" role="status">
        <Flag aria-hidden size={15} />
        <span>
          {state.completed
            ? "Puncak tercapai!"
            : `Pendakian · CP ${state.checkpoint}/${MOUNTAIN_CHECKPOINT_COUNT}`}
        </span>
      </div>
      {nearMountainOutfits(position) && (
        <div className="mountain-hud-tools">
          <button
            data-mountain-outfits
            onClick={() => useHud.getState().setSheet("mountain-outfits")}
          >
            <Shirt size={16} aria-hidden />
            Outfit pendaki
          </button>
        </div>
      )}
      {state.completed && (
        <div className="mountain-hud-tools">
          <button onClick={state.returnToBasecamp}>Kembali ke basecamp</button>
        </div>
      )}
    </div>
  );
}
