import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { LockKeyhole } from "lucide-react";
import { useState } from "react";
import type { CityLotState, WarungLotOffer } from "@/game/warung/model";
import { rupiah } from "@/game/warung/model";
import { useProfile } from "@/identity/profile-store";
import { useHud } from "@/state/hud-store";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { HudMenuArtwork } from "./HudMenuArtwork";
import { useMapFocus } from "@/ui/minimap/map-focus";

const TIER_ORDER = { premium: 0, tengah: 1, pinggir: 2 } as const;

/** Why a lot can't be taken right now, or null when it can. */
function blocked(l: WarungLotOffer, level: number, cash: number | null) {
  if (l.mine) return "Milikmu";
  if (l.status === "exclusive") return "Eksklusif";
  if (l.status === "soon") return "Akan hadir";
  if (l.ownerName) return `Milik ${l.ownerName}`;
  if (level < l.level) return `Butuh Lv.${l.level}`;
  if (cash !== null && cash < l.price) return "Kas kurang";
  return null;
}

/**
 * Kavling board. Premium lots near Toko Cung are one-owner across channels; pinggir/tengah lots are
 * shared, and each channel shows one of their owners in the house.
 */
export function WarungLotPicker({
  lots,
  cash,
  selected,
  busy,
  actionLabel,
  onPick,
}: {
  lots: WarungLotOffer[];
  /** Kas that pays for the lot (start capital when opening). */
  cash: number | null;
  selected?: number | null;
  busy: boolean;
  actionLabel: (l: WarungLotOffer) => string;
  onPick: (l: WarungLotOffer) => void;
}) {
  const level = useProfile((s) => s.profile?.level ?? 1);
  const sorted = [...lots].sort(
    (a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.price - b.price || a.lot - b.lot,
  );
  return (
    <ul className="warung-rec-items warung-lot-list" aria-label="Pilih kavling">
      {sorted.map((l) => {
        const why = blocked(l, level, cash);
        return (
          <li key={l.lot} data-selected={selected === l.lot || undefined}>
            <span>
              Kavling #{l.lot + 1} · {l.tierName}
              <small>
                {l.price ? rupiah(l.price) : "Gratis"} · Lv.{l.level}
                {l.unique ? " · satu pemilik" : l.owners ? ` · ${l.owners} warung berbagi` : ""}
              </small>
            </span>
            {why ? (
              <b className="warung-demand" data-tone={l.mine ? "good" : "bad"}>
                {why}
              </b>
            ) : (
              <button
                type="button"
                className="warung-secondary"
                disabled={busy}
                aria-pressed={selected === l.lot}
                onClick={() => onPick(l)}
              >
                {actionLabel(l)}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Home card: current kavling and, on demand, the board to buy a better one (paid from Kas, no refund). */
export function WarungLotCard({
  lots,
  cash,
  busy,
  onMove,
}: {
  lots: WarungLotOffer[];
  cash: number;
  busy: boolean;
  onMove: (lot: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<WarungLotOffer | null>(null);
  const mine = lots.find((l) => l.mine);
  return (
    <div className="warung-card warung-life warung-lots">
      <div className="warung-card-head">
        <strong className="warung-lot-head">
          <i className="warung-art">
            <PhoneAppArtwork kind="map" />
          </i>
          Kavling
        </strong>
        <span className="warung-level-pill">
          {mine ? `#${mine.lot + 1} · ${mine.tierName}` : "Belum ada"}
        </span>
      </div>
      {!open ? (
        <div className="warung-card-actions">
          <button
            type="button"
            className="warung-cta"
            onClick={() => {
              useMapFocus.setState({ lots: true });
              useHud.getState().setSheet("map");
            }}
          >
            Pilih di peta
          </button>
          <button type="button" className="warung-secondary" onClick={() => setOpen(true)}>
            Lihat daftar
          </button>
        </div>
      ) : (
        <>
          <WarungLotPicker
            lots={lots}
            cash={cash}
            selected={pick?.lot ?? null}
            busy={busy}
            actionLabel={(l) => (pick?.lot === l.lot ? "Dipilih" : "Pilih")}
            onPick={(l) => setPick(pick?.lot === l.lot ? null : l)}
          />
          {pick && (
            <button
              type="button"
              className="warung-cta"
              aria-label={`Pindah ke #${pick.lot + 1} · ${pick.price ? rupiah(pick.price) : "Gratis"}`}
              disabled={busy}
              onClick={() => {
                onMove(pick.lot);
                setPick(null);
                setOpen(false);
              }}
            >
              {pick.price ? <PurchaseAmount amount={pick.price} /> : "Pindah gratis"}
            </button>
          )}
          <p className="warung-hint">Uang kavling lama tidak kembali. Stok ikut pindah.</p>
        </>
      )}
    </div>
  );
}

/** Fallback when the server config cache predates the requirement labels. */
const REQ_LABEL: Record<string, string> = {
  warung_level: "Level warung",
  player_level: "Level pemain",
  total_sales: "Total penjualan",
};

/**
 * F7 kavling kota: rent ×multiplier, NPC bonus per tier, and the tier queue. A freed lot is offered to the
 * head of its tier for offerHours; idle or sealed owners go back to their gang home.
 */
export function CityLotQueue({
  city,
  busy,
  onJoin,
  onLeave,
  onAccept,
}: {
  city: CityLotState;
  busy: boolean;
  onJoin: (tier: string) => void;
  onLeave: () => void;
  onAccept: () => void;
}) {
  if (!city.enabled || !city.tiers) return null;
  const q = city.queue;
  return (
    <div className="warung-card warung-life warung-lots">
      <div className="warung-card-head">
        <strong className="warung-lot-head">
          <i className="warung-art">
            <HudMenuArtwork kind="warung-community" />
          </i>
          Kavling kota
        </strong>
        <span className="warung-level-pill">Sewa ×{city.rentMultiplier}</span>
      </div>
      {q?.status === "offered" && q.lot !== null ? (
        <div className="warung-card-actions">
          <p className="warung-hint">
            Kavling #{q.lot + 1} tersedia
            {q.expiresAt
              ? ` sampai ${new Date(q.expiresAt).toLocaleString("id-ID", { weekday: "short", hour: "2-digit", minute: "2-digit" })}`
              : ""}
            .
          </p>
          <button type="button" className="warung-cta" disabled={busy} onClick={onAccept}>
            Ambil kavling
          </button>
          <button type="button" className="warung-secondary" disabled={busy} onClick={onLeave}>
            Lewati
          </button>
        </div>
      ) : q ? (
        <div className="warung-card-actions">
          <p className="warung-hint">
            Antre kavling {city.tiers.find((t) => t.tier === q.tier)?.name ?? q.tier}
            {q.position ? ` · urutan ke-${q.position}` : ""}
          </p>
          <button type="button" className="warung-secondary" disabled={busy} onClick={onLeave}>
            Keluar antrean
          </button>
        </div>
      ) : (
        <ul className="warung-city-lots" aria-label="Antre kavling kota">
          {city.tiers.map((t) => {
            const unmet = t.requirements?.filter((r) => !r.ok);
            return (
              <li key={t.tier} data-tier={t.tier}>
                <header>
                  <i className="warung-art">
                    <PhoneAppArtwork kind="warung" />
                  </i>
                  <div>
                    <h4>{t.name}</h4>
                    <small>+{t.npcBonusPercent}% pembeli</small>
                  </div>
                  {t.missing.length > 0 && <LockKeyhole size={16} aria-label="Terkunci" />}
                </header>
                <div className="warung-lot-price">
                  <b>{t.price ? rupiah(t.price) : "Gratis"}</b>
                  {t.waiting} antre
                </div>
                {t.missing.length ? (
                  unmet?.length ? (
                    unmet.map((r) => (
                      <small key={r.key} className="warung-lot-need">
                        {r.label ?? REQ_LABEL[r.key] ?? r.key}
                        <b>
                          {r.key === "total_sales"
                            ? `${rupiah(r.have)} / ${rupiah(r.need)}`
                            : `${r.have} / ${r.need}`}
                        </b>
                        <span className="warung-life-bar" aria-hidden>
                          <i style={{ width: `${Math.min(100, (r.have / r.need) * 100)}%` }} />
                        </span>
                      </small>
                    ))
                  ) : (
                    <small>Belum bisa antre</small>
                  )
                ) : (
                  <button
                    type="button"
                    className="warung-cta"
                    disabled={busy}
                    aria-label={`Antre kavling ${t.name}`}
                    onClick={() => onJoin(t.tier)}
                  >
                    Antre
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="warung-hint">
        Disegel atau absen {city.inactiveDays} hari? Warung kembali ke gang. Barang dan kas aman.
      </p>
    </div>
  );
}
