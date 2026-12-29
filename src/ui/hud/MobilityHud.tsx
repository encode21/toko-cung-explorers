import { useMinigames } from "@/game/minigames/store";
import { useMissions } from "@/game/missions/store";
import { playerId } from "@/net/useWorldChannel";
import { useWorldEditor } from "@/game/editor/store";
import { useEffect } from "react";
import { ArrowDown, ArrowDownToLine, ArrowUp, Users, Wind } from "lucide-react";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { useMobility, mobilityCommand } from "@/game/mobility/store";
import { connectionId } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import "./mobility-hud.css";

export function MobilityHud() {
  const state = useMobility();
  const roster = useNet((s) => s.roster);
  const pair = state.carries.find(
    (p) => p.carrier === connectionId || p.passenger === connectionId,
  );
  const name = (id: string) => roster.find((p) => p.id === id)?.name ?? "Pemain";
  if (!pair) return null;
  return (
    <div className="mobility-hud" data-hud-control>
      <div className="mobility-card" role="status">
        <Users size={18} aria-hidden />
        <span>
          {pair.status === "pending"
            ? pair.passenger === connectionId
              ? `${name(pair.carrier)} ingin menggendongmu`
              : `Menunggu ${name(pair.passenger)}…`
            : pair.passenger === connectionId
              ? `Digendong ${name(pair.carrier)}`
              : `Menggendong ${name(pair.passenger)}`}
        </span>
        {pair.status === "pending" && pair.passenger === connectionId && (
          <>
            <GameButton
              disabled={state.busy}
              onClick={() => void mobilityCommand("accept", { id: pair.id })}
            >
              Terima
            </GameButton>
            <GameButton
              disabled={state.busy}
              onClick={() => void mobilityCommand("decline", { id: pair.id })}
            >
              Tolak
            </GameButton>
          </>
        )}
        {(pair.status === "active" || pair.carrier === connectionId) && (
          <GameButton
            disabled={state.busy}
            onClick={() => void mobilityCommand("release", { id: pair.id })}
          >
            {pair.status === "pending"
              ? "Batal"
              : pair.carrier === connectionId
                ? "Turunkan"
                : "Turun"}
          </GameButton>
        )}
      </div>
    </div>
  );
}

export function FlightControls() {
  const driving = useMissions((s) => s.session.active?.truck?.driver === playerId);
  const state = useMobility();
  const editor = useWorldEditor((s) => s.canEdit);
  const connected = useNet((s) => s.connected);
  const riding = (state.vehicles ?? []).some((v) =>
    v.occupants.some((s) => s.connectionId === connectionId),
  );
  const mini = useMinigames(
    (s) =>
      s.round?.players.some((p) => p.connectionId === connectionId && !p.left) &&
      ["lobby", "countdown", "running"].includes(s.round.phase),
  );
  const showFlight = !mini && !riding && (state.canFly || editor);
  const carrying = state.carries.some(
    (p) => p.carrier === connectionId || p.passenger === connectionId,
  );
  useEffect(() => {
    const clear = () => useMobility.setState({ vertical: 0 });
    window.addEventListener("blur", clear);
    return () => {
      clear();
      window.removeEventListener("blur", clear);
    };
  }, []);
  if (!showFlight) return null;
  const label = state.flying ? "Akhiri terbang" : "Terbang GM";
  return (
    <div className="mobility-flight" data-hud-control>
      {state.error && <span role="status">{state.error}</span>}
      {!state.error && !state.canFly && (
        <span role="status">
          {state.confirmedAt
            ? "Izin terbang tidak tersedia untuk sesi ini."
            : "Memeriksa izin terbang…"}
        </span>
      )}
      {state.flying && (
        <>
          {([1, -1] as const).map((direction) => (
            <GameButton
              key={direction}
              aria-label={direction > 0 ? "Terbang naik" : "Terbang turun"}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                useMobility.setState({ vertical: direction });
              }}
              onPointerUp={() => useMobility.setState({ vertical: 0 })}
              onPointerCancel={() => useMobility.setState({ vertical: 0 })}
              onLostPointerCapture={() => useMobility.setState({ vertical: 0 })}
            >
              {direction > 0 ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />}
            </GameButton>
          ))}
        </>
      )}
      <GameButton
        aria-label={label}
        title={state.flying ? "Akhiri terbang · Space naik · Ctrl turun" : label}
        aria-pressed={state.flying}
        disabled={driving || state.busy || carrying || !state.canFly || !connected}
        onClick={() => void mobilityCommand("flight", { enabled: !state.flying })}
      >
        {state.flying ? <ArrowDownToLine aria-hidden /> : <Wind aria-hidden />}
      </GameButton>
    </div>
  );
}
