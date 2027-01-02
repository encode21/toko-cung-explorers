import { inSeribu } from "@/game/seribu/model";
import { inAirport } from "@/game/airport/model";
import { inMandalika } from "@/game/mandalika/model";
import { useBromoTrip } from "@/game/bromo/trip";
import { inBromo } from "@/game/bromo/model";
import { nearestRest, tourRegion } from "@/game/touring/model";
import { useGang } from "@/game/gang/store";
import { isMountainPosition } from "@/game/mountain/model";
import { useMountain } from "@/game/mountain/store";
import { useRecovery, returnToSpawn } from "@/game/player/recovery";
import { useMobility } from "@/game/mobility/store";
import { useGame } from "@/state/game-store";
import { HudMenuArtwork } from "./HudMenuArtwork";

/** Always reachable in the world, including when stuck in geometry or being carried. */
export function SpawnButton() {
  const seribu = useGame((s) => inSeribu(s.playerPos[0], s.playerPos[2]));
  const mandalika = useGame((s) => inMandalika(s.playerPos[0], s.playerPos[2]));
  const airport = useGame((s) => inAirport(s.playerPos[0], s.playerPos[2]));
  const bromo = useGame((s) => inBromo(s.playerPos[0], s.playerPos[2]));
  const mountain = useGame((s) => isMountainPosition(s.playerPos[0], s.playerPos[2]));
  const rest = useGame((s) =>
    tourRegion(s.playerPos[0], s.playerPos[2])
      ? nearestRest(s.playerPos[0], s.playerPos[2]).label
      : null,
  );
  const kampung = useGang((s) => s.inside !== null);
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
        seribu
          ? "Kembali ke Dermaga Kepulauan Seribu"
          : mandalika
            ? "Kembali ke Dermaga Mandalika"
            : airport
              ? "Kembali ke pintu bandara"
              : bromo
                ? "Pilih checkpoint Bromo"
                : rest
                  ? `Ke peristirahatan terdekat, ${rest}`
                  : mountain
                    ? "Kembali ke pos pendakian terakhir"
                    : kampung
                      ? "Kembali ke kota"
                      : "Kembali ke spawn"
      }
      title={
        seribu
          ? "Kembali ke Dermaga Kepulauan Seribu"
          : mandalika
            ? "Kembali ke Dermaga Mandalika"
            : airport
              ? "Kembali ke pintu bandara"
              : bromo
                ? "Pilih checkpoint Bromo"
                : rest
                  ? `Ke peristirahatan terdekat, ${rest}`
                  : mountain
                    ? "Tersangkut? Kembali ke checkpoint atau basecamp"
                    : kampung
                      ? "Kembali ke kota"
                      : "Tersangkut? Kembali ke titik spawn"
      }
      disabled={busy || mobilityBusy || teleporting || flight}
      onClick={() =>
        bromo ? useBromoTrip.setState({ panel: "checkpoint" }) : void returnToSpawn()
      }
    >
      <HudMenuArtwork kind="spawn" />
      <span className="mmo-side-label">
        {busy || teleporting
          ? "Memindahkan…"
          : mandalika || seribu
            ? "Dermaga"
            : airport
              ? "Pintu"
              : bromo
                ? "Checkpoint"
                : rest
                  ? "Rest area"
                  : mountain
                    ? checkpoint
                      ? "Pos CP"
                      : "Basecamp"
                    : kampung
                      ? "Ke Kota"
                      : "Spawn"}
      </span>
    </button>
  );
}
