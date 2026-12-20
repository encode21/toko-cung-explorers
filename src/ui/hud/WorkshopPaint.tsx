import { useState } from "react";
import { Check, CircleCheck, RotateCcw } from "lucide-react";
import { playWorkshopStart, playWorkshopSuccess } from "@/game/audio/workshop-sounds";
import { garasiCommand, useGarasi } from "@/game/garasi/store";
import { bodyPaintId, changeChannel, rgbPaint } from "@/game/garasi/paint";
import { mobilityCommand, useMobility } from "@/game/mobility/store";
import { ENGKEL_YELLOW } from "@/game/vehicles/engkel";
import { WorkshopColorWheel, WheelButton } from "./WorkshopColorWheel";
import type { RideVehicle } from "@/game/vehicles/model";
import { warungCommand } from "@/game/warung/store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import "./workshop-paint.css";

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
  previewId,
  onPreview,
}: {
  car: RideVehicle;
  stockColor: string;
  wallet: string;
  stopped: boolean;
  previewId: string | null;
  onPreview: (id: string | null) => void;
}) {
  const { data, error, busy: loading } = useGarasi();
  const busy = useMobility((s) => s.busy);
  const syncError = useMobility((s) => s.error);
  const [wheel, setWheel] = useState(false);
  const [message, setMessage] = useState("");
  const [receipt, setReceipt] = useState<{ id: string; fee: number; wallet: string } | null>(null);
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
    color: car.model === "truck" ? ENGKEL_YELLOW : stockColor,
    price: 0,
  };
  const paints = [stock, ...data.catalog.paint];
  const rgbPrice = data.catalog.rgbPaintPrice;
  const saved = data.garasi.owned.flatMap(({ kind, itemId }) => {
    const paint = kind === "paint" && rgbPaint(itemId, rgbPrice);
    return paint ? [paint] : [];
  });
  const appliedId = car.paintId ?? "stock";
  const id = previewId ?? appliedId;
  const selected = paints.find((item) => item.id === id) ?? rgbPaint(id, rgbPrice) ?? stock;
  const pick = (color: string) => choose(bodyPaintId(paints, color));
  const applied = selected.id === appliedId;
  const owned = data.garasi.owned.some(
    (item) => item.kind === "paint" && item.itemId === selected.id,
  );
  const fee = owned ? 0 : selected.price;
  const paid = applied && receipt?.id === selected.id ? receipt : null;

  function choose(id: string | null) {
    setMessage("");
    onPreview(id === appliedId ? null : id);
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
    });
    const current = useMobility.getState();
    const result = current.vehicles?.find((v) => v.id === car.id && v.mine);
    if (current.error || !result || (result.paintId ?? "stock") !== selected.id) {
      setMessage(current.error || "Warna belum tersimpan. Coba lagi.");
    } else {
      playWorkshopSuccess();
      setReceipt({ id: selected.id, fee, wallet });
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
      <div className="workshop-body-paint">
        {wheel ? (
          <WorkshopColorWheel
            color={selected.color}
            disabled={busy}
            onPick={pick}
            onBack={() => setWheel(false)}
          />
        ) : (
          <>
            <div className="workshop-color-heading">
              <h3>Cat bodi</h3>
              {rgbPrice !== undefined && (
                <WheelButton disabled={busy} onClick={() => setWheel(true)} />
              )}
            </div>
            <div className="workshop-swatches" role="group" aria-label="Pilihan cat">
              {paints.map(swatch)}
            </div>
          </>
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
          <GameButton disabled={busy || loading || !stopped} onClick={() => void applyPaint()}>
            {!stopped || loading
              ? "Menyinkronkan…"
              : busy
                ? "Memproses…"
                : fee
                  ? "Bayar & cat"
                  : "Pakai warna"}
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
