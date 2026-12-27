import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { homeItem } from "@/game/home/design";
import { JOURNAL_LABEL } from "@/game/warung/journal";
import { KasbonCard } from "@/game/gang/GangEconomyCards";
import { canFundWholesale, isCashMovement } from "@/game/gang/economy";
import { useStaff } from "@/game/staff/store";
import { worldRequest } from "@/services/world/client";
import { visitGangShop, useGang } from "@/game/gang/store";
import { useEffect, useRef, useState } from "react";
import {
  Store,
  Package,
  Settings2,
  NotebookPen,
  Truck,
  ChevronRight,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  Clock3,
  MapPin,
} from "lucide-react";
import { SHELVES } from "@/game/world/layout";
import {
  addToBasket,
  atTokoCung,
  clearRecommendedRestock,
  collectDebt,
  openNpcContact,
  exitWarungToTokoCung,
  restockRecommended,
  trackDebtor,
  useWarung,
  warungCommand,
  payBasket,
  deliveryFee,
} from "@/game/warung/store";
import {
  SHELF_ITEMS,
  buyChance,
  fairPrice,
  stockAlerts,
  debtorSpot,
  rupiah,
  type WarungDebt,
  type WarungItem,
  type WarungSnapshot,
} from "@/game/warung/model";
import { ProductArt } from "@/game/warung/ProductArt";
import { basketTotal as agenBasketTotal, kulakanPrice } from "@/game/warung/agen";
import { grosirLineCost, grosirUnitPrice } from "@/game/warung/grosir-sale";
import { AgenPricing } from "./agen/AgenUi";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { GrosirButton, WarungHome } from "./WarungHome";
import { WarungOperations } from "./WarungOperations";
import { DeliveryPanel } from "./DeliveryPanel";
import { WarungDebtHistory } from "./WarungDebtHistory";
import { formatDue } from "./GameCalendar";
import { DeliveryPrompt } from "./KulakanDelivery";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useNet } from "@/net/net-store";
import { connectionId } from "@/net/channel-store";
import { KIOSK } from "@/game/interactions/kiosk";
import { kioskLine, leaveKioskQueue, useKioskQueue } from "@/game/warung/kiosk-queue";
import "./warung-panel.css";
import "./warung-management.css";

type Tab = "home" | "kulakan" | "harga" | "antar" | "operasional" | "catatan";
const TABS = [
  { id: "home", label: "Ringkasan", icon: Store },
  { id: "harga", label: "Stok & harga", icon: Package },
  { id: "antar", label: "Pesan antar", icon: Truck },
  { id: "operasional", label: "Operasional", icon: Settings2 },
  { id: "catatan", label: "Catatan kas", icon: NotebookPen },
] as const;
const TAB_TITLES: Record<Tab, string> = {
  home: "Warungmu hari ini",
  harga: "Stok & harga",
  antar: "Pengantaran barang",
  operasional: "Operasional warung",
  catatan: "Catatan kas",
  kulakan: "Grosir Toko Cung",
};
type Destination = Tab | "laporan" | "kurir";
const isDestination = (value: string | null): value is Destination =>
  value === "laporan" || value === "kurir" || (value !== null && Object.hasOwn(TAB_TITLES, value));

type JournalRow = WarungSnapshot["journal"][number];
const journalTime = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});
export type JournalFilter = "all" | "out" | "in";

/**
 * Cash journal list. The snapshot only carries the newest 30 rows, where a busy guard's sales bury salaries and
 * bills, so a filter or "Muat lagi" reads the full journal from the server instead.
 */
export function JournalList({
  filter,
  withItems = true,
  withArt = false,
  withTime = false,
  limit,
}: {
  filter: JournalFilter;
  withItems?: boolean;
  withArt?: boolean;
  withTime?: boolean;
  limit?: number;
}) {
  const staffData = useStaff((s) => s.data);
  const data = useWarung((s) => s.data);
  const newest = data?.journal[0]?.id;
  // Server pages are tagged with their filter, so a late reply for another filter is ignored.
  const [page, setPage] = useState<{
    filter: JournalFilter;
    rows: JournalRow[];
    more: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const current = useRef(filter);
  current.current = filter;
  const fetchPage = async (group: JournalFilter, before: JournalRow[]) => {
    const beforeId = before[before.length - 1]?.id;
    setLoading(true);
    try {
      const r = await worldRequest<{ journal: JournalRow[]; more: boolean }>("warung", {
        action: "journal",
        group,
        ...(beforeId ? { beforeId } : {}),
      });
      if (current.current === group)
        setPage({ filter: group, rows: [...before, ...r.journal], more: r.more });
    } catch {
      // Keep what is on screen; the snapshot list is still a valid first page.
    } finally {
      setLoading(false);
    }
  };
  const paged = page?.filter === filter && page.rows.length > 30;
  useEffect(() => {
    // "Semua" page one is the fresh snapshot; filters refetch on new cash activity unless the player paged further.
    if (filter === "all" || paged) return;
    void fetchPage(filter, []);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch on filter change or new cash activity
  }, [filter, newest]);
  if (!data) return null;
  const own = page?.filter === filter && (filter !== "all" || paged) ? page : null;
  const entries =
    own?.rows ??
    data.journal.filter((j) =>
      filter === "out"
        ? isCashMovement(j) && j.amount < 0
        : filter === "in"
          ? isCashMovement(j) && j.amount > 0
          : true,
    );
  const journalItem = (type: string, id: string) =>
    type === "HOME_DECOR"
      ? (homeItem(id)?.label ?? id)
      : (staffData?.staff.find((entry) => entry.kind === id)?.name ?? itemName(data.catalog, id));
  const more = own ? own.more : filter === "all" && data.journal.length >= 30;
  if (entries.length === 0)
    return withArt ? (
      <div className="warung-scene warung-book">
        <img src="/assets/beginner-guide/warung-catatan.webp" alt="" />
        <strong>
          {loading
            ? "Memuat…"
            : filter === "in"
              ? "Belum ada uang masuk"
              : filter === "out"
                ? "Belum ada uang keluar"
                : "Belum ada transaksi"}
        </strong>
      </div>
    ) : (
      <p className="warung-hint">Belum ada catatan untuk filter ini.</p>
    );
  return (
    <>
      <ul>
        {entries.slice(0, limit).map((j, i) => {
          const item = withItems && j.itemId ? `${journalItem(j.type, j.itemId)} ×${j.qty}` : "";
          return (
            <li key={j.id ?? i}>
              {withArt && (
                <span className="warung-stock-art">
                  {j.itemId && data.catalog.some((c) => c.id === j.itemId) ? (
                    <ProductArt id={j.itemId} size={40} />
                  ) : j.type.startsWith("STAFF_") ? (
                    <PhoneAppArtwork kind="community" />
                  ) : isCashMovement(j) ? (
                    <KasMoneyIcon />
                  ) : (
                    <PhoneAppArtwork kind="notes" />
                  )}
                </span>
              )}
              <span>
                {withArt && item && <strong>{item}</strong>}
                {(j.type.startsWith("STAFF_")
                  ? staffData?.text[`journal_${j.type.slice(6).toLowerCase()}`]
                  : null) ??
                  j.label ??
                  JOURNAL_LABEL[j.type] ??
                  j.type}
                {!withArt && item && ` · ${item}`}
                {withTime && Number.isFinite(Date.parse(j.at)) && (
                  <time dateTime={j.at}>{journalTime.format(Date.parse(j.at))} WIB</time>
                )}
              </span>
              <b data-negative={j.amount < 0 || undefined}>
                {isCashMovement(j) ? (j.amount < 0 ? "−" : "+") : ""}
                {rupiah(Math.abs(j.amount))}
                {!isCashMovement(j) && <small>{data.rent?.text?.["non_cash"] ?? "Nonkas"}</small>}
              </b>
            </li>
          );
        })}
      </ul>
      {limit === undefined && more && (
        <button
          type="button"
          className="warung-secondary"
          disabled={loading}
          onClick={() => void fetchPage(filter, entries)}
        >
          {loading ? "Memuat…" : "Muat lagi"}
        </button>
      )}
    </>
  );
}

export function JournalFilterPills({
  filter,
  onChange,
}: {
  filter: JournalFilter;
  onChange: (f: JournalFilter) => void;
}) {
  return (
    <div className="warung-filter-pills" role="group" aria-label="Filter catatan">
      {(
        [
          ["all", "Semua"],
          ["out", "Pengeluaran"],
          ["in", "Pemasukan"],
        ] as const
      ).map(([id, label]) => (
        <button key={id} type="button" aria-pressed={filter === id} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}
const itemName = (catalog: WarungItem[], id: string) => {
  const item = catalog.find((i) => i.id === id);
  // Grosir units read as such: "Mi Goreng (dus)".
  return item ? `${item.name}${item.uom && item.uom !== "pcs" ? ` (${item.uom})` : ""}` : id;
};

function OpenForm() {
  const openHint = useGang((s) => s.data?.text["open_hint"]);
  const [name, setName] = useState("");
  const lot = useWarung((s) => s.openLot);
  const offer = useWarung((s) => s.data?.lotMarket?.find((entry) => entry.lot === lot));
  const busy = useWarung((s) => s.busy);
  const savings = useWarung((s) => s.data?.savings ?? 0);
  return (
    <form
      className="warung-open"
      onSubmit={(e) => {
        e.preventDefault();
        void warungCommand("open", { name: name.trim(), ...(lot !== null ? { lot } : {}) });
      }}
    >
      <h3>Buka warungmu sendiri</h3>
      <p>
        Mulai dari Warung Teras dengan modal Kas Rp50.000
        {savings > 0 ? ` + tabungan part-time ${rupiah(savings)}` : ""}. Semua uang di sini hanya
        simulasi.
      </p>
      <label>
        Nama warung
        <input
          value={name}
          maxLength={24}
          minLength={3}
          required
          placeholder="Warung Bu Sari"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {lot !== null ? (
        <div className="warung-card-actions items-center">
          <p className="warung-hint">
            Kavling #{lot + 1} dari peta
            {offer ? ` · ${offer.price ? rupiah(offer.price) : "Gratis"}` : ""}
          </p>
          <button
            type="button"
            className="warung-secondary"
            disabled={busy}
            onClick={() => useWarung.setState({ openLot: null })}
          >
            Gunakan lokasi awal
          </button>
        </div>
      ) : (
        openHint && <p className="warung-hint">{openHint}</p>
      )}
      <button
        type="submit"
        className="warung-cta"
        aria-label={offer?.price ? `Buka warung · ${rupiah(offer.price)}` : undefined}
        disabled={busy || name.trim().length < 3}
      >
        {offer?.price ? <PurchaseAmount amount={offer.price} /> : "Buka warung"}
      </button>
    </form>
  );
}

/** Kulakan list. `app` = Toko Cung App: order from anywhere, delivered by truck (antar). */
export function Kulakan({ app = false }: { app?: boolean }) {
  const data = useWarung((s) => s.data);
  const busy = useWarung((s) => s.busy);
  const rec = useWarung((s) => s.recommendedRestock);
  const shelf = useWarung((s) => s.shelfFilter);
  const basket = useWarung((s) => s.basket);
  const [qty, setQty] = useState(5);
  const [atStore, setHere] = useState(atTokoCung);
  const here = app || atStore;
  useEffect(() => {
    const t = setInterval(() => setHere(atTokoCung()), 1000);
    return () => clearInterval(t);
  }, []);
  const kioskSince = useKioskQueue((k) => k.since);
  const roster = useNet((n) => n.roster);
  // Walking away from the kiosk gives up your place in line.
  useEffect(() => {
    if (kioskSince === null) return;
    const t = setInterval(() => {
      const [x, , z] = useGame.getState().playerPos;
      if (Math.hypot(x - KIOSK.position[0], z - KIOSK.position[2]) > KIOSK.radius + 2)
        leaveKioskQueue();
    }, 1000);
    return () => clearInterval(t);
  }, [kioskSince]);
  const w = data?.warung;
  if (!data || !w) return <OpenForm />;
  const credit = data.kasbon?.available ?? 0;
  const recMap = new Map((rec?.items ?? []).map((l) => [l.itemId, l.qty]));

  if (!here)
    return (
      <div className="warung-away">
        <strong>Grosir di gedung Toko Cung</strong>
        <p>
          Datang ke Toko Cung untuk belanja stok grosir. Tab ini aktif begitu kamu sampai di toko.
        </p>
        {rec && rec.items.length > 0 && (
          <div className="warung-rec-preview">
            <span>{rec.customerName} menunggu pesanan:</span>
            <ul>
              {rec.items.map((l) => (
                <li key={l.itemId}>
                  {itemName(data.catalog, l.itemId)} ×{l.qty}
                </li>
              ))}
            </ul>
          </div>
        )}
        <button
          type="button"
          className="warung-cta"
          onClick={() => {
            useHud.getState().setSheet(null);
            if (useWarung.getState().inside) exitWarungToTokoCung();
            else useGame.getState().setWaypoint("map-store");
          }}
        >
          Tunjukkan jalan ke Toko Cung
        </button>
      </div>
    );

  const line = kioskSince === null ? [] : kioskLine(roster, connectionId, kioskSince);
  const atKiosk = kioskSince !== null;
  const myPlace = line.findIndex((p) => p.id === connectionId);
  if (atKiosk && myPlace > 0)
    return (
      <div className="warung-away" aria-live="polite">
        <strong>Antri kiosk · urutan ke-{myPlace + 1}</strong>
        <p>
          {line[0]!.name} sedang pakai kiosk. Giliranmu otomatis begitu dia selesai — atau ambil
          barang langsung di rak.
        </p>
        <button type="button" className="warung-secondary" onClick={leaveKioskQueue}>
          Keluar antrian
        </button>
      </div>
    );

  // Calculate missing items & cost for the waiting customer's recommendation.
  const recRows = (rec?.items ?? []).map((req) => {
    const item = data.catalog.find((c) => c.id === req.itemId);
    const have = w.stock.find((s) => s.itemId === req.itemId)?.qty ?? 0;
    const need = Math.max(0, req.qty - have);
    return { req, item, have, need, cost: item ? grosirLineCost(item, need, data) : 0 };
  });
  const recTotalCost = recRows.reduce((a, r) => a + r.cost, 0);
  const recNeedsAny = recRows.some((r) => r.need > 0);
  const shelfItems = shelf && !app ? SHELF_ITEMS[shelf] : undefined;
  const orderedCatalog = data.catalog
    .filter((i) => !shelfItems || shelfItems.includes(i.id) || i.shelf === shelf)
    .sort((a, b) => Number(recMap.has(b.id)) - Number(recMap.has(a.id)));
  const inBasket = (id: string) => basket.find((l) => l.itemId === id)?.qty ?? 0;
  const basketTotal = agenBasketTotal(basket, data);

  return (
    <div className="warung-list">
      {rec && recRows.length > 0 && (
        <section className="warung-rec-box" aria-label="Rekomendasi pesanan pembeli">
          <header className="warung-rec-head">
            <div>
              <strong>Pesanan {rec.customerName}</strong>
              <span>Pembeli sedang menunggu di warungmu</span>
            </div>
            <button
              type="button"
              className="warung-rec-dismiss"
              aria-label="Tutup rekomendasi"
              onClick={clearRecommendedRestock}
            >
              <X size={16} aria-hidden />
            </button>
          </header>
          <ul className="warung-rec-items">
            {recRows.map(({ req, item, need }) => (
              <li key={req.itemId} data-done={need === 0 || undefined}>
                <ProductArt id={req.itemId} size={26} />
                <span>{item?.name ?? req.itemId}</span>
                <b>{need === 0 ? "Siap" : `Butuh ×${need}`}</b>
              </li>
            ))}
          </ul>
          {recNeedsAny ? (
            <button
              type="button"
              className="warung-cta"
              disabled={busy || !canFundWholesale(w.cash, credit, recTotalCost + basketTotal)}
              onClick={() => void restockRecommended()}
            >
              {!canFundWholesale(w.cash, credit, recTotalCost + basketTotal)
                ? `Kas kurang (${rupiah(recTotalCost)})`
                : `Masukkan pesanan ke keranjang · ${rupiah(recTotalCost)}`}
            </button>
          ) : (
            <button
              type="button"
              className="warung-cta"
              disabled={busy}
              onClick={() => {
                useHud.getState().setSheet(null);
                void visitGangShop(w.id);
              }}
            >
              Masuk Warung & Layani {rec.customerName}
            </button>
          )}
        </section>
      )}
      {shelf && (
        <div className="warung-card-head">
          <strong>{SHELVES.find((z) => z.id === shelf)?.label ?? "Rak"}</strong>
          <button
            type="button"
            className="warung-secondary"
            onClick={() => useWarung.setState({ shelfFilter: null })}
          >
            Semua barang
          </button>
        </div>
      )}
      <KasbonCard />
      <div className="warung-qty" role="group" aria-label="Jumlah belanja grosir">
        {[1, 5, 10].map((n) => (
          <button key={n} type="button" aria-pressed={qty === n} onClick={() => setQty(n)}>
            ×{n}
          </button>
        ))}
        <span>Kas {rupiah(w.cash)}</span>
      </div>
      <div className="warung-product-grid">
        {orderedCatalog.map((item) => {
          const have = w.stock.find((s) => s.itemId === item.id)?.qty ?? 0;
          const locked = item.level > w.level;
          const cost = grosirLineCost(item, qty, data);
          const picked = inBasket(item.id);
          const full = have + picked + qty > w.maxStock;
          const wantedQty = recMap.get(item.id);
          return (
            <article
              key={item.id}
              className="warung-product"
              data-locked={locked || undefined}
              data-recommended={wantedQty ? "true" : undefined}
            >
              {wantedQty && <span className="warung-rec-badge">Dipesan ×{wantedQty}</span>}
              <ProductArt id={item.id} size={46} />
              <strong>{item.name}</strong>
              <p className="warung-product-price">
                {rupiah(grosirUnitPrice(item, data).price)}
                <small>/{item.uom ?? "pcs"}</small>
              </p>
              {!!data.agen?.discountPercent && (
                <span className="warung-product-meta">
                  Harga {w.levelName} −{data.agen.discountPercent}% (normal {rupiah(item.wholesale)}
                  )
                </span>
              )}
              <span className="warung-product-meta">Jual pasar ±{rupiah(item.market)}</span>
              <div className="warung-meter" aria-label={`Stok ${have} dari ${w.maxStock}`}>
                <span style={{ width: `${(have / w.maxStock) * 100}%` }} />
              </div>
              <small>
                {locked
                  ? `Terbuka di Lv.${item.level}`
                  : `Stok ${have}/${w.maxStock}${picked ? ` · Keranjang ${picked}` : ""}`}
              </small>
              <button
                type="button"
                className="warung-cta"
                disabled={
                  busy || locked || !canFundWholesale(w.cash, credit, basketTotal + cost) || full
                }
                onClick={() => addToBasket(item.id, qty)}
              >
                {locked
                  ? "Terkunci"
                  : full
                    ? "Rak penuh"
                    : !canFundWholesale(w.cash, credit, basketTotal + cost)
                      ? "Kas kurang"
                      : `+${qty} keranjang · ${rupiah(cost)}`}
              </button>
            </article>
          );
        })}
      </div>
      {basket.length > 0 && (
        <section className="warung-card" aria-label="Keranjang grosir">
          <div className="warung-card-head">
            <strong>Keranjang</strong>
            <span className="warung-level-pill">{rupiah(basketTotal)}</span>
          </div>
          <ul className="warung-rec-items">
            {basket.map((l) => (
              <li key={l.itemId}>
                <ProductArt id={l.itemId} size={26} />
                <span>
                  {itemName(data.catalog, l.itemId)} ×{l.qty}
                </span>
                <button
                  type="button"
                  className="warung-secondary"
                  aria-label={`Kurangi ${itemName(data.catalog, l.itemId)}`}
                  onClick={() => addToBasket(l.itemId, -1)}
                >
                  −
                </button>
              </li>
            ))}
          </ul>
          {atKiosk && <DeliveryPrompt inline />}
          {app ? (
            <button
              type="button"
              className="warung-cta"
              disabled={
                busy || !canFundWholesale(w.cash, credit, basketTotal, deliveryFee(basketTotal))
              }
              aria-label={`Pesan & antar · ${rupiah(basketTotal + deliveryFee(basketTotal))}`}
              onClick={() => void payBasket("antar")}
            >
              <PurchaseAmount amount={basketTotal + deliveryFee(basketTotal)} />
            </button>
          ) : atKiosk ? (
            <button
              type="button"
              className="warung-cta"
              disabled={busy}
              aria-label={`Bayar di kiosk · ${rupiah(basketTotal)}`}
              onClick={() => void payBasket()}
            >
              <PurchaseAmount amount={basketTotal} />
            </button>
          ) : (
            <p className="warung-hint">Bawa ke kasir Toko Cung dan ketuk total belanja.</p>
          )}
        </section>
      )}
    </div>
  );
}

function demand(price: number, market: number) {
  const chance = buyChance(price, market);
  return fairPrice(price, market)
    ? { label: "Laris", tone: "good" }
    : chance > 0
      ? { label: "Mahal", tone: "ok" } // some buy, others grumble or walk away
      : { label: "Sepi", tone: "bad" }; // ≥1.3× market: nobody buys
}

function Harga() {
  const data = useWarung((s) => s.data);
  const busy = useWarung((s) => s.busy);
  const w = data?.warung;
  if (!data || !w) return <OpenForm />;
  const rows = w.stock;
  const { empty, low } = stockAlerts(rows, w.maxStock);
  if (!rows.length)
    return (
      <div className="warung-scene">
        <img src="/assets/beginner-guide/warung-stok.webp" alt="" />
        <div>
          <h4>Rak masih kosong</h4>
          <GrosirButton />
        </div>
      </div>
    );
  return (
    <div className="warung-list warung-stock">
      <div className="warung-stock-head">
        <PhoneAppArtwork kind="inventory" />
        <strong>{rows.length} jenis</strong>
        {empty.length > 0 && <span data-tone="bad">{empty.length} habis</span>}
        {low.length > 0 && <span data-tone="ok">{low.length} menipis</span>}
        <GrosirButton />
      </div>
      <div className="warung-price-list">
        {rows.map((s) => {
          const item = data.catalog.find((i) => i.id === s.itemId);
          if (!item) return null;
          const step = item.market >= 5000 ? 500 : 100;
          const set = (price: number) =>
            void warungCommand("price", {
              itemId: item.id,
              price: Math.max(item.wholesale, Math.min(item.market * 2, price)),
            });
          const d = demand(s.price, item.market);
          return (
            <article key={s.itemId} className="warung-price-row">
              <div className="warung-stock-art">
                <ProductArt id={item.id} size={52} />
              </div>
              <div className="warung-price-row-info">
                <div className="warung-price-row-head">
                  <strong>{item.name}</strong>
                  <span className="warung-demand" data-tone={d.tone}>
                    {d.label}
                  </span>
                </div>
                <div className="warung-stock-count" data-low={low.includes(s.itemId) || undefined}>
                  <div className="warung-meter" aria-hidden>
                    <span style={{ width: `${(s.qty / w.maxStock) * 100}%` }} />
                  </div>
                  {s.qty ? (
                    <b aria-label={`Stok ${s.qty} dari ${w.maxStock}`}>
                      {s.qty}/{w.maxStock}
                    </b>
                  ) : (
                    <b data-tone="bad">Habis</b>
                  )}
                </div>
                <small>
                  Untung <b>{rupiah(s.price - kulakanPrice(item, data.agen))}</b>
                </small>
              </div>
              <div className="warung-price-row-ctrl">
                <div className="warung-price-tag">
                  <button
                    type="button"
                    aria-label={`Turunkan harga ${item.name}`}
                    disabled={busy || s.price <= item.wholesale}
                    onClick={() => set(s.price - step)}
                  >
                    −
                  </button>
                  <output aria-live="polite">{rupiah(s.price)}</output>
                  <button
                    type="button"
                    aria-label={`Naikkan harga ${item.name}`}
                    disabled={busy || s.price >= item.market * 2}
                    onClick={() => set(s.price + step)}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="warung-reset-link"
                  aria-label={`Samakan harga ${item.name} dengan pasar ${rupiah(item.market)}`}
                  disabled={busy || s.price === item.market}
                  onClick={() => set(item.market)}
                >
                  Pasar
                  <b>{rupiah(item.market)}</b>
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <p className="warung-hint">
        Hingga 5% di atas pasar tetap Laris. Layani langsung untuk bonus 10%.
      </p>
      <AgenPricing />
    </div>
  );
}

interface ChatMsg {
  from: "npc" | "me" | "sys";
  text: string;
}

/** Interactive 2-step branching debt-collection chat with selectable reply bubbles. */
export function DebtChat({
  debt,
  onBack,
  embedded = false,
}: {
  debt: WarungDebt;
  onBack: () => void;
  embedded?: boolean;
}) {
  const busy = useWarung((s) => s.busy);
  const spot = debtorSpot(debt.id);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [paid, setPaid] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState<ChatMsg[]>(() => [
    {
      from: "npc",
      text: `Eh halo bos warung! Maaf baru bales ya lagi repot banget nih… ada apa?`,
    },
  ]);

  useEffect(() => {
    if (embedded && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [embedded, messages]);

  const finishWithTone = async (
    myText: string,
    tone: "good" | "soft" | "harsh",
    npcFallback: string,
  ) => {
    setMessages((m) => [...m, { from: "me", text: myText }]);
    const res = await collectDebt(debt.id, "chat", tone);
    if (!res) {
      setMessages((m) => [
        ...m,
        {
          from: "sys",
          text: "Baru saja menagih lewat chat. Tunggu sebentar atau samperin di jalan.",
        },
      ]);
      setStep(3);
      return;
    }
    const news = res.news?.find((n) => n.npc === debt.npc);
    if (news?.kind === "debt_collected_chat") {
      setPaid(true);
      setMessages((m) => [
        ...m,
        {
          from: "npc",
          text: `Oke siap bos! Ini langsung aku transfer ke Kas Warung ya (${rupiah(news.amount)}). Makasih udah sabar!`,
        },
        { from: "sys", text: `Utang lunas +${rupiah(news.amount)} masuk Kas Warung.` },
      ]);
    } else if (news?.kind === "debt_extended_chat") {
      setMessages((m) => [
        ...m,
        { from: "npc", text: npcFallback },
        {
          from: "sys",
          text: `Salah pendekatan! ${debt.npc} mengulur waktu bayar +${news.extendMinutes ?? 15} menit.`,
        },
      ]);
    } else {
      setMessages((m) => [
        ...m,
        {
          from: "npc",
          text: `Aduh maaf banget bos, dompet ketinggalan di rumah… nanti agak sorean aku mampir ya`,
        },
        {
          from: "sys",
          text: `Belum dibayar sekarang. Kamu bisa samperin ${debt.npc} di ${spot.area}.`,
        },
      ]);
    }
    setStep(3);
  };

  const pickStep1 = (choice: "polite" | "joke" | "harsh") => {
    if (busy) return;
    if (choice === "harsh") {
      void finishWithTone(
        `Woi bayar utang ${rupiah(debt.amount)} dong! Jangan kabur terus!`,
        "harsh",
        `Ih kok ngegas gitu sih?! Lagi pusing malah dimarahin, tunggu aja kapan-kapan!`,
      );
      return;
    }
    if (choice === "polite") {
      setMessages((m) => [
        ...m,
        {
          from: "me",
          text: `Halo ${debt.npc}, mau ingetin bon ${rupiah(debt.amount)} kemarin ya. Hari ini bisa lunas?`,
        },
        {
          from: "npc",
          text: `Oh iya beneran inget kok! Tadi mau mampir ke warung tapi lagi di sekitar ${spot.area}…`,
        },
      ]);
    } else {
      setMessages((m) => [
        ...m,
        {
          from: "me",
          text: `Buku utang warung udah kangen sama nama ${debt.npc} nih yuk diberesin ${rupiah(debt.amount)}`,
        },
        {
          from: "npc",
          text: `Hahaha bisa aja nih bos! Iya deh, aku juga nggak enak kelamaan ngutang…`,
        },
      ]);
    }
    setStep(2);
  };

  return (
    <section className="warung-chat" aria-label={`Chat penagihan ${debt.npc}`}>
      {!embedded && (
        <header className="warung-chat-head">
          <button type="button" className="warung-reset-link" onClick={onBack}>
            Kembali
          </button>
          <div>
            <strong>{debt.npc}</strong>
            <small>
              Utang {rupiah(debt.amount)} · {spot.area}
            </small>
          </div>
        </header>
      )}

      <div ref={logRef} className="warung-chat-log" role="log" aria-label="Pesan penagihan">
        {messages.map((m, i) => (
          <div key={i} className="warung-chat-bubble" data-from={m.from}>
            {m.text}
          </div>
        ))}
      </div>

      {step === 1 && (
        <div className="warung-chat-options" role="group" aria-label="Pilih balasan chat">
          <small>Pilih gaya chat kamu:</small>
          <button type="button" disabled={busy} onClick={() => pickStep1("polite")}>
            {embedded
              ? "Tagih baik-baik"
              : `“Halo ${debt.npc}, ingetin bon ${rupiah(debt.amount)} ya. Hari ini bisa lunas?”`}
          </button>
          <button type="button" disabled={busy} onClick={() => pickStep1("joke")}>
            {embedded
              ? "Bercanda dulu"
              : `“Buku utang udah kangen nih, yuk diberesin ${rupiah(debt.amount)}!”`}
          </button>
          <button
            type="button"
            className="warung-chat-risky"
            disabled={busy}
            onClick={() => pickStep1("harsh")}
          >
            {embedded
              ? "Tagih dengan tegas"
              : `“Woi bayar utang ${rupiah(debt.amount)} dong! Jangan kabur!”`}
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="warung-chat-options" role="group" aria-label="Pilih jawaban lanjutan">
          <small>Pilih balasan lanjutan (hati-hati salah jawab):</small>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void finishWithTone(
                `Bisa kirim ke Kas Warung sekarang aja kok, biar nanti gampang kalau mau belanja lagi.`,
                "good",
                "",
              )
            }
          >
            {embedded
              ? "Minta bayar sekarang"
              : "“Kirim ke Kas Warung sekarang aja, biar nanti gampang kalau mau belanja lagi.”"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void finishWithTone(
                `Ya udah deh santai aja, bayarnya kapan-kapan sebisanya aja ya.`,
                "soft",
                `Wah makasih banget pengertiannya bos! Nanti agak sorean lagi ya aku bayarnya`,
              )
            }
          >
            {embedded
              ? "Boleh bayar nanti"
              : "“Ya udah santai aja, bayarnya kapan-kapan sebisanya aja.”"}
          </button>
          <button
            type="button"
            className="warung-chat-risky"
            disabled={busy}
            onClick={() =>
              void finishWithTone(
                `Banyak alasan! Kalau nggak bayar sekarang awas ya saya samperin!`,
                "harsh",
                `Dih galak amat! Yaudah tunggu aja kapan-kapan, males ah!`,
              )
            }
          >
            {embedded
              ? "Beri peringatan"
              : "“Banyak alasan! Kalau nggak bayar sekarang saya samperin!”"}
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="warung-actions">
          {!paid && (
            <button type="button" className="warung-cta" onClick={() => trackDebtor(debt)}>
              {embedded ? "Cari di peta" : "Cari & Samperin di Jalan"}
            </button>
          )}
          <button type="button" className="warung-secondary" onClick={onBack}>
            {embedded ? "Kembali ke daftar" : "Tutup Chat"}
          </button>
        </div>
      )}
    </section>
  );
}

/** Dedicated ledger tab: Buku Utang (with interactive Chat collect + GPS street tracking) & Catatan Pengeluaran/Kas. */
export function Catatan({ section = "all" }: { section?: "all" | "ledger" | "debts" }) {
  const staffData = useStaff((s) => s.data);
  const data = useWarung((s) => s.data);
  const busy = useWarung((s) => s.busy);
  const [filter, setFilter] = useState<JournalFilter>("all");
  const [chatDebt, setChatDebt] = useState<WarungDebt | null>(null);
  const w = data?.warung;
  const [highlight, setHighlight] = useState(() => useWarung.getState().ledgerHighlight);
  const ledgerRef = useRef<HTMLElement>(null);
  const ready = !!w && section !== "debts";
  useEffect(() => {
    if (!highlight || !ready) return;
    useWarung.setState({ ledgerHighlight: false });
    ledgerRef.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(() => setHighlight(false), 1800);
    return () => window.clearTimeout(timer);
  }, [highlight, ready]);
  if (!data || !w) return <OpenForm />;

  if (chatDebt) {
    return <DebtChat debt={chatDebt} onBack={() => setChatDebt(null)} />;
  }

  const totalOut = data.journal
    .filter((j) => isCashMovement(j) && j.amount < 0)
    .reduce((a, j) => a + Math.abs(j.amount), 0);
  const totalIn = data.journal
    .filter((j) => isCashMovement(j) && j.amount > 0)
    .reduce((a, j) => a + j.amount, 0);

  return (
    <div className="warung-list warung-ledger">
      {section !== "ledger" && (
        <>
          <section className="warung-journal" aria-label="Buku utang pelanggan">
            <div className="warung-scene warung-book">
              <img src="/assets/beginner-guide/warung-catatan.webp" alt="" />
              {data.debts.length === 0 ? (
                <strong>Tidak ada utang</strong>
              ) : (
                <div>
                  <KasMoneyIcon />
                  <span>Total utang</span>
                  <strong>{rupiah(data.debts.reduce((sum, d) => sum + d.amount, 0))}</strong>
                </div>
              )}
            </div>
            {data.debts.length > 0 && (
              <ul className="warung-debt-list">
                {data.debts.map((d) => {
                  const loan = d.kind === "pinjam_uang";
                  return (
                    <li key={d.id} className="warung-debt-item">
                      <span className="warung-chat-avatar" aria-hidden>
                        {d.npc
                          .trim()
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((name) => name[0])
                          .join("")}
                      </span>
                      <div className="warung-debt-info">
                        <strong>
                          {d.npc} <b>{rupiah(d.amount)}</b>
                        </strong>
                        <small>
                          <Clock3 size={14} aria-hidden /> Jatuh tempo {formatDue(d.dueAt)}
                        </small>
                        <small>
                          {loan ? (
                            <>
                              <NotebookPen size={14} aria-hidden /> Pinjaman via Chat
                            </>
                          ) : (
                            <>
                              <MapPin size={14} aria-hidden /> {debtorSpot(d.id).area}
                            </>
                          )}
                        </small>
                      </div>
                      <div className="warung-debt-actions">
                        <button
                          type="button"
                          className="warung-cta"
                          disabled={busy}
                          aria-label={`Tagih ${d.npc} lewat Chat`}
                          onClick={() =>
                            d.npcKey && loan ? openNpcContact(d.npcKey) : setChatDebt(d)
                          }
                        >
                          <PhoneAppArtwork kind="cungchat" />
                          Tagih
                        </button>
                        {!loan && (
                          <button
                            type="button"
                            className="warung-secondary"
                            aria-label={`Cari ${d.npc}`}
                            onClick={() => trackDebtor(d)}
                          >
                            <PhoneAppArtwork kind="map" />
                            Cari
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <WarungDebtHistory debts={data.debtHistory ?? []} />
        </>
      )}

      {section !== "debts" && (
        <section
          ref={ledgerRef}
          tabIndex={-1}
          className="warung-journal"
          data-notice-highlight={highlight || undefined}
          aria-label="Catatan pengeluaran dan kas"
        >
          <div className="warung-ledger-summary" role="group" aria-label="Filter transaksi">
            <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
              <KasMoneyIcon />
              Semua
            </button>
            <button type="button" aria-pressed={filter === "in"} onClick={() => setFilter("in")}>
              <ArrowDownLeft aria-hidden />
              <span>
                Masuk{" "}
                <b>
                  {totalIn > 0 && "+"}
                  {rupiah(totalIn)}
                </b>
              </span>
            </button>
            <button type="button" aria-pressed={filter === "out"} onClick={() => setFilter("out")}>
              <ArrowUpRight aria-hidden />
              <span>
                Keluar{" "}
                <b data-negative>
                  {totalOut > 0 && "−"}
                  {rupiah(totalOut)}
                </b>
              </span>
            </button>
          </div>
          {data.journal.length >= 30 && (
            <small>Jumlah dari {data.journal.length} transaksi terbaru</small>
          )}
          <JournalList filter={filter} withArt />
        </section>
      )}
    </div>
  );
}

/** Focused management workspace; the active task owns the right pane. */
export function WarungPanel() {
  const requestedTab = useWarung((s) => s.panelTab);
  const [destination, setTab] = useState<Destination>(() =>
    isDestination(requestedTab) ? requestedTab : "home",
  );
  const [ledgerSection, setLedgerSection] = useState<"ledger" | "debts">("ledger");
  const bodyRef = useRef<HTMLDivElement>(null);
  const data = useWarung((s) => s.data);
  const error = useWarung((s) => s.error);
  const busy = useWarung((s) => s.busy);
  const ownsWarung = !!data?.warung;
  const selectedTab =
    destination === "laporan" ? "operasional" : destination === "kurir" ? "antar" : destination;
  const tab = ownsWarung ? selectedTab : "home";
  const tabs = TABS.filter(({ id }) => ownsWarung || id === "home");
  const debtCount = data?.debts?.length ?? 0;
  const deliveryCount = (data?.delivery?.chats.length ?? 0) + (data?.delivery?.orders.length ?? 0);
  const errorNotice = error && (
    <p className="warung-error" role="alert">
      {error}
    </p>
  );
  useEffect(() => {
    if (isDestination(requestedTab)) {
      setTab(requestedTab);
      useWarung.setState({ panelTab: null });
    }
  }, [requestedTab]);
  useEffect(() => {
    void warungCommand("read");
  }, []);
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [tab, ledgerSection]);
  return (
    <div className="warung-panel warung-manager" data-warung-panel>
      <div className="warung-manager-layout">
        <nav className="warung-manager-nav" aria-label="Menu warung">
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? "page" : undefined}
                aria-controls="warung-management-content"
                onClick={() => {
                  if (!active) setTab(id);
                }}
              >
                <Icon size={19} aria-hidden />
                <span>{label}</span>
                {id === "catatan" && debtCount > 0 && (
                  <b aria-label={`${debtCount} utang`}>{debtCount}</b>
                )}
                {id === "antar" && deliveryCount > 0 && (
                  <b aria-label={`${deliveryCount} pesanan antar`}>{deliveryCount}</b>
                )}
                {active && <ChevronRight className="warung-nav-arrow" size={14} aria-hidden />}
              </button>
            );
          })}
          {tab === "kulakan" && (
            <button type="button" aria-current="page" onClick={() => setTab("kulakan")}>
              <Package size={19} aria-hidden />
              <span>Grosir</span>
            </button>
          )}
        </nav>
        <section
          className="warung-manager-content"
          id="warung-management-content"
          aria-label={TAB_TITLES[tab]}
        >
          {tab === "catatan" && (
            <div
              className="warung-manager-switch warung-manager-switch--operations"
              role="group"
              aria-label="Jenis catatan"
            >
              <button
                type="button"
                aria-pressed={ledgerSection === "ledger"}
                onClick={() => setLedgerSection("ledger")}
              >
                <PhoneAppArtwork kind="notes" />
                Transaksi
              </button>
              <button
                type="button"
                aria-pressed={ledgerSection === "debts"}
                onClick={() => setLedgerSection("debts")}
              >
                <PhoneAppArtwork kind="community" />
                Utang pelanggan{debtCount > 0 ? ` (${debtCount})` : ""}
              </button>
            </div>
          )}
          {tab === "operasional" && data?.warung ? (
            <WarungOperations key={destination} openReport={destination === "laporan"} />
          ) : tab === "home" && data?.warung ? (
            <>
              {errorNotice}
              <WarungHome
                snapshot={data}
                warung={data.warung}
                onStock={() => setTab("harga")}
                onOperations={() => setTab("operasional")}
              />
            </>
          ) : (
            <div ref={bodyRef} className="warung-manager-body" data-task={tab}>
              {errorNotice}
              {!data ? (
                error ? (
                  <button
                    type="button"
                    className="warung-secondary"
                    disabled={busy}
                    onClick={() => void warungCommand("read")}
                  >
                    Coba lagi
                  </button>
                ) : (
                  <p className="warung-hint" role="status">
                    Membuka warung…
                  </p>
                )
              ) : tab === "home" ? (
                <OpenForm />
              ) : tab === "kulakan" ? (
                <Kulakan />
              ) : tab === "harga" ? (
                <Harga />
              ) : tab === "antar" ? (
                <DeliveryPanel openCouriers={destination === "kurir"} />
              ) : (
                <Catatan key={ledgerSection} section={ledgerSection} />
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
