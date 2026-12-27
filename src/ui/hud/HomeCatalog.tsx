import { areas, roomLabels, inUse } from "@/game/home/finishes";
import { wallCanvas } from "@/game/home/wall-patterns";
import { floorCanvas } from "@/game/home/floor-patterns";
import { useLayoutEffect, useState, useMemo } from "react";
import {
  House,
  Layers,
  BedSingle,
  PawPrint,
  Fence,
  Bubbles,
  Armchair,
  GalleryHorizontal,
  CarFront,
  Fish,
  Bath,
  BedDouble,
  Box,
  Check,
  ChevronDown,
  CookingPot,
  Microwave,
  Grid2X2,
  LayoutGrid,
  LampDesk,
  PaintRoller,
  ShoppingBag,
  Sofa,
  Sparkles,
  DoorOpen,
  PanelsLeftRight,
  Flower2,
  Hammer,
  Tv,
  X,
} from "lucide-react";
import {
  HOME_ITEMS,
  tableFitsItem,
  isKitchenItem,
  inStorage,
  type HomeItem,
} from "@/game/home/design";
import {
  applyHomeItem,
  selectFinishRoom,
  targetCurrentRoom,
  openCatalog,
  previewItem,
  selectPlacement,
  useHomeDesign,
  useHomeFunds,
} from "@/game/home/design-store";
import { focusItem } from "@/game/home/edit-view";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { DecorPreview } from "./DecorPreview";
import "./home-catalog.css";

function TableIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M2 10 5 5h14l3 5v2H2zM5 12l-1 8m15-8 1 8M8 12v4m8-4v4" />
    </svg>
  );
}
function DrawersIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <rect x="3" y="3" width="18" height="16" rx="2" />
      <path d="M3 11h18M10 7h4m-4 8h4M6 19v2m12-2v2" />
    </svg>
  );
}
function RugIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 5h16v14H4zM8 12l4-4 4 4-4 4zM1.5 7H4m-2.5 5H4m-2.5 5H4M20 7h2.5M20 12h2.5M20 17h2.5" />
    </svg>
  );
}

const surfaceNames: Record<string, string> = { floor: "Lantai", wall: "Dinding", table: "Meja" };
const categories = [
  ["furniture", "Perabot", Armchair],
  ["decor", "Dekorasi", Sparkles],
  ["electronics", "Elektronik", Tv],
  ["diy", "DIY", Hammer],
  ["showcase", "Etalase", GalleryHorizontal],
  ["pet", "Perabot Pet", PawPrint],
  ["wall", "Dinding", PaintRoller],
  ["floor", "Lantai", Grid2X2],
] as const;
const sections = [
  ["all", "Semua", LayoutGrid],
  ["bedroom", "Ranjang", BedDouble],
  ["seating", "Kursi & Sofa", Sofa],
  ["tables", "Meja", TableIcon],
  ["storage", "Laci & Rak", DrawersIcon],
  ["kitchen", "Dapur", CookingPot],
  ["appliances", "Alat Dapur", Microwave],
  ["bathroom", "Kamar Mandi", Bath],
  ["lighting", "Lampu", LampDesk],
  ["rugs", "Karpet", RugIcon],
  ["plants", "Tanaman", Flower2],
  ["openings", "Pintu/Jendela", DoorOpen],
  ["partitions", "Partisi", PanelsLeftRight],
] as const;
const showcaseSections = [
  ["vehicles", "Kendaraan", CarFront],
  ["aquariums", "Akuarium", Fish],
] as const;
const petSections = [
  ["petBeds", "Ranjang Pet", BedSingle],
  ["petTubs", "Bak Mandi Pet", Bubbles],
  ["petPens", "Pagar Kandang Pet", Fence],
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
const roomIcons = { main: House, loft: Layers, west: BedSingle, east: BedDouble };
function FinishSample({ item }: { item: HomeItem }) {
  const id = item.id,
    draw = item.wallPattern ? wallCanvas : floorCanvas;
  const image = useMemo(() => draw(id, 128).toDataURL(), [id, draw]);
  return (
    <span
      className="house-swatch"
      data-finish={id}
      style={{ backgroundImage: "url(" + image + ")", backgroundSize: "cover" }}
    />
  );
}
export function Product({ item }: { item: HomeItem }) {
  if (item.mount === "flooring" || item.wallPattern) return <FinishSample item={item} />;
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
  const active = inUse(s, item.id);
  const noSpace = item.size && !s.moving;
  return (
    <footer className="house-inventory-footer">
      {installed.length > 0 && (
        <div className="house-installed" aria-label="Barang di rumah">
          {installed.map((p, i) => (
            <button
              key={p.id}
              onClick={() => {
                selectPlacement(p);
                focusItem(p);
              }}
            >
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
                    : roomLabels[s.finishRoom])}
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
            (i.device === "lamp" &&
              !i.stand &&
              i.section !== "lighting" &&
              i.section !== "plants")))) &&
      (shop ? !i.builtin : s.owned[i.id]),
  );
  const choices =
    category === "showcase"
      ? showcaseSections
      : category === "pet"
        ? petSections
        : sections.filter(
            ([id]) =>
              id === "all" || group.some((i) => i.category === category && i.section === id),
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

  function chooseGroup(
    id: string,
    sub = id === "diy" ? "openings" : id === "pet" ? "petBeds" : "all",
  ) {
    if ((id === "floor" || id === "wall") && category !== "floor" && category !== "wall")
      targetCurrentRoom();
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
          {item.mount === "table" ? (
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
                  {i.stand && (
                    <span className="house-mount-tag">{i.stand === "car" ? "Mobil" : "Motor"}</span>
                  )}
                  {i.aquarium && <span className="house-mount-tag">{i.aquarium} ikan</span>}
                  {i.penSize && <span className="house-mount-tag">{i.penSize}</span>}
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
                        : inUse(s, i.id)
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
      {(category === "wall" || category === "floor") && areas(s.level).length > 1 && (
        <nav className="house-groups house-finish-rooms" aria-label="Pilih ruangan">
          {areas(s.level).map(({ id }) => {
            const Icon = roomIcons[id];
            return (
              <button
                type="button"
                key={id}
                aria-pressed={id === s.finishRoom}
                disabled={s.busy}
                onClick={() => selectFinishRoom(id)}
              >
                <Icon aria-hidden />
                {roomLabels[id]}
              </button>
            );
          })}
        </nav>
      )}
      {(choices.length > 1 || category === "showcase") && (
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
            aria-label={id === "pet" ? name : undefined}
            onClick={() => chooseGroup(id, id === "furniture" && shop ? "seating" : undefined)}
          >
            <Icon aria-hidden />
            {id === "pet" ? "Pet" : name}
          </button>
        ))}
      </nav>
      {!shop && item && <InventoryActions item={item} />}
    </section>
  );
}
