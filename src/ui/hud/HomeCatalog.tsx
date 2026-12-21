import { useLayoutEffect, useState } from "react";
import {
  Armchair,
  BedDouble,
  Box,
  Check,
  ChevronDown,
  CookingPot,
  Grid2X2,
  LayoutGrid,
  PaintRoller,
  ShoppingBag,
  Sofa,
  Sprout,
  Table2,
  Tv,
  X,
  Archive,
} from "lucide-react";
import { HOME_ITEMS, inStorage, type HomeItem } from "@/game/home/design";
import {
  applyHomeItem,
  openCatalog,
  previewItem,
  selectPlacement,
  useHomeDesign,
  useHomeFunds,
} from "@/game/home/design-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { DecorPreview } from "./DecorPreview";
import "./home-catalog.css";

const categories = [
  ["furniture", "Perabot", Armchair],
  ["decor", "Dekorasi", Sprout],
  ["electronics", "Elektronik", Tv],
  ["wall", "Dinding", PaintRoller],
  ["floor", "Lantai", Grid2X2],
] as const;
const sections = [
  ["all", "Semua", LayoutGrid],
  ["seating", "Kursi & Sofa", Sofa],
  ["tables", "Meja", Table2],
  ["kitchen", "Dapur", CookingPot],
  ["storage", "Penyimpanan", Archive],
  ["bedroom", "Kamar", BedDouble],
] as const;
const tiers: Record<string, string> = {
  common: "Biasa",
  uncommon: "Unik",
  rare: "Langka",
  epic: "Epik",
};

export function Price({ amount }: { amount: number }) {
  return (
    <span className="house-price">
      <KasMoneyIcon />
      {amount.toLocaleString("id-ID")}
    </span>
  );
}
export function Product({ item }: { item: HomeItem }) {
  return item.size ? (
    <DecorPreview itemId={item.id} />
  ) : (
    <span className="house-swatch" data-finish={item.id} style={{ backgroundColor: item.color }} />
  );
}
export function Tier({ item }: { item: HomeItem }) {
  return (
    <span className="house-tier" data-tier={item.tier}>
      {tiers[item.tier]}
    </span>
  );
}
function InventoryActions({ item }: { item: HomeItem }) {
  const s = useHomeDesign();
  const available = !item.builtin && inStorage(s, item.id);
  const installed = s.placements.filter((p) => !p.pending && p.itemId === item.id);
  const active = item.id === s.wall || item.id === s.flooring;
  const noSpace = item.size && !s.moving;
  return (
    <footer className="house-inventory-footer">
      {installed.length > 0 && (
        <div className="house-installed" aria-label="Barang di rumah">
          {installed.map((p, i) => (
            <button key={p.id} onClick={() => selectPlacement(p)}>
              Atur {installed.length > 1 && "#" + (i + 1)} · Lt. {p.floor + 1}
            </button>
          ))}
        </div>
      )}
      <div>
        <strong>{item.label}</strong> <Tier item={item} />
        <small aria-live="polite">
          {item.size && (item.mount === "wall" ? "Dinding · " : "Lantai · ")}
          {s.error ||
            (item.builtin
              ? "Bawaan rumah"
              : noSpace && available
                ? "Lantai penuh"
                : item.size
                  ? available + " di inventori"
                  : active
                    ? "Sedang dipakai"
                    : "Seluruh rumah")}
        </small>
      </div>
      {!!available && !active && (
        <GameButton
          className="house-primary"
          disabled={s.busy || !!noSpace}
          onClick={() => applyHomeItem(item)}
        >
          {item.size ? "Taruh" : "Pakai"}
        </GameButton>
      )}
    </footer>
  );
}

export function HomeCatalog() {
  const s = useHomeDesign();
  const { balance, wallet } = useHomeFunds();
  const shop = s.panel === "shop";
  const [category, setCategory] = useState("furniture");
  const [section, setSection] = useState(shop ? "seating" : "all");
  const [tier, setTier] = useState("");
  const [selected, setSelected] = useState("");
  const group = HOME_ITEMS.filter(
    (i) => i.category === category && (shop ? !i.builtin : s.owned[i.id]),
  );
  const choices = sections.filter(([id]) => id === "all" || group.some((i) => i.section === id));
  const subgroup = choices.find(([id]) => id === section) ?? choices[0]!;
  const heading =
    subgroup[0] === "all" ? categories.find(([id]) => id === category)![1] : subgroup[1];
  const items = group.filter(
    (i) => (subgroup[0] === "all" || i.section === subgroup[0]) && (!tier || i.tier === tier),
  );
  const item = items.find((i) => i.id === selected) ?? (shop ? undefined : items[0]);

  function chooseGroup(id: string, sub = "all") {
    setCategory(id);
    setSection(sub);
    setTier("");
    setSelected("");
  }
  function switchPanel(next: "shop" | "inventory") {
    if (next === s.panel) return;
    openCatalog(next);
    chooseGroup(category, category === "furniture" && next === "shop" ? "seating" : "all");
  }
  useLayoutEffect(() => {
    previewItem(
      item && !item.builtin && (shop || inStorage(useHomeDesign.getState(), item.id)) ? item : null,
    );
  }, [item, shop, s.floor]);

  return (
    <section
      className="house-catalog"
      data-inventory={!shop}
      aria-label={shop ? "Toko Perabot" : "Inventori"}
    >
      <header className="house-catalog-head">
        <nav aria-label="Perabot rumah">
          <button aria-pressed={!shop} onClick={() => switchPanel("inventory")}>
            <Box />
            Inventori
          </button>
          <button aria-pressed={shop} onClick={() => switchPanel("shop")}>
            <ShoppingBag />
            Toko Perabot
          </button>
        </nav>
        <div className="house-balance" title={wallet}>
          <small>{wallet}</small>
          <Price amount={balance} />
        </div>
        <button
          className="appearance-back"
          aria-label="Tutup katalog"
          onClick={() => (shop && s.moving ? selectPlacement(s.moving) : openCatalog(null))}
        >
          <X />
        </button>
      </header>
      <div className="house-group-title">
        <strong>{heading}</strong>
        <label>
          <span>{tiers[tier] ?? "Semua tier"}</span>
          <ChevronDown />
          <select
            aria-label="Filter tier"
            value={tier}
            onChange={(e) => {
              setTier(e.target.value);
              setSelected("");
            }}
          >
            <option value="">Semua tier</option>
            {Object.entries(tiers).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {shop && item?.size && !s.moving && (
        <small className="house-no-space" role="status">
          Pasang {item.label} di lantai lain atau kosongkan ruang dulu.
        </small>
      )}
      <div className="house-results" key={[category, section, tier, s.panel].join("-")}>
        <div className="house-items">
          {items.map((i) => {
            const owned = s.owned[i.id] ?? 0,
              stock = inStorage(s, i.id),
              cost = s.prices[i.id];
            return (
              <button
                key={i.id}
                aria-pressed={i.id === item?.id}
                aria-label={i.label}
                title={i.label + " · " + tiers[i.tier]}
                data-tier={i.tier}
                onClick={() => setSelected(i.id)}
              >
                <span className="house-sample">
                  <Product item={i} />
                  {i.id === item?.id && (
                    <Check className="house-checked" strokeWidth={4} aria-hidden />
                  )}
                  {!!i.size && (shop ? owned : stock) > 0 && !i.builtin && (
                    <small>×{shop ? owned : stock}</small>
                  )}
                </span>
                {shop && cost != null && (i.size || !owned) ? (
                  <Price amount={cost} />
                ) : (
                  <span>
                    {i.builtin
                      ? "Bawaan"
                      : i.size
                        ? stock
                          ? "Tersedia"
                          : "Terpasang"
                        : s.wall === i.id || s.flooring === i.id
                          ? "Dipakai"
                          : "Dimiliki"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {!items.length && (
          <div className="house-empty">
            <Box aria-hidden />
            <strong>{tier ? "Tidak ada barang di tier ini" : "Belum ada barang di sini"}</strong>
            {tier ? (
              <GameButton onClick={() => setTier("")}>Semua tier</GameButton>
            ) : (
              !shop && (
                <GameButton className="house-primary" onClick={() => switchPanel("shop")}>
                  Lihat Toko Perabot
                </GameButton>
              )
            )}
          </div>
        )}
      </div>
      {choices.length > 1 && (
        <nav className="house-groups" aria-label="Jenis perabot">
          {choices.map(([id, name, Icon]) => (
            <button
              key={id}
              aria-pressed={subgroup[0] === id}
              onClick={() => chooseGroup(category, id)}
            >
              <Icon aria-hidden />
              {name}
            </button>
          ))}
        </nav>
      )}
      <nav className="house-groups house-categories" aria-label="Kategori">
        {categories.map(([id, name, Icon]) => (
          <button
            key={id}
            aria-pressed={category === id}
            onClick={() => chooseGroup(id, id === "furniture" && shop ? "seating" : "all")}
          >
            <Icon aria-hidden />
            {name}
          </button>
        ))}
      </nav>
      {!shop && item && <InventoryActions item={item} />}
    </section>
  );
}
