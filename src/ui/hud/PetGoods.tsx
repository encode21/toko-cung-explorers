import { useEffect, useState } from "react";
import { BedSingle, Bubbles, Check, Fence, Minus, PawPrint, Plus, Utensils } from "lucide-react";
import { HOME_ITEMS, type HomeItem } from "@/game/home/design";
import { loadHomeDesign, useHomeDesign } from "@/game/home/design-store";
import type { PetData } from "@/game/pets/model";
import { buyPetFood, buyPetFurniture, closePet, openPet, usePets } from "@/game/pets/store";
import { rupiah } from "@/game/warung/model";
import { createId } from "@/lib/id";
import { GameButton, GameIconButton, GameModal } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { Price, Product, Tier } from "./HomeCatalog";
import { PetFoodArt } from "./PetFoodArt";
import { PurchaseConfirmation } from "./PurchaseConfirmation";
import "./pet-goods.css";

const tabs = [
  ["shop", "Pet", PawPrint],
  ["food", "Makanan", Utensils],
  ["furniture", "Perabot", BedSingle],
] as const;

export function PetShopHeader({
  kas,
  view,
}: {
  kas: PetData["kas"];
  view: (typeof tabs)[number][0];
}) {
  const busy = usePets((s) => s.busy);
  const balance = rupiah(kas.cash ?? kas.savings);
  return (
    <>
      <nav className="pet-shop-tabs" aria-label="Cung Pet House">
        {tabs.map(([id, name, Icon]) => (
          <button
            key={id}
            type="button"
            aria-label={name}
            aria-pressed={view === id}
            disabled={busy}
            onClick={() => {
              if (view !== id) openPet(id);
            }}
          >
            <Icon aria-hidden size={18} />
            <span>{name}</span>
          </button>
        ))}
      </nav>
      <div
        className="warung-kas-balance"
        aria-label={(kas.cash == null ? "Tabungan " : "Kas usaha ") + balance}
      >
        <KasMoneyIcon className="warung-kas-icon" />
        <span>{balance}</span>
      </div>
    </>
  );
}

const sections = [
  ["petBeds", "Ranjang", BedSingle],
  ["petTubs", "Bak mandi", Bubbles],
  ["petPens", "Pagar", Fence],
] as const;
const furniture = HOME_ITEMS.filter((item) => item.category === "pet");
type Quote = { id: string; amount: number; price: number; item: HomeItem | undefined };

function Sample({ item }: { item: HomeItem | undefined }) {
  return item ? (
    <span className="house-sample" data-tier={item.tier}>
      <Product item={item} />
    </span>
  ) : (
    <PetFoodArt />
  );
}

export function PetGoods({ pet, view }: { pet: PetData; view: "food" | "furniture" }) {
  const food = view === "food";
  const buying = usePets((s) => s.busy);
  const petError = usePets((s) => s.error);
  const {
    ready,
    busy: loading,
    prices,
    owned,
    error: homeError,
    conflict,
    kas: homeKas,
  } = useHomeDesign();
  useEffect(() => {
    if (!food) void loadHomeDesign();
  }, [food]);
  const [section, changeSection] = useState<(typeof sections)[number][0]>("petBeds");
  const [selection, select] = useState<HomeItem>();
  const [amount, setAmount] = useState(1);
  const [quote, confirm] = useState<Quote | null>(null);
  const [receipt, setReceipt] = useState("");
  const items = furniture.filter((item) => item.section === section);
  const item = food ? undefined : (selection ?? items[0]);
  const price = food ? pet.foodPrice : item && prices[item.id];
  const name = item?.label ?? "Makanan Pet";
  const total = (price ?? 0) * amount;
  const kas = !food && ready ? homeKas : pet.kas;
  const balance = kas.cash ?? kas.savings;
  const stock = item ? (owned[item.id] ?? 0) : pet.foodStock;
  const busy = buying || (!food && loading);
  const loadFailed = !food && !loading && (!ready || conflict);
  const error = petError || (loadFailed && homeError) || null;
  const warning =
    food && pet.guest
      ? "Daftar akun untuk membeli makanan pet."
      : !price || (food && stock == null)
        ? "Barang belum tersedia."
        : total > balance
          ? "Saldo kurang " + rupiah(total - balance)
          : "";
  const disabled = busy || loadFailed || !!warning;
  function quantity(n: number) {
    setAmount(n);
    setReceipt("");
    if (petError) usePets.setState({ error: null });
  }
  async function pay(order: Quote) {
    if (disabled || order.price !== price) return;
    const success = order.item
      ? await buyPetFurniture(order.item, order.amount, order.price, order.id)
      : await buyPetFood(order.amount, order.price, order.id);
    if (!success) {
      if (!usePets.getState().error)
        usePets.setState({ error: "Kembali ke Cung Pet House untuk berbelanja." });
      return;
    }
    confirm(null);
    setAmount(1);
    setReceipt(
      order.item
        ? order.amount + " × " + order.item.label + " masuk inventori rumah."
        : order.amount + " porsi ditambahkan ke stok.",
    );
  }
  return (
    <GameModal
      wide
      title="Cung Pet House"
      className="game-light pet-book pet-shop"
      bodyClassName="pet-goods house-dialog"
      headerAccessory={<PetShopHeader kas={kas} view={view} />}
      onClose={() => {
        if (!buying) closePet();
      }}
      footer={
        !loadFailed &&
        (food || ready) && (
          <div className="pet-checkout">
            <div role={error ? "alert" : "status"}>
              {error ||
                receipt ||
                warning ||
                (food
                  ? "Untuk semua pet yang sudah diadopsi."
                  : "Pasang lewat Atur rumah → Inventori.")}
            </div>
            <div className="pet-quantity">
              <GameIconButton
                label="Kurangi jumlah"
                disabled={busy || amount === 1}
                onClick={() => quantity(amount - 1)}
              >
                <Minus aria-hidden />
              </GameIconButton>
              <output aria-label="Jumlah">{amount}</output>
              <GameIconButton
                label="Tambah jumlah"
                disabled={busy || amount === 99}
                onClick={() => quantity(amount + 1)}
              >
                <Plus aria-hidden />
              </GameIconButton>
            </div>
            <GameButton
              disabled={disabled}
              aria-haspopup="dialog"
              aria-label={`Beli ${amount} × ${name}, ${rupiah(total)}`}
              onClick={() => price && confirm({ id: createId(), amount, price, item })}
            >
              <PurchaseAmount amount={total} />
            </GameButton>
          </div>
        )
      }
    >
      {!food && (!ready || loadFailed) ? (
        <div className="pet-goods-empty" role="status">
          {loading ? "Memuat perabot…" : error || "Perabot belum tersedia."}
          {!loading && (
            <GameButton
              onClick={() => {
                usePets.setState({ error: null });
                void loadHomeDesign();
              }}
            >
              Muat ulang
            </GameButton>
          )}
        </div>
      ) : (
        <>
          <div className="pet-goods-detail" data-food={food || undefined}>
            <Sample item={item} />
            <strong>{name}</strong>
            <div>
              {item && <Tier item={item} />}
              {stock != null && (
                <span>{item ? "Dimiliki " + stock : "Stok " + stock + " porsi"}</span>
              )}
            </div>
          </div>
          {food ? (
            <div className="pet-packs" aria-label="Jumlah porsi">
              {[1, 5, 10, 20].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={busy}
                  aria-pressed={amount === n}
                  onClick={() => quantity(n)}
                >
                  <strong>{n} porsi</strong>
                  <Price amount={pet.foodPrice * n} />
                  {amount === n && <Check size={16} strokeWidth={4} aria-hidden />}
                </button>
              ))}
            </div>
          ) : (
            <div className="pet-stockroom">
              <nav aria-label="Perabot Pet">
                {sections.map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={key === section}
                    onClick={() => {
                      changeSection(key);
                      select(undefined);
                      quantity(1);
                    }}
                  >
                    <Icon size={18} aria-hidden />
                    <span>{label}</span>
                  </button>
                ))}
              </nav>
              <div className="pet-shelves" key={section}>
                {items.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    aria-pressed={i === item}
                    aria-label={i.label}
                    title={i.label}
                    onClick={() => {
                      select(i);
                      quantity(1);
                    }}
                  >
                    <span className="house-sample" data-tier={i.tier}>
                      <Product item={i} />
                      {i.penSize && <span className="house-mount-tag">{i.penSize}</span>}
                      {i === item && (
                        <Check className="house-checked" strokeWidth={4} aria-hidden />
                      )}
                      {!!owned[i.id] && <small>×{owned[i.id]}</small>}
                    </span>
                    {prices[i.id] ? <Price amount={prices[i.id]!} /> : "Tidak tersedia"}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      {quote && (
        <PurchaseConfirmation
          className="pet-quote"
          busy={buying}
          disabled={disabled || quote.price !== price}
          total={quote.amount * quote.price}
          onClose={() => confirm(null)}
          onPay={() => void pay(quote)}
          error={error || (quote.price !== price ? "Harga berubah. Silakan pilih lagi." : warning)}
          summary={`Sisa ${kas.cash == null ? "tabungan" : "kas usaha"} ${rupiah(balance - total)}`}
        >
          <div className="house-dialog">
            <Sample item={quote.item} />
            <strong>
              {quote.amount} × {name}
            </strong>
          </div>
        </PurchaseConfirmation>
      )}
    </GameModal>
  );
}
