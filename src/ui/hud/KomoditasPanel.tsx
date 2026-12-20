import { useCallback, useEffect, useRef, useState } from "react";
import {
  Clock,
  LoaderCircle,
  Megaphone,
  Minus,
  Newspaper,
  Plus,
  ShoppingBasket,
} from "lucide-react";
import {
  chartPoints,
  maxQty,
  timeLeft,
  type KomoditasItem,
  type KomoditasSnapshot,
} from "@/game/komoditas/model";
import { closePasar, tradeConnection } from "@/game/pasar/store";
import { GAME_DAY_MS } from "@/game/time/model";
import { rupiah } from "@/game/warung/model";
import { useWarung } from "@/game/warung/store";
import { createId } from "@/lib/id";
import { WorldApiError, worldRequest } from "@/services/world/client";
import { GameButton, GameIconButton, GameModal } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { PasarItemArt } from "./PasarItemArt";
import "./warung-kas-balance.css";
import "./pasar.css";
import "./kebun.css";
import "./komoditas.css";

/** Pak Harjo's stall: buy staples, wait for the price to move, sell before they spoil. */
export function KomoditasPanel() {
  const [data, setData] = useState<KomoditasSnapshot | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [spoiled, setSpoiled] = useState("");
  const [now, setNow] = useState(Date.now);
  const [sale, setSale] = useState(false);
  const [selected, setSelected] = useState("cabai");
  const [amount, setAmount] = useState(1);
  const retry = useRef<{ key: string; payload: Record<string, unknown> } | null>(null);

  const request = useCallback(async (trade?: Record<string, unknown>) => {
    setBusy(true);
    setError("");
    if (trade) {
      setFeedback("");
      setSpoiled("");
    }
    // After a lost response, resend the original request (same ID and price day), so it can never buy twice.
    const key = trade && [trade["action"], trade["item"], trade["qty"]].join();
    if (trade && retry.current?.key !== key)
      retry.current = { key: key!, payload: { ...trade, requestId: createId() } };
    try {
      const next = await worldRequest<KomoditasSnapshot>(
        "komoditas",
        trade ? { ...retry.current!.payload, ...tradeConnection() } : { action: "read" },
      );
      if (trade) retry.current = null;
      setData(next);
      setNow(Date.now());
      const { cash } = next.kas;
      if (cash != null)
        useWarung.setState((w) =>
          w.data?.warung ? { data: { ...w.data, warung: { ...w.data.warung, cash } } } : w,
        );
      if (next.spoiled.length)
        setSpoiled(
          "Busuk dan dibuang: " +
            next.spoiled.map((s) => `${s.qty} kg ${s.name.toLowerCase()}`).join(", ") +
            ". Modal hilang " +
            rupiah(next.spoiled.reduce((sum, s) => sum + s.cost, 0)) +
            ".",
        );
      const t = next.trade;
      if (t) {
        setAmount(1);
        setFeedback(
          t.profit === null
            ? `${t.qty} kg ${t.name.toLowerCase()} dibeli · ${rupiah(t.total)}`
            : t.profit < 0
              ? `Terjual ${rupiah(t.total)} · Rugi ${rupiah(-t.profit)}`
              : `Terjual ${rupiah(t.total)} · Untung ${rupiah(t.profit)}`,
        );
      }
    } catch (e) {
      const status = e instanceof WorldApiError ? e.status : 503;
      if (status < 500) retry.current = null;
      // Price, stock or money may have changed: show the fresh numbers with the message.
      if (trade)
        await worldRequest<KomoditasSnapshot>("komoditas", { action: "read" })
          .then(setData)
          .catch(() => {});
      setError(e instanceof Error ? e.message : "Lapak belum bisa dimuat. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => void request(), [request]);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(tick);
  }, []);
  const nextPriceAt = data?.nextPriceAt;
  useEffect(() => {
    if (!nextPriceAt || busy) return;
    // At least 15 s, so a device clock that runs ahead cannot hammer the server.
    const wait = Math.max(15_000, nextPriceAt - Date.now() + 1000);
    const reload = setTimeout(() => void request(), wait);
    return () => clearTimeout(reload);
  }, [data, nextPriceAt, busy, request]);

  const balance = data ? (data.kas.cash ?? data.kas.savings) : 0;
  const account = data?.kas.cash == null ? "Tabungan" : "Kas warung";
  const item = data?.items.find((i) => i.id === selected) ?? data?.items[0];
  const max = data && item ? maxQty(data, item, sale) : 0;
  const qty = Math.min(amount, max || 1);
  const price = item ? (sale ? item.sell : item.price) : 0;
  const pick = (id: string, sell = sale) => {
    setSelected(id);
    setSale(sell);
    setAmount(1);
    setFeedback("");
    setError("");
  };

  return (
    <GameModal
      title="Komoditas Pak Harjo"
      subtitle="Beli murah, jual saat harga naik"
      headerAccessory={
        data && (
          <div className="warung-kas-balance" aria-label={account + " " + rupiah(balance)}>
            <KasMoneyIcon className="warung-kas-icon" />
            <span>{rupiah(balance)}</span>
          </div>
        )
      }
      className="game-light pasar-modal kebun-modal komoditas-modal"
      bodyClassName="pasar-modal-body"
      onClose={closePasar}
    >
      {!data || !item ? (
        <div className="kebun-empty" role="status">
          {busy ? (
            <>
              <LoaderCircle className="pasar-action-spinner" aria-hidden /> Memuat harga…
            </>
          ) : (
            <>
              {error}
              <GameButton onClick={() => void request()}>Coba lagi</GameButton>
            </>
          )}
        </div>
      ) : (
        <div className="pasar-catalog" data-komoditas>
          <section className="pasar-catalog-list" aria-label="Pilihan komoditas">
            <div className="kebun-tabs" role="group" aria-label="Jenis transaksi">
              <GameButton aria-pressed={!sale} disabled={busy} onClick={() => pick(item.id, false)}>
                Beli
              </GameButton>
              <GameButton aria-pressed={sale} disabled={busy} onClick={() => pick(item.id, true)}>
                Jual
              </GameButton>
            </div>
            <div className="pasar-list-scroll">
              <div className="pasar-list-group">
                {data.items.map((i) => (
                  <button
                    type="button"
                    key={i.id}
                    className="pasar-list-item"
                    aria-pressed={i.id === item.id}
                    disabled={busy}
                    onClick={() => pick(i.id)}
                  >
                    <PasarItemArt id={i.id} size={52} />
                    <span>
                      <strong>{i.name}</strong>
                      <small>
                        {rupiah(sale ? i.sell : i.price)}/kg · Stok {i.qty}
                      </small>
                    </span>
                    <i aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="pasar-detail">
            <div className="pasar-detail-scroll">
              <header className="pasar-detail-heading">
                <div>
                  <h3>{item.name}</h3>
                  <p>{stockText(item, sale, now, data)}</p>
                </div>
              </header>
              <PriceChart item={item} />
              <ul className="komoditas-news">
                <li>
                  <Clock aria-hidden />
                  <span>
                    Harga baru {timeLeft(data.nextPriceAt - now)} lagi · Sisa modal hari ini{" "}
                    {rupiah(data.capital.limit - data.capital.used)}
                  </span>
                </li>
                {item.news && (
                  <li>
                    <Newspaper aria-hidden />
                    <span>Harga sekarang: {item.news}</span>
                  </li>
                )}
                <li>
                  <Megaphone aria-hidden />
                  <span>
                    {item.rumor
                      ? item.rumor + " (kabar, belum tentu benar)"
                      : "Belum ada kabar untuk harga berikutnya."}
                  </span>
                </li>
              </ul>
              {spoiled && (
                <p className="kebun-error" role="status">
                  {spoiled}
                </p>
              )}
              {error ? (
                <p className="kebun-error" role="alert">
                  {error}
                </p>
              ) : (
                feedback && (
                  <p className="kebun-success" role="status">
                    {feedback}
                  </p>
                )
              )}
              {max > 0 && (
                <div className="kebun-quantity" role="group" aria-label="Jumlah dalam kg">
                  <GameIconButton
                    label="Kurangi jumlah"
                    disabled={busy || qty <= 1}
                    onClick={() => setAmount(qty - 1)}
                  >
                    <Minus aria-hidden />
                  </GameIconButton>
                  <output>{qty}</output>
                  <GameIconButton
                    label="Tambah jumlah"
                    disabled={busy || qty >= max}
                    onClick={() => setAmount(qty + 1)}
                  >
                    <Plus aria-hidden />
                  </GameIconButton>
                  <GameButton
                    className="game-button-soft"
                    disabled={busy || qty >= max}
                    onClick={() => setAmount(Math.min(max, qty + 10))}
                  >
                    +10
                  </GameButton>
                  <GameButton
                    className="game-button-soft"
                    disabled={busy || qty === max}
                    onClick={() => setAmount(max)}
                  >
                    Maks.
                  </GameButton>
                </div>
              )}
              <GameButton
                className="pasar-primary-action"
                disabled={busy || !max}
                onClick={() =>
                  void request({
                    action: sale ? "sell" : "buy",
                    item: item.id,
                    qty,
                    day: data.day,
                  })
                }
              >
                {busy ? (
                  <>
                    <LoaderCircle className="pasar-action-spinner" aria-hidden /> Memproses…
                  </>
                ) : !max ? (
                  sale ? (
                    "Belum punya stok"
                  ) : balance < item.price ? (
                    "Saldo kurang"
                  ) : (
                    "Batas modal hari ini habis"
                  )
                ) : (
                  <>
                    {sale ? (
                      <ShoppingBasket className="pasar-button-sale-icon" aria-hidden />
                    ) : (
                      <KasMoneyIcon className="pasar-button-money-icon" />
                    )}
                    {sale ? "Jual" : "Beli"} <strong>{rupiah(qty * price)}</strong>
                  </>
                )}
              </GameButton>
            </div>
          </section>
        </div>
      )}
    </GameModal>
  );
}

function stockText(item: KomoditasItem, sale: boolean, now: number, data: KomoditasSnapshot) {
  if (item.qty && item.spoilsAt)
    return `Punya ${item.qty} kg, modal ${rupiah(item.cost)}. Dijual sekarang ${rupiah(item.qty * item.sell)}. Stok tertua busuk ${timeLeft(item.spoilsAt - now)} lagi.`;
  if (sale) return `Belum punya ${item.name.toLowerCase()}. Beli dulu, lalu jual saat harga naik.`;
  // Bought today, stock spoils `life` price changes from the start of this game day.
  return `Dijual kembali ${rupiah(item.sell)}/kg. Busuk ${timeLeft(data.nextPriceAt + (item.life - 1) * GAME_DAY_MS - now)} lagi kalau dibeli sekarang.`;
}

function PriceChart({ item }: { item: KomoditasItem }) {
  const points = chartPoints(item.history, 320, 96, 12);
  const [x, y] = points.at(-1)!;
  const low = Math.min(...item.history),
    high = Math.max(...item.history);
  return (
    <figure className="pasar-art-stage komoditas-chart">
      <svg
        viewBox="0 0 320 96"
        role="img"
        aria-label={`Harga ${item.name} 10 hari game terakhir: terendah ${rupiah(low)}, tertinggi ${rupiah(high)}, sekarang ${rupiah(item.price)}`}
      >
        <polyline points={points.map((p) => p.join(",")).join(" ")} />
        <circle cx={x} cy={y} r="6" />
      </svg>
      <figcaption>
        {rupiah(low)} – {rupiah(high)}
      </figcaption>
    </figure>
  );
}
