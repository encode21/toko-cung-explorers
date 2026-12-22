import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useState } from "react";
import { Check, CircleCheck, RotateCcw } from "lucide-react";
import { playWorkshopStart, playWorkshopSuccess } from "@/game/audio/workshop-sounds";
import { garasiCommand, useGarasi } from "@/game/garasi/store";
import { bodyPaintId, changeChannel, rgbPaint } from "@/game/garasi/paint";
import { mobilityCommand, useMobility } from "@/game/mobility/store";
import { installedKit } from "@/game/vehicles/tuning";
import { ENGKEL_YELLOW } from "@/game/vehicles/engkel";
import { WorkshopColorWheel, WheelButton } from "./WorkshopColorWheel";
import type { PaintFinish } from "@/game/vehicles/tuning";
import type { RideVehicle } from "@/game/vehicles/model";
import { warungCommand } from "@/game/warung/store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import "./workshop-paint.css";

export type PaintDraft = { id: string; finish: PaintFinish };
const finishes = [
  ["glossy", "Glossy"],
  ["doff", "Doff"],
] as const;
const channels = ["Merah (R)", "Hijau (G)", "Biru (B)"];

function RgbPicker({
  color,
  disabled,
  onPick,
}: {
  color: string;
  disabled: boolean;
  onPick: (color: string) => void;
}) {
  return (
    <div className="workshop-rgb" role="group" aria-label="Cat RGB">
      <label className="workshop-picker">
        <span aria-hidden style={{ backgroundColor: color }} />
        RGB
        <input
          type="color"
          aria-label="Pilih warna RGB"
          value={color}
          disabled={disabled}
          onChange={(e) => onPick(e.currentTarget.value)}
        />
      </label>
      {channels.map((name, index) => (
        <label key={name}>
          {"RGB"[index]}
          <input
            type="number"
            inputMode="numeric"
            aria-label={name}
            value={parseInt(color.slice(1 + index * 2, 3 + index * 2), 16)}
            min={0}
            max={255}
            disabled={disabled}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => onPick(changeChannel(color, index, Number(e.currentTarget.value)))}
          />
        </label>
      ))}
    </div>
  );
}

export function WorkshopPaint({
  car,
  stockColor,
  wallet,
  stopped,
  draft,
  onPreview,
}: {
  car: RideVehicle;
  stockColor: string;
  wallet: string;
  stopped: boolean;
  draft: PaintDraft | null;
  onPreview: (draft: PaintDraft | null) => void;
}) {
  const { data, error, busy: loading } = useGarasi();
  const busy = useMobility((s) => s.busy);
  const syncError = useMobility((s) => s.error);
  const [wheel, setWheel] = useState(false);
  const [message, setMessage] = useState("");
  const [receipt, setReceipt] = useState<(PaintDraft & { fee: number; wallet: string }) | null>(
    null,
  );
  if (error || !data) {
    if (loading) return <p role="status">Memuat pilihan warna…</p>;
    return (
      <div className="garasi-load-error">
        <p role="alert">{error || "Pilihan warna belum tersedia."}</p>
        <GameButton onClick={() => void garasiCommand("read")}>Muat ulang</GameButton>
      </div>
    );
  }

  const stock = {
    id: "stock",
    name: "Cat asli",
    color:
      car.model === "truck"
        ? ENGKEL_YELLOW
        : (installedKit(car.model, car.tuning?.bodyKit)?.color ?? stockColor),
    price: 0,
  };
  const paints = [stock, ...data.catalog.paint];
  const rgbPrice = data.catalog.rgbPaintPrice;
  const saved = data.garasi.owned.flatMap(({ kind, itemId }) => {
    const paint = kind === "paint" && rgbPaint(itemId, rgbPrice);
    return paint ? [paint] : [];
  });
  const appliedId = car.paintId ?? "stock";
  const appliedFinish = car.tuning?.paintFinish ?? "glossy";
  const finish = draft?.finish ?? appliedFinish;
  const id = draft?.id ?? appliedId;
  const selected = paints.find((item) => item.id === id) ?? rgbPaint(id, rgbPrice) ?? stock;
  const pick = (color: string) => choose(bodyPaintId(paints, color));
  const applied = selected.id === appliedId && finish === appliedFinish;
  const owned = data.garasi.owned.some(
    (item) => item.kind === "paint" && item.itemId === selected.id,
  );
  const fee = owned || selected.id === appliedId ? 0 : selected.price;
  const paid = applied && receipt?.id === selected.id && receipt.finish === finish ? receipt : null;

  function choose(id: string | null, nextFinish = finish) {
    setMessage("");
    onPreview(
      id === null || (id === appliedId && nextFinish === appliedFinish)
        ? null
        : { id, finish: nextFinish },
    );
  }

  async function applyPaint() {
    if (applied || !stopped || useGarasi.getState().busy || useMobility.getState().busy) return;
    setMessage("");
    playWorkshopStart("paint");
    await mobilityCommand("vehicle-paint", {
      vehicleId: car.id,
      previousPaintId: appliedId,
      paintId: selected.id,
      paintFee: fee,
      ...(car.paintFinishSupported
        ? { paintFinish: finish, previousPaintFinish: appliedFinish }
        : {}),
    });
    const current = useMobility.getState();
    const result = current.vehicles?.find((v) => v.id === car.id && v.mine);
    if (
      current.error ||
      !result ||
      (result.paintId ?? "stock") !== selected.id ||
      (result.tuning?.paintFinish ?? "glossy") !== finish
    ) {
      setMessage(current.error || "Cat belum tersimpan. Coba lagi.");
    } else {
      playWorkshopSuccess();
      setReceipt({ id: selected.id, finish, fee, wallet });
      onPreview(null);
      if (fee) void warungCommand("read");
    }
    // Refresh ownership and prices even when a stale quote was rejected.
    void garasiCommand("read");
  }

  const swatch = ({ id, color, name }: typeof stock) => (
    <button
      key={id}
      type="button"
      aria-pressed={selected.id === id}
      aria-label={name}
      title={name}
      disabled={busy}
      onClick={() => choose(id)}
    >
      <span style={{ backgroundColor: color }}>
        {id === "stock" ? (
          <RotateCcw size={17} aria-hidden />
        ) : (
          selected.id === id && <Check size={19} strokeWidth={3} aria-hidden />
        )}
      </span>
    </button>
  );

  return (
    <>
      <div className="workshop-body-paint" data-finish={finish}>
        {(!wheel || car.paintFinishSupported) && (
          <div className="workshop-color-heading">
            {car.paintFinishSupported ? (
              <div
                className="workshop-tabs workshop-finish"
                role="group"
                aria-label="Finishing cat"
              >
                {finishes.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    disabled={busy}
                    aria-pressed={finish === value}
                    onClick={() => choose(selected.id, value)}
                  >
                    <span
                      aria-hidden
                      data-finish={value}
                      style={{ backgroundColor: selected.color }}
                    />
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <h3>Cat bodi</h3>
            )}
            {!wheel && rgbPrice !== undefined && (
              <WheelButton disabled={busy} onClick={() => setWheel(true)} />
            )}
          </div>
        )}
        {wheel ? (
          <WorkshopColorWheel
            color={selected.color}
            disabled={busy}
            onPick={pick}
            onBack={() => setWheel(false)}
          />
        ) : (
          <div className="workshop-swatches" role="group" aria-label="Pilihan cat">
            {paints.map(swatch)}
          </div>
        )}
        {rgbPrice !== undefined && (
          <RgbPicker color={selected.color} disabled={busy} onPick={pick} />
        )}
        {!wheel && saved.length > 0 && (
          <div className="workshop-saved">
            RGB saya
            <div className="workshop-swatches" role="group" aria-label="RGB saya">
              {saved.map(swatch)}
            </div>
          </div>
        )}
      </div>
      <div className="workshop-bill" aria-live="polite">
        <div>
          <strong>{selected.name}</strong>
          <p className="garasi-kind">
            {paid?.fee
              ? "Lunas · " + paid.wallet
              : applied
                ? "Warna saat ini"
                : fee
                  ? wallet + " · Beli sekali"
                  : selected.id === appliedId
                    ? "Ganti finishing"
                    : owned
                      ? "Sudah dimiliki"
                      : "Warna bawaan"}
          </p>
        </div>
        {applied && !paid?.fee ? (
          <CircleCheck size={22} aria-label="Terpasang" />
        ) : (
          <b>{(paid?.fee ?? fee) ? "Rp" + (paid?.fee ?? fee).toLocaleString("id-ID") : "Gratis"}</b>
        )}
      </div>
      {applied ? (
        <p role="status" className="garasi-description">
          {paid
            ? "Cat terpasang. Tekan X untuk mundur keluar."
            : "Pilih warna untuk melihat hasilnya sebelum dipasang."}
        </p>
      ) : (
        <div className="garasi-vehicle-actions">
          <GameButton
            disabled={busy || loading || !stopped}
            aria-label={fee ? "Bayar & cat" : undefined}
            onClick={() => void applyPaint()}
          >
            {!stopped || loading ? (
              "Menyinkronkan…"
            ) : busy ? (
              "Memproses…"
            ) : fee ? (
              <PurchaseAmount amount={fee} />
            ) : (
              "Pakai warna"
            )}
          </GameButton>
          <GameButton className="game-button-soft" disabled={busy} onClick={() => choose(null)}>
            Batal
          </GameButton>
        </div>
      )}
      {!applied && (message || (!stopped && syncError)) && (
        <p role="alert" className="workshop-error">
          {message || syncError}
        </p>
      )}
    </>
  );
}
