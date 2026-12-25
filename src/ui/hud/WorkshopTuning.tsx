import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useState } from "react";
import { useBrakeKit, useRim } from "@/game/assets/cars/use-wheel-setup";
import { Check, Minus, Plus, RotateCcw } from "lucide-react";
import { playWorkshopStart, playWorkshopSuccess } from "@/game/audio/workshop-sounds";
import { garasiCommand, useGarasi } from "@/game/garasi/store";
import { bodyKitQuote } from "@/game/garasi/body-kit";
import { warungCommand } from "@/game/warung/store";
import { mobilityCommand, useMobility } from "@/game/mobility/store";
import type { RideVehicle } from "@/game/vehicles/model";
import { plateCommand, samePlate } from "@/game/vehicles/license-plate";
import { vehiclePerformance } from "@/game/vehicles/performance";
import {
  MAX_HEIGHT,
  type BodyView,
  CALIPER_COLORS,
  BRAKE_KITS,
  brakePath,
  fullKitPath,
  minHeight,
  type WheelTarget,
  sameTuning,
  supportsTuning,
  type VehicleTuning,
} from "@/game/vehicles/tuning";
import { GameButton } from "@/ui/game-ui/GamePanel";

import { FOUND_CAR } from "@/game/barn/model";
import { useBarn } from "@/game/barn/store";
import { WorkshopWheels } from "./WorkshopWheels";
import { WorkshopPlate } from "./WorkshopPlate";

const money = (value: number) => "Rp" + value.toLocaleString("id-ID");
const signed = (n: number) => (n > 0 ? "+" : "") + n + " cm";

export function WorkshopTuning({
  car,
  applied,
  draft,
  onChange,
  mode,
  target,
  onTarget,
  onBodyView,
  bodyStatus,
  wallet,
  stopped,
}: {
  car: RideVehicle;
  applied: VehicleTuning;
  draft: VehicleTuning | null;
  onChange: (draft: VehicleTuning | null) => void;
  target: WheelTarget;
  onTarget: (target: WheelTarget) => void;
  mode: "rim" | "brake" | "height" | "body" | "plate";
  onBodyView: (view: BodyView) => void;
  bodyStatus: "loading" | "error" | "ready";
  wallet: string;
  stopped: boolean;
}) {
  const busy = useMobility((s) => s.busy);
  const foundCar = useBarn((s) => !!s.data?.opened);
  const [error, setError] = useState("");
  const choice = draft ?? applied;
  const changed = !sameTuning(choice, applied);
  const plateChanged = !samePlate(choice, applied);
  const plateError =
    !car.plateSupported && (mode === "plate" || plateChanged)
      ? "Plat belum bisa disimpan di server ini."
      : choice.plateText?.trim() && !/[A-Z0-9]/.test(choice.plateText)
        ? "Sertakan setidaknya satu huruf atau angka."
        : "";
  const garage = useGarasi((s) => s.data);
  const loadingPrices = useGarasi((s) => s.busy);
  const previousBodyKit = applied.bodyKit ?? 0;
  const bodyKit = choice.bodyKit ?? 0;
  const bodyChanged = previousBodyKit !== bodyKit;
  // A body draft is also installed when the player confirms from the wheel or suspension tab.
  const { parts, fee } = bodyKitQuote(car.model, previousBodyKit, bodyKit, garage);
  const waitingForPrice = bodyChanged && loadingPrices;
  const { rim, caliperColor = "stock", height } = choice;
  const kit = choice.brakeKit ?? "stock";
  const wheel = useRim(rim);
  const brakes = useBrakeKit(kit);
  const waitingForRim = wheel.status !== "ready";
  const { status, retry } = waitingForRim ? wheel : brakes;
  const min = minHeight(car.model);
  function update(patch: Partial<VehicleTuning> | null) {
    setError("");
    onChange(patch ? { ...choice, ...patch } : null);
  }
  function installLabel() {
    if (bodyStatus === "loading") return "Memuat bodi…";
    if (status === "loading") return waitingForRim ? "Memuat velg…" : "Memuat rem…";
    if (busy) return "Memasang…";
    if (!stopped || waitingForPrice) return "Menyinkronkan…";
    if (fee) return <PurchaseAmount amount={fee} iconClassName="workshop-payment-icon" />;
    return mode === "body" || bodyChanged ? "Pasang" : "Pasang gratis";
  }
  async function install() {
    if (
      fee === null ||
      (bodyChanged && useGarasi.getState().busy) ||
      bodyStatus !== "ready" ||
      !changed ||
      plateError ||
      status !== "ready" ||
      !stopped ||
      useMobility.getState().busy
    )
      return;
    setError("");
    playWorkshopStart("repair");
    const { plateText, plateTheme, plateRearOnly, ...parts } = choice;
    await mobilityCommand("vehicle-tune", {
      vehicleId: car.id,
      tuning: { ...parts, ...plateCommand(choice, applied) },
      ...(bodyChanged ? { previousBodyKit, bodyKitFee: fee } : {}),
    });
    const current = useMobility.getState();
    const result = current.vehicles?.find((v) => v.id === car.id && v.mine)?.tuning;
    if (!current.error && result && sameTuning(result, choice)) {
      playWorkshopSuccess();
      onChange(null);
      if (fee) void warungCommand("read");
    } else {
      setError(current.error || "Modifikasi belum tersimpan. Coba lagi.");
    }
    // A rejected quote may mean the server's price or ownership has changed.
    void garasiCommand("read");
  }

  return (
    <>
      {mode === "plate" ? (
        <WorkshopPlate
          choice={choice}
          busy={busy}
          electric={vehiclePerformance(car.model).electric}
          found={foundCar && car.model === FOUND_CAR}
          update={update}
        />
      ) : mode === "body" ? (
        <div className="workshop-body" role="group" aria-label="Bodykit">
          <div className="workshop-setting">
            <h3>Bodykit</h3>
            <button
              type="button"
              className="workshop-brake-reset"
              disabled={busy || !choice.bodyKit}
              onClick={() => update({ bodyKit: 0 })}
            >
              <RotateCcw size={14} aria-hidden /> Bawaan
            </button>
          </div>
          {parts.map((part) => {
            const { id, label, variant, bit, view, price } = part;
            const asset = "asset" in part ? part.asset : undefined;
            const selected = !!(bodyKit & bit);
            return (
              <button
                key={id}
                type="button"
                className={asset ? "workshop-fortune" : undefined}
                disabled={busy}
                aria-pressed={selected}
                onClick={() => {
                  onBodyView(view);
                  update({ bodyKit: bodyKit ^ bit });
                }}
              >
                {asset && (
                  <img
                    alt=""
                    draggable={false}
                    width={680}
                    height={314}
                    src={fullKitPath(asset, "webp")}
                  />
                )}
                <span>
                  {label}
                  <small>{variant}</small>
                  <small className="workshop-part-price">
                    {price === null
                      ? loadingPrices
                        ? "Memuat harga…"
                        : "Harga belum tersedia"
                      : price
                        ? money(price)
                        : "Dimiliki"}
                  </small>
                </span>
                {selected ? (
                  <Check size={20} strokeWidth={3} aria-hidden />
                ) : (
                  <Plus size={20} aria-hidden />
                )}
              </button>
            );
          })}
        </div>
      ) : mode === "rim" ? (
        <WorkshopWheels
          resizable={supportsTuning(car.model)}
          choice={choice}
          target={target}
          busy={busy}
          update={update}
          onTarget={onTarget}
        />
      ) : mode === "brake" ? (
        <div className="workshop-kit">
          <h3>Paket rem</h3>
          <div className="workshop-presets workshop-kits" role="group" aria-label="Paket rem">
            {BRAKE_KITS.map(({ id, name }) => (
              <button
                key={id}
                type="button"
                disabled={busy}
                aria-pressed={kit === id}
                onClick={() => {
                  if (id !== kit) update({ brakeKit: id, caliperColor: "stock" });
                }}
              >
                {id === "stock" ? (
                  <RotateCcw size={22} aria-hidden />
                ) : (
                  <img src={brakePath(id, "webp")} alt="" draggable={false} />
                )}
                {name}
              </button>
            ))}
          </div>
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
          <h3>Suspensi</h3>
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
        {plateError && (
          <p className="workshop-error" role="alert">
            {plateError}
          </p>
        )}
        {bodyStatus === "error" && (
          <p role="alert" className="workshop-error">
            Bodi gagal dimuat. Batalkan pilihan lalu coba lagi.
          </p>
        )}
        {status === "error" && (
          <p className="workshop-error" role="alert">
            {waitingForRim ? "Velg gagal dimuat" : "Rem gagal dimuat"}
          </p>
        )}
        {error && (
          <p className="workshop-error" role="alert">
            {error}
          </p>
        )}
        {fee !== null && fee > 0 && mode === "body" && (
          <p className="garasi-kind">{wallet} · Beli sekali</p>
        )}
        <div className="garasi-vehicle-actions">
          {status === "error" ? (
            <GameButton disabled={busy} onClick={retry}>
              Coba lagi
            </GameButton>
          ) : fee === null ? (
            <GameButton disabled={busy || loadingPrices} onClick={() => void garasiCommand("read")}>
              {loadingPrices ? "Memuat harga…" : "Muat ulang harga"}
            </GameButton>
          ) : (
            <GameButton
              disabled={
                !changed ||
                !!plateError ||
                busy ||
                !stopped ||
                waitingForPrice ||
                status !== "ready" ||
                bodyStatus !== "ready"
              }
              aria-label={
                fee && stopped && !busy && status === "ready" && bodyStatus === "ready"
                  ? money(fee)
                  : undefined
              }
              onClick={() => void install()}
            >
              {installLabel()}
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
