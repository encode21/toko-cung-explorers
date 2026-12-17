import { useCallback, useEffect, useState } from "react";
import { ArrowUpDown, CarFront, CircleCheck, Disc3, PaintBucket, Wrench } from "lucide-react";
import { useMobility, mobilityCommand, syncMobilityPosition } from "@/game/mobility/store";
import { garasiCommand, useGarasi } from "@/game/garasi/store";
import { playWorkshopStart, playWorkshopSuccess } from "@/game/audio/workshop-sounds";
import { showroomVehicles } from "@/game/showroom/catalog";
import { WORKSHOPS } from "@/game/world/expansion-plan";
import { BUILDING_LOTS } from "@/game/world/outdoor-layout";
import { useGame } from "@/state/game-store";
import { useWarung, warungCommand } from "@/game/warung/store";
import { GameButton, useGamePanelLock } from "@/ui/game-ui/GamePanel";
import { connectionId } from "@/net/channel-store";
import { renderedVehicles } from "@/game/vehicles/runtime";
import { truckThumbnail } from "@/game/vehicles/engkel";
import { vehicleTransitioning, type RideVehicle } from "@/game/vehicles/model";
import { startService, useWorkshop, type Service } from "@/game/vehicles/workshop";
import { ShowroomVehiclePreview } from "./ShowroomVehiclePreview";
import { VehicleCollectionScreen } from "./VehicleCollectionScreen";
import { WorkshopPaint } from "./WorkshopPaint";
import { WorkshopTuning } from "./WorkshopTuning";
import { supportsTuning, type VehicleTuning } from "@/game/vehicles/tuning";
import "./garasi-panel.css";
import "./workshop-hud.css";
import "./workshop-tuning.css";

const money = (n: number) => "Rp" + n.toLocaleString("id-ID");
const models = showroomVehicles(null, null, null);
function BrakeIcon({ size }: { size: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M13 3a9 9 0 1 0 7.8 11M15 2l-1 5a5 5 0 0 1 3 4l5-1a10 10 0 0 0-7-8Z" />
      <path d="M7 8h.01M6 14h.01M11 18h.01M16 16h.01" />
    </svg>
  );
}
const services = [
  ["service", "Servis", Wrench],
  ["paint", "Ganti warna", PaintBucket],
  ["rim", "Velg", Disc3],
  ["brake", "BBK", BrakeIcon],
  ["height", "Suspensi", ArrowUpDown],
] as const;
type WorkshopMode = (typeof services)[number][0];

function WorkshopPreview({ service, car }: { service: Service; car: RideVehicle }) {
  const busy = useMobility((state) => state.busy);
  const syncError = useMobility((state) => state.error);
  const [paymentError, setPaymentError] = useState("");
  const [receipt, setReceipt] = useState<{ fee: number; wallet: string } | null>(null);
  const [mode, setMode] = useState<WorkshopMode>("service");
  const [draft, setDraft] = useState<VehicleTuning | null>(null);
  const [closeUp, setCloseUp] = useState(true);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const wallet = useWarung((state) =>
    !state.data ? "Kas usaha atau Tabungan" : state.data.warung ? "Kas usaha" : "Tabungan",
  );
  const garage = useGarasi((state) => state.data);
  const paintable = !!car.stockColor && car.paintId !== undefined;
  const canTune = !!car.tuning && supportsTuning(car.model);
  const tuning = canTune && (mode === "rim" || mode === "height" || mode === "brake");
  const painting = mode === "paint" && paintable;
  const previewColor =
    previewId === "stock"
      ? car.stockColor
      : garage?.catalog.paint.find((item) => item.id === previewId)?.color;
  useEffect(() => {
    if (paintable) void garasiCommand("read");
  }, [paintable]);
  const vehicle = models.find((v) => v.model === car.model);
  const fleet = garage?.garasi.niaga?.find(
    (v) => v.model === car.model && v.color === (car.stockColor ?? car.color),
  );
  const name =
    fleet?.name ??
    garage?.catalog.car.find((v) => v.model === car.model)?.name ??
    vehicle?.name ??
    "Kendaraan";
  const title = WORKSHOPS.find((b) => b.lotId === service.lot.id)!.label;
  const damage = car.damage;
  const area =
    damage && Math.abs(damage.z) >= Math.abs(damage.x)
      ? damage.z > 0
        ? "depan"
        : "belakang"
      : "samping";
  // The server checks the previously saved pose before accepting a new heartbeat.
  const stopped =
    !service.automatic ||
    (Math.abs(car.pose.speed) < 0.6 &&
      Math.hypot(car.pose.x - service.parked.x, car.pose.z - service.parked.z) < 0.5);

  const leave = useCallback(() => {
    if (useMobility.getState().busy || useWorkshop.getState().service !== service) return;
    useWorkshop.setState({ service: { ...service, phase: "exit", start: performance.now() } });
  }, [service]);
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.repeat ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.key.toLowerCase() !== "x"
      )
        return;
      event.preventDefault();
      leave();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [leave]);

  async function pay() {
    if (!damage || !stopped || useMobility.getState().busy) return;
    setPaymentError("");
    playWorkshopStart("repair");
    await mobilityCommand("vehicle-repair", {
      vehicleId: car.id,
      damageAt: damage.at,
      repairFee: damage.fee,
    });
    const current = useMobility.getState();
    const result = current.vehicles?.find((v) => v.id === car.id && v.mine);
    if (!current.error && result && !result.damage) {
      playWorkshopSuccess();
      setReceipt({ fee: damage.fee, wallet });
      void warungCommand("read");
    } else {
      setPaymentError(current.error || "Pembayaran belum dikonfirmasi. Coba lagi.");
    }
  }

  return (
    <VehicleCollectionScreen
      title={title}
      className="game-garasi-sheet workshop-screen"
      onClose={leave}
      closeDisabled={busy}
    >
      <div className="garasi-panel">
        <div className="garasi-preview">
          <ShowroomVehiclePreview
            variant="garage"
            model={car.model}
            name={name}
            color={painting ? (previewColor ?? car.color) : car.color}
            tuning={tuning && draft ? draft : car.tuning}
            focus={!tuning ? "default" : mode === "height" ? "side" : closeUp ? "rim" : "car"}
            stockColor={car.stockColor}
            image={fleet && car.model === "truck" ? truckThumbnail(fleet.id) : vehicle?.image}
            damage={damage}
          />
          {tuning && mode !== "height" && (
            <button type="button" className="workshop-camera" onClick={() => setCloseUp(!closeUp)}>
              {closeUp ? <CarFront size={18} aria-hidden /> : <Disc3 size={18} aria-hidden />}
              {closeUp ? "Lihat mobil" : mode === "brake" ? "Detail BBK" : "Detail velg"}
            </button>
          )}
        </div>
        <section className="garasi-detail" aria-label="Detail servis">
          <div>
            <p className="garasi-kind">{title}</p>
            <h3>{name}</h3>
          </div>
          {(paintable || canTune) && (
            <div
              className="workshop-services"
              data-mods={canTune}
              role="group"
              aria-label="Layanan bengkel"
            >
              {services.map(([id, label, Icon]) => {
                const mod = id === "rim" || id === "height" || id === "brake";
                if (id === "brake" && car.tuning?.caliperColor === undefined) return null;
                if ((mod && !canTune) || (id === "paint" && !paintable)) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={label}
                    aria-pressed={mode === id}
                    disabled={busy}
                    onClick={() => {
                      if (mode === id) return;
                      setMode(id);
                      setPreviewId(null);
                      if (!mod) setDraft(null);
                      if (id === "rim" || id === "brake") setCloseUp(true);
                    }}
                  >
                    <Icon size={18} aria-hidden /> {canTune && id === "paint" ? "Cat bodi" : label}
                  </button>
                );
              })}
            </div>
          )}
          {tuning && car.tuning ? (
            <WorkshopTuning
              mode={mode}
              car={car}
              applied={car.tuning}
              stopped={stopped}
              draft={draft}
              onChange={setDraft}
            />
          ) : painting && car.stockColor ? (
            <WorkshopPaint
              car={car}
              stockColor={car.stockColor}
              wallet={wallet}
              stopped={stopped}
              previewId={previewId}
              onPreview={setPreviewId}
            />
          ) : (
            <>
              <div>
                <p className="workshop-condition" role="status" data-damaged={!!damage}>
                  {damage ? (
                    <Wrench size={15} aria-hidden />
                  ) : (
                    <CircleCheck size={16} aria-hidden />
                  )}
                  {damage ? `Bodi ${area} penyok` : receipt ? "Perbaikan selesai" : "Kondisi baik"}
                </p>
              </div>
              <div className="workshop-bill">
                <div>
                  <strong>{receipt && !damage ? "Lunas" : "Biaya perbaikan"}</strong>
                  {(damage || receipt) && (
                    <p className="garasi-kind">{damage ? wallet : receipt?.wallet}</p>
                  )}
                </div>
                <b>{money(damage?.fee ?? receipt?.fee ?? 0)}</b>
              </div>
              {damage ? (
                <>
                  <div className="garasi-vehicle-actions">
                    <GameButton disabled={busy || !stopped} onClick={() => void pay()}>
                      {!stopped ? "Menyinkronkan…" : busy ? "Memproses…" : "Bayar & perbaiki"}
                    </GameButton>
                    <GameButton className="game-button-soft" disabled={busy} onClick={leave}>
                      Nanti
                    </GameButton>
                  </div>
                  {(paymentError || syncError) && (
                    <p role="alert" className="workshop-error">
                      {paymentError || syncError}
                    </p>
                  )}
                </>
              ) : (
                <p className="garasi-description">Tekan X untuk mundur keluar dari bengkel.</p>
              )}
            </>
          )}
        </section>
      </div>
    </VehicleCollectionScreen>
  );
}

function ServiceSequence({ service: s }: { service: Service }) {
  useGamePanelLock();
  const car = useMobility((state) => state.vehicles?.find((v) => v.id === s.id && v.mine));
  const carId = car?.id;
  useEffect(() => {
    if (!carId) {
      useWorkshop.setState({ service: null });
      return;
    }
    if (s.phase === "quote") return;
    if (s.phase === "enter" && s.automatic) void syncMobilityPosition();
    const timer = window.setTimeout(
      () => {
        if (useWorkshop.getState().service !== s) return;
        useWorkshop.setState({ service: s.phase === "enter" ? { ...s, phase: "quote" } : null });
      },
      Math.max(0, s.start + s.duration - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [s, carId]);

  if (!car) return null;
  if (s.phase === "quote") return <WorkshopPreview service={s} car={car} />;
  return (
    <div className="workshop-moving" data-hud-control role="status">
      <span>{s.phase === "enter" ? "Masuk bengkel…" : "Keluar bengkel…"}</span>
    </div>
  );
}

export function WorkshopHud() {
  useEffect(() => {
    useWorkshop.setState({ enabled: true });
    return () => useWorkshop.setState({ service: null, enabled: false });
  }, []);
  const service = useWorkshop((state) => state.service);
  const car = useMobility((s) => s.vehicles?.find((v) => v.mine && v.damage));
  const busy = useMobility((s) => s.busy);
  const [x, y, z] = useGame((s) => s.playerPos);
  const waypoint = useGame((s) => s.waypoint);
  if (service) return <ServiceSequence service={service} />;
  if (!car?.damage || car.pose.gang || Math.abs(y) >= 3) return null;
  const pose = renderedVehicles.get(car.id) ?? car.pose;
  const distance = (b: (typeof WORKSHOPS)[number]) =>
    Math.hypot(b.position[0] - pose.x, b.position[2] - pose.z);
  const bay = distance(WORKSHOPS[0]) < distance(WORKSHOPS[1]) ? WORKSHOPS[0] : WORKSHOPS[1];
  const driving = car.occupants.some((o) => o.connectionId === connectionId && o.seat === 0);
  const near = distance(bay) <= 4.5 && Math.hypot(x - bay.position[0], z - bay.position[2]) <= 6.5;
  if ((!near && !driving) || vehicleTransitioning(car)) return null;
  if (driving && distance(bay) <= 6.5) return null;
  const ready = near && Math.abs(pose.speed) < 0.6;
  return (
    <button
      type="button"
      data-hud-control
      className="workshop-action"
      disabled={busy || (near && !ready)}
      onClick={() => {
        if (!ready) return useGame.getState().setWaypoint(bay.id);
        const lot = BUILDING_LOTS.find((l) => l.id === bay.lotId)!;
        startService(car.id, lot, pose, false);
      }}
    >
      <Wrench size={17} />{" "}
      {ready
        ? "Servis · " + money(car.damage.fee)
        : near
          ? "Berhenti untuk servis"
          : waypoint === bay.id
            ? "Bengkel · " + Math.ceil(distance(bay)) + " m"
            : "Rusak · Arah ke bengkel"}
    </button>
  );
}
