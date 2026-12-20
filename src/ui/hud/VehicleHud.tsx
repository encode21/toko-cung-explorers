import type { Pilot } from "@/game/mountain/flights";
import { inBromo } from "@/game/bromo/model";
import { useBromoTrip } from "@/game/bromo/trip";
import { vehiclePerformance } from "@/game/vehicles/performance";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { useEffect, useRef, useState } from "react";
import { Car, Flame, KeyRound, Megaphone, SwitchCamera, Users } from "lucide-react";
import { useMobility, mobilityCommand } from "@/game/mobility/store";
import { useCarControls } from "@/game/vehicles/car-controls";
import { CarPedals, CarWheel, IgnitionKey, SteeringButtons } from "./CarControls";
import { useGameSettings } from "@/state/game-settings";
import { bikeModel, hasCabin, vehicleFor } from "@/game/vehicles/model";
import { RIDE_REDLINE } from "@/game/audio/ride-engine-params";
import {
  activateVehicleBoost,
  toggleCarEngine,
  toggleCabinCamera,
  boardVehicle,
  honk,
  renderedVehicles,
  rideTelemetry,
  useVehicleInput,
  useVehicleBoarding,
} from "@/game/vehicles/runtime";
import { performContextAction, useContextActionState } from "@/game/interactions/context-action";
import type { RideVehicle } from "@/game/vehicles/model";
import { connectionId } from "@/net/channel-store";
import { remoteStates } from "@/net/useWorldChannel";
import { useNet } from "@/net/net-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { GameChoice } from "@/ui/game-ui/GamePrimitives";
import { useOjek } from "@/game/ojek/store";
import "./mobility-hud.css";
import "./mobile-controls.css";
import "./vehicle-hud.css";

export function VehicleHud({ touch }: { touch: boolean }) {
  const state = useMobility();
  const boardingVehicleId = useVehicleBoarding((s) => s.vehicleId);
  const boundaryWarning = useVehicleInput((s) => s.boundaryWarning);
  const submerged = useVehicleInput((s) => s.submerged);
  const roster = useNet((s) => s.roster);
  const [selected, setSelected] = useState("");
  const bikeSteering = useGameSettings((s) => s.bikeSteering);
  // NPC ojol passenger on the back seat (client-side only, not a vehicle occupant).
  const ojekOrder = useOjek((s) =>
    s.data?.ojek.order && s.picked === s.data.ojek.order.id ? s.data.ojek.order : null,
  );
  const vehicles = state.vehicles ?? [];
  const invitation = vehicles.find((v) =>
    v.occupants.some((s) => s.connectionId === connectionId && s.status === "pending"),
  );
  const ride = vehicleFor(vehicles, connectionId);
  const v = invitation ?? ride;
  if (!v || state.vehicleLeaving) return null;
  const driver = v.occupants.find((s) => s.seat === 0)?.connectionId;
  const ownDriver = driver === connectionId;
  const phase = v.occupants.find((s) => s.connectionId === connectionId)?.transition?.phase;
  if (phase === "entering" || phase === "exiting") return null;
  const approachingDoor = invitation?.id === boardingVehicleId;
  const seated = !invitation;
  const name = (id: string) => roster.find((r) => r.id === id)?.name ?? "Pemain";
  const pose = renderedVehicles.get(v.id) ?? v.pose;
  const available = roster.filter((r) => {
    const p = remoteStates.get(r.id);
    return (
      r.id !== connectionId &&
      p &&
      !vehicles.some((v) => v.occupants.some((s) => s.connectionId === r.id)) &&
      Math.hypot(p.x - pose.x, p.y - pose.y, p.z - pose.z) < 4
    );
  });
  const target = available.some((r) => r.id === selected) ? selected : available[0]?.id;
  const capacity = VEHICLE_DEFINITIONS[v.model].seats.length;
  const free = v.occupants.length + (ojekOrder ? 1 : 0) < capacity;
  // Mengemudi biasa tanpa info lain: tidak perlu kartu status (layar sudah ramai).
  // Trip members board the rented jeep by themselves.
  const jeep = v.model === "bromo-jeep";
  const plainDriving = ownDriver && !ojekOrder && seated;
  return (
    <>
      <div className="vehicle-submerged" data-dark={submerged === "dark"} aria-hidden />
      {seated && (
        <VehicleDriveControls vehicle={v} driver={ownDriver} busy={state.busy} touch={touch} />
      )}
      {(!plainDriving ||
        jeep ||
        (ownDriver && target && free) ||
        (ownDriver && boundaryWarning)) && (
        <div className="mobility-hud vehicle-hud" data-hud-control>
          <div className="mobility-card" role="status">
            {!plainDriving &&
              (invitation ? <Users size={18} aria-hidden /> : <Car size={18} aria-hidden />)}
            {!plainDriving && (
              <span>
                {approachingDoor
                  ? "Menuju pintu kendaraan…"
                  : invitation
                    ? `${name(driver!)} mengajakmu ${bikeModel(v.model) ? "bonceng" : "ikut"}`
                    : ownDriver && ojekOrder
                      ? `Ojol · antar ke ${ojekOrder.dropoff.name}`
                      : driver
                        ? `Menumpang bersama ${name(driver)}`
                        : "Belum ada sopir"}
              </span>
            )}
            {invitation && (
              <>
                <GameButton
                  disabled={state.busy || approachingDoor}
                  onClick={() => void boardVehicle(v, "vehicle-accept")}
                >
                  Terima
                </GameButton>
                <GameButton
                  disabled={state.busy}
                  onClick={() => void mobilityCommand("vehicle-decline", { vehicleId: v.id })}
                >
                  Tolak
                </GameButton>
              </>
            )}
            {jeep && seated && (
              <GameButton
                disabled={state.busy || Math.abs(pose.speed) >= 0.8}
                onClick={() => useBromoTrip.setState({ panel: "seats" })}
              >
                Pindah kursi
              </GameButton>
            )}
            {ownDriver && !jeep && target && free && (
              <>
                {available.length > 1 && (
                  <GameChoice
                    label="Pilih penumpang"
                    options={available.map((r) => ({ value: r.id, label: r.name }))}
                    value={target}
                    onChange={setSelected}
                  />
                )}
                <GameButton
                  disabled={state.busy || Math.abs(pose.speed) >= 0.8}
                  onClick={() =>
                    void mobilityCommand("vehicle-invite", { vehicleId: v.id, target })
                  }
                >
                  {bikeModel(v.model) ? "Ajak bonceng" : "Ajak ikut"}
                </GameButton>
              </>
            )}
            {ownDriver && boundaryWarning && (
              <div className="vehicle-boundary-warning" role="status">
                <strong>
                  {boundaryWarning === "water"
                    ? "Awas, tepi air di depan"
                    : boundaryWarning === "closed"
                      ? v.model === "bromo-jeep"
                        ? "Jip sewaan hanya sampai Pos Jemplang"
                        : "Jalur khusus jip & Ford Raptor"
                      : inBromo(pose.x, pose.z)
                        ? "Tepi jalur · Kembali ke jalan"
                        : "Batas area kendaraan · Putar balik"}
                </strong>
                {boundaryWarning === "closed" && (
                  <span className="vehicle-boundary-reason">
                    {v.model === "bromo-jeep"
                      ? "Parkir di pos untuk mengakhiri sewa, lalu lanjut dengan mobilmu."
                      : "Mobil ini tidak bisa lewat. Parkir di Pos Jemplang, lalu sewa jip."}
                  </span>
                )}
                <span className="vehicle-boundary-keyboard">Tekan S untuk mundur, lalu belok.</span>
                <span className="vehicle-boundary-touch">
                  {bikeModel(v.model) && bikeSteering === "analog"
                    ? "Tarik analog ke bawah, lalu belok."
                    : "Tahan rem untuk mundur, lalu belok."}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function VehicleDriveControls({
  vehicle,
  driver,
  busy,
  touch,
}: {
  vehicle: RideVehicle;
  driver: boolean;
  busy: boolean;
  touch: boolean;
}) {
  const bike = bikeModel(vehicle.model);
  const car = driver && !bike;
  const sport = driver && vehiclePerformance(vehicle.model).sport;
  const mode = useGameSettings((s) => (bike ? s.bikeSteering : s.carSteering));
  const pedals = driver && (!bike || mode !== "analog");
  const cabinAvailable = driver && hasCabin(vehicle.model);
  const inCabin = useVehicleInput((s) => s.cabinVehicleId === vehicle.id);
  const cameraLabel = inCabin ? "Kamera luar (V)" : "Kamera kabin (V)";
  const running = useCarControls((s) => s.vehicleId === vehicle.id);
  const submitting = useContextActionState((s) => s.busy);
  const boostUntil = useVehicleInput((s) => (s.boostVehicleId === vehicle.id ? s.boostUntil : 0));
  const boostReadyAt = useVehicleInput((s) => s.boostReadyAt);
  const [now, setNow] = useState(() => performance.now());
  const boosting = sport && boostUntil > now;
  const boostState = boosting ? "active" : boostReadyAt > now ? "charging" : "ready";
  const nextUpdate = boosting ? boostUntil : boostReadyAt;
  useEffect(() => {
    if (nextUpdate <= now) return;
    const remaining = Math.max(0, nextUpdate - performance.now());
    const timer = window.setTimeout(() => setNow(performance.now()), remaining);
    return () => window.clearTimeout(timer);
  }, [nextUpdate, now]);
  useEffect(() => {
    if (!driver) return;
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        event.repeat ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        target?.closest("input, textarea, select, [contenteditable]")
      )
        return;
      if (event.code === "KeyH") honk(vehicle);
      if (event.code === "ShiftLeft" || event.code === "ShiftRight") activateVehicleBoost(vehicle);
      if (car && event.code === "KeyK") toggleCarEngine(vehicle);
      if (cabinAvailable && event.code === "KeyV") toggleCabinCamera(vehicle);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [driver, vehicle, car, cabinAvailable]);

  const boostLabel =
    boostState === "active"
      ? "NOS aktif"
      : boostState === "charging"
        ? "NOS sedang mengisi ulang"
        : "NOS";
  const exitLabel = bike ? "Turun dari motor (F)" : "Buka pintu dan turun (F)";
  const gauge = driver && <Speedometer rpmScale={vehicle.model === "cung-eclipse" ? 2 : 1} />;

  // Keep the keyboard listener and the instruments on desktop. The touch
  // controls should not be focusable or take mouse input there.
  if (!touch) {
    if (!driver) return null;
    return (
      <div className="vehicle-instruments">
        {gauge}
        {(sport || (car && !running)) && (
          <span className="vehicle-indicator" data-state={car && !running ? "off" : boostState}>
            {car && !running ? (
              <>
                <KeyRound aria-hidden />K · Nyalakan mesin
              </>
            ) : (
              <>
                <Flame aria-hidden />
                {boosting ? "NOS aktif" : boostState === "charging" ? "Mengisi NOS" : "NOS siap"}
              </>
            )}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={pedals ? "vehicle-drive-controls car-drive-controls" : "vehicle-drive-controls"}
      role="group"
      aria-label="Kontrol kendaraan"
      data-hud-control
    >
      {driver && mode === "wheel" && <CarWheel />}
      {driver && mode === "buttons" && <SteeringButtons />}
      {gauge}
      {driver && (
        <div className="vehicle-drive-tools">
          {cabinAvailable && (
            <button
              type="button"
              className="vehicle-drive-action vehicle-tool"
              data-vehicle-drive-action="camera"
              aria-label={cameraLabel}
              aria-pressed={inCabin}
              aria-keyshortcuts="V"
              title={cameraLabel}
              onClick={() => toggleCabinCamera(vehicle)}
            >
              <SwitchCamera aria-hidden />
            </button>
          )}
          <button
            type="button"
            className="vehicle-drive-action vehicle-tool"
            data-vehicle-drive-action="horn"
            aria-label="Klakson (H)"
            aria-keyshortcuts="H"
            title="Klakson (H)"
            onClick={() => honk(vehicle)}
          >
            <Megaphone aria-hidden />
          </button>
        </div>
      )}
      <div className="vehicle-drive-buttons">
        {sport && (
          <button
            type="button"
            className="mobile-action-disc vehicle-drive-action vehicle-drive-nos"
            data-vehicle-drive-action="nos"
            aria-keyshortcuts="Shift"
            data-boost-state={boostState}
            aria-label={boostLabel}
            title={boostLabel}
            disabled={(car && !running) || boostState !== "ready"}
            onClick={() => activateVehicleBoost(vehicle)}
          >
            <Flame aria-hidden />
          </button>
        )}
        <button
          type="button"
          className="mobile-action-disc vehicle-drive-action"
          data-vehicle-drive-action="exit"
          aria-label={exitLabel}
          title={exitLabel}
          disabled={busy || submitting}
          onClick={() => void performContextAction("vehicle:exit")}
        >
          <VehicleExitIcon />
        </button>
        {car && <IgnitionKey running={running} onToggle={() => toggleCarEngine(vehicle)} />}
        {pedals && <CarPedals bike={bike} running={bike || running} />}
      </div>
    </div>
  );
}

function VehicleExitIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M10 2h4a4 4 0 0 1 4 3.8l.5 12a4 4 0 0 1-4 4.2h-5a4 4 0 0 1-4-4.2l.5-12A4 4 0 0 1 10 2ZM8.5 6.2a.8.8 0 0 1 .8-.7h5.4a.8.8 0 0 1 .8.7l.3 2.8H8.2l.3-2.8Zm-.1 10.2h7.2v1.8a.8.8 0 0 1-.8.8H9.2a.8.8 0 0 1-.8-.8v-1.8Z"
      />
      <path
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m6.2 9.4-4.5 3v3.4l4.2-2m11.9-4.4 4.5 3v3.4l-4.2-2"
      />
    </svg>
  );
}

// Analog needle is a rev counter (×1000 rpm); the digits stay km/h. Orange = redline, where it shifts up.
const DIAL_MAX = 8;
const SWEEP = 240; // degrees, -120° (0 rpm) to +120° (DIAL_MAX)
const angle = (rev: number) => -SWEEP / 2 + (Math.min(rev, DIAL_MAX) / DIAL_MAX) * SWEEP;
const polar = (deg: number, r: number) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [60 + r * Math.cos(rad), 60 + r * Math.sin(rad)] as const;
};
const TICKS = Array.from({ length: DIAL_MAX * 2 + 1 }, (_, i) => i / 2);
const arc = (from: number, to: number, r: number) => {
  const [x1, y1] = polar(angle(from), r);
  const [x2, y2] = polar(angle(to), r);
  return `M${x1} ${y1} A${r} ${r} 0 ${angle(to) - angle(from) > 180 ? 1 : 0} 1 ${x2} ${y2}`;
};

/** Needle and reading follow ride telemetry without rendering React every frame. */
export function Speedometer({ pilot, rpmScale = 1 }: { pilot?: Pilot; rpmScale?: number }) {
  const needle = useRef<SVGGElement>(null);
  const value = useRef<SVGTextElement>(null);
  const gear = useRef<SVGTextElement>(null);
  useEffect(() => {
    let frame = 0;
    let shown = -1;
    let eased = 0;
    const tick = () => {
      const target = Math.abs(pilot?.speed ?? rideTelemetry.speed) * 3.6;
      eased += ((pilot ? target / 20 : rideTelemetry.rpm * DIAL_MAX) - eased) * 0.25; // a little needle inertia
      const kmh = Math.round(target);
      if (needle.current) needle.current.style.transform = `rotate(${angle(eased)}deg)`;
      if (kmh !== shown && value.current) {
        shown = kmh;
        value.current.textContent = String(kmh).padStart(3, "0");
      }
      const mode = pilot
        ? pilot.climb > 1
          ? "↑"
          : pilot.climb < -1
            ? "↓"
            : "H"
        : rideTelemetry.gear;
      if (gear.current && gear.current.textContent !== mode) gear.current.textContent = mode;
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [pilot]);
  return (
    <div className="vehicle-gauge">
      <svg
        viewBox="0 0 120 120"
        role="img"
        aria-label={pilot ? "Kecepatan helikopter" : "Takometer dan kecepatan"}
      >
        <circle cx="60" cy="60" r="58" fill="#090f19df" stroke="#b0c0d255" strokeWidth="1" />
        <circle cx="60" cy="60" r="51" fill="#11192388" />
        <path d={arc(0, DIAL_MAX, 46)} stroke="#fffef544" strokeWidth="4" fill="none" />
        <path
          d={arc(RIDE_REDLINE * DIAL_MAX, DIAL_MAX, 46)}
          stroke="#ff8050"
          strokeWidth="4"
          fill="none"
        />
        {TICKS.map((k) => {
          const major = k % 1 === 0;
          const [x1, y1] = polar(angle(k), 48);
          const [x2, y2] = polar(angle(k), major ? 41 : 44);
          const [tx, ty] = polar(angle(k), 35);
          return (
            <g key={k}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#fffef5"
                strokeWidth={major ? 1 : 0.55}
              />
              {major && k % 2 === 0 && (
                <text x={tx} y={ty + 3} textAnchor="middle" className="vehicle-gauge-num">
                  {k * (pilot ? 20 : rpmScale)}
                </text>
              )}
            </g>
          );
        })}
        <g ref={needle} className="vehicle-gauge-needle">
          <path d="M57 5 L60 17 L63 5 Z" fill="#61f4d8" />
        </g>
        <text ref={value} x="60" y="64" textAnchor="middle" className="vehicle-gauge-value">
          000
        </text>
        <text x="60" y="77" textAnchor="middle" className="vehicle-gauge-unit">
          KM/J
        </text>
        <rect x="50" y="85" width="20" height="16" rx="4" fill="#ffffff18" stroke="#ffffff44" />
        <text ref={gear} x="60" y="97" textAnchor="middle" className="vehicle-gauge-gear">
          N
        </text>
      </svg>
    </div>
  );
}
