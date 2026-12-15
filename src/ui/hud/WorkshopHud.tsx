import { useState } from "react";
import { Wrench } from "lucide-react";
import { useMobility, mobilityCommand } from "@/game/mobility/store";
import { WORKSHOPS } from "@/game/world/expansion-plan";
import { useGame } from "@/state/game-store";
import { useWarung, warungCommand } from "@/game/warung/store";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { connectionId } from "@/net/channel-store";
import "./workshop-hud.css";

export function WorkshopHud() {
  const car = useMobility((s) => s.vehicles?.find((v) => v.mine && v.damage));
  const busy = useMobility((s) => s.busy);
  const error = useMobility((s) => s.error);
  const [offer, confirm] = useState<{ id: string; at: number } | null>(null);
  const [x, y, z] = useGame((s) => s.playerPos);
  const waypoint = useGame((s) => s.waypoint);
  const wallet = useWarung((s) =>
    !s.data ? "Kas usaha atau Tabungan" : s.data.warung ? "Kas usaha" : "Tabungan",
  );
  if (!car?.damage || car.pose.gang || Math.abs(y) > 3) return null;
  const { damage, pose } = car;
  const distance = (b: (typeof WORKSHOPS)[number]) =>
    Math.hypot(b.position[0] - pose.x, b.position[2] - pose.z);
  const bay = distance(WORKSHOPS[0]) < distance(WORKSHOPS[1]) ? WORKSHOPS[0] : WORKSHOPS[1];
  const driving = car.occupants.some((o) => o.connectionId === connectionId && o.seat === 0);
  const near = distance(bay) <= 4.5 && Math.hypot(x - bay.position[0], z - bay.position[2]) <= 6.5;
  if (!near && !driving) return null;
  const ready = near && Math.abs(pose.speed) < 0.6;
  const fee = "Rp" + damage.fee.toLocaleString("id-ID");
  const close = () => confirm(null);
  async function pay() {
    if (!offer) return;
    await mobilityCommand("vehicle-repair", {
      vehicleId: offer.id,
      damageAt: offer.at,
      repairFee: damage.fee,
    });
    if (!useMobility.getState().error) {
      close();
      useGame.getState().setToast("Servis selesai. Kendaraan sudah diperbaiki.");
      void warungCommand("read");
    }
  }
  if (ready && offer?.id === car.id && offer.at === damage.at)
    return (
      <GameModal
        title={bay.label}
        subtitle="Perbaikan kendaraan"
        onClose={() => !busy && close()}
        footer={
          <>
            <GameButton className="game-button-soft" disabled={busy} onClick={close}>
              Nanti
            </GameButton>
            <GameButton disabled={busy} onClick={() => void pay()}>
              Bayar {fee}
            </GameButton>
          </>
        }
      >
        <p>
          Perbaiki seluruh kerusakan dengan {fee} dari {wallet}? Jika ditunda, kendaraan tetap rusak
          saat dipanggil lagi.
        </p>
        {error && <p role="alert">{error}</p>}
      </GameModal>
    );
  return (
    <button
      type="button"
      data-hud-control
      className="workshop-action"
      disabled={busy || (near && !ready)}
      onClick={() =>
        ready ? confirm({ id: car.id, at: damage.at }) : useGame.getState().setWaypoint(bay.id)
      }
    >
      <Wrench size={17} />{" "}
      {ready
        ? "Servis · " + fee
        : near
          ? "Berhenti untuk servis"
          : waypoint === bay.id
            ? "Bengkel · " + Math.ceil(distance(bay)) + " m"
            : "Rusak · Arah ke bengkel"}
    </button>
  );
}
