import { useEffect } from "react";
import { BedDouble, X } from "lucide-react";
import { energyBand } from "@/game/energy/model";
import { useEnergy } from "@/game/energy/store";
import { closeFishing } from "@/game/fishing/store";
import { useHome } from "@/game/home/store";
import { mapDestination } from "@/game/navigation/map-destinations";
import { useGame } from "@/state/game-store";
import { GameButton, GameIconButton } from "@/ui/game-ui/GamePanel";
import "./tired-notice.css";

const SHOW_MS = 15000;

/** Heavy eyelids at the screen edges. They close further when energy is almost gone. */
export function TiredEffect() {
  const band = useEnergy((s) => (s.enabled && !s.nap ? energyBand(s) : "ok"));
  if (band === "ok") return null;
  return <div aria-hidden data-fishing-hud className="tired-effect" data-band={band} />;
}

/** Asks once per tired stage to go home, and leads the way there. */
export function RestInvite({ visible = true }: { visible?: boolean }) {
  const asked = useEnergy((s) => s.rest);
  const value = useEnergy((s) => Math.round(s.value));
  const inHome = useHome((s) => s.inside);
  const shown = visible && asked && !inHome;
  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => useEnergy.setState({ rest: false }), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [shown]);
  if (!shown) return null;
  return (
    <section
      className="rest-invite game-light game-light-card"
      aria-label="Waktunya istirahat"
      data-hud-control
      data-ui-panel
    >
      <BedDouble aria-hidden color="#db6c20" />
      <p role="status">
        <strong>Badan mulai capek · {value}</strong>
        <span>Tidur di rumah biar segar.</span>
      </p>
      {mapDestination("home-rest") && (
        <GameButton
          onClick={() => {
            useEnergy.setState({ rest: false });
            closeFishing();
            const game = useGame.getState();
            game.setWaypoint("home-rest");
            game.setToast("Petunjuk jalan: Rumah");
          }}
        >
          Pulang
        </GameButton>
      )}
      <GameIconButton label="Nanti saja" onClick={() => useEnergy.setState({ rest: false })}>
        <X size={18} aria-hidden />
      </GameIconButton>
    </section>
  );
}
