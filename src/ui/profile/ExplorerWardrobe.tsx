import { isFittedCut } from "@/game/avatar/aether-hair";
import { WardrobeCategories } from "./WardrobeCategories";
import { categoryMatches, type WardrobeCategory } from "./wardrobe-category";
import {
  sharedLook,
  hasTrialOutfit,
  restoreCostume,
  dressStarter,
  starterGarments,
} from "@/identity/shared-look";
import {
  canWear,
  presetSlots,
  readPresets,
  writePreset,
  type PresetSlot,
} from "@/identity/wardrobe-presets";
import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { CATALOG_TIERS } from "@/ui/game-ui/catalog-tiers";
import "@/ui/game-ui/catalog-tiers.css";
import { AppearanceStudio } from "./AppearanceStudio";
import { AppearanceSectionIcon } from "./AppearanceSectionIcon";
import { modelForGender, selectLocalAvatar, useLocalAvatar } from "@/state/local-avatar";
import { sharedAvatarModel } from "@/net/avatar-model";
import { ExplorerLookControls, type LookTab } from "./ExplorerLookControls";
import { OutfitOffer, OutfitVariants } from "./OutfitOffer";
import { outfitPieces, wearSet, wearingSet, takeOffSet, type Outfit } from "@/identity/outfit";
import { AppearanceEmotes } from "./AppearanceEmotes";
import { GameModal } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { HudBalance } from "@/ui/hud/HudBalance";
import { rupiah } from "@/game/warung/model";
import {
  Check,
  SlidersHorizontal,
  ShoppingBag,
  Sparkles,
  Droplet,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useProfile } from "@/identity/profile-store";
import { useWardrobe } from "@/identity/wardrobe-store";
import {
  DEFAULT_EXPLORER,
  equipExplorer,
  normalizeExplorer,
  type ExplorerAppearance,
} from "@/identity/explorer";
import {
  CROWN_HATS,
  WARDROBE,
  itemOwned,
  type WardrobeItem,
  type WardrobeSlot,
} from "@/identity/wardrobe";
import {
  DEFAULT_AVATAR,
  HAIR_COLORS,
  HAIR_GRADIENTS,
  SKIN_TONES,
  OUTFIT_COLORS,
  type HairStyle,
  type Expression,
} from "@/identity/avatar";
import { Button } from "@/components/ui/button";
const AvatarPreview = lazy(() => import("@/game/avatar/AvatarPreview"));
const colorLabels = {
  skin: "Warna kulit",
  hair: "Warna rambut",
  jacket: "Warna atasan",
  trim: "Aksen atasan",
  pants: "Warna bawahan",
  hem: "Aksen bawahan",
  shoes: "Warna alas kaki",
  laces: "Tali & detail sepatu",
  accessory: "Ornamen & perhiasan",
  backpack: "Tas & sayap",
  glow: "Warna jejak",
};
function hairLook(appearance: ExplorerAppearance, dye?: string): ExplorerAppearance {
  return {
    ...appearance,
    headwear: CROWN_HATS.includes(appearance.headwear) ? "none" : appearance.headwear,
    colors: dye ? { ...appearance.colors, hair: dye } : appearance.colors,
  };
}
function tryItem(
  appearance: ExplorerAppearance,
  hair: HairStyle,
  item: WardrobeItem,
): ExplorerAppearance {
  if (item.slot === "hair") {
    return hairLook(appearance, item.id === hair ? undefined : item.colors?.["hair"]);
  }
  if (item.slot === "expression" || item.slot === "set") return appearance;
  return equipExplorer(appearance, item.slot, item.id);
}
function KasPrice({ amount }: { amount: number }) {
  return (
    <span className="appearance-kas-price">
      <KasMoneyIcon />
      <span>{rupiah(amount)}</span>
    </span>
  );
}

function HairTier({ item }: { item: WardrobeItem }) {
  return (
    item.tier && (
      <span className="appearance-hair-tier" data-tier={item.tier}>
        {CATALOG_TIERS[item.tier]}
      </span>
    )
  );
}

export function ExplorerWardrobe({
  onBack,
  initialSection = "closet",
}: {
  onBack: () => void;
  initialSection?: "look" | "closet" | "shop";
}) {
  const selection = useLocalAvatar();
  const profile = useProfile((s) => s.profile),
    draft = useProfile((s) => s.appearanceDraft),
    store = useWardrobe();
  const [mode, setMode] = useState<"customize" | "shop">(
    initialSection === "shop" ? "shop" : "customize",
  );
  const [section, setSection] = useState<"look" | "closet" | "emotes">(
    initialSection === "look" ? "look" : "closet",
  );
  const [previewAnimation, setPreviewAnimation] = useState<string | undefined>();
  const [category, setCategory] = useState<WardrobeCategory>("all");
  const [presets] = useState(() => readPresets(profile?.id ?? "", profile?.wardrobePresets));
  const [active, setActive] = useState<PresetSlot>(presets.active);
  const unsaved = useRef<typeof presets.slots>({});
  const [tier, setTier] = useState("");
  const [lookTab, setLookTab] = useState<LookTab>("body");
  const [editingHair, setEditingHair] = useState(false);
  const [closeUp, setCloseUp] = useState(false);
  const [selected, setSelected] = useState<WardrobeItem | null>(null),
    [confirm, setConfirm] = useState<{
      item: WardrobeItem;
      requestId: string;
      balance: number;
    } | null>(null),
    [message, setMessage] = useState(""),
    [saving, setSaving] = useState(false);
  const [part, setPart] = useState<string>();
  const previousSet = useRef<{ id: string; look: Outfit } | null>(null),
    equippedExpression = useRef<Expression>(DEFAULT_AVATAR.expression),
    equippedHair = useRef<HairStyle>(DEFAULT_AVATAR.hair),
    equipped = useRef<ExplorerAppearance>(DEFAULT_EXPLORER);
  const restoreEquipped = () => {
    const avatar = useProfile.getState().appearanceDraft;
    // Start from the active device choice. Keep a gender switch in the same
    // draft as age and build until the server accepts Save.
    const model = sharedAvatarModel(useLocalAvatar.getState());
    equipped.current = normalizeExplorer(model ? sharedLook(avatar?.explorer) : avatar?.explorer);
    if (model) {
      equipped.current.gender = model === "oguri" ? "female" : "male";
      useProfile.getState().updateAppearance("explorer", equipped.current);
    }
    equippedHair.current = avatar?.hair ?? DEFAULT_AVATAR.hair;
    equippedExpression.current = avatar?.expression ?? DEFAULT_AVATAR.expression;
  };
  useEffect(() => {
    useProfile.getState().beginAppearanceEdit();
    restoreEquipped();
    void useWardrobe.getState().load();
    return () => useProfile.getState().endAppearanceEdit();
  }, []);
  if (!profile || !draft) return null;
  const appearance = normalizeExplorer(draft.explorer ?? DEFAULT_EXPLORER);
  const fittingModel = modelForGender(selection, appearance.gender);
  const set = (
    a: ExplorerAppearance,
    hair = equippedHair.current,
    expression = equippedExpression.current,
  ) => {
    const { updateAppearance } = useProfile.getState();
    if (expression !== draft.expression) updateAppearance("expression", expression);
    if (hair !== draft.hair) updateAppearance("hair", hair);
    updateAppearance("explorer", a);
  };
  const clearTrial = () => {
    setSelected(null);
    set(equipped.current);
    setMessage("");
  };
  const leaveCategory = () => {
    clearTrial();
    setEditingHair(false);
    setLookTab("body");
    setTier("");
    setCloseUp(false);
  };
  const chooseColor = (key: keyof typeof colorLabels, color: string) => {
    setEditingHair(key === "hair");
    equipped.current = {
      ...equipped.current,
      colors: { ...equipped.current.colors, [key]: color },
    };
    set({ ...appearance, colors: { ...appearance.colors, [key]: color } });
  };
  const cancel = () => {
    useProfile.getState().endAppearanceEdit();
    onBack();
  };
  const balance = store.kas?.cash ?? store.kas?.savings;
  const savings = store.kas?.cash === null;
  const walletName = savings ? "Tabungan modal" : "Kas usaha";
  const synced = store.account === profile.id && store.catalog.length > 0 && balance != null;
  const wingAura = (item: WardrobeItem) =>
    item.wing
      ? item.auraColor
      : item.preset?.back && WARDROBE.find((w) => w.id === item.preset?.back)?.auraColor;
  const effectHint =
    selected?.slot === "aura"
      ? "Jejak muncul saat berjalan atau berlari."
      : selected?.preset && selected.auraColor
        ? "Aura aktif dengan atasan, bawahan, dan sepatu set ini."
        : selected && wingAura(selected)
          ? "Aura mengikuti kepakan sayap."
          : null;
  const owned = (item: WardrobeItem) => itemOwned(item, store.owned, store.catalog);
  const currentLook = (): Outfit => ({
    explorer: equipped.current,
    hair: equippedHair.current,
    expression: equippedExpression.current,
  });
  const shared = !!sharedAvatarModel(fittingModel);
  const originalCostume = shared && !hasTrialOutfit(equipped.current);
  const worn = (item: WardrobeItem) => {
    if (originalCostume && (item.preset?.top || ["top", "bottom", "footwear"].includes(item.slot)))
      return false;
    return item.slot === "hair"
      ? equippedHair.current === item.id
      : item.slot === "expression"
        ? equippedExpression.current === item.id
        : item.preset
          ? wearingSet(currentLook(), item)
          : equipped.current[item.slot as WardrobeSlot] === item.id;
  };
  const previewItem = (item: WardrobeItem) => tryItem(equipped.current, equippedHair.current, item);
  const previewLook = (item: WardrobeItem): Outfit =>
    item.preset
      ? wearSet(currentLook(), item)
      : {
          explorer: previewItem(item),
          hair: item.slot === "hair" ? (item.id as HairStyle) : equippedHair.current,
          expression:
            item.slot === "expression" ? (item.id as Expression) : equippedExpression.current,
        };
  const ready = synced && !store.loading && !store.busy && !store.error && !saving;
  const applyLook = (next: Outfit) => {
    equippedHair.current = next.hair;
    equippedExpression.current = next.expression;
    equipped.current = next.explorer;
    set(next.explorer);
  };
  const select = (item: WardrobeItem) => {
    if (saving || store.busy) return;
    setPart(undefined);
    setSelected(item);
    setMessage("");
    const look = previewLook(item);
    if (shared) look.explorer = dressStarter(look.explorer, item);
    // A paid preview never becomes the base for the next selection. The
    // purchase callback reads the newly acknowledged inventory from the store.
    const inventory = useWardrobe.getState();
    if (
      inventory.account === profile.id &&
      !inventory.loading &&
      !inventory.error &&
      itemOwned(item, inventory.owned, inventory.catalog)
    ) {
      if (item.preset && !worn(item)) previousSet.current = { id: item.id, look: currentLook() };
      applyLook(look);
    } else {
      set(look.explorer, look.hair, look.expression);
    }
  };
  const choosePreset = (slot: PresetSlot) => {
    if (!ready) return;
    if (slot === active) {
      if (selected && !owned(selected)) clearTrial();
      return;
    }
    const next = unsaved.current[slot] ?? presets.slots[slot];
    if (next && !canWear(next, store.catalog, store.owned)) {
      setMessage("Sebagian item preset ini sudah tidak tersedia.");
      return;
    }
    unsaved.current[active] = currentLook();
    setActive(slot);
    setSelected(null);
    setPart(undefined);
    setPreviewAnimation(undefined);
    setCloseUp(false);
    previousSet.current = null;
    applyLook(next ?? currentLook());
    setMessage(next ? "" : "Slot kosong. Simpan untuk mengisi preset ini.");
  };
  const remove = () => {
    if (!selected) return;
    let next: ExplorerAppearance;
    if (selected.slot === "hair") {
      equippedHair.current = DEFAULT_AVATAR.hair;
      next = equipped.current;
    } else if (selected.slot === "expression") {
      equippedExpression.current = DEFAULT_AVATAR.expression;
      next = equipped.current;
    } else if (selected.preset) {
      const prior = previousSet.current;
      const restored = takeOffSet(
        currentLook(),
        selected,
        prior?.id === selected.id ? prior.look : undefined,
      );
      next = restored.explorer;
      if (shared && selected.id === "set-explorer") {
        const before = prior?.id === selected.id ? prior.look.explorer : sharedLook();
        next = {
          ...next,
          headwear: before.headwear,
          back: before.back,
          colors: {
            ...next.colors,
            jacket: before.colors.jacket,
            trim: before.colors.trim,
            pants: before.colors.pants,
            shoes: before.colors.shoes,
            laces: before.colors.laces,
          },
        };
      }
      equippedHair.current = restored.hair;
      equippedExpression.current = restored.expression;
      previousSet.current = null;
    } else if (
      shared &&
      starterGarments(equipped.current) &&
      ["top", "bottom", "footwear"].includes(selected.slot)
    ) {
      next = restoreCostume(equipped.current);
    } else {
      const slot = selected.slot as WardrobeSlot;
      next = equipExplorer(
        equipped.current,
        slot,
        ["top", "bottom", "footwear"].includes(slot) ? DEFAULT_EXPLORER[slot] : "none",
      );
    }
    equipped.current = next;
    clearTrial();
  };
  const locked = !!selected && !owned(selected);
  const saveEnabled = ready && !locked && canWear(currentLook(), store.catalog, store.owned);
  const save = async () => {
    if (!saveEnabled || useProfile.getState().saving) return;
    const current = useLocalAvatar.getState();
    const model = modelForGender(current, equipped.current.gender);
    setSaving(true);
    const look = currentLook();
    const error = await useProfile.getState().save({
      avatar: { ...draft, ...look },
      ...(profile.wardrobePresets && { wardrobePreset: active }),
    });
    setSaving(false);
    if (error) return setMessage(error);
    const acknowledged = useProfile.getState().profile;
    if (acknowledged?.id !== profile.id) return;
    if (model !== current && useLocalAvatar.getState() === current) selectLocalAvatar(model);
    if (profile.wardrobePresets) {
      const saved = acknowledged.wardrobePresets;
      if (saved?.active !== active || !saved.slots[active]) {
        setMessage("Preset belum dikonfirmasi server. Muat ulang profil.");
        return;
      }
      cancel();
      return;
    }
    const { explorer, hair, expression } = acknowledged.avatar;
    if (
      !writePreset(profile.id, active, { explorer: explorer ?? look.explorer, hair, expression })
    ) {
      setMessage("Penampilan tersimpan. Perangkat ini tidak bisa menyimpan preset.");
      return;
    }
    cancel();
  };
  const catalog = (synced ? store.catalog : WARDROBE).filter((i) =>
    WARDROBE.some((local) => local.id === i.id && local.slot === i.slot),
  );
  const offer = mode === "shop" && selected?.collection ? selected : null;
  const offerParts = offer
    ? Object.values(offer.preset ?? {}).flatMap((id) => catalog.filter((c) => c.id === id))
    : [];
  const pieces = outfitPieces(offerParts);
  const viewed =
    pieces.find((i) => i.id === part) ??
    (offer?.collection === "forest" ? pieces.find((i) => i.slot === "headwear") : undefined) ??
    pieces[0];
  const variants = offer ? catalog.filter((i) => i.collection === offer.collection) : [];
  const complement =
    offer &&
    !owned(offer) &&
    variants.find(
      (other) =>
        other.id !== offer.id &&
        other.price < offer.price &&
        !owned(other) &&
        offerParts.every(
          (piece) => owned(piece) || Object.values(other.preset ?? {}).includes(piece.id),
        ),
    );
  const hairCatalog = category === "hair" && (mode === "shop" || section === "closet");
  const hairSelected = selected?.slot === "hair";
  const showHairTool = hairCatalog || hairSelected || editingHair;
  const ownedHair = catalog.filter((item) => item.slot === "hair" && owned(item));
  const originalHairColor = ownedHair.find((item) => item.id === draft.hair)?.colors?.["hair"];
  const cards = (
    category === "set"
      ? [...catalog].sort((a, b) => Number(!!b.collection) - Number(!!a.collection))
      : catalog
  ).filter(
    (item) =>
      categoryMatches(category, item.slot) &&
      (mode === "shop" || owned(item)) &&
      (!hairCatalog || !tier || item.tier === tier),
  );
  const purchaseUnavailable =
    !selected ||
    !synced ||
    store.loading ||
    !!store.error ||
    saving ||
    store.busy ||
    owned(selected) ||
    balance < selected.price;
  const purchaseHint =
    !synced || store.loading || store.error
      ? "Menunggu katalog dan saldo tersambung."
      : selected && balance < selected.price
        ? `${walletName} kurang ${rupiah(selected.price - balance)}.`
        : "Beli untuk menyimpan item ini.";
  const requestPurchase = () => {
    if (purchaseUnavailable || !selected) return;
    setConfirm({ item: selected, requestId: crypto.randomUUID(), balance });
  };
  const shopHair = mode === "shop" && hairCatalog;
  const removable =
    selected &&
    worn(selected) &&
    !(
      (selected.slot === "top" || selected.slot === "bottom" || selected.slot === "footwear") &&
      selected.id === DEFAULT_EXPLORER[selected.slot] &&
      !(shared && starterGarments(equipped.current))
    );
  const itemActions = locked && selected && (
    <div className="appearance-footer-actions">
      <Button
        className="appearance-buy-button"
        aria-label="Beli"
        aria-describedby={offer ? "appearance-purchase-hint" : "appearance-stage-hint"}
        onClick={requestPurchase}
        disabled={purchaseUnavailable}
      >
        <PurchaseAmount amount={selected.price} iconClassName="appearance-buy-money" />
      </Button>
    </div>
  );
  const previewName =
    fittingModel === "oguri" ? "Oguri Cap" : fittingModel === "aether" ? "Aether" : "Explorer";
  const explorerDetail =
    (showHairTool && !isFittedCut(draft.hair) && !["short", "cap"].includes(draft.hair)) ||
    selected?.slot === "expression" ||
    (mode === "customize" && section === "look" && lookTab === "face");
  return (
    <>
      <AppearanceStudio
        balance={<HudBalance kind={savings ? "savings" : "kas"} value={balance} />}
        onBack={cancel}
        backLabel={
          initialSection === "shop"
            ? "Tutup toko"
            : initialSection === "look"
              ? "Tutup penampilan"
              : "Kembali ke profil"
        }
        busy={saving || store.busy}
        onReset={() => {
          useProfile.getState().resetAppearance();
          restoreEquipped();
          unsaved.current = {};
          setActive(presets.active);
          setSelected(null);
          setCloseUp(false);
          setPreviewAnimation(undefined);
          previousSet.current = null;
          setMessage("Penampilan dikembalikan ke yang terakhir disimpan.");
        }}
        title={
          offer ? (
            <span className="outfit-piece-title">{viewed?.label}</span>
          ) : hairSelected ? (
            <>
              <span className="appearance-hair-title" data-tier={selected.tier}>
                {selected.label}
              </span>
              {shopHair && <HairTier item={selected} />}
            </>
          ) : (
            (selected?.label ??
            (mode === "shop" ? "Toko pakaian" : section === "closet" ? "Lemari" : "Gaya kamu"))
          )
        }
        subtitle={
          offer
            ? ""
            : (selected?.description ??
              effectHint ??
              `${explorerDetail ? "Explorer" : previewName} · Preset ${active}`)
        }
        presets={
          !offer && (
            <nav className="wardrobe-presets" aria-label="Preset penampilan">
              <span>Preset</span>
              {presetSlots.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  aria-label={`Preset ${slot}`}
                  aria-pressed={slot === active}
                  data-filled={!!presets.slots[slot]}
                  title={presets.slots[slot] ? `Preset ${slot}` : `Preset ${slot} kosong`}
                  disabled={!ready}
                  onClick={() => choosePreset(slot)}
                >
                  {slot}
                </button>
              ))}
            </nav>
          )
        }
        preview={
          <Suspense fallback={<p>Memuat karakter…</p>}>
            <AvatarPreview
              wardrobePreview
              avatar={draft}
              animation={previewAnimation}
              explorerDetail={explorerDetail}
              focusHair={showHairTool && closeUp}
            />
          </Suspense>
        }
        stageTool={
          offer ? (
            <OutfitVariants variants={variants} current={offer} select={select} />
          ) : (
            showHairTool && (
              <button
                type="button"
                aria-label={closeUp ? "Lihat seluruh tubuh" : "Perbesar gaya rambut"}
                aria-pressed={closeUp}
                onClick={() => setCloseUp(!closeUp)}
              >
                {closeUp ? <ZoomOut aria-hidden /> : <ZoomIn aria-hidden />}
              </button>
            )
          )
        }
        navigation={
          <nav className="appearance-tabs" aria-label="Kustomisasi">
            {(
              [
                ["customize", "Sesuaikan", SlidersHorizontal],
                ["shop", "Toko", ShoppingBag],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                type="button"
                key={id}
                aria-pressed={mode === id}
                disabled={saving || store.busy}
                onClick={() => {
                  setMode(id);
                  setPreviewAnimation(undefined);
                  leaveCategory();
                }}
              >
                <Icon aria-hidden />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        }
        sideNavigation={
          !offer && (
            <nav className="appearance-side-tabs" aria-label="Bagian penampilan">
              {(
                [
                  ["look", "Penampilan"],
                  ["closet", "Lemari"],
                  ["emotes", "Emote"],
                ] as const
              ).map(([id, label]) => (
                <button
                  type="button"
                  key={id}
                  aria-label={label}
                  aria-pressed={mode === "customize" && section === id}
                  disabled={saving || store.busy}
                  onClick={() => {
                    setMode("customize");
                    setSection(id);
                    setPreviewAnimation(undefined);
                    leaveCategory();
                  }}
                >
                  <AppearanceSectionIcon section={id} />
                </button>
              ))}
            </nav>
          )
        }
        stageAction={
          locked ? (
            !offer && <div className="appearance-footer appearance-hair-actions">{itemActions}</div>
          ) : (
            <div className="wardrobe-save-actions">
              {removable && (
                <button
                  type="button"
                  className="wardrobe-remove"
                  onClick={remove}
                  disabled={!ready}
                >
                  Lepas
                </button>
              )}
              <button
                type="button"
                className="appearance-stage-save"
                onClick={() => void save()}
                disabled={!saveEnabled}
              >
                <Check size={19} aria-hidden />
                {saving ? "Menyimpan…" : "Simpan"}
              </button>
            </div>
          )
        }
        stageHint={
          message ||
          (locked && !offer
            ? purchaseHint
            : ready && !locked && !saveEnabled
              ? "Ada item yang belum tersedia di koleksimu."
              : !profile.wardrobePresets
                ? "Preset hanya tersimpan di perangkat ini."
                : undefined)
        }
      >
        <div className="appearance-wardrobe-options" data-hair-catalog={hairCatalog}>
          {offer ? (
            <OutfitOffer
              item={offer}
              parts={pieces}
              active={viewed?.id}
              inspect={setPart}
              back={clearTrial}
              owned={owned}
              actions={itemActions}
              hint={locked ? purchaseHint : ""}
            />
          ) : mode === "customize" && section === "emotes" ? (
            <AppearanceEmotes animation={previewAnimation} onChange={setPreviewAnimation} />
          ) : mode === "customize" && section === "look" ? (
            <div className="wardrobe-scroll wardrobe-look">
              <ExplorerLookControls
                avatar={draft}
                appearance={appearance}
                onAppearance={(next) => {
                  equipped.current = next;
                  set(next);
                }}
                valeriyStarter={fittingModel === "aether"}
                ownedHair={ownedHair}
                ownedExpressions={catalog.filter((i) => i.slot === "expression" && owned(i))}
                tab={lookTab}
                onTabChange={(tab) => {
                  setLookTab(tab);
                  setCloseUp(false);
                  setEditingHair(tab === "hair");
                }}
                onHair={(id) => {
                  const item = ownedHair.find((item) => item.id === id);
                  equipped.current = item ? previewItem(item) : hairLook(equipped.current);
                  equippedHair.current = id;
                  set(equipped.current);
                }}
                onExpression={(value) => {
                  equippedExpression.current = value;
                  set(equipped.current);
                }}
              >
                <div className="wardrobe-colors">
                  {Object.entries(colorLabels).map(([key, label]) => (
                    <fieldset key={key}>
                      <legend>
                        {label}
                        <output>
                          {appearance.colors[key as keyof typeof colorLabels].toUpperCase()}
                        </output>
                      </legend>
                      <div>
                        {[
                          ...new Set([
                            DEFAULT_EXPLORER.colors[key as keyof typeof colorLabels],
                            ...(key === "skin"
                              ? SKIN_TONES
                              : key === "hair"
                                ? [
                                    ...HAIR_COLORS,
                                    ...Object.keys(HAIR_GRADIENTS),
                                    ...(originalHairColor ? [originalHairColor] : []),
                                  ]
                                : [...OUTFIT_COLORS, "#272436", "#9a71d5", "#f7cbd7", "#82ddeb"]),
                          ]),
                        ].map((color) => {
                          const dye = key === "hair" ? HAIR_GRADIENTS[color] : undefined;
                          return (
                            <button
                              key={color}
                              aria-label={`${label} ${dye?.label ?? color}`}
                              aria-pressed={
                                appearance.colors[key as keyof typeof colorLabels] === color
                              }
                              style={{
                                background: dye
                                  ? `linear-gradient(${color} 30%, ${dye.tip})`
                                  : color,
                              }}
                              onClick={() => chooseColor(key as keyof typeof colorLabels, color)}
                            />
                          );
                        })}
                        {key !== "skin" && (
                          <label className="wardrobe-pick" title="Warna bebas">
                            <input
                              type="color"
                              aria-label={`${label} bebas`}
                              value={appearance.colors[key as keyof typeof colorLabels]}
                              onChange={(e) =>
                                chooseColor(key as keyof typeof colorLabels, e.currentTarget.value)
                              }
                            />
                          </label>
                        )}
                      </div>
                    </fieldset>
                  ))}
                  <p>Warna kulit dan bentuk karakter terpisah dari Set outfit.</p>
                </div>
              </ExplorerLookControls>
            </div>
          ) : (
            <>
              <WardrobeCategories
                value={category}
                onChange={(value) => {
                  setCategory(value);
                  leaveCategory();
                }}
              />
              {hairCatalog && (
                <div className="appearance-hair-filter">
                  <strong>Gaya Rambut</strong>
                  <select
                    aria-label="Filter tier"
                    value={tier}
                    onChange={(event) => {
                      setTier(event.currentTarget.value);
                      clearTrial();
                    }}
                  >
                    <option value="">Semua tier</option>
                    {Object.entries(CATALOG_TIERS).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="wardrobe-scroll wardrobe-grid" key={category + tier + mode}>
                {store.loading ? (
                  <p>Memuat koleksi…</p>
                ) : cards.length ? (
                  cards.map((item) => (
                    <button
                      className="wardrobe-card appearance-item"
                      key={item.id}
                      data-tier={item.tier}
                      data-worn={synced && owned(item) && worn(item)}
                      title={
                        item.tier ? [item.label, CATALOG_TIERS[item.tier]].join(" · ") : undefined
                      }
                      aria-label={`Pilih ${item.label}`}
                      aria-description={
                        item.tier
                          ? CATALOG_TIERS[item.tier]
                          : item.preset && item.auraColor
                            ? "Aura set"
                            : wingAura(item)
                              ? "Aura sayap"
                              : undefined
                      }
                      aria-pressed={selected?.id === item.id}
                      disabled={store.busy || saving}
                      onClick={() => select(item)}
                    >
                      <span className="appearance-item-art">
                        <img
                          loading="lazy"
                          src={`/assets/wardrobe/${item.id}.png`}
                          alt={item.label}
                        />
                        {item.slot === "hair" && (
                          <Droplet
                            aria-hidden
                            className="appearance-hair-tint"
                            fill={item.colors?.["hair"]}
                          />
                        )}
                        {(item.auraColor || wingAura(item)) && (
                          <span className="appearance-aura-badge">
                            <Sparkles size={11} aria-hidden /> Aura
                          </span>
                        )}
                        {synced && owned(item) && worn(item) && (
                          <span className="wardrobe-mark" aria-hidden>
                            <Check />
                          </span>
                        )}
                        {!hairCatalog &&
                          mode === "shop" &&
                          synced &&
                          owned(item) &&
                          !worn(item) && <span className="appearance-owned-ribbon">Dimiliki</span>}
                      </span>
                      {!hairCatalog && <strong>{item.label}</strong>}
                      {!synced ? (
                        <span className="appearance-item-status">Pratinjau</span>
                      ) : owned(item) ? (
                        (worn(item) || hairCatalog) && (
                          <span className="appearance-item-status">
                            {worn(item) ? "Terpilih" : "Dimiliki"}
                          </span>
                        )
                      ) : (
                        <KasPrice amount={item.price} />
                      )}
                    </button>
                  ))
                ) : (
                  <p>
                    {hairCatalog && tier
                      ? "Belum ada gaya rambut di tier ini."
                      : "Belum ada item di kategori ini."}{" "}
                    {mode === "customize" ? "Lihat pilihan di Toko." : "Pilih kategori lainnya."}
                  </p>
                )}
              </div>
            </>
          )}
          {store.error && (
            <p className="wardrobe-status" data-error="true" role="status">
              Koleksi dan saldo belum tersinkron. Item tetap bisa dicoba.{" "}
              {!store.busy && <button onClick={() => void store.load()}>Muat ulang</button>}
            </p>
          )}
        </div>
      </AppearanceStudio>
      {confirm && (
        <GameModal
          title="Konfirmasi pembelian"
          className="appearance-purchase-modal"
          onClose={() => {
            if (!store.busy) setConfirm(null);
          }}
        >
          <div>
            <h3>
              Beli {confirm.item.label}? <HairTier item={confirm.item} />
            </h3>
            <p>
              Harga <KasPrice amount={confirm.item.price} />
            </p>
            <p>
              {walletName} {rupiah(confirm.balance)} → Sisa{" "}
              {rupiah(confirm.balance - confirm.item.price)}
            </p>
            {complement ? (
              <p>
                Kamu sudah punya sebagian isi set. Pilih {complement.label} untuk melengkapinya
                dengan {rupiah(complement.price)}.
              </p>
            ) : (
              <p>Pembelian tetap masuk koleksi meskipun penampilan dibatalkan.</p>
            )}
            {store.error && (
              <p role="alert">{store.error} Permintaan yang sama aman dicoba lagi.</p>
            )}
            <Button disabled={store.busy} onClick={() => setConfirm(null)}>
              Batal
            </Button>
            <Button
              autoFocus
              aria-label="Konfirmasi beli"
              disabled={store.busy}
              onClick={async () => {
                if (await store.buy(confirm.item, confirm.requestId)) {
                  select(confirm.item);
                  setConfirm(null);
                }
              }}
            >
              <PurchaseAmount amount={confirm.item.price} />
            </Button>
          </div>
        </GameModal>
      )}
    </>
  );
}
