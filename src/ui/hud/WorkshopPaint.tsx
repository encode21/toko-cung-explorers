import { useState } from "react";
import { Check, CircleCheck, RotateCcw } from "lucide-react";
import { playWorkshopStart, playWorkshopSuccess } from "@/game/audio/workshop-sounds";
import { garasiCommand, useGarasi } from "@/game/garasi/store";
import { mobilityCommand, useMobility } from "@/game/mobility/store";
import { ENGKEL_YELLOW } from "@/game/vehicles/engkel";
import type { RideVehicle } from "@/game/vehicles/model";
import { warungCommand } from "@/game/warung/store";
import { GameButton } from "@/ui/game-ui/GamePanel";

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
  const appliedId = car.paintId ?? "stock";
  const selected = paints.find((item) => item.id === (previewId ?? appliedId)) ?? stock;
  const applied = selected.id === appliedId;
  const owned = data.garasi.owned.some(
    (item) => item.kind === "paint" && item.itemId === selected.id,
  );
  const fee = owned ? 0 : selected.price;
  const paid = applied && receipt?.id === selected.id ? receipt : null;

  function choose(id: string | null) {
    setMessage("");
    onPreview(id);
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

  return (
    <>
      <div className="workshop-swatches" role="group" aria-label="Pilihan cat">
        {paints.map(({ id, color, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={selected.id === id}
            aria-label={name}
            title={name}
            disabled={busy}
            onClick={() => choose(id === appliedId ? null : id)}
          >
            <span style={{ backgroundColor: color }}>
              {id === "stock" ? (
                <RotateCcw size={17} aria-hidden />
              ) : (
                selected.id === id && <Check size={19} strokeWidth={3} aria-hidden />
              )}
            </span>
          </button>
        ))}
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
