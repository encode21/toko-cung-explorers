import { useEffect, useRef, useState } from "react";
import { ArrowDownWideNarrow, Star } from "lucide-react";
import { loadJobs } from "@/game/easyjobs/store";
import {
  rareOdds,
  type BagFish,
  type FishingInventory,
  type FishingSnapshot,
  TIER_COLORS,
} from "@/game/fishing/model";
import { showTrophy, useFishing } from "@/game/fishing/store";
import { connectionId } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { useHud } from "@/state/hud-store";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { RodArt } from "./RodArt";
import { FishIcon } from "./FishIcon";
import "./fishing.css";

const sortModes = ["Kualitas tertinggi", "Kualitas terendah", "Tanggal dapat", "Favorit"] as const;
const tierOrder = Object.keys(TIER_COLORS);
const dateFormat = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
function sortBag(items: BagFish[], mode: (typeof sortModes)[number]) {
  return [...items].sort((a, b) => {
    const quality = tierOrder.indexOf(b.tier) - tierOrder.indexOf(a.tier);
    const latest = b.caughtAt - a.caughtAt;
    switch (mode) {
      case "Kualitas tertinggi":
        return quality || latest;
      case "Kualitas terendah":
        return -quality || latest;
      case "Tanggal dapat":
        return latest;
      case "Favorit":
        return Number(b.favorite) - Number(a.favorite) || latest;
    }
  });
}

export function FishInventory({
  data,
  room,
  onFavorite,
}: {
  data: FishingInventory;
  room: string;
  onFavorite: (id: string, favorite: boolean) => void;
}) {
  // Start with the latest catches. The first press selects the highest tier.
  const [sortIndex, setSortIndex] = useState(-1);
  const mode = sortModes[sortIndex] ?? "Tanggal dapat";
  const [tip, setTip] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const heldId = useFishing((s) => s.trophyId);
  const current = data.inventory.find((f) => f.id === selected);
  const species = new Map(data.fish.map((f) => [f.id, f.name]));
  const discovered = new Set(data.collection.map((c) => c.fishId).filter((id) => species.has(id)));
  const name = (f: BagFish) => species.get(f.fishId) ?? f.fishId;
  const label = (f: BagFish) => name(f) + " · " + f.sizeCm.toFixed(1) + " cm";
  const active = current && heldId === current.id;
  const record = data.collection.find((c) => c.fishId === current?.fishId);
  useEffect(() => {
    if (!tip) return;
    const id = window.setTimeout(() => setTip(false), 1800);
    return () => window.clearTimeout(id);
  }, [tip, sortIndex]);

  async function favorite(item: BagFish) {
    if (saving) return;
    setSaving(item.id);
    setError("");
    try {
      const result = await worldRequest<{ id: string; favorite: boolean }>("fishing", {
        action: "favorite",
        castId: item.id,
        room,
        connectionId,
        favorite: !item.favorite,
      });
      if (result.id !== item.id || result.favorite !== !item.favorite)
        throw new Error("Status favorit belum tersimpan.");
      onFavorite(result.id, result.favorite);
      void loadJobs();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Favorit gagal disimpan. Coba lagi.");
    } finally {
      setSaving(null);
    }
  }
  function show(item: BagFish) {
    useFishing.setState({
      trophy: active ? null : { fishId: item.fishId, bestCm: item.sizeCm, proof: item.proof },
      trophyId: active ? null : item.id,
    });
    if (!active) showTrophy();
    useHud.getState().setSheet(null);
  }
  return (
    <>
      <h3 className="fish-bag-title">
        Ikan {discovered.size}/{species.size} jenis <span>{data.inventory.length} ekor</span>
      </h3>
      {!current && error && (
        <div role="alert" className="fish-bag-error">
          {error}
        </div>
      )}
      {!data.inventory.length ? (
        <p>Belum ada ikan di tas.</p>
      ) : (
        <div className="inventory-grid fishing-grid" ref={grid}>
          {sortBag(data.inventory, mode).map((f) => (
            <article key={f.id}>
              <button
                className="fish-open"
                type="button"
                aria-label={"Detail " + label(f) + (f.inAquarium ? " · Di akuarium" : "")}
                aria-haspopup="dialog"
                onClick={() => {
                  setSelected(f.id);
                  setTip(false);
                  setError("");
                }}
              >
                <strong>{name(f)}</strong>
                <span className="fish-disc" data-tier={f.tier}>
                  <FishIcon id={f.fishId} />
                  {f.inAquarium && <span className="fish-aquarium-tag">Akuarium</span>}
                </span>
                <small>{f.sizeCm.toFixed(1)} cm</small>
              </button>
              <button
                type="button"
                className="fish-star"
                disabled={!!saving}
                aria-busy={saving === f.id}
                aria-pressed={f.favorite}
                aria-label={"Favorit " + label(f)}
                onClick={() => void favorite(f)}
              >
                <Star size={19} aria-hidden />
              </button>
            </article>
          ))}
        </div>
      )}
      {!!data.inventory.length && (
        <div className="fish-sort">
          {tip && <span role="status">{mode}</span>}
          <button
            type="button"
            aria-label={"Urutkan ikan · " + mode}
            onClick={() => {
              setSortIndex((i) => (i + 1) % sortModes.length);
              setTip(true);
              grid.current?.scrollTo(0, 0);
            }}
          >
            <ArrowDownWideNarrow size={26} aria-hidden />
          </button>
        </div>
      )}
      {current && (
        <GameModal
          title={name(current)}
          className="game-light fish-detail"
          onClose={() => {
            setSelected(null);
            setError("");
          }}
        >
          <div className="fish-detail-content">
            <div className="fish-disc" data-tier={current.tier}>
              <FishIcon id={current.fishId} />
            </div>
            <dl>
              <div>
                <dt>Kualitas</dt>
                <dd>{current.tier}</dd>
              </div>
              <div>
                <dt>Ukuran</dt>
                <dd>{current.sizeCm.toFixed(1)} cm</dd>
              </div>
              {record && (
                <div>
                  <dt>Terbesar</dt>
                  <dd>{record.bestCm.toFixed(1)} cm</dd>
                </div>
              )}
              <div>
                <dt>Ditangkap</dt>
                <dd>{dateFormat.format(current.caughtAt)}</dd>
              </div>
            </dl>
          </div>
          <p role={error ? "alert" : "status"}>
            {error ||
              (current.inAquarium
                ? "Ikan ini tidak bisa dijual selama di akuarium."
                : current.favorite
                  ? "Ikan favorit tidak ikut dijual."
                  : "Tandai favorit agar ikan ini tidak ikut dijual.")}
          </p>
          <div className="fish-detail-actions">
            <GameButton
              className="game-button-soft"
              disabled={!!saving}
              aria-pressed={current.favorite}
              onClick={() => void favorite(current)}
            >
              <Star size={19} aria-hidden />
              {saving ? "Menyimpan…" : "Favorit"}
            </GameButton>
            <GameButton disabled={!!saving || !current.proof} onClick={() => show(current)}>
              {active ? "Simpan" : "Pamerkan"}
            </GameButton>
          </div>
        </GameModal>
      )}
    </>
  );
}

export function RodInventory({ data }: { data: FishingSnapshot }) {
  const rodId = useFishing((s) => (s.carryRod && !s.trophy ? s.rodId : null));
  const busy = useFishing((s) => s.busy || !!s.pending || s.open);
  const rods = data.rods.filter((r) => data.ownedRods.includes(r.id));
  return (
    <div className="inventory-grid rod-grid">
      {!rods.length && <p>Belum ada alat pancing.</p>}
      {rods.map((r) => {
        const active = r.id === rodId;

        return (
          <article key={r.id}>
            <strong>{r.name}</strong>
            <span className="fish-disc" data-tier={r.tier}>
              <RodArt id={r.id} tier={r.tier} />
            </span>
            {r.rareChance != null && <b style={{ color: TIER_COLORS.Rare }}>{rareOdds(r)}</b>}
            <small>{r.detail}</small>
            <GameButton
              disabled={busy}
              aria-pressed={active}
              aria-label={(active ? "Simpan " : "Pakai ") + r.name}
              onClick={() => {
                useFishing.setState({
                  rodId: r.id,
                  carryRod: !active,
                  trophy: null,
                  trophyId: null,
                });
                useHud.getState().setSheet(null);
              }}
            >
              {active ? "Simpan" : "Pakai"}
            </GameButton>
          </article>
        );
      })}
    </div>
  );
}
