import { useState } from "react";
import { Check } from "lucide-react";
import { bikeModel } from "@/game/vehicles/model";
import { ownVehicle } from "@/game/vehicles/runtime";
import { useGameSettings, type SteeringMode } from "@/state/game-settings";
import { useTouchControls } from "@/hooks/use-touch";
import { SettingsSwitch } from "./SettingsSwitch";

const modes = [
  {
    value: "wheel",
    label: "Setir",
    hint: "Putar setir atau geser bagian tengahnya untuk berbelok.",
  },
  {
    value: "analog",
    label: "Analog",
    hint: "Geser ke kiri atau kanan untuk belok. Gunakan Gas untuk maju dan tahan Rem untuk mundur.",
  },
  {
    value: "buttons",
    label: "Kiri-kanan",
    hint: "Tahan panah kiri atau kanan sambil menekan gas.",
  },
] as const;

function ModeIcon({ mode }: { mode: SteeringMode }) {
  return (
    <svg
      viewBox="0 0 48 36"
      aria-hidden
      fill="none"
      stroke="#285965"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {mode === "wheel" ? (
        <>
          <circle cx="24" cy="18" r="15" fill="#fffef5" />
          <circle cx="24" cy="18" r="11" fill="#b3edf2" />
          <path d="M12 16h24v4l-7 2-3 9h-4l-3-9-7-2Z" fill="#285965" />
          <circle cx="24" cy="18" r="4.6" fill="#fffef5" />
          <path d="M24 3v4" stroke="#ff9c18" strokeWidth="3" />
        </>
      ) : mode === "analog" ? (
        <>
          <circle cx="24" cy="18" r="15" fill="#b3edf2" />
          <path d="M15 15l-3 3 3 3m18-6 3 3-3 3" />
          <circle cx="24" cy="18" r="6.2" fill="#fffef5" />
          <circle cx="24" cy="18" r="3.2" fill="#ffb52e" stroke="none" />
        </>
      ) : (
        <>
          <rect x="2" y="6" width="20" height="24" rx="6" fill="#b3edf2" />
          <rect x="26" y="6" width="20" height="24" rx="6" fill="#fffef5" />
          <path d="m14 13-5 5 5 5m20-10 5 5-5 5" strokeWidth="3.5" />
        </>
      )}
    </svg>
  );
}

export function DrivingSettings() {
  const [bike, setBike] = useState(() => {
    const vehicle = ownVehicle();
    return vehicle ? bikeModel(vehicle.model) : false;
  });
  const touch = useTouchControls();
  const current = useGameSettings((s) => (bike ? s.bikeSteering : s.carSteering));
  const cameraShake = useGameSettings((s) => s.cameraShake);
  const motionBlur = useGameSettings((s) => s.motionBlur);
  const update = useGameSettings((s) => s.update);
  return (
    <section className="settings-card settings-driving" aria-label="Berkendara">
      <div className="settings-driving-heading">
        <h3 className="settings-card-title">Berkendara</h3>
        <div role="group" aria-label="Jenis kendaraan">
          <button type="button" aria-pressed={!bike} onClick={() => setBike(false)}>
            Mobil
          </button>
          <button type="button" aria-pressed={bike} onClick={() => setBike(true)}>
            Motor
          </button>
        </div>
      </div>
      <div className="settings-steering" role="group" aria-label="Mode kemudi sentuh">
        {modes.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={current === value}
            onClick={() => update(bike ? { bikeSteering: value } : { carSteering: value })}
          >
            <ModeIcon mode={value} />
            {label}
            {current === value && (
              <Check className="steering-check" strokeWidth={3.5} aria-hidden />
            )}
          </button>
        ))}
      </div>
      <p className="settings-note" aria-live="polite">
        {touch
          ? modes.find((mode) => mode.value === current)?.hint
          : "Pilihan ini untuk layar sentuh. Di desktop, gunakan WASD untuk berkendara dan V untuk mengganti kamera. NOS (Shift) khusus mobil Sport."}
      </p>
      <SettingsSwitch
        label="Getaran kamera"
        checked={cameraShake}
        onChange={() => update({ cameraShake: !cameraShake })}
      />
      <SettingsSwitch
        label="Blur saat kencang"
        checked={motionBlur}
        onChange={() => update({ motionBlur: !motionBlur })}
      />
    </section>
  );
}
