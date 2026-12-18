import { useLayoutEffect, useState } from "react";
import {
  Armchair,
  Box,
  Check,
  Grid2X2,
  PaintRoller,
  ShoppingBag,
  Sprout,
  Tv,
  X,
} from "lucide-react";
import { HOME_ITEMS, inStorage, type HomeItem } from "@/game/home/design";
import {
  applyHomeItem,
  buyHomeItem,
  openCatalog,
  previewItem,
  selectPlacement,
  useHomeDesign,
} from "@/game/home/design-store";
import { createId } from "@/lib/id";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { PointCoinIcon } from "@/ui/game-ui/PointCoinIcon";
import { DecorPreview } from "./DecorPreview";
import "@/ui/profile/appearance-studio.css";

const categories = [
  ["furniture", "Perabot", Armchair],
  ["decor", "Dekorasi", Sprout],
  ["electronics", "Elektronik", Tv],
  ["wall", "Dinding", PaintRoller],
  ["floor", "Lantai", Grid2X2],
] as const;

function Price({ amount }: { amount: number }) {
  return (
    <span className="appearance-point-price" aria-label={amount + " Point"}>
      <PointCoinIcon />
      <span>{amount.toLocaleString("id-ID")}</span>
    </span>
  );
}

function Product({ item }: { item: HomeItem }) {
  return item.size ? (
    <DecorPreview itemId={item.id} />
  ) : (
    <span className="house-swatch" data-finish={item.id} style={{ backgroundColor: item.color }} />
  );
}

type Order = { item: HomeItem; price: number; requestId: string };

function ConfirmOrder({ order, close }: { order: Order; close: () => void }) {
  const { busy, error, balance, conflict } = useHomeDesign();
  const { item, requestId, price } = order;
  return (
    <GameModal
      title="Beli perabot?"
      className="game-light house-dialog"
      onClose={() => !busy && close()}
      footer={
        <>
          <GameButton disabled={busy} onClick={close}>
            Batal
          </GameButton>
          <GameButton
            className="house-primary"
            disabled={busy || conflict || balance < price}
            onClick={async () => {
              if (await buyHomeItem(item, requestId, price)) {
                close();
                if (!item.size || useHomeDesign.getState().moving) applyHomeItem(item);
                else openCatalog("inventory");
              }
            }}
          >
            <PointCoinIcon />
            {busy ? "Membeli…" : "Konfirmasi beli"}
          </GameButton>
        </>
      }
    >
      <div className="house-order">
        <div className="house-sample">
          <Product item={item} />
        </div>
        <div>
          <strong>{item.label}</strong>
          {item.size && (
            <p>{item.mount === "wall" ? "Dipasang di dinding" : "Diletakkan di lantai"}</p>
          )}
          <p>
            Harga <Price amount={price} />
          </p>
          <p>
            Sisa saldo <Price amount={Math.max(0, balance - price)} />
          </p>
        </div>
      </div>
      <p>Barang langsung masuk ke inventori. Membatalkan tata letak tidak membatalkan pembelian.</p>
      {error && <p role="alert">{error}</p>}
    </GameModal>
  );
}

export function HomeCatalog() {
  const s = useHomeDesign();
  const shop = s.panel === "shop";
  const [category, setCategory] = useState<string>("furniture");
  const [selected, setSelected] = useState<string>("");
  const [order, setOrder] = useState<Order | null>(null);
  const items = HOME_ITEMS.filter(
    (i) => i.category === category && (shop ? !i.builtin : s.owned[i.id]),
  );
  const item = items.find((i) => i.id === selected) ?? items[0];
  const available = item && !item.builtin && inStorage(s, item.id);
  const installed = item && s.placements.filter((p) => p.itemId === item.id);
  const active = !!item && (item.id === s.wall || item.id === s.flooring);
  const price = item && s.prices[item.id];
  const forSale = item && shop && (item.size || !available) && price != null && price > 0;
  const noSpace = item?.size && !s.moving;
  const showPlaced = !shop && installed && installed.length > 0;
  useLayoutEffect(() => {
    previewItem(
      item && !item.builtin && (shop || inStorage(useHomeDesign.getState(), item.id)) ? item : null,
    );
  }, [item, shop, s.floor]);

  return (
    <section
      className="appearance-catalog house-catalog"
      aria-label={shop ? "Toko Perabot" : "Inventori"}
    >
      <header className="appearance-catalog-header">
        <nav className="appearance-tabs" aria-label="Perabot rumah">
          <button
            aria-pressed={!shop}
            onClick={() => {
              if (shop) openCatalog("inventory");
            }}
          >
            <Box aria-hidden />
            <span>Inventori</span>
          </button>
          <button
            aria-pressed={shop}
            onClick={() => {
              if (!shop) openCatalog("shop");
            }}
          >
            <ShoppingBag aria-hidden />
            <span>Toko Perabot</span>
          </button>
        </nav>
        <div className="appearance-point-balance" title={s.balance + " Point"}>
          <PointCoinIcon className="appearance-point-coin" />
          <span>{s.balance.toLocaleString("id-ID")}</span>
        </div>
        <button
          className="appearance-back"
          aria-label="Tutup katalog"
          onClick={() => openCatalog(null)}
        >
          <X />
        </button>
      </header>
      <nav className="appearance-categories" aria-label="Kategori">
        {categories.map(([id, name, Icon]) => (
          <button
            key={id}
            aria-pressed={category === id}
            onClick={() => {
              setCategory(id);
              setSelected("");
            }}
          >
            <Icon aria-hidden />
            {name}
          </button>
        ))}
      </nav>
      <div className="appearance-options" key={category + s.panel}>
        <div className="appearance-wardrobe-options">
          <div className="house-items">
            {items.map((i) => {
              const owned = s.owned[i.id] ?? 0;
              const stock = inStorage(s, i.id);
              const cost = s.prices[i.id];
              return (
                <button
                  key={i.id}
                  className="appearance-item"
                  aria-pressed={i.id === item?.id}
                  aria-label={i.label}
                  onClick={() => setSelected(i.id)}
                >
                  <span className="appearance-item-art">
                    <Product item={i} />
                    {i.id === item?.id && (
                      <Check className="house-checked" strokeWidth={4} aria-hidden />
                    )}
                    {shop && owned > 0 && (
                      <span className="appearance-owned-ribbon">
                        Dimiliki{i.size ? " ×" + owned : ""}
                      </span>
                    )}
                  </span>
                  <strong>{i.label}</strong>
                  {i.mount === "wall" && <span className="house-wall-label">Dinding</span>}
                  {shop && cost != null && (i.size || !owned) ? (
                    <Price amount={cost} />
                  ) : (
                    <span className="appearance-item-status">
                      {i.builtin
                        ? "Bawaan"
                        : i.size
                          ? stock
                            ? stock + " tersedia"
                            : "Terpasang"
                          : s.wall === i.id || s.flooring === i.id
                            ? "Dipakai"
                            : "Tersedia"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {!item && (
            <div className="house-empty">
              <Box size={38} aria-hidden />
              <strong>Belum ada barang di sini</strong>
              <GameButton className="house-primary" onClick={() => openCatalog("shop")}>
                Lihat Toko Perabot
              </GameButton>
            </div>
          )}
        </div>
      </div>
      {item && (
        <footer className="appearance-footer">
          {showPlaced && (
            <div className="house-installed" aria-label="Barang di rumah">
              {installed.map((p, i) => (
                <button key={p.id} onClick={() => selectPlacement(p)}>
                  Atur {installed.length > 1 && "#" + (i + 1)} · Lt. {p.floor + 1}
                </button>
              ))}
            </div>
          )}
          <div className="appearance-footer-item">
            <strong>{item.label}</strong>
            <small aria-live="polite">
              {item.size && (
                <b className="house-surface-name">
                  {item.mount === "wall" ? "Dinding" : "Lantai"} ·{" "}
                </b>
              )}
              {s.error ||
                (item.builtin
                  ? "Bawaan rumah"
                  : forSale && s.balance < price
                    ? "Poin tidak cukup"
                    : noSpace && (available || shop)
                      ? "Tidak ada ruang di lantai ini"
                      : item.size
                        ? available + " di inventori"
                        : active
                          ? "Sedang dipakai"
                          : "Seluruh rumah")}
            </small>
          </div>
          <div className="appearance-footer-actions">
            {!!available && !active && (
              <button disabled={s.busy || !!noSpace} onClick={() => applyHomeItem(item)}>
                {item.size ? "Taruh" : "Pakai"}
              </button>
            )}
            {forSale && (
              <button
                className="appearance-buy-button"
                disabled={s.busy || s.balance < price || s.conflict}
                onClick={() => setOrder({ item, price, requestId: createId() })}
              >
                <PointCoinIcon />
                Beli
              </button>
            )}
          </div>
        </footer>
      )}
      {order && <ConfirmOrder order={order} close={() => setOrder(null)} />}
    </section>
  );
}
