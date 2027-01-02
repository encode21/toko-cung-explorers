import { TouringPanorama } from "./TouringPanorama";
import type { Pilot } from "@/game/mountain/flights";
import { inBromo } from "@/game/bromo/model";
import { canTow, towToPost } from "@/game/bromo/tow";
import { vehiclePerformance } from "@/game/vehicles/performance";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { useEffect, useRef, useState } from "react";
import { useHud } from "@/state/hud-store";
import {
  Camera,
  Car,
  Motorbike,
  Flame,
  KeyRound,
  Megaphone,
  SwitchCamera,
  Truck,
} from "lucide-react";
import { useMobility } from "@/game/mobility/store";
import { useCarControls } from "@/game/vehicles/car-controls";
import { DrivePedals, CarWheel, IgnitionKey, SteeringButtons } from "./CarControls";
import { useGameSettings } from "@/state/game-settings";
import {
  bikeModel,
  hasDriverCamera,
  vehicleFor,
  vehicleInvitationFor,
} from "@/game/vehicles/model";
import { RIDE_REDLINE } from "@/game/audio/ride-engine-params";
import {
  activateVehicleBoost,
  toggleCarEngine,
  toggleCabinCamera,
  honk,
  renderedVehicles,
  rideTelemetry,
  useVehicleInput,
  useVehicleBoarding,
} from "@/game/vehicles/runtime";
import { performContextAction, useContextActionState } from "@/game/interactions/context-action";
import type { RideVehicle } from "@/game/vehicles/model";
import { connectionId } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { InvitePassenger, PassengerInvitation } from "./VehicleInvitation";
import { TalkButton } from "./VehicleVoice";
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
  // NPC ojol passenger on the back seat (client-side only, not a vehicle occupant).
  const ojekOrder = useOjek((s) =>
    s.data?.ojek.order && s.picked === s.data.ojek.order.id ? s.data.ojek.order : null,
  );
  const vehicles = state.vehicles ?? [];
  const invitation = vehicleInvitationFor(vehicles, connectionId);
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
  const capacity = VEHICLE_DEFINITIONS[v.model].seats.length;
  const free = v.occupants.length + (ojekOrder ? 1 : 0) < capacity;
  const passenger = seated && !ownDriver;
  const canInvite = ownDriver && free;
  return (
    <>
      <div className="vehicle-submerged" data-dark={submerged === "dark"} aria-hidden />
      {seated && ownDriver && v.personal && <TouringPanorama vehicle={v} />}
      {seated && (
        <VehicleDriveControls vehicle={v} driver={ownDriver} busy={state.busy} touch={touch} />
      )}
      {passenger && (
        <div className="vehicle-passenger" role="status">
          {bikeModel(v.model) ? <Motorbike size={15} aria-hidden /> : <Car size={15} aria-hidden />}
          <span>{driver ? `Sopir · ${name(driver)}` : "Belum ada sopir"}</span>
        </div>
      )}
      {invitation && (
        <PassengerInvitation
          vehicle={v}
          driver={roster.find((r) => r.id === driver)}
          busy={state.busy}
          approachingDoor={approachingDoor}
        />
      )}
      {canInvite && (
        <InvitePassenger vehicle={v} busy={state.busy} vehicles={vehicles} roster={roster} />
      )}
      {ownDriver && boundaryWarning && (
        <div className="mobility-hud vehicle-hud" data-hud-control>
          <div className="mobility-card" role="status">
            <div className="vehicle-boundary-warning" role="status">
              <strong>
                {boundaryWarning === "water"
                  ? "Awas, tepi air di depan"
                  : boundaryWarning === "closed"
                    ? v.model === "bromo-jeep"
                      ? "Jip sewaan hanya sampai Pos Jemplang"
                      : "Jalur khusus jip, Reptil & Trail MX"
                    : inBromo(pose.x, pose.z)
                      ? "Tepi jalur · Kembali ke jalan"
                      : "Batas area kendaraan · Putar balik"}
              </strong>
              {boundaryWarning === "closed" && (
                <span className="vehicle-boundary-reason">
                  {v.model === "bromo-jeep"
                    ? "Parkir di pos untuk mengakhiri sewa, lalu lanjut dengan mobilmu."
                    : "Parkir di Pos Jemplang, lalu sewa jip atau panggil kendaraan lain."}
                </span>
              )}
              <span className="vehicle-boundary-keyboard">Tekan S untuk mundur, lalu belok.</span>
              <span className="vehicle-boundary-touch">Tahan rem untuk mundur, lalu belok.</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** The driver can only take pictures while standing still. */
function StoppedCamera({
  vehicle,
  className,
  text,
}: {
  vehicle: RideVehicle;
  className: string;
  text?: boolean;
}) {
  const [stopped, setStopped] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(
      () => setStopped(Math.abs((renderedVehicles.get(vehicle.id) ?? vehicle.pose).speed) < 0.3),
      250,
    );
    return () => window.clearInterval(timer);
  }, [vehicle]);
  if (!stopped) return null;
  return (
    <button
      type="button"
      className={className}
      aria-label="Buka kamera"
      title="Kamera"
      onClick={() => useHud.getState().setSheet("camera")}
    >
      <Camera aria-hidden />
      {text && "Kamera"}
    </button>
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
  const sport = car && vehiclePerformance(vehicle.model).sport;
  const mode = useGameSettings((s) => (bike ? s.bikeSteering : s.carSteering));
  const showShortcuts = useGameSettings((s) => s.showDrivingShortcuts);
  const cabinAvailable = driver && hasDriverCamera(vehicle.model);
  const panelVisible = useVehicleInput((s) => s.cabinGauge);
  const inCabin = useVehicleInput((s) => s.cabinVehicleId === vehicle.id);
  const cameraLabel = inCabin
    ? "Kamera luar (V)"
    : bike
      ? "Kamera pengendara (V)"
      : "Kamera kabin (V)";
  const stranded = useVehicleInput((s) => !!s.boundaryWarning);
  const tow = driver && canTow(vehicle, stranded);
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
      if (sport && (event.code === "ShiftLeft" || event.code === "ShiftRight"))
        activateVehicleBoost(vehicle);
      if (car && event.code === "KeyK") toggleCarEngine(vehicle);
      if (cabinAvailable && event.code === "KeyV") toggleCabinCamera(vehicle);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [driver, vehicle, car, sport, cabinAvailable]);

  const boostLabel =
    boostState === "active"
      ? "NOS aktif"
      : boostState === "charging"
        ? "NOS sedang mengisi ulang"
        : "NOS";
  const exitLabel = bike ? "Turun dari motor (F)" : "Buka pintu dan turun (F)";
  const gauge = driver && !(touch && car && inCabin && panelVisible) && (
    <Speedometer
      compact={touch && car && inCabin}
      rpmScale={vehicle.model === "cung-eclipse" ? 2 : 1}
    />
  );

  // Drivers use the keyboard on desktop. Passengers have the same photo and exit actions on both.
  if (!touch && driver) {
    return (
      <div className="vehicle-instruments">
        {/* mousedown keeps focus off the buttons, so Space stays the brake. */}
        <div
          className="vehicle-shortcuts"
          data-hud-control
          onMouseDown={(event) => event.preventDefault()}
        >
          {showShortcuts && cabinAvailable && (
            <button
              type="button"
              className="vehicle-shortcut"
              data-vehicle-drive-action="camera"
              aria-label={cameraLabel}
              aria-pressed={inCabin}
              aria-keyshortcuts="V"
              onClick={() => toggleCabinCamera(vehicle)}
            >
              <kbd>V</kbd>
              {inCabin ? "Kamera luar" : "Kamera pengemudi"}
            </button>
          )}
          {showShortcuts && (
            <button
              type="button"
              className="vehicle-shortcut"
              aria-keyshortcuts="F1"
              onClick={() => useHud.getState().setSheet("hotkeys")}
            >
              <kbd>F1</kbd>
              Bantuan
            </button>
          )}
          {tow && (
            <button type="button" className="vehicle-shortcut" onClick={() => towToPost(vehicle)}>
              <Truck aria-hidden />
              Derek
            </button>
          )}
          <StoppedCamera vehicle={vehicle} className="vehicle-shortcut" text />
          <TalkButton className="vehicle-shortcut" label />
        </div>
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
      className={driver ? "vehicle-drive-controls car-drive-controls" : "vehicle-drive-controls"}
      data-cabin={(car && inCabin) || undefined}
      data-motorcycle={bike || undefined}
      role="group"
      aria-label="Kontrol kendaraan"
      data-hud-control
    >
      {driver && mode === "wheel" && <CarWheel cabin={car && inCabin} />}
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
          {tow && (
            <button
              type="button"
              className="vehicle-drive-action vehicle-tool"
              aria-label="Derek ke Pos Jemplang"
              title="Derek ke Pos Jemplang"
              onClick={() => towToPost(vehicle)}
            >
              <Truck aria-hidden />
            </button>
          )}
          <StoppedCamera vehicle={vehicle} className="vehicle-drive-action vehicle-tool" />
          <TalkButton className="vehicle-drive-action vehicle-tool" />
        </div>
      )}
      <div className="vehicle-drive-buttons">
        {!driver && (
          <button
            type="button"
            className="mobile-action-disc vehicle-drive-action vehicle-selfie"
            aria-label="Selfie penumpang"
            title="Selfie"
            onClick={() => useHud.getState().setSheet("camera")}
          >
            <Camera aria-hidden />
          </button>
        )}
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
          {bike ? <BikeExitIcon /> : <VehicleExitIcon />}
        </button>
        {car && <IgnitionKey running={running} onToggle={() => toggleCarEngine(vehicle)} />}
        {driver && <DrivePedals bike={bike} running={bike || running} />}
      </div>
    </div>
  );
}

function BikeExitIcon() {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 7h10m-4-4 4 4-4 4" />
      <circle cx="6" cy="20" r="4" />
      <circle cx="22" cy="20" r="4" />
      <path d="m22 20-4-11h-1m-14 5h6l3 2 3-3h4M6 20h8l5-6" />
    </svg>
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
export function Speedometer({
  pilot,
  rpmScale = 1,
  compact = false,
}: {
  pilot?: Pilot;
  rpmScale?: number;
  compact?: boolean;
}) {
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
      if (needle.current) {
        needle.current.style.transform = compact
          ? `scaleX(${Math.min(eased / DIAL_MAX, 1)})`
          : `rotate(${angle(eased)}deg)`;
      }
      if (kmh !== shown && value.current) {
        shown = kmh;
        value.current.textContent = compact ? String(kmh) : String(kmh).padStart(3, "0");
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
  }, [pilot, compact]);
  if (compact) {
    return (
      <div className="vehicle-gauge cabin-readout">
        <svg viewBox="0 0 112 46" role="img" aria-label="Kecepatan, gigi dan putaran mesin">
          <rect x="1" y="1" width="110" height="44" rx="12" fill="#071725e8" stroke="#accad67a" />
          <text
            ref={value}
            x="32"
            y="28"
            textAnchor="middle"
            fontSize="24"
            fontWeight="850"
            fill="#fffef5"
          >
            000
          </text>
          <text x="58" y="28" fontSize="10" fontWeight="800" fill="#c6deed">
            KM/J
          </text>
          <rect x="85" y="7" width="20" height="24" rx="6" fill="#204b55" />
          <text
            ref={gear}
            x="95"
            y="25"
            textAnchor="middle"
            fontSize="16"
            fontWeight="850"
            fill="#9affdf"
          >
            N
          </text>
          <path d="M10 37H102" stroke="#466070" strokeWidth="4" />
          <path d="M86 37H102" stroke="#fa844c" strokeWidth="4" />
          <g transform="translate(10 37)">
            <g ref={needle}>
              <path d="M0 0H92" stroke="#67ecd6" strokeWidth="4" />
            </g>
          </g>
        </svg>
      </div>
    );
  }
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
