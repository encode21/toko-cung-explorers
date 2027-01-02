import { Check, Orbit } from "lucide-react";
import { CATALOG_TIERS } from "@/ui/game-ui/catalog-tiers";
import { SLOT_LABELS, type WardrobeItem } from "@/identity/wardrobe";
import { isSeparate } from "@/identity/player-wardrobe";
import { categories, categoryMatches } from "./wardrobe-category";

const setDescriptions: Record<string, string> = {
  "set-gloomy": "Hoodie hitam bergaris merah dipadukan dengan jeans sobek dan sepatu bot.",
  "set-oasis": "Busana biru berhiaskan emas dengan rok panjang berlapis dan sandal senada.",
  "set-forest": "Gaun hijau muda berlapis dengan aksen kelopak bunga dan sepatu lili.",
};

export function StudioDetail({
  selected,
  catalog,
  active,
  worn,
  starter,
  synced,
  skin,
  owned,
}: {
  selected: WardrobeItem | null;
  catalog: WardrobeItem[];
  active: number;
  worn: (item: WardrobeItem) => boolean;
  starter: string;
  synced: boolean;
  skin: string;
  owned: (item: WardrobeItem) => boolean;
}) {
  if (!selected) {
    const pieces = catalog
      .filter(isSeparate)
      .filter(worn)
      .sort((a, b) => {
        const slots = ["top", "bottom", "footwear"];
        return slots.indexOf(a.slot) - slots.indexOf(b.slot);
      });
    const label = (slot: WardrobeItem["slot"], fallback: string) =>
      catalog.find((item) => item.slot === slot && worn(item))?.label ?? fallback;
    return (
      <>
        <header>
          <h3>Preset {active}</h3>
        </header>
        <dl className="studio-attributes">
          <div>
            <dt>Rambut</dt>
            <dd>{label("hair", starter)}</dd>
          </div>
          {pieces.length ? (
            pieces.map((piece) => (
              <div key={piece.slot}>
                <dt>{SLOT_LABELS[piece.slot]}</dt>
                <dd>{piece.label}</dd>
              </div>
            ))
          ) : (
            <div>
              <dt>Set outfit</dt>
              <dd>{label("set", "Bawaan")}</dd>
            </div>
          )}
          {catalog
            .filter(
              (item) =>
                (item.slot === "bag" || categoryMatches("accessories", item.slot)) && worn(item),
            )
            .map((item) => (
              <div key={item.slot}>
                <dt>{SLOT_LABELS[item.slot]}</dt>
                <dd>{item.label}</dd>
              </div>
            ))}
          <div>
            <dt>Sayap</dt>
            <dd>{label("back", "Tanpa sayap")}</dd>
          </div>
          <div>
            <dt>Jejak</dt>
            <dd>{label("aura", "Tanpa jejak")}</dd>
          </div>
          <div>
            <dt>Kulit</dt>
            <dd>
              <i style={{ backgroundColor: skin }} />
              {skin.toUpperCase()}
            </dd>
          </div>
        </dl>
      </>
    );
  }
  const { tier, label, description, slot, id, wing, auraColor } = selected;
  const itemType = categories.find((c) => c.id !== "all" && categoryMatches(c.id, slot))?.label;
  const effect =
    slot === "aura"
      ? "Jejak muncul saat berjalan atau berlari."
      : wing
        ? auraColor
          ? "Aura mengikuti kepakan sayap."
          : "Sayap bisa dipadukan dengan semua set outfit."
        : undefined;
  return (
    <>
      <header key={id}>
        <h3>{label}</h3>
        <div className="studio-item-type">
          {itemType}
          {tier && <span data-tier={tier}>{CATALOG_TIERS[tier]}</span>}
          {wing && auraColor && (
            <span>
              <Orbit aria-hidden size={15} /> Aura
            </span>
          )}
        </div>
        <p>{setDescriptions[id] ?? description ?? effect}</p>
      </header>
      {synced && owned(selected) && (
        <div className="studio-ownership">
          <Check size={16} aria-hidden />
          {worn(selected) ? "Terpasang" : "Dimiliki"}
        </div>
      )}
    </>
  );
}
