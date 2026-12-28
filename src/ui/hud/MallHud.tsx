import { ShoppingBag, X } from "lucide-react";
import { useEffect, useState } from "react";
import { DRINK_SECONDS } from "@/game/avatar/social-clips";
import { finishFitting } from "@/game/mall/actions";
import { inMall } from "@/game/mall/layout";
import { setLocalSocialAnim } from "@/game/social/social-actions";
import { HAIR_STYLES } from "@/identity/avatar";
import { npcExplorerLook } from "@/identity/characters";
import { normalizeExplorer } from "@/identity/explorer";
import { useProfile } from "@/identity/profile-store";
import {
  itemOwned,
  SLOT_LABELS,
  WARDROBE,
  WARDROBE_SLOTS,
  type WardrobeItem,
} from "@/identity/wardrobe";
import { useWardrobe } from "@/identity/wardrobe-store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { NpcDialogueShell } from "@/ui/dialogue/NpcDialogueShell";
import { GameButton, GameIconButton, GameModal } from "@/ui/game-ui/GamePanel";
import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { HudBalance } from "./HudBalance";
import "./mall.css";

function close() {
  useHud.getState().setSheet(null);
}

function Barista() {
  return (
    <NpcDialogueShell
      name="Lia"
      role="Barista"
      avatar={npcExplorerLook("npc-ci-lia")!}
      onClose={close}
      footer={
        <div className="npc-dialogue-actions">
          <button type="button" className="npc-dialogue-secondary" onClick={close}>
            Tidak
          </button>
          <button
            type="button"
            className="npc-dialogue-next"
            onClick={() => {
              close();
              setLocalSocialAnim("Drink", DRINK_SECONDS * 1000);
            }}
          >
            Mau
          </button>
        </div>
      }
    >
      <p className="npc-dialogue-line">
        Selamat datang di Kopi Cung! Mau coba es kopi susu gratis?
      </p>
    </NpcDialogueShell>
  );
}

function Basket({ open }: { open: boolean }) {
  const { profile, appearanceDraft: draft, updateAppearance, save, saving, error } = useProfile();
  const store = useWardrobe();
  const [confirm, setConfirm] = useState<{ item: WardrobeItem; request: string } | null>(null);
  if (!draft || !profile) return null;
  const before = normalizeExplorer(profile.avatar.explorer),
    after = normalizeExplorer(draft.explorer);
  const synced = store.account === profile.id && !store.loading && !!store.kas;
  const rows = WARDROBE_SLOTS.filter((slot) => before[slot] !== after[slot]).map((slot) => {
    const id = after[slot],
      item = store.catalog.find((w) => w.id === id && w.slot === slot);
    const owned =
      id === "none" || !!(synced && item && itemOwned(item, store.owned, store.catalog));
    const name =
      id === "none"
        ? "Lepas " + SLOT_LABELS[slot]
        : (item?.label ?? WARDROBE.find((w) => w.id === id)?.label);
    return { slot, name, item, owned };
  });
  const hair = draft.hair !== profile.avatar.hair;
  const count = rows.length + Number(hair);
  const total = rows.reduce((sum, row) => sum + (row.owned ? 0 : (row.item?.price ?? 0)), 0);
  const ready = rows.every((row) => row.owned);
  const busy = store.busy || saving;
  const balance = store.kas?.cash ?? store.kas?.savings;
  const savings = store.kas?.cash === null;
  const cancel = () => {
    finishFitting();
    close();
  };
  if (!open)
    return (
      <GameButton
        className="mall-basket"
        data-hud-control
        aria-label="Buka tas belanja"
        onClick={() => useHud.getState().setSheet("mall-bag")}
      >
        <ShoppingBag aria-hidden size={20} />
        {count > 0 ? count : "Tas"}
        {total > 0 && synced && <PurchaseAmount amount={total} />}
      </GameButton>
    );
  const purchase = confirm?.item;
  return (
    <GameModal
      className="game-light mall-sheet"
      title={purchase ? "Konfirmasi pembelian" : "Tas belanja"}
      onClose={() => {
        if (!busy) {
          if (confirm) setConfirm(null);
          else close();
        }
      }}
      headerAccessory={<HudBalance kind={savings ? "savings" : "kas"} value={balance} />}
      footer={
        confirm ? (
          <>
            <GameButton
              disabled={busy}
              className="game-button-soft"
              onClick={() => setConfirm(null)}
            >
              Kembali
            </GameButton>
            <GameButton
              disabled={busy || !synced || balance == null || balance < confirm.item.price}
              onClick={async () => {
                if (await store.buy(confirm.item, confirm.request)) setConfirm(null);
              }}
            >
              Beli <PurchaseAmount amount={confirm.item.price} />
            </GameButton>
          </>
        ) : (
          <>
            <GameButton disabled={busy} className="game-button-soft" onClick={cancel}>
              Batal mencoba
            </GameButton>
            <GameButton
              disabled={!ready || busy || !count}
              onClick={async () => {
                if (
                  !(await save({
                    avatar: draft,
                    ...(profile.equippedCharacter ? { equippedCharacter: null } : {}),
                  }))
                )
                  cancel();
              }}
            >
              Simpan penampilan
            </GameButton>
          </>
        )
      }
    >
      {purchase && balance != null ? (
        <div className="mall-review">
          <strong>{purchase.label}</strong>
          <p>
            {savings ? "Tabungan modal" : "Kas usaha"}{" "}
            {balance >= purchase.price
              ? "Rp" +
                balance.toLocaleString("id-ID") +
                " → Rp" +
                (balance - purchase.price).toLocaleString("id-ID")
              : "kurang Rp" + (purchase.price - balance).toLocaleString("id-ID")}
          </p>
          <p>Barang langsung masuk ke koleksimu setelah dibeli.</p>
        </div>
      ) : (
        <>
          <p>
            {!count
              ? "Kamu sudah memakai pilihan ini."
              : !ready
                ? "Beli atau hapus barang yang belum kamu miliki sebelum menyimpan."
                : profile.equippedCharacter
                  ? "Menyimpan akan mengganti karakter aktif dengan avatarmu."
                  : "Simpan untuk tetap memakai pilihan ini setelah keluar mal."}
          </p>
          {hair && (
            <div className="mall-row">
              <strong>Rambut {HAIR_STYLES.find((h) => h.id === draft.hair)?.label}</strong>Gratis
              <GameIconButton
                label="Batalkan gaya rambut"
                disabled={busy}
                onClick={() => updateAppearance("hair", profile.avatar.hair)}
              >
                <X />
              </GameIconButton>
            </div>
          )}
          {rows.map(({ slot, name, item, owned }) => (
            <div className="mall-row" key={slot}>
              <strong>{name}</strong>
              {owned ? (
                <span>{item?.price ? "Dimiliki" : "Gratis"}</span>
              ) : !synced || !item ? (
                <span>{store.loading ? "Memuat…" : "Belum tersedia"}</span>
              ) : (
                <GameButton
                  aria-label={"Beli " + name}
                  disabled={busy}
                  onClick={() => setConfirm({ item, request: crypto.randomUUID() })}
                >
                  <PurchaseAmount amount={item.price} />
                </GameButton>
              )}
              <GameIconButton
                label={"Batalkan " + name}
                disabled={busy}
                onClick={() =>
                  updateAppearance(
                    "explorer",
                    normalizeExplorer({
                      ...after,
                      [slot]: before[slot],
                      colors: slot === "back" ? before.colors : after.colors,
                    }),
                  )
                }
              >
                <X />
              </GameIconButton>
            </div>
          ))}
          {synced && balance != null && total > balance && (
            <p>
              {savings ? "Tabungan modal" : "Kas usaha"} kurang Rp
              {(total - balance).toLocaleString("id-ID")} untuk membeli semua pilihan.
            </p>
          )}
          {!synced && !store.loading && (
            <GameButton onClick={store.load}>Muat ulang katalog</GameButton>
          )}
        </>
      )}
      {(store.error || error) && <p role="alert">{store.error || error}</p>}
    </GameModal>
  );
}

export function MallHud() {
  const fitting = useHud((s) => s.mallFitting);
  const sheet = useHud((s) => s.sheet);
  const inside = useGame((s) => inMall(...s.playerPos));
  const playing = useGame((s) => s.overlay === "none");
  const draft = useProfile((s) => !!s.appearanceDraft);
  useEffect(() => {
    const unsubscribe = useHud.subscribe(({ sheet }) => {
      if (sheet === "appearance" || sheet === "shop" || sheet === "profile") finishFitting();
    });
    return () => {
      unsubscribe();
      finishFitting();
    };
  }, []);
  useEffect(() => {
    if (!inside || !draft) {
      if (fitting) finishFitting();
      if (sheet === "mall-bag" || (!inside && sheet === "mall-cafe")) close();
    }
  }, [inside, draft, fitting, sheet]);
  if (!inside) return null;
  if (sheet === "mall-cafe") return <Barista />;
  return fitting && (sheet === "mall-bag" || (!sheet && playing)) ? (
    <Basket open={sheet === "mall-bag"} />
  ) : null;
}
