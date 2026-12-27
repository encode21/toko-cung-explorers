import { useEffect, useRef, useState } from "react";
import {
  ArrowDownWideNarrow,
  ArrowLeft,
  Check,
  Fish,
  FishingHook,
  SlidersHorizontal,
} from "lucide-react";
import { tackleRequest, type ShopRod } from "@/game/easyjobs/store";
import { rareOdds, TIER_COLORS } from "@/game/fishing/model";
import { command as syncGame } from "@/game/core/store";
import { useFishing } from "@/game/fishing/store";
import { useHud } from "@/state/hud-store";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { FishIcon } from "./FishIcon";
import { useHorizontalRail } from "./use-horizontal-rail";
import { RodArt } from "./RodArt";
import "./fishing.css";
import "./tackle-shop.css";

type Stock = Awaited<ReturnType<typeof tackleRequest>>;
type Mode = "talk" | "rods" | "sale";
type PanelProps = {
  data: Stock;
  busy: boolean;
  submit: (
    action: "buy_rod" | "sell_selected",
    params: Record<string, unknown>,
  ) => Promise<boolean>;
};
function Money({ value }: { value: number }) {
  return (
    <span className="bayu-money">
      <KasMoneyIcon />
      {value.toLocaleString("id-ID")}
    </span>
  );
}
export function TackleShop() {
  const [mode, setMode] = useState<Mode>("talk");
  const [data, setData] = useState<Stock | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    void syncGame("pose");
    void tackleRequest("tackle_shop")
      .then((stock) => {
        if (current) setData(stock);
      })
      .catch(() => {
        if (current) setError("Toko belum terhubung.");
      });
    return () => {
      current = false;
    };
  }, [attempt]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2500);
    return () => clearTimeout(timer);
  }, [notice]);
  function show(next: Mode) {
    setError("");
    setNotice("");
    setMode(next);
  }
  const submit: PanelProps["submit"] = async (action, params) => {
    if (busy) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await tackleRequest(action, params);
      setData(result);
      if (
        action === "buy_rod" &&
        typeof params["rodId"] === "string" &&
        result.shop.ownedRods.includes(params["rodId"])
      ) {
        useFishing.setState({ rodId: params["rodId"] });
        setNotice("Pancing langsung dipakai.");
      } else if (result.paid > 0)
        setNotice("Ikan terjual · +" + result.paid.toLocaleString("id-ID"));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transaksi gagal.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const close = () => {
    if (!busy) useHud.getState().setSheet(null);
  };
  const title = mode === "talk" ? "Bang Bayu" : mode === "rods" ? "Alat Pancing" : "Jual Ikan";
  return (
    <GameModal
      title={title}
      onClose={close}
      wide
      className={"game-light bayu bayu-" + mode}
      bodyClassName="bayu-content"
      headerAccessory={
        <>
          {mode !== "talk" && (
            <button
              type="button"
              aria-label="Kembali ke Bang Bayu"
              className="bayu-back"
              disabled={busy}
              onClick={() => show("talk")}
            >
              <ArrowLeft size={19} />
            </button>
          )}
          {data && mode !== "talk" && (
            <span
              className="bayu-balance"
              title={data.kas.cash === null ? "Tabungan" : "Kas usaha"}
            >
              <Money value={data.kas.cash ?? data.kas.savings} />
            </span>
          )}
        </>
      }
    >
      {error ? (
        <div role="alert" className="bayu-warning">
          {error}
          <GameButton
            disabled={busy}
            onClick={() => {
              setError("");
              setData(null);
              retry((n) => n + 1);
            }}
          >
            Muat ulang
          </GameButton>
        </div>
      ) : !data ? (
        <p role="status">Menyiapkan toko…</p>
      ) : mode === "talk" ? (
        <div className="bayu-choices">
          <p>Mau cari pancing atau jual hasil tangkapanmu?</p>
          <GameButton onClick={() => show("rods")}>
            <FishingHook />
            Beli alat pancing
          </GameButton>
          <GameButton className="game-button-soft" onClick={() => show("sale")}>
            <Fish />
            Jual ikan
          </GameButton>
        </div>
      ) : mode === "rods" ? (
        <RodCatalog data={data} busy={busy} submit={submit} />
      ) : (
        <FishSale data={data} busy={busy} submit={submit} />
      )}
      {(notice || busy) && (
        <div className="bayu-note" role="status">
          {busy ? "Memproses…" : notice}
        </div>
      )}
    </GameModal>
  );
}

function RodCatalog({ data, busy, submit }: PanelProps) {
  const current = useFishing((s) => s.rodId);
  const { rods, ownedRods } = data.shop;
  const [index, select] = useState(0);
  const rod = rods[index];
  const rail = useHorizontalRail<HTMLDivElement>(rod?.id);
  if (!rod) return <p>Stok pancing kosong.</p>;
  const owned = ownedRods.includes(rod.id);
  const seconds = (ms: number) => (ms / 1000).toLocaleString("id-ID");
  const enough = (data.kas.cash ?? data.kas.savings) >= rod.price;
  function choose(item: ShopRod) {
    if (ownedRods.includes(item.id)) useFishing.setState({ rodId: item.id });
    else void submit("buy_rod", { rodId: item.id, expectedPrice: item.price });
  }
  return (
    <>
      <div className="bayu-product">
        <span className="fish-disc" data-tier={rod.tier} key={rod.id}>
          <RodArt id={rod.id} tier={rod.tier} />
        </span>
        <h3>
          {rod.name}{" "}
          <span className="bayu-grade" style={{ backgroundColor: TIER_COLORS[rod.tier] }}>
            {rod.tier}
          </span>
        </h3>
        {rod.rareChance != null && (
          <div className="bayu-odds">
            {rareOdds(rod)}
            {rod.rareBonus ? <span>+{rod.rareBonus}% dari dasar</span> : null}
          </div>
        )}
        <p>{rod.detail}</p>
        <strong>
          Tunggu {seconds(rod.waitMin)}–{seconds(rod.waitMax)} dtk · Tarik {seconds(rod.window)} dtk
        </strong>
        <GameButton
          disabled={busy || (!owned && !enough) || current === rod.id}
          aria-label={owned ? (current === rod.id ? "Aktif" : "Pakai") : "Beli " + rod.name}
          onClick={() => choose(rod)}
        >
          {owned ? (
            current === rod.id ? (
              <>
                <Check />
                Dipakai
              </>
            ) : (
              "Pakai"
            )
          ) : (
            <Money value={rod.price} />
          )}
        </GameButton>
        {!owned && !enough && <small>Saldo kurang</small>}
      </div>
      <div {...rail} className="bayu-carousel" aria-label="Daftar alat pancing">
        {rods.map((r, i) => (
          <button
            key={r.id}
            type="button"
            disabled={busy}
            aria-label={r.name}
            aria-pressed={i === index}
            onClick={() => select(i)}
          >
            <RodArt id={r.id} tier={r.tier} />
            {ownedRods.includes(r.id) && <Check />}
          </button>
        ))}
      </div>
    </>
  );
}

const sorts = ["Harga tertinggi", "Harga terendah", "Terbesar", "Terbaru"] as const;
function FishSale({ data, busy, submit }: PanelProps) {
  const [ids, select] = useState<string[]>([]);
  const [focus, focusOn] = useState("");
  const [sort, order] = useState(0);
  const [filter, setFilter] = useState("");
  const [hint, setHint] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const { remaining, fishNames } = data.shop;
  const bag = data.jobs.fishForSale;
  const rows = bag.filter((f) => !filter || f.tier === filter);
  if (sort === 3) rows.reverse();
  else
    rows.sort((a, b) =>
      sort === 0 ? b.price - a.price : sort === 1 ? a.price - b.price : b.sizeCm - a.sizeCm,
    );
  const current = rows.find((f) => f.id === focus) ?? rows[0];
  const total = bag.reduce((n, f) => (ids.includes(f.id) ? n + f.price : n), 0);
  useEffect(() => {
    const timer = setTimeout(() => setHint(""), 1800);
    return () => clearTimeout(timer);
  }, [hint]);
  const reset = () => {
    select([]);
    focusOn("");
  };
  const full = ids.length >= remaining;
  return (
    <>
      <div className="bayu-sale-area">
        <section className="bayu-info">
          {current ? (
            <>
              <h3>{fishNames[current.fishId]}</h3>
              <span className="fish-disc" data-tier={current.tier}>
                <FishIcon id={current.fishId} />
              </span>
              <div>
                <Money value={current.price} />
                <b>{current.sizeCm} cm</b>
              </div>
              <strong>{current.tier}</strong>
            </>
          ) : (
            <strong>
              {filter ? "Tidak ada ikan di tier ini." : "Belum ada ikan untuk dijual."}
            </strong>
          )}
          <p>Ikan favorit dan ikan di akuarium tidak ikut dijual.</p>
        </section>
        <div className="bayu-grid" ref={grid}>
          {rows.map((f) => (
            <button
              type="button"
              key={f.id}
              aria-pressed={ids.includes(f.id)}
              disabled={busy}
              onClick={() => {
                focusOn(f.id);
                if (ids.includes(f.id)) select(ids.filter((id) => id !== f.id));
                else if (!full) select([...ids, f.id]);
                else setHint("Kuota jual penuh");
              }}
            >
              <strong>{fishNames[f.fishId]}</strong>
              <span className="fish-disc" data-tier={f.tier}>
                <FishIcon id={f.fishId} />
                <b>{f.sizeCm} cm</b>
                {ids.includes(f.id) && <Check className="bayu-tick" />}
              </span>
              <Money value={f.price} />
            </button>
          ))}
        </div>
      </div>
      <div className="bayu-bottom">
        <span className="bayu-limit">
          {remaining ? "Sisa kuota hari ini · " + remaining : "Kuota hari ini habis"}
        </span>
        <button
          type="button"
          className="bayu-round"
          aria-label={"Urutkan · " + sorts[sort]}
          onClick={() => {
            const next = (sort + 1) % sorts.length;
            order(next);
            setHint(sorts[next]!);
            grid.current?.scrollTo(0, 0);
          }}
        >
          <ArrowDownWideNarrow />
        </button>
        <GameButton
          disabled={busy || !remaining || !rows.length}
          className="bayu-auto"
          onClick={() => {
            if (ids.length) reset();
            else {
              select(rows.slice(0, remaining).map((f) => f.id));
              focusOn("");
            }
          }}
        >
          {ids.length ? "Batal pilih" : "Pilih Otomatis"}
        </GameButton>
        <GameButton
          className="bayu-pay"
          aria-label={"Jual " + ids.length + " ikan seharga " + total}
          disabled={busy || !total}
          onClick={async () => {
            if (await submit("sell_selected", { fishIds: ids, expectedPrice: total })) reset();
          }}
        >
          <Money value={total} />
          {ids.length > 0 && <b>{ids.length}</b>}
        </GameButton>
        <label className="bayu-round" data-active={!!filter}>
          <SlidersHorizontal />
          <select
            aria-label="Filter tier"
            value={filter}
            disabled={busy}
            onChange={(e) => {
              setFilter(e.target.value);
              setHint(e.target.value || "Semua tier");
              reset();
              grid.current?.scrollTo(0, 0);
            }}
          >
            <option value="">Semua tier</option>
            {Object.keys(TIER_COLORS).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {hint && (
          <span role="status" className="bayu-tip">
            {hint}
          </span>
        )}
      </div>
    </>
  );
}
