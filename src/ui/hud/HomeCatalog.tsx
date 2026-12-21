import { useLayoutEffect, useState } from "react";
import {
  Armchair,
  Bath,
  BedDouble,
  Box,
  Check,
  ChevronDown,
  CookingPot,
  Microwave,
  Grid2X2,
  RectangleHorizontal,
  LayoutGrid,
  LampDesk,
  PaintRoller,
  ShoppingBag,
  Sofa,
  Sprout,
  DoorOpen,
  PanelsLeftRight,
  Flower2,
  Hammer,
  Table2,
  Tv,
  X,
  PanelsTopLeft,
} from "lucide-react";
import {
  HOME_ITEMS,
  MAX_PLACEMENTS,
  tableFitsItem,
  isKitchenItem,
  inStorage,
  type HomeItem,
} from "@/game/home/design";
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

const surfaceNames: Record<string, string> = { floor: "Lantai", wall: "Dinding", table: "Meja" };
const categories = [
  ["furniture", "Perabot", Armchair],
  ["decor", "Dekorasi", Sprout],
  ["electronics", "Elektronik", Tv],
  ["diy", "DIY", Hammer],
  ["wall", "Dinding", PaintRoller],
  ["floor", "Lantai", Grid2X2],
] as const;
const sections = [
  ["all", "Semua", LayoutGrid],
  ["seating", "Kursi & Sofa", Sofa],
  ["tables", "Meja", Table2],
  ["storage", "Laci, Rak & Lemari", PanelsTopLeft],
  ["kitchen", "Dapur", CookingPot],
  ["appliances", "Alat Dapur", Microwave],
  ["bathroom", "Kamar Mandi", Bath],
  ["bedroom", "Kamar", BedDouble],
  ["lighting", "Lampu", LampDesk],
  ["rugs", "Karpet", RectangleHorizontal],
  ["plants", "Tanaman", Flower2],
  ["openings", "Pintu/Jendela", DoorOpen],
  ["partitions", "Partisi", PanelsLeftRight],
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
          {item.size && surfaceNames[item.mount] + " · "}
          {s.error ||
            (item.builtin
              ? "Bawaan rumah"
              : noSpace && available
                ? item.mount === "table"
                  ? "Siapkan meja yang cukup luas"
                  : "Ruang tidak cukup"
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
  const [mount, setMount] = useState("");
  const [tier, setTier] = useState("");
  const [forItem, setForItem] = useState<HomeItem | null>(null);
  const [inventoryId, setInventoryId] = useState("");
  const selected = shop ? s.shopSelection : inventoryId;
  const group = HOME_ITEMS.filter(
    (i) =>
      (i.category === category ||
        (category === "electronics" &&
          (i.id === "lamp" ||
            i.device === "stereo" ||
            (i.device === "lamp" && i.section !== "lighting" && i.section !== "plants")))) &&
      (shop ? !i.builtin : s.owned[i.id]),
  );
  const choices = sections.filter(
    ([id]) => id === "all" || group.some((i) => i.category === category && i.section === id),
  );
  const subgroup = choices.find(([id]) => id === section) ?? choices[0]!;
  const heading =
    subgroup[0] === "all" ? categories.find(([id]) => id === category)![1] : subgroup[1];
  const electronics = category === "electronics";
  const decorative = subgroup[0] === "lighting" || subgroup[0] === "plants";
  const appliances = subgroup[0] === "appliances";
  const kitchen = subgroup[0] === "kitchen" || appliances;
  const filterSurface =
    !forItem &&
    (subgroup[0] === "storage" ||
      subgroup[0] === "bathroom" ||
      kitchen ||
      electronics ||
      (category === "diy" && subgroup[0] !== "partitions") ||
      decorative);
  const items = group.filter(
    (i) =>
      (subgroup[0] === "all" ||
        i.section === subgroup[0] ||
        (forItem && isKitchenItem(forItem) && isKitchenItem(i))) &&
      (!tier || i.tier === tier) &&
      (!forItem || tableFitsItem(i, forItem)) &&
      (!filterSurface || !mount || i.mount === mount),
  );
  const item = items.find((i) => i.id === selected) ?? (shop ? undefined : items[0]);

  function chooseGroup(id: string, sub = id === "diy" ? "openings" : "all") {
    setCategory(id);
    setSection(sub);
    setForItem(null);
    setMount("");
    setTier("");
    setInventoryId("");
    if (shop) previewItem(null);
  }
  function switchPanel(next: "shop" | "inventory") {
    if (next === s.panel) return;
    openCatalog(next);
    chooseGroup(category, category === "furniture" && next === "shop" ? "seating" : undefined);
  }
  useLayoutEffect(() => {
    if (shop) return;
    previewItem(
      item && !item.builtin && inStorage(useHomeDesign.getState(), item.id) ? item : null,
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
      <div className="house-group-title" data-surface={filterSurface}>
        <strong>{forItem ? "Meja yang muat" : heading}</strong>
        {filterSurface && (
          <label>
            <span>{surfaceNames[mount] ?? "Letak"}</span>
            <ChevronDown />
            <select
              aria-label="Filter letak"
              value={mount}
              onChange={(e) => {
                setMount(e.target.value);
                setInventoryId("");
                if (shop) previewItem(null);
              }}
            >
              <option value="">Semua letak</option>
              <option value="floor">Lantai</option>
              {!appliances && <option value="wall">Dinding</option>}
              {(kitchen || electronics || decorative) && <option value="table">Meja</option>}
            </select>
          </label>
        )}
        <label>
          <span>{tiers[tier] ?? "Semua tier"}</span>
          <ChevronDown />
          <select
            aria-label="Filter tier"
            value={tier}
            onChange={(e) => {
              setTier(e.target.value);
              setInventoryId("");
              if (shop) previewItem(null);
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
          {s.placements.length >= MAX_PLACEMENTS ? (
            "Kapasitas rumah penuh. Simpan barang ke inventori dulu."
          ) : item.mount === "table" ? (
            <>
              <span>{item.label} perlu meja yang cukup luas.</span>
              <button
                type="button"
                onClick={() => {
                  chooseGroup("furniture", isKitchenItem(item) ? "kitchen" : "tables");
                  setForItem(item);
                }}
              >
                Cari meja
              </button>
            </>
          ) : (
            <>
              Kosongkan ruang di {item.mount === "wall" ? "dinding" : "lantai"} untuk {item.label}.
            </>
          )}
        </small>
      )}
      <div className="house-results" key={[category, section, mount, tier, s.panel].join("-")}>
        <div className="house-items">
          {items.map((i) => {
            const owned = s.owned[i.id] ?? 0,
              stock = inStorage(s, i.id),
              cost = s.prices[i.id],
              surface = surfaceNames[i.mount];
            return (
              <button
                key={i.id}
                aria-pressed={i.id === item?.id}
                aria-label={i.label}
                title={[i.label, tiers[i.tier], surface].filter(Boolean).join(" · ")}
                aria-description={surface || undefined}
                data-tier={i.tier}
                onClick={() => (shop ? previewItem(i) : setInventoryId(i.id))}
              >
                <span className="house-sample">
                  <Product item={i} />
                  {(electronics ||
                    i.category === "diy" ||
                    i.section === "lighting" ||
                    i.section === "plants" ||
                    i.section === "bathroom" ||
                    isKitchenItem(i) ||
                    i.mount === "wall") &&
                    !mount &&
                    !forItem && (
                      <span className="house-mount-tag" data-mount={i.mount}>
                        {surface}
                      </span>
                    )}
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
            <strong>
              {tier || mount ? "Tidak ada barang yang cocok" : "Belum ada barang di sini"}
            </strong>
            {tier || mount ? (
              <GameButton onClick={() => chooseGroup(category, section)}>Hapus filter</GameButton>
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
            onClick={() => chooseGroup(id, id === "furniture" && shop ? "seating" : undefined)}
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
