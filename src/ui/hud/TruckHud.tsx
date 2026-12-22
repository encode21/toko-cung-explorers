import { useMissions } from "@/game/missions/store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { playerId } from "@/net/useWorldChannel";
import { useMobileHudLayout } from "@/hooks/use-mobile-hud";
import "./truck-hud.css";
export function TruckHud() {
  const m = useMissions((s) => s.session.active);
  const overlay = useGame((s) => s.overlay),
    sheet = useHud((s) => s.sheet);
  const { touch } = useMobileHudLayout();
  if (!m?.truck || overlay !== "none" || sheet) return null;
  // On foot the Tugas aktif pill already names the step.
  if (m.truck.driver !== playerId) return null;
  return (
    <div className="truck-status" role="status" aria-live="polite">
      <strong>Antar ke gudang belakang</strong>
      <span>
        {touch
          ? "Joystick: gas / mundur / belok · Tahan REM"
          : "W/S: gas / mundur · A/D: belok · Space: rem · F: turun"}
      </span>
    </div>
  );
}
