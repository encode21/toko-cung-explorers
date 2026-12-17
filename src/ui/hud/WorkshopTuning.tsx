import { useState } from "react";
import { useRim } from "@/game/assets/cars/use-wheel-setup";
import { Check, CircleCheck, Minus, Plus, RotateCcw } from "lucide-react";
import { playWorkshopStart, playWorkshopSuccess } from "@/game/audio/workshop-sounds";
import { garasiCommand } from "@/game/garasi/store";
import { mobilityCommand, useMobility } from "@/game/mobility/store";
import type { RideVehicle } from "@/game/vehicles/model";
import {
  MAX_HEIGHT,
  CALIPER_COLORS,
  RIMS,
  RIM_COLORS,
  minHeight,
  sameTuning,
  type VehicleTuning,
} from "@/game/vehicles/tuning";
import { GameButton } from "@/ui/game-ui/GamePanel";

const signed = (n: number) => (n > 0 ? "+" : "") + n + " cm";

export function WorkshopTuning({
  car,
  applied,
  draft,
  onChange,
  mode,
  stopped,
}: {
  car: RideVehicle;
  applied: VehicleTuning;
  draft: VehicleTuning | null;
  onChange: (draft: VehicleTuning | null) => void;
  mode: "rim" | "brake" | "height";
  stopped: boolean;
}) {
  const busy = useMobility((s) => s.busy);
  const [error, setError] = useState("");
  const choice = draft ?? applied;
  const changed = !sameTuning(choice, applied);
  const { rim, rimColor, caliperColor = "stock", height } = choice;
  const { status, retry } = useRim(rim);
  const model = RIMS.find((item) => item.id === rim)?.name;
  const color = RIM_COLORS.find(([hex]) => hex === rimColor)?.[1];
  const min = minHeight(car.model);
  function update(patch: Partial<VehicleTuning> | null) {
    setError("");
    onChange(patch ? { ...choice, ...patch } : null);
  }
  async function install() {
    if (!changed || status !== "ready" || !stopped || useMobility.getState().busy) return;
    setError("");
    playWorkshopStart("repair");
    await mobilityCommand("vehicle-tune", { vehicleId: car.id, tuning: choice });
    const current = useMobility.getState();
    const result = current.vehicles?.find((v) => v.id === car.id && v.mine)?.tuning;
    if (!current.error && result && sameTuning(result, choice)) {
      playWorkshopSuccess();
      onChange(null);
      void garasiCommand("read");
    } else {
      setError(current.error || "Modifikasi belum tersimpan. Coba lagi.");
    }
  }

  return (
    <>
      {mode === "rim" ? (
        <>
          <div>
            <p className="workshop-setting">
              Model velg <b>{model}</b>
            </p>
            <div className="workshop-rims" role="group" aria-label="Model velg">
              {RIMS.map(({ id, name }) => (
                <button
                  key={id}
                  type="button"
                  title={name}
                  aria-label={name}
                  aria-pressed={rim === id}
                  disabled={busy}
                  onClick={() => update({ rim: id })}
                >
                  {id === "stock" ? (
                    <>
                      <RotateCcw size={20} aria-hidden />
                      Bawaan
                    </>
                  ) : (
                    <img src={"/assets/vehicles/rims/" + id + ".webp"} alt="" draggable={false} />
                  )}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="workshop-setting">
              Warna velg <b>{color}</b>
            </p>
            <div className="workshop-swatches wheel-colors" role="group" aria-label="Warna velg">
              {RIM_COLORS.map(([hex, name]) => (
                <button
                  key={hex}
                  type="button"
                  title={name}
                  aria-label={name}
                  aria-pressed={rimColor === hex}
                  disabled={busy}
                  onClick={() => update({ rimColor: hex })}
                >
                  <span style={{ backgroundColor: hex === "stock" ? "#f2e7db" : hex }}>
                    {hex === "stock" ? (
                      <RotateCcw size={16} aria-hidden />
                    ) : (
                      rimColor === hex && <Check size={17} strokeWidth={3} aria-hidden />
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      ) : mode === "brake" ? (
        <div>
          <div className="workshop-setting">
            <b>Warna kaliper BBK</b>
            <button
              type="button"
              className="workshop-brake-reset"
              aria-pressed={caliperColor === "stock"}
              disabled={busy}
              onClick={() => update({ caliperColor: "stock" })}
            >
              <RotateCcw size={14} aria-hidden /> Asli
            </button>
          </div>
          <div
            className="workshop-swatches workshop-brakes"
            role="group"
            aria-label="Warna kaliper BBK"
          >
            {CALIPER_COLORS.map(([hex, name]) => (
              <button
                key={hex}
                type="button"
                aria-pressed={caliperColor === hex}
                disabled={busy}
                onClick={() => update({ caliperColor: hex })}
              >
                <span style={{ backgroundColor: hex }}>
                  {caliperColor === hex && <Check size={17} strokeWidth={3} aria-hidden />}
                </span>
                {name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="workshop-height">
          <p className="workshop-setting">
            Tinggi suspensi <b>{signed(height)}</b>
          </p>
          <div className="workshop-slider">
            <button
              type="button"
              disabled={busy || height <= min}
              aria-label="Turunkan 1 cm"
              onClick={() => update({ height: height - 1 })}
            >
              <Minus size={20} />
            </button>
            <input
              aria-label="Tinggi suspensi"
              type="range"
              min={min}
              max={MAX_HEIGHT}
              step={1}
              style={{
                backgroundSize: ((height - min) / (MAX_HEIGHT - min)) * 100 + "% 7px, 100% 7px",
              }}
              aria-valuetext={signed(height)}
              value={height}
              disabled={busy}
              onChange={(e) => update({ height: e.currentTarget.valueAsNumber })}
            />
            <button
              type="button"
              disabled={busy || height >= MAX_HEIGHT}
              aria-label="Naikkan 1 cm"
              onClick={() => update({ height: height + 1 })}
            >
              <Plus size={20} />
            </button>
          </div>
          <div className="workshop-presets" role="group" aria-label="Pilihan tinggi">
            {(
              [
                [min, "Ceper"],
                [0, "Standar"],
                [MAX_HEIGHT, "Tinggi"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-label={label}
                aria-pressed={height === value}
                disabled={busy}
                onClick={() => update({ height: value })}
              >
                {label}
                <span>{signed(value)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="workshop-install" data-rim-status={status}>
        <p role="status">
          {status === "loading" ? (
            "Memuat velg…"
          ) : status === "error" ? (
            "Velg gagal dimuat"
          ) : changed ? (
            "Pratinjau"
          ) : (
            <>
              <CircleCheck size={15} aria-hidden /> Terpasang
            </>
          )}
          <span>{mode === "rim" ? "Suspensi " + signed(height) : model + " · " + color}</span>
        </p>
        {error && (
          <p className="workshop-error" role="alert">
            {error}
          </p>
        )}
        <div className="garasi-vehicle-actions">
          {status === "error" ? (
            <GameButton disabled={busy} onClick={retry}>
              Coba lagi
            </GameButton>
          ) : (
            <GameButton
              disabled={!changed || busy || !stopped || status !== "ready"}
              onClick={() => void install()}
            >
              {busy ? "Memasang…" : !stopped ? "Menyinkronkan…" : "Pasang gratis"}
            </GameButton>
          )}
          <GameButton
            className="game-button-soft"
            disabled={!changed || busy}
            onClick={() => update(null)}
          >
            Batal
          </GameButton>
        </div>
      </div>
    </>
  );
}
