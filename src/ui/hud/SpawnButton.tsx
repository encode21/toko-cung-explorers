import { inAirport } from "@/game/airport/model";
import { inMandalika } from "@/game/mandalika/model";
import { useBromoTrip } from "@/game/bromo/trip";
import { inBromo } from "@/game/bromo/model";
import { useGang } from "@/game/gang/store";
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
  const mountain = useGame((s) => isMountainPosition(s.playerPos[0], s.playerPos[2]));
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
        mandalika
          ? "Kembali ke Dermaga Mandalika"
          : airport
            ? "Kembali ke pintu bandara"
            : bromo
              ? "Pilih checkpoint Bromo"
              : mountain
                ? "Kembali ke pos pendakian terakhir"
                : kampung
                  ? "Kembali ke kota"
                  : "Kembali ke spawn"
      }
      title={
        mandalika
          ? "Kembali ke Dermaga Mandalika"
          : airport
            ? "Kembali ke pintu bandara"
            : bromo
              ? "Pilih checkpoint Bromo"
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
          : mandalika
            ? "Dermaga"
            : airport
              ? "Pintu"
              : bromo
                ? "Checkpoint"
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
