import { inAirport } from "@/game/airport/model";
import { inMandalika } from "@/game/mandalika/model";
import { useBromoTrip } from "@/game/bromo/trip";
import { inBromo } from "@/game/bromo/model";
import { isMountainPosition } from "@/game/mountain/model";
import { useMountain } from "@/game/mountain/store";
import { useRecovery, returnToSpawn } from "@/game/player/recovery";
import { useMobility } from "@/game/mobility/store";
import { useGame } from "@/state/game-store";
import { HudMenuArtwork } from "./HudMenuArtwork";

/** Always reachable in the world, including when stuck in geometry or being carried. */
export function SpawnButton() {
  const mandalika = useGame((s) => inMandalika(s.playerPos[0], s.playerPos[2]));
  const airport = useGame((s) => inAirport(s.playerPos[0], s.playerPos[2]));
  const bromo = useGame((s) => inBromo(s.playerPos[0], s.playerPos[2]));
  const vehicleId = useBromoTrip((s) => s.vehicleId);
  const raptor = useMobility((s) =>
    s.vehicles?.some((v) => v.id === vehicleId && v.model === "cung-raptor"),
  );
  const vehicleName = raptor ? "Raptor" : "jip";
  const mountain = useGame((s) => isMountainPosition(s.playerPos[0], s.playerPos[2]));
  const checkpoint = useMountain((s) => s.checkpoint);
  const flight = useMountain((s) => !!s.flight);
  const busy = useRecovery((s) => s.busy);
  const mobilityBusy = useMobility((s) => s.busy);
  const teleporting = useGame((s) => !!s.pendingTeleport);
  return (
    <button
      type="button"
      className="mmo-side-button"
      data-hud-control
      data-spawn-button
      aria-label={
        vehicleId
          ? "Kembali ke " + vehicleName
          : mandalika
            ? "Kembali ke Dermaga Mandalika"
            : airport
              ? "Kembali ke pintu bandara"
              : bromo
                ? "Kembali ke Pos Jemplang"
                : mountain
                  ? "Kembali ke pos pendakian terakhir"
                  : "Kembali ke spawn"
      }
      title={
        vehicleId
          ? "Kembali ke " + vehicleName
          : mandalika
            ? "Kembali ke Dermaga Mandalika"
            : airport
              ? "Kembali ke pintu bandara"
              : bromo
                ? "Kembali ke Pos Jemplang"
                : mountain
                  ? "Tersangkut? Kembali ke checkpoint atau basecamp"
                  : "Tersangkut? Kembali ke titik spawn"
      }
      disabled={busy || mobilityBusy || teleporting || flight}
      onClick={() => void returnToSpawn()}
    >
      <HudMenuArtwork kind="spawn" />
      <span className="mmo-side-label">
        {busy || teleporting
          ? "Memindahkan…"
          : vehicleId
            ? "Ke " + vehicleName
            : mandalika
              ? "Dermaga"
              : airport
                ? "Pintu"
                : bromo
                  ? "Pos Jip"
                  : mountain
                    ? checkpoint
                      ? "Pos CP"
                      : "Basecamp"
                    : "Spawn"}
      </span>
    </button>
  );
}
