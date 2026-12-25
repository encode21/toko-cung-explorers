import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useGLTF } from "@react-three/drei";
import { carPath } from "@/game/assets/cars/car";
import { useVehicleAsset } from "@/game/assets/cars/vehicle-memory";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { LOW_QUALITY } from "@/game/engine/quality";
import { damageStage } from "@/game/vehicles/collision";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpDown,
  CarFront,
  CircleCheck,
  Disc3,
  PaintBucket,
  RectangleEllipsis,
  Rotate3D,
  Shield,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { useMobility, mobilityCommand, syncMobilityPosition } from "@/game/mobility/store";
import { garasiCommand, useGarasi } from "@/game/garasi/store";
import { bodyPaintColor } from "@/game/garasi/paint";
import { playWorkshopStart, playWorkshopSuccess } from "@/game/audio/workshop-sounds";
import { showroomVehicles } from "@/game/showroom/catalog";
import { WORKSHOPS } from "@/game/world/expansion-plan";
import { PIT_BAY, PIT_WORKSHOP } from "@/game/mandalika/model";
import { BUILDING_LOTS } from "@/game/world/outdoor-layout";
import { useGame } from "@/state/game-store";
import { useWarung, warungCommand } from "@/game/warung/store";
import { GameButton, useGamePanelLock } from "@/ui/game-ui/GamePanel";
import { connectionId } from "@/net/channel-store";
import { renderedVehicles } from "@/game/vehicles/runtime";
import { vehicleThumbnail } from "@/game/vehicles/thumbnails";
import { bikeModel, vehicleTransitioning, type RideVehicle } from "@/game/vehicles/model";
import { plateMounts } from "@/game/vehicles/plate-mounts";
import { startService, useWorkshop, type Service } from "@/game/vehicles/workshop";
import { ShowroomVehiclePreview } from "./ShowroomVehiclePreview";
import { VehicleCollectionScreen } from "./VehicleCollectionScreen";
import { WorkshopRims } from "./WorkshopWheels";
import { HudMenuArtwork } from "./HudMenuArtwork";
import { HudBalance } from "./HudBalance";
import { WorkshopPaint, type PaintDraft } from "./WorkshopPaint";
import { WorkshopTuning } from "./WorkshopTuning";
import {
  hasFullKit,
  FULL_KITS,
  type FullKitModel,
  supportsRims,
  supportsTuning,
  type BodyView,
  bodyPartsFor,
  type VehicleTuning,
  type WheelTarget,
} from "@/game/vehicles/tuning";
import "./side-menus.css";
import "./warung-service.css";
import "./garasi-panel.css";
import "./workshop-hud.css";
import "./workshop-tuning.css";

const money = (n: number) => "Rp" + n.toLocaleString("id-ID");
const models = showroomVehicles(null, null);
function BodykitIcon({ size }: { size: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 15.5v-5l4-1 3-3h5l4 4 3 1 1 4h-2M4 15.5H2m7 0h6M2 5h4M4 5v5m5 0h9M1 19h22" />
      <circle cx="6.5" cy="15" r="2.4" />
      <circle cx="17.5" cy="15" r="2.4" />
    </svg>
  );
}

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
  ["body", "Bodykit", BodykitIcon],
  ["rim", "Kaki-kaki", Disc3],
  ["height", "Suspensi", ArrowUpDown],
  ["plate", "Plat nomor", RectangleEllipsis],
] as const;
const wheelTabs = [
  ["rim", "Velg", Disc3],
  ["brake", "BBK", BrakeIcon],
] as const;
const serviceTabs = [
  ["service", "Perbaikan", Wrench],
  ["armor", "Armor", Shield],
] as const;
type WorkshopMode = (typeof services)[number][0] | (typeof wheelTabs)[number][0] | "armor";

function WorkshopPreview({ service, car }: { service: Service; car: RideVehicle }) {
  const busy = useMobility((state) => state.busy);
  const syncError = useMobility((state) => state.error);
  const [paymentError, setPaymentError] = useState("");
  const [receipt, setReceipt] = useState<{ fee: number; wallet: string } | null>(null);
  const [mode, setMode] = useState<WorkshopMode>("service");
  const [draft, setDraft] = useState<VehicleTuning | null>(null);
  const [bodyStatus, setBodyStatus] = useState<"loading" | "error" | "ready">("loading");
  const onBodyLoad = useCallback((loading: boolean, unavailable: boolean) => {
    setBodyStatus(unavailable ? "error" : loading ? "loading" : "ready");
  }, []);
  const [closeUp, setCloseUp] = useState(false);
  const [plateFront, setPlateFront] = useState(false);
  const [target, setTarget] = useState<WheelTarget>("all");
  const [bodyView, setBodyView] = useState<BodyView>(bodyPartsFor(car.model)[0]?.view ?? "car");
  const [paintDraft, setPaintDraft] = useState<PaintDraft | null>(null);
  const garage = useGarasi((state) => state.data);
  const hasWarung = useWarung((state) =>
    state.data ? !!state.data.warung : garage?.garasi.hasWarung,
  );
  const wallet =
    hasWarung === undefined ? "Kas usaha atau Tabungan" : hasWarung ? "Kas usaha" : "Tabungan";
  const paintable = !!car.stockColor && car.paintId !== undefined;
  const canTune = !!car.tuning && supportsRims(car.model);
  const fullTuning = supportsTuning(car.model);
  const wheels = mode === "rim" || mode === "brake";
  const tuning = canTune && (wheels || mode === "height" || mode === "body" || mode === "plate");
  const painting = mode === "paint" && paintable;
  const previewId = paintDraft?.id;
  const previewColor =
    previewId === "stock" ? car.stockColor : bodyPaintColor(garage?.catalog.paint ?? [], previewId);
  useEffect(() => {
    if (paintable || bodyPartsFor(car.model).length) void garasiCommand("read");
  }, [paintable, car.model]);
  const vehicle = models.find((v) => v.model === car.model);
  const fleet = garage?.garasi.niaga?.find(
    (v) => v.model === car.model && v.color === (car.stockColor ?? car.color),
  );
  const name =
    fleet?.name ??
    garage?.catalog.car.find((v) => v.model === car.model)?.name ??
    vehicle?.name ??
    "Kendaraan";
  const choice = draft ?? car.tuning;
  const previewTuning =
    painting && paintDraft && car.tuning
      ? { ...car.tuning, paintFinish: paintDraft.finish }
      : tuning
        ? choice
        : car.tuning;
  const servicing = mode === "service" || mode === "armor";
  const armorFee = car.armorPrice;
  const offersArmor =
    car.armor === true || (car.armor === false && armorFee !== undefined && armorFee > 0);
  const tabs =
    servicing && offersArmor
      ? serviceTabs
      : tuning && wheels && fullTuning && car.tuning?.caliperColor !== undefined
        ? wheelTabs
        : null;
  const title = service.lot.label;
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
        (event.target instanceof HTMLInputElement && event.target.type === "text") ||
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
    if (!stopped || useMobility.getState().busy) return;
    const armor = mode === "armor";
    setPaymentError("");
    if (armor) {
      if (!offersArmor || car.armor || !armorFee) return;
      playWorkshopStart("paint");
      await mobilityCommand("vehicle-armor", { vehicleId: car.id, armorFee });
    } else {
      if (!damage) return;
      playWorkshopStart("repair");
      await mobilityCommand("vehicle-repair", {
        vehicleId: car.id,
        damageAt: damage.at,
        repairFee: damage.fee,
      });
    }
    const current = useMobility.getState();
    const result = current.vehicles?.find((v) => v.id === car.id && v.mine);
    if (!current.error && result && (armor ? result.armor : !result.damage)) {
      playWorkshopSuccess();
      if (!armor && damage) setReceipt({ fee: damage.fee, wallet });
      void warungCommand("read");
      if (paintable || armor) void garasiCommand("read");
    } else {
      setPaymentError(current.error || "Pembayaran belum dikonfirmasi. Coba lagi.");
    }
  }

  return (
    <VehicleCollectionScreen
      title={title}
      className="game-ui game-garasi-sheet workshop-screen"
      onClose={leave}
      closeDisabled={busy}
      showCloseButton={false}
    >
      <div
        className="garasi-panel"
        data-mode={mode}
        onClick={(event) => {
          // Keep keyboard focus for Enter and Space, release it after a click or tap.
          if (event.detail > 0 && event.target instanceof Element) {
            event.target.closest("button")?.blur();
          }
        }}
      >
        <header className="workshop-header">
          <div className="workshop-brand">
            <span aria-hidden>
              <Wrench size={25} strokeWidth={2.6} />
            </span>
            <div>
              <strong>{name}</strong>
              <small>{title}</small>
            </div>
          </div>
          {garage?.garasi.cash != null && <HudBalance kind="kas" value={garage.garasi.cash} />}
          <div className="workshop-nav warung-counter-hud">
            <button
              className="mmo-side-button warung-toolbar-button"
              type="button"
              aria-label={`Keluar ${title}`}
              disabled={busy}
              data-game-close
              onClick={leave}
            >
              <HudMenuArtwork kind="warung-exit" />
              <span className="mmo-side-label">Keluar</span>
            </button>
            {(paintable || canTune) && (
              <div
                className="workshop-services"
                data-mods={canTune}
                role="group"
                aria-label="Layanan bengkel"
              >
                {services.map(([id, serviceLabel, Icon]) => {
                  const mod = id !== "service" && id !== "paint";
                  if (id === "body" && !bodyPartsFor(car.model).length) return null;
                  if (id === "height" && !fullTuning) return null;
                  if (id === "plate" && !plateMounts(car.model).length) return null;
                  const label = id === "rim" && !fullTuning ? "Velg" : serviceLabel;
                  const active = id === "rim" ? wheels : id === "service" ? servicing : mode === id;
                  if ((mod && !canTune) || (id === "paint" && !paintable)) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-label={label}
                      aria-pressed={active}
                      disabled={busy}
                      onClick={() => {
                        if (active) return;
                        setMode(id);
                        setPaintDraft(null);
                        setPaymentError("");
                        if (!mod) setDraft(null);
                        else if (mode === "plate" && !car.plateSupported && draft) {
                          // A preview on a legacy server must never block saving other parts.
                          const { plateText, plateTheme, plateRearOnly, ...other } = draft;
                          setDraft(other);
                        }
                        setCloseUp(id === "rim" && target !== "all");
                      }}
                    >
                      <Icon size={18} aria-hidden />{" "}
                      {canTune && id === "paint" ? "Cat bodi" : id === "plate" ? "Plat" : label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </header>
        <div className="garasi-preview">
          <ShowroomVehiclePreview
            variant="workshop"
            onLoadingChange={hasFullKit(car.model) ? onBodyLoad : undefined}
            model={car.model}
            name={name}
            color={painting ? (previewColor ?? car.color) : car.color}
            tuning={previewTuning}
            focus={
              !tuning
                ? "default"
                : mode === "plate"
                  ? plateFront
                    ? "front-plate"
                    : "rear-plate"
                  : mode === "body"
                    ? bodyView
                    : mode === "height"
                      ? "side"
                      : closeUp
                        ? mode === "rim" && target === "rear"
                          ? "rear-rim"
                          : "rim"
                        : "car"
            }
            stockColor={car.stockColor}
            appearance={car}
            image={vehicleThumbnail(car.model, fleet?.id)}
            damage={damage}
          />
          {mode === "plate" && (
            <button
              type="button"
              className="workshop-camera"
              onClick={() => setPlateFront(!plateFront)}
            >
              <Rotate3D size={18} aria-hidden />
              {plateFront ? "Lihat plat belakang" : "Lihat plat depan"}
            </button>
          )}
          {tuning && wheels && (
            <button type="button" className="workshop-camera" onClick={() => setCloseUp(!closeUp)}>
              {closeUp ? <CarFront size={18} aria-hidden /> : <Disc3 size={18} aria-hidden />}
              {closeUp
                ? fullTuning
                  ? "Lihat mobil"
                  : "Lihat kendaraan"
                : mode === "brake"
                  ? "Detail BBK"
                  : "Detail velg"}
            </button>
          )}
        </div>
        {tuning && wheels && choice && (
          <WorkshopRims
            rim={choice.rim}
            busy={busy}
            onSelect={(rim) => {
              if (rim !== choice.rim) setDraft({ ...choice, rim, rimColor: "stock" });
            }}
          />
        )}
        <section className="garasi-detail" aria-label="Detail servis">
          {tabs && (
            <div
              className={wheels ? "workshop-tabs workshop-wheel-tabs" : "workshop-tabs"}
              role="group"
              aria-label={wheels ? "Pengaturan kaki-kaki" : "Layanan servis"}
            >
              {tabs.map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={mode === id}
                  disabled={busy}
                  onClick={() => {
                    if (mode === id) return;
                    setMode(id);
                    setPaymentError("");
                    if (wheels) setCloseUp(id === "brake" || target !== "all");
                  }}
                >
                  <Icon size={17} aria-hidden /> {label}
                </button>
              ))}
            </div>
          )}
          {mode === "service" && !tabs && <h3>Servis kendaraan</h3>}
          {tuning && car.tuning ? (
            <WorkshopTuning
              key={choice?.rim}
              mode={mode}
              bodyStatus={
                hasFullKit(car.model) && (choice?.bodyKit ?? 0) !== (car.tuning.bodyKit ?? 0)
                  ? bodyStatus
                  : "ready"
              }
              onBodyView={setBodyView}
              target={target}
              onTarget={(next) => {
                setTarget(next);
                setCloseUp(next !== "all");
              }}
              car={car}
              applied={car.tuning}
              wallet={wallet}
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
              draft={paintDraft}
              onPreview={setPaintDraft}
            />
          ) : mode === "armor" && offersArmor ? (
            <>
              <div className="workshop-armor">
                {car.armor ? (
                  <p className="workshop-condition" role="status">
                    <ShieldCheck size={17} aria-hidden /> Armor terpasang
                  </p>
                ) : (
                  <h3>Pelindung cat</h3>
                )}
                <p>
                  Lapisan bening mencegah lecet ringan dan menyamarkan goresan baru. Bodi tetap bisa
                  penyok saat terbentur keras.
                </p>
                {damage && (
                  <p className="garasi-description">Kerusakan lama perlu diperbaiki terpisah.</p>
                )}
              </div>
              {!car.armor && armorFee !== undefined && (
                <>
                  <div className="workshop-bill">
                    <div>
                      <strong>Armor bodi</strong>
                      <p className="garasi-kind">{wallet} · Sekali per mobil</p>
                    </div>
                    <b>{money(armorFee)}</b>
                  </div>
                  <div className="garasi-vehicle-actions">
                    <GameButton
                      aria-label="Beli & pasang"
                      disabled={busy || !stopped}
                      onClick={() => void pay()}
                    >
                      {!stopped ? (
                        "Menyinkronkan…"
                      ) : busy ? (
                        "Memproses…"
                      ) : (
                        <PurchaseAmount amount={armorFee} />
                      )}
                    </GameButton>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div>
                <p className="workshop-condition" role="status" data-damaged={!!damage}>
                  {damage ? (
                    <Wrench size={15} aria-hidden />
                  ) : (
                    <CircleCheck size={16} aria-hidden />
                  )}
                  {damage
                    ? `Bodi ${area} ${damageStage(damage.power)}`
                    : receipt
                      ? "Perbaikan selesai"
                      : "Kondisi baik"}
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
                <div className="garasi-vehicle-actions">
                  <GameButton
                    aria-label="Bayar & perbaiki"
                    disabled={busy || !stopped}
                    onClick={() => void pay()}
                  >
                    {!stopped ? (
                      "Menyinkronkan…"
                    ) : busy ? (
                      "Memproses…"
                    ) : (
                      <PurchaseAmount amount={damage.fee} />
                    )}
                  </GameButton>
                  <GameButton className="game-button-soft" disabled={busy} onClick={leave}>
                    Nanti
                  </GameButton>
                </div>
              ) : (
                <p className="garasi-description">Tekan X untuk mundur keluar dari bengkel.</p>
              )}
            </>
          )}
          {servicing && (paymentError || (!stopped && syncError)) && (
            <p role="alert" className="workshop-error">
              {paymentError || syncError}
            </p>
          )}
        </section>
      </div>
    </VehicleCollectionScreen>
  );
}

// Share GlbCar's decoded GLB from entry onward. OptionalAsset clears failed
// loads so a later tap can retry without blocking the workshop.
function FullKitPreload({ model }: { model: FullKitModel }) {
  const url = carPath(model, LOW_QUALITY, FULL_KITS[model].bit);
  const { scene } = useGLTF(url, false);
  useVehicleAsset(url, scene, useGLTF.clear);
  return null;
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
    if (s.phase === "enter") void syncMobilityPosition();
    const timer = window.setTimeout(
      () => {
        if (useWorkshop.getState().service !== s) return;
        useWorkshop.setState({ service: s.phase === "enter" ? { ...s, phase: "quote" } : null });
        if (s.phase === "exit") void syncMobilityPosition();
      },
      Math.max(0, s.start + s.duration - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [s, carId]);

  if (!car) return null;
  return (
    <>
      {hasFullKit(car.model) && s.phase !== "exit" && (
        <OptionalAsset>
          <FullKitPreload model={car.model} />
        </OptionalAsset>
      )}
      {s.phase === "quote" ? (
        <WorkshopPreview service={s} car={car} />
      ) : (
        <div className="workshop-moving" data-hud-control role="status">
          <span>{s.phase === "enter" ? "Masuk bengkel…" : "Keluar bengkel…"}</span>
        </div>
      )}
    </>
  );
}

// Persist the last impact across HUD remounts (e.g. opening the map).
function DamageToast({ eventId, bike, power }: { eventId: string; bike: boolean; power: number }) {
  const [visible, setVisible] = useState(() => useWorkshop.getState().lastDamageNotice !== eventId);
  useEffect(() => {
    if (!visible) return;
    useWorkshop.setState({ lastDamageNotice: eventId });
    const timer = window.setTimeout(() => setVisible(false), 3000);
    return () => window.clearTimeout(timer);
  }, [eventId, visible]);
  if (!visible) return null;
  return (
    <div className="workshop-damage-toast" role="status" aria-atomic="true">
      <Wrench size={16} aria-hidden />
      {bike ? "Motor" : "Mobil"} {damageStage(power)}
    </div>
  );
}

const serviceBays = [...WORKSHOPS, PIT_BAY];

export function WorkshopHud() {
  useEffect(() => {
    useWorkshop.setState({ enabled: true });
    return () => useWorkshop.setState({ service: null, enabled: false });
  }, []);
  const service = useWorkshop((state) => state.service);
  const car = useMobility((s) => s.vehicles?.find((v) => v.mine && v.damage));
  const busy = useMobility((s) => s.busy);
  const [x, y, z] = useGame((s) => s.playerPos);
  if (service) return <ServiceSequence service={service} />;
  if (!car?.damage || car.pose.gang || Math.abs(y) >= 3) return null;
  const pose = renderedVehicles.get(car.id) ?? car.pose;
  const distance = (b: (typeof serviceBays)[number]) =>
    Math.hypot(b.position[0] - pose.x, b.position[2] - pose.z);
  const bay = serviceBays.reduce((a, b) => (distance(a) < distance(b) ? a : b));
  const driving = car.occupants.some((o) => o.connectionId === connectionId && o.seat === 0);
  const near = distance(bay) <= 4.5 && Math.hypot(x - bay.position[0], z - bay.position[2]) <= 6.5;
  if (vehicleTransitioning(car)) return null;
  if (driving) {
    if (distance(bay) <= 6.5) return null;
    const eventId = car.id + ":" + car.damage.at;
    return (
      <DamageToast
        key={eventId}
        eventId={eventId}
        bike={bikeModel(car.model)}
        power={car.damage.power}
      />
    );
  }
  if (!near) return null;
  const ready = Math.abs(pose.speed) < 0.6;
  return (
    <button
      type="button"
      data-hud-control
      className="workshop-action"
      aria-label={ready ? "Servis · " + money(car.damage.fee) : undefined}
      disabled={busy || !ready}
      onClick={() => {
        const lot = bay === PIT_BAY ? PIT_WORKSHOP : BUILDING_LOTS.find((l) => l.id === bay.lotId)!;
        startService(car.id, lot, pose, false);
      }}
    >
      {ready ? <PurchaseAmount amount={car.damage.fee} /> : "Berhenti untuk servis"}
    </button>
  );
}
