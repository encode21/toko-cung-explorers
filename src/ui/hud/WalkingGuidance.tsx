import type { ReactNode } from "react";
import { MapPin } from "lucide-react";
import type { GuidanceTarget } from "@/game/core/quest-guidance";
import { mapDestination } from "@/game/navigation/map-destinations";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { Minimap } from "@/ui/minimap/Minimap";

const range = 180;

export function WalkingGuidance({
  target,
  waypoint,
  children,
}: {
  target: GuidanceTarget | null;
  waypoint: string | null;
  children: ReactNode;
}) {
  const [x, , z] = useGame((s) => s.playerPos);
  const visible = target && !target.objective?.hidden && !target.objective?.secret;
  const label = visible
    ? target.objective?.label ||
      target.townEvent?.label ||
      (target.activityId === "kuli" ? "Kuli angkut pasar" : mapDestination(waypoint)?.label)
    : null;
  const dx = target ? target.position[0] - x : 0;
  const dz = target ? target.position[2] - z : 0;
  const meters = Math.round(Math.hypot(dx, dz));
  const distance =
    meters < 1000 ? meters + " m" : (meters / 1000).toFixed(1).replace(".", ",") + " km";
  // Both city and kampung mini maps follow the player with north up.
  const length = Math.min(53, (meters / range) * 120);
  return (
    <>
      <button
        type="button"
        data-hud-control
        className="mmo-minimap walking-minimap"
        onClick={() => useHud.getState().setSheet("map")}
        aria-label="Perbesar peta"
        aria-keyshortcuts="M"
      >
        <Minimap size={120} range={range} round />
        {visible && length > 8 && (
          <svg viewBox="0 0 120 120" aria-hidden>
            <g transform={`rotate(${(Math.atan2(dz, dx) * 180) / Math.PI} 60 60)`}>
              <path d={`M68 60 H${60 + length}`} stroke="#174844" strokeWidth="6" />
              <path d={`M68 60 H${60 + length}`} stroke="#43ead8" strokeWidth="3.5" />
              <circle
                cx={60 + length}
                cy="60"
                r="5"
                fill="#ff923d"
                stroke="white"
                strokeWidth="2"
              />
            </g>
          </svg>
        )}
        <b aria-hidden>U</b>
      </button>
      <div className="walking-guidance">
        <div className="walking-destination">
          {visible && (
            <span>
              <MapPin size={14} aria-hidden />
              <span>Petunjuk jalan ·</span> {distance}
            </span>
          )}
          <strong title={label || undefined}>{label || "Tujuan aktif"}</strong>
        </div>
        {children}
      </div>
    </>
  );
}
