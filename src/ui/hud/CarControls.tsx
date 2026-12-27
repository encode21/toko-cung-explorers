import { ChevronLeft, ChevronRight, KeyRound } from "lucide-react";
import { useCarControls } from "@/game/vehicles/car-controls";
import { useVehicleInput } from "@/game/vehicles/runtime";
import { LOCK_DEGREES } from "./car-gestures";
import "./car-controls.css";

export function CarWheel({ cabin }: { cabin: boolean }) {
  const steer = useVehicleInput((s) => s.steer);
  return (
    <button
      type="button"
      className="car-wheel"
      role="slider"
      data-vehicle-drive-action="steering"
      aria-label="Setir kendaraan"
      aria-keyshortcuts="A D ArrowLeft ArrowRight"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={Math.round(steer * 100)}
      title="Putar setir atau geser ke kiri dan kanan (A/D)"
    >
      <svg
        viewBox="0 0 160 160"
        aria-hidden="true"
        style={{ transform: `rotate(${steer * LOCK_DEGREES}deg)` }}
      >
        {cabin ? (
          <g fill="none">
            <circle cx="80" cy="80" r="73" stroke="#10293999" strokeWidth="12" />
            <circle cx="80" cy="80" r="73" stroke="#fffef5a8" strokeWidth="2" />
            <path
              d="M9 63Q5 80 9 97M151 63Q155 80 151 97"
              stroke="#fffef5d9"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path d="M80 2V15" stroke="#ffc150" strokeWidth="8" />
          </g>
        ) : (
          <>
            <circle cx="80" cy="80" r="78" fill="currentColor" fillOpacity=".05" />
            <g
              fill="#162b39"
              fillOpacity=".83"
              stroke="#fffef5"
              strokeOpacity=".65"
              strokeWidth="1.7"
            >
              <path d="M13 66Q47 65 61 62H99Q113 65 147 66L146 88Q106 87 100 103L92 149H68L60 103Q54 87 14 88Z" />
              <circle cx="80" cy="80" r="24" />
            </g>
            <circle
              cx="80"
              cy="80"
              r="68"
              fill="none"
              stroke="#fffef5"
              strokeOpacity=".7"
              strokeWidth="21"
            />
            <circle
              cx="80"
              cy="80"
              r="68"
              fill="none"
              stroke="#152b38"
              strokeOpacity=".82"
              strokeWidth="18"
            />
            <path
              d="M13 68Q10 81 15 96M147 68Q150 81 145 96"
              stroke="#425d66"
              strokeWidth="13"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M12 76H29M131 76H148M73 116L76 134H84L87 116"
              stroke="#fffef5"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              opacity=".8"
            />
            <path d="M64 78Q80 69 96 78L93 84Q80 79 67 84Z" fill="#fffef5" />
            <path d="M80 4V20" stroke="#ffb52e" strokeWidth="8" />
          </>
        )}
      </svg>
    </button>
  );
}

export function SteeringButtons() {
  const turn = useCarControls((s) => Math.sign(s.steer));
  return (
    <div className="car-arrows">
      {(["left", "right"] as const).map((side) => {
        const left = side === "left";
        const Arrow = left ? ChevronLeft : ChevronRight;
        return (
          <button
            type="button"
            key={side}
            data-vehicle-drive-action={side}
            aria-label={left ? "Belok kiri" : "Belok kanan"}
            aria-keyshortcuts={left ? "A ArrowLeft" : "D ArrowRight"}
            aria-pressed={turn === (left ? -1 : 1)}
          >
            <Arrow aria-hidden strokeWidth={3.5} />
          </button>
        );
      })}
    </div>
  );
}

export function IgnitionKey({ running, onToggle }: { running: boolean; onToggle: () => void }) {
  const action = running ? "Matikan" : "Nyalakan";
  const label = action + " mesin (K)";
  return (
    <button
      type="button"
      className="car-ignition"
      data-vehicle-drive-action="ignition"
      aria-pressed={running}
      aria-keyshortcuts="K"
      aria-label={label}
      title={label}
      onClick={onToggle}
    >
      <span>
        <KeyRound aria-hidden strokeWidth={2.7} />
      </span>
      <strong className="mmo-side-label">{action}</strong>
    </button>
  );
}

function MotorcycleGrip({ brake = false }: { brake?: boolean }) {
  return (
    <svg
      viewBox="0 0 48 34"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {brake ? (
        <>
          <path d="M5 24h7m0-5h4v10h-4zM16 21h23q4 0 4 5v1H16" />
          <g className="bike-lever">
            <path d="M9 21v-6q0-6 7-6l23 4" />
            <circle cx="41" cy="13" r="2" fill="currentColor" />
          </g>
          <path d="M26 3v11m-4-4 4 4 4-4" className="bike-hint" />
        </>
      ) : (
        <>
          <path d="M3 22h6m0-8h5v16H9zM14 17h26l4 3v5l-4 2H14M36 17v10" />
          <path d="M19 20v4m5-4v4m5-4v4" />
          <path d="M17 13c0-12 13-13 13-1m-4-3 4 4 4-4" className="bike-hint" />
        </>
      )}
    </svg>
  );
}

export function DrivePedals({ running, bike }: { running: boolean; bike: boolean }) {
  const gas = useVehicleInput((s) => s.throttle > 0);
  const brake = useVehicleInput((s) => s.brake || s.throttle < 0);
  return (
    <>
      <button
        type="button"
        className={bike ? "bike-grip bike-brake" : "car-pedal car-brake"}
        data-vehicle-drive-action="brake"
        aria-label="Rem, tahan untuk mundur"
        title="Rem (Spasi) atau tahan untuk mundur (S)"
        aria-keyshortcuts="S Space"
        data-pressed={brake}
        onKeyDown={(e) => {
          if (e.key === "Enter") useCarControls.getState().setBrake(true);
        }}
        onKeyUp={(e) => {
          if (e.key === "Enter") useCarControls.getState().setBrake(false);
        }}
        onBlur={() => useCarControls.getState().setBrake(false)}
      >
        {bike ? <MotorcycleGrip brake /> : <span aria-hidden />}
        Rem
      </button>
      <button
        type="button"
        className={bike ? "bike-grip bike-gas" : "car-pedal car-gas"}
        data-vehicle-drive-action="gas"
        aria-label="Gas"
        title={running ? "Gas (W)" : "Nyalakan mesin dahulu (K)"}
        aria-keyshortcuts="W"
        disabled={!running}
        data-pressed={gas}
        onKeyDown={(e) => {
          if (e.key === "Enter") useCarControls.getState().setGas(true, bike);
        }}
        onKeyUp={(e) => {
          if (e.key === "Enter") useCarControls.getState().setGas(false);
        }}
        onBlur={() => useCarControls.getState().setGas(false)}
      >
        {bike ? <MotorcycleGrip /> : <span aria-hidden />}
        Gas
      </button>
    </>
  );
}
