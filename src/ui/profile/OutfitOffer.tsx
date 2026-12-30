import type { outfitPieces } from "@/identity/outfit";
import type { ReactNode } from "react";
import { Check, ChevronLeft } from "lucide-react";
import type { WardrobeItem } from "@/identity/wardrobe";
import { rupiah } from "@/game/warung/model";
import { CATALOG_TIERS } from "@/ui/game-ui/catalog-tiers";
import "./outfit-offer.css";

function thumbnail(item: WardrobeItem, icon = item.id) {
  return <img src={`/assets/wardrobe/${icon}.png`} alt="" draggable={false} />;
}

export function OutfitVariants({
  variants,
  current,
  select,
}: {
  variants: WardrobeItem[];
  current: WardrobeItem;
  select: (item: WardrobeItem) => void;
}) {
  if (variants.length < 2) return null;
  return (
    <nav className="outfit-variants" aria-label="Pilihan paket">
      {variants.map((option) => (
        <button
          type="button"
          key={option.id}
          aria-label={option.label}
          title={option.label}
          aria-pressed={current.id === option.id}
          onClick={() => select(option)}
        >
          {thumbnail(option)}
          {current.id === option.id && <Check aria-hidden />}
        </button>
      ))}
    </nav>
  );
}

export function OutfitOffer({
  item,
  parts,
  active,
  inspect,
  owned,
  back,
  actions,
  hint,
}: {
  item: WardrobeItem;
  parts: ReturnType<typeof outfitPieces>;
  active: string | undefined;
  inspect: (id: string) => void;
  owned: (item: WardrobeItem) => boolean;
  back: () => void;
  actions: ReactNode;
  hint: string;
}) {
  const total = parts
    .flatMap((p) => p.items)
    .filter((p) => !owned(p))
    .reduce((amount, p) => amount + p.price, 0);
  const saving = !owned(item) && total > item.price;
  return (
    <section className="outfit-offer" aria-label="Isi paket" data-collection={item.collection}>
      <header>
        <button type="button" className="outfit-return" onClick={back}>
          <ChevronLeft size={18} aria-hidden />
          Koleksi
        </button>
        {item.tier && (
          <span className="appearance-hair-tier" data-tier={item.tier}>
            {CATALOG_TIERS[item.tier]}
          </span>
        )}
      </header>
      <h3>{item.label}</h3>
      <div className="outfit-pieces" aria-label="Isi set">
        {parts.map((piece) => (
          <button
            type="button"
            key={piece.id}
            className="outfit-piece"
            aria-pressed={piece.id === active}
            aria-label={piece.label}
            title={piece.label}
            onClick={() => inspect(piece.id)}
            data-slot={piece.slot}
          >
            {thumbnail(piece, piece.icon)}
            {piece.items.every(owned) && <Check aria-label="Dimiliki" />}
          </button>
        ))}
      </div>
      <div className="outfit-actions">
        {saving && (
          <div className="outfit-discount">
            <s title="Total bagian yang belum dimiliki jika dibeli satuan">{rupiah(total)}</s>
            <b>−{Math.round((100 * (total - item.price)) / total)}%</b>
          </div>
        )}
        {actions}
        <small id="appearance-purchase-hint">{hint}</small>
      </div>
    </section>
  );
}
