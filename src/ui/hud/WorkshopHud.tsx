import { useEffect } from "react";
import { Wrench } from "lucide-react";
import { useMobility, mobilityCommand } from "@/game/mobility/store";
import { WORKSHOPS } from "@/game/world/expansion-plan";
import { BUILDING_LOTS } from "@/game/world/outdoor-layout";
import { useGame } from "@/state/game-store";
import { useWarung, warungCommand } from "@/game/warung/store";
import { GameButton, GameModal, useGamePanelLock } from "@/ui/game-ui/GamePanel";
import { connectionId } from "@/net/channel-store";
import { reducedMotion } from "@/game/vehicles/visual";
import { useWorkshop, type Service } from "@/game/vehicles/workshop";
import "./workshop-hud.css";

const money = (n: number) => "Rp" + n.toLocaleString("id-ID");
function leaveWorkshop(s: Service) {
  useWorkshop.setState({ service: { ...s, phase: "exit", start: performance.now() } });
}
function ServiceSequence({ service: s }: { service: Service }) {
  useGamePanelLock();
  const busy = useMobility((state) => state.busy);
  const error = useMobility((state) => state.error);
  const car = useMobility((state) => state.vehicles?.find((v) => v.id === s.id && v.mine));
  const wallet = useWarung((state) =>
    !state.data ? "Kas usaha atau Tabungan" : state.data.warung ? "Kas usaha" : "Tabungan",
  );
  const carId = car?.id,
    damageAt = car?.damage?.at;
  useEffect(() => {
    if (!carId) {
      useWorkshop.setState({ service: null });
      return;
    }
    if (s.phase === "quote") {
      if (!busy && damageAt !== s.at) leaveWorkshop(s);
      return;
    }
    const timer = window.setTimeout(
      () => {
        useWorkshop.setState({ service: s.phase === "enter" ? { ...s, phase: "quote" } : null });
      },
      Math.max(0, s.start + s.duration - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [s, carId, busy, damageAt]);

  async function pay() {
    if (useMobility.getState().busy) return;
    await mobilityCommand("vehicle-repair", { vehicleId: s.id, damageAt: s.at, repairFee: s.fee });
    const current = useMobility.getState();
    const result = current.vehicles?.find((v) => v.id === s.id);
    if (!current.error && result && !result.damage) {
      if (useWorkshop.getState().service === s) leaveWorkshop(s);
      useGame.getState().setToast("Servis selesai. Kendaraan sudah diperbaiki.");
      void warungCommand("read");
    }
  }
  if (s.phase !== "quote")
    return (
      <div className="workshop-moving" data-hud-control role="status">
        <span>{s.phase === "enter" ? "Masuk bengkel…" : "Keluar bengkel…"}</span>
      </div>
    );
  return (
    <GameModal
      className="game-light"
      title={s.lot.label}
      subtitle="Perbaikan kendaraan"
      onClose={() => !busy && leaveWorkshop(s)}
      footer={
        <>
          <GameButton className="game-button-soft" disabled={busy} onClick={() => leaveWorkshop(s)}>
            Nanti
          </GameButton>
          <GameButton disabled={busy} onClick={() => void pay()}>
            {busy ? "Memproses…" : "Bayar " + money(s.fee)}
          </GameButton>
        </>
      }
    >
      <div className="game-light-card">
        <span className="game-light-icon">
          <Wrench size={23} />
        </span>
        <div>
          <strong>Perbaiki kendaraan</strong>
          <small>{wallet}</small>
        </div>
        <b>{money(s.fee)}</b>
      </div>
      <p className="mt-3">Jika ditunda, kendaraan tetap rusak saat dipanggil lagi.</p>
      {error && (
        <p role="alert" className="workshop-error">
          {error}
        </p>
      )}
    </GameModal>
  );
}

export function WorkshopHud() {
  useEffect(
    () => () => {
      useWorkshop.setState({ service: null });
    },
    [],
  );
  const service = useWorkshop((state) => state.service);
  const car = useMobility((s) => s.vehicles?.find((v) => v.mine && v.damage));
  const busy = useMobility((s) => s.busy);
  const [x, y, z] = useGame((s) => s.playerPos);
  const waypoint = useGame((s) => s.waypoint);
  if (service) return <ServiceSequence service={service} />;
  if (!car?.damage || car.pose.gang || Math.abs(y) > 3) return null;
  const { damage, pose } = car;
  const distance = (b: (typeof WORKSHOPS)[number]) =>
    Math.hypot(b.position[0] - pose.x, b.position[2] - pose.z);
  const bay = distance(WORKSHOPS[0]) < distance(WORKSHOPS[1]) ? WORKSHOPS[0] : WORKSHOPS[1];
  const driving = car.occupants.some((o) => o.connectionId === connectionId && o.seat === 0);
  const near = distance(bay) <= 4.5 && Math.hypot(x - bay.position[0], z - bay.position[2]) <= 6.5;
  if (!near && !driving) return null;
  const ready = near && Math.abs(pose.speed) < 0.6;
  function start() {
    if (!ready) return useGame.getState().setWaypoint(bay.id);
    const lot = BUILDING_LOTS.find((l) => l.id === bay.lotId)!;
    useWorkshop.setState({
      service: {
        id: car!.id,
        at: damage.at,
        fee: damage.fee,
        lot,
        parked: { ...pose },
        phase: "enter",
        start: performance.now(),
        duration: reducedMotion() ? 120 : 2050,
      },
    });
  }
  return (
    <button
      type="button"
      data-hud-control
      className="workshop-action"
      disabled={busy || (near && !ready)}
      onClick={start}
    >
      <Wrench size={17} />{" "}
      {ready
        ? "Servis · " + money(damage.fee)
        : near
          ? "Berhenti untuk servis"
          : waypoint === bay.id
            ? "Bengkel · " + Math.ceil(distance(bay)) + " m"
            : "Rusak · Arah ke bengkel"}
    </button>
  );
}
