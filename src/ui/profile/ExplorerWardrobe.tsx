import { WardrobeCategories } from "./WardrobeCategories";
import { categoryMatches, type WardrobeCategory } from "./wardrobe-category";
import {
  changePiece,
  changeSet,
  hasSet,
  isPlayerAccessory,
  isPlayerItemFor,
  isSeparate,
  playerLook,
  playerOutfit,
} from "@/identity/player-wardrobe";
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
import { StudioDetail } from "./StudioDetail";
import { AppearanceStudio } from "./AppearanceStudio";
import { AppearanceSectionIcon } from "./AppearanceSectionIcon";
import {
  modelForGender,
  selectLocalAvatar,
  useLocalAvatar,
  wardrobeModel,
} from "@/state/local-avatar";
import { sharedAvatarModel } from "@/net/avatar-model";
import { ExplorerLookControls, type LookTab } from "./ExplorerLookControls";
import type { Outfit } from "@/identity/outfit";
import { AppearanceEmotes } from "./AppearanceEmotes";
import { PurchaseConfirmation } from "@/ui/hud/PurchaseConfirmation";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { HudBalance } from "@/ui/hud/HudBalance";
import { rupiah } from "@/game/warung/model";
import { Check, Orbit, SlidersHorizontal, ShoppingBag, ZoomIn, ZoomOut } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useProfile } from "@/identity/profile-store";
import { useWardrobe } from "@/identity/wardrobe-store";
import {
  DEFAULT_EXPLORER,
  equipExplorer,
  normalizeExplorer,
  type ExplorerAppearance,
} from "@/identity/explorer";
import { WARDROBE, itemOwned, type WardrobeItem } from "@/identity/wardrobe";
import { DEFAULT_AVATAR, SKIN_TONES, type HairStyle } from "@/identity/avatar";
import { Button } from "@/components/ui/button";
const AvatarPreview = lazy(() => import("@/game/avatar/AvatarPreview"));
const skinTones = [
  "#ffe9d5",
  ...SKIN_TONES.slice(0, 3),
  DEFAULT_EXPLORER.colors.skin,
  ...SKIN_TONES.slice(3),
  "#603b2b",
];

function withHair(look: ExplorerAppearance, item?: WardrobeItem): ExplorerAppearance {
  return {
    ...look,
    colors: { ...look.colors, hair: item?.colors?.["hair"] ?? DEFAULT_EXPLORER.colors.hair },
  };
}

function KasPrice({ amount }: { amount: number }) {
  return (
    <span className="appearance-kas-price">
      <KasMoneyIcon />
      <span>{rupiah(amount)}</span>
    </span>
  );
}

export function ExplorerWardrobe({
  onBack,
  initialSection = "closet",
}: {
  onBack: () => void;
  initialSection?: "look" | "closet" | "shop";
}) {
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
  const [lookTab, setLookTab] = useState<LookTab>("body");
  const [closeUp, setCloseUp] = useState(false);
  const [selected, setSelected] = useState<WardrobeItem | null>(null),
    [confirm, setConfirm] = useState<{
      item: WardrobeItem;
      requestId: string;
      balance: number;
    } | null>(null),
    [message, setMessage] = useState(""),
    [saving, setSaving] = useState(false);
  const beforeSet = useRef<Pick<ExplorerAppearance, "top" | "bottom" | "footwear"> | undefined>(
    undefined,
  );
  const equippedHair = useRef<HairStyle>(DEFAULT_AVATAR.hair);
  const equipped = useRef<ExplorerAppearance>(DEFAULT_EXPLORER);
  const restoreEquipped = () => {
    const avatar = useProfile.getState().appearanceDraft;
    // Start from the active device choice. Keep a gender switch in the same
    // draft as age and build until the server accepts Save.
    const model = sharedAvatarModel(useLocalAvatar.getState());
    const look = playerOutfit(
      avatar ?? undefined,
      model ? (model === "oguri" ? "female" : "male") : undefined,
    );
    equipped.current = look.explorer;
    equippedHair.current = look.hair;
    const { updateAppearance } = useProfile.getState();
    updateAppearance("explorer", look.explorer);
    updateAppearance("skin", look.explorer.colors.skin);
    updateAppearance("hair", look.hair);
    updateAppearance("expression", look.expression);
  };
  useEffect(() => {
    useProfile.getState().beginAppearanceEdit();
    restoreEquipped();
    void useWardrobe.getState().load();
    return () => useProfile.getState().endAppearanceEdit();
  }, []);
  if (!profile || !draft) return null;
  const appearance = normalizeExplorer(draft.explorer ?? DEFAULT_EXPLORER);
  const fittingModel = wardrobeModel(appearance.gender);
  const thumbnail = (item: WardrobeItem) => {
    const variant = isSeparate(item) || item.setOnly ? `-${fittingModel}` : "";
    return `/assets/wardrobe/${item.id}${variant}.png`;
  };
  const set = (a: ExplorerAppearance, hair = equippedHair.current) => {
    const { updateAppearance } = useProfile.getState();
    if (a.colors.skin !== draft.skin) updateAppearance("skin", a.colors.skin);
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
    setLookTab("body");
    setCloseUp(false);
  };
  const chooseSkin = (skin: string) => {
    equipped.current = {
      ...equipped.current,
      colors: { ...equipped.current.colors, skin },
    };
    set(equipped.current);
  };
  const cancel = () => {
    useProfile.getState().endAppearanceEdit();
    onBack();
  };
  const balance = store.kas?.cash ?? store.kas?.savings;
  const savings = store.kas?.cash === null;
  const walletName = savings ? "Tabungan modal" : "Kas usaha";
  const synced = store.account === profile.id && store.catalog.length > 0 && balance != null;
  const owned = (item: WardrobeItem) => itemOwned(item, store.owned, store.catalog);
  const currentLook = (): Outfit => ({
    explorer: equipped.current,
    hair: equippedHair.current,
    expression: DEFAULT_AVATAR.expression,
  });
  const worn = (item: WardrobeItem) => {
    if (item.slot === "hair") return equippedHair.current === item.id;
    if (item.slot === "set") return hasSet(equipped.current, item);
    return (isSeparate(item) || isPlayerAccessory(item)) && equipped.current[item.slot] === item.id;
  };
  const previewLook = (item: WardrobeItem): Outfit => {
    const look = currentLook();
    if (item.slot === "set") look.explorer = changeSet(look.explorer, item);
    if (isSeparate(item)) look.explorer = changePiece(look.explorer, item);
    if (item.slot === "hair" && item.id !== look.hair) {
      look.hair = item.id as HairStyle;
      look.explorer = withHair(look.explorer, item);
    }
    if (isPlayerAccessory(item)) look.explorer = equipExplorer(look.explorer, item.slot, item.id);
    return look;
  };
  const ready = synced && !store.loading && !store.busy && !store.error && !saving;
  const applyLook = (next: Outfit) => {
    equippedHair.current = next.hair;
    equipped.current = next.explorer;
    set(next.explorer);
  };
  const select = (item: WardrobeItem) => {
    if (saving || store.busy || !isPlayerItemFor(item, equipped.current.gender)) return;
    setSelected(item);
    setMessage("");
    const look = previewLook(item);
    // A paid preview never becomes the base for the next selection. The
    // purchase callback reads the newly acknowledged inventory from the store.
    const inventory = useWardrobe.getState();
    if (
      inventory.account === profile.id &&
      !inventory.loading &&
      !inventory.error &&
      itemOwned(item, inventory.owned, inventory.catalog)
    ) {
      if (item.slot === "set" && !worn(item)) {
        const { top, bottom, footwear } = equipped.current;
        beforeSet.current = { top, bottom, footwear };
      } else if (isSeparate(item)) {
        beforeSet.current = undefined;
      }
      applyLook(look);
    } else {
      set(look.explorer, look.hair);
    }
  };
  const choosePreset = (slot: PresetSlot) => {
    if (!ready) return;
    if (slot === active) {
      if (selected && !owned(selected)) clearTrial();
      return;
    }
    const saved = unsaved.current[slot] ?? presets.slots[slot];
    const next = saved && playerOutfit(saved);
    if (next && !canWear(next, store.catalog, store.owned)) {
      setMessage("Sebagian item preset ini sudah tidak tersedia.");
      return;
    }
    unsaved.current[active] = currentLook();
    setActive(slot);
    setSelected(null);
    setPreviewAnimation(undefined);
    setCloseUp(false);
    beforeSet.current = undefined;
    applyLook(next ?? currentLook());
    setMessage(next ? "" : "Slot kosong. Simpan untuk mengisi preset ini.");
  };
  const remove = () => {
    if (!selected) return;
    if (selected.slot === "hair") {
      equippedHair.current = DEFAULT_AVATAR.hair;
      equipped.current = withHair(equipped.current);
    } else if (selected.slot === "set") {
      // Restore only the three replaced slots. Keep changes to skin, wings and body.
      equipped.current = beforeSet.current
        ? playerLook({ ...equipped.current, ...beforeSet.current })
        : changeSet(equipped.current);
      beforeSet.current = undefined;
    } else if (isSeparate(selected)) {
      equipped.current = changePiece(equipped.current, selected, true);
    } else if (isPlayerAccessory(selected)) {
      equipped.current = equipExplorer(equipped.current, selected.slot, "none");
    }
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
      avatar: { ...draft, ...look, skin: look.explorer.colors.skin, accessory: "none" },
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
  const catalog = (synced ? store.catalog : WARDROBE)
    .filter((item) => isPlayerItemFor(item, appearance.gender))
    .map((item) => (item.id === "salon-aether-short" ? { ...item, label: "Pirang Pendek" } : item));
  const hairCatalog = category === "hair" && (mode === "shop" || section === "closet");
  const hairSelected = selected?.slot === "hair";
  const showHairTool =
    hairCatalog ||
    hairSelected ||
    (mode === "customize" && section === "look" && lookTab === "hair");
  const ownedHair = catalog.filter((item) => item.slot === "hair" && owned(item));
  const available = catalog.filter((item) => categoryMatches(category, item.slot));
  const cards = mode === "shop" ? available : available.filter(owned);
  // Lead the mixed catalog with complete sets. Keep the order within each group.
  if (category === "all") {
    const order = [
      "set",
      "top",
      "bottom",
      "footwear",
      "hair",
      "eyewear",
      "neck",
      "bag",
      "back",
      "aura",
    ];
    cards.sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot));
  }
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
  const removable = selected && worn(selected);
  const itemActions = locked && selected && (
    <div className="appearance-footer-actions">
      <Button
        className="appearance-buy-button"
        aria-haspopup="dialog"
        aria-label="Beli"
        aria-describedby="appearance-stage-hint"
        onClick={requestPurchase}
        disabled={purchaseUnavailable}
      >
        <PurchaseAmount amount={selected.price} iconClassName="appearance-buy-money" />
      </Button>
    </div>
  );
  const previewName = fittingModel === "oguri" ? "Wanita" : "Pria";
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
          beforeSet.current = undefined;
          setMessage("Penampilan dikembalikan ke yang terakhir disimpan.");
        }}
        mode={mode}
        modelName={previewName}
        detail={
          <StudioDetail
            key={selected?.id ?? active}
            selected={selected}
            catalog={catalog}
            active={active}
            worn={worn}
            owned={owned}
            synced={synced}
            starter="Bawaan"
            skin={appearance.colors.skin}
          />
        }
        presets={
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
        }
        preview={
          <Suspense fallback={<p>Memuat karakter…</p>}>
            <AvatarPreview
              wardrobePreview
              avatar={draft}
              animation={previewAnimation}
              focusHair={showHairTool && closeUp}
            />
          </Suspense>
        }
        stageTool={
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
                <span>{label}</span>
              </button>
            ))}
          </nav>
        }
        stageAction={
          locked ? (
            itemActions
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
          store.error ? (
            <p className="wardrobe-status" data-error="true">
              Koleksi dan saldo belum tersinkron.{" "}
              {!store.busy && <button onClick={() => void store.load()}>Muat ulang</button>}
            </p>
          ) : (
            message ||
            (locked
              ? purchaseHint
              : ready && !locked && !saveEnabled
                ? "Ada item yang belum tersedia di koleksimu."
                : !profile.wardrobePresets
                  ? "Preset hanya tersimpan di perangkat ini."
                  : undefined)
          )
        }
      >
        <div className="appearance-wardrobe-options">
          {mode === "customize" && section === "emotes" ? (
            <AppearanceEmotes animation={previewAnimation} onChange={setPreviewAnimation} />
          ) : mode === "customize" && section === "look" ? (
            <div className="wardrobe-look">
              <ExplorerLookControls
                avatar={draft}
                appearance={appearance}
                onAppearance={(next) => {
                  if (next.gender !== equipped.current.gender) {
                    beforeSet.current = undefined;
                    setConfirm(null);
                    setSelected(null);
                    setMessage("");
                  }
                  equipped.current = playerLook(next);
                  set(equipped.current);
                }}
                valeriyStarter={fittingModel === "aether"}
                ownedHair={ownedHair}
                tab={lookTab}
                onTabChange={(tab) => {
                  setLookTab(tab);
                  setCloseUp(false);
                }}
                onHair={(id) => {
                  if (id === equippedHair.current) return;
                  const item = ownedHair.find((item) => item.id === id);
                  equipped.current = withHair(equipped.current, item);
                  equippedHair.current = id;
                  set(equipped.current);
                }}
              >
                <div className="wardrobe-colors">
                  <fieldset>
                    <legend>
                      Warna kulit <output>{appearance.colors.skin.toUpperCase()}</output>
                    </legend>
                    <div>
                      {skinTones.map((color) => {
                        const active = appearance.colors.skin === color;
                        return (
                          <button
                            key={color}
                            type="button"
                            aria-label={"Warna kulit " + color}
                            aria-pressed={active}
                            style={{ background: color }}
                            onClick={() => chooseSkin(color)}
                          >
                            {active && <Check size={21} strokeWidth={3} aria-hidden />}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                  <p>Warna kulit berlaku dari wajah hingga kaki.</p>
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
              <div
                className="wardrobe-scroll wardrobe-grid"
                data-category={category}
                key={category + mode}
              >
                {store.loading ? (
                  <p>Memuat koleksi…</p>
                ) : cards.length ? (
                  cards.map((item) => (
                    <button
                      className="wardrobe-card appearance-item"
                      key={item.id}
                      data-tier={item.tier}
                      data-slot={item.slot}
                      data-worn={synced && owned(item) && worn(item)}
                      title={
                        item.tier ? [item.label, CATALOG_TIERS[item.tier]].join(" · ") : undefined
                      }
                      aria-label={`Pilih ${item.label}`}
                      aria-description={
                        item.tier
                          ? CATALOG_TIERS[item.tier]
                          : item.wing && item.auraColor
                            ? "Aura sayap"
                            : undefined
                      }
                      aria-pressed={selected?.id === item.id}
                      disabled={store.busy || saving}
                      onClick={() => select(item)}
                    >
                      <span className="appearance-item-art">
                        <img loading="lazy" src={thumbnail(item)} alt={item.label} />
                        {item.wing && item.auraColor && (
                          <span className="appearance-aura-badge" title="Aura">
                            <Orbit size={14} aria-hidden />
                          </span>
                        )}
                        {synced && owned(item) && worn(item) && (
                          <span className="wardrobe-mark" aria-hidden>
                            <Check />
                          </span>
                        )}
                      </span>
                      <span className="studio-item-label">
                        <strong>{item.label}</strong>
                        {!synced ? (
                          <span className="appearance-item-status">Pratinjau</span>
                        ) : owned(item) ? (
                          <span className="appearance-item-status">
                            {worn(item) ? "Terpasang" : mode === "shop" ? "Dimiliki" : "Tersimpan"}
                          </span>
                        ) : (
                          <KasPrice amount={item.price} />
                        )}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="wardrobe-empty">
                    {available.length
                      ? "Koleksimu masih kosong. Lihat pilihan di Toko."
                      : "Belum ada item di kategori ini."}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </AppearanceStudio>
      {confirm && (
        <PurchaseConfirmation
          className="appearance-purchase-modal"
          total={confirm.item.price}
          busy={store.busy}
          disabled={!synced || store.loading || balance < confirm.item.price}
          error={store.error}
          summary={
            store.busy
              ? "Menunggu konfirmasi…"
              : `${walletName} ${rupiah(confirm.balance)} · Sisa ${rupiah(confirm.balance - confirm.item.price)}`
          }
          onClose={() => setConfirm(null)}
          onPay={async () => {
            if (await store.buy(confirm.item, confirm.requestId)) {
              select(confirm.item);
              setConfirm(null);
            }
          }}
        >
          <figure
            className="appearance-order-item"
            data-tier={confirm.item.tier}
            data-slot={confirm.item.slot}
          >
            <img src={thumbnail(confirm.item)} alt="" />
            <figcaption>
              {confirm.item.label}
              {confirm.item.tier && <span>{CATALOG_TIERS[confirm.item.tier]}</span>}
            </figcaption>
          </figure>
          <p>Item tetap di koleksi meski perubahan penampilan dibatalkan.</p>
        </PurchaseConfirmation>
      )}
    </>
  );
}
