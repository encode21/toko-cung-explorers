import { useEffect, useMemo, useState } from "react";
import { Check, Fish, Star } from "lucide-react";
import type { FishingInventory } from "@/game/fishing/model";
import { homeItem, type Placement } from "@/game/home/design";
import { useHomeDesign } from "@/game/home/design-store";
import { useProfile } from "@/identity/profile-store";
import { connectionId, useChannels } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { FishIcon } from "./FishIcon";
import "./fishing.css";
import "./home-aquarium.css";

function FishChoices({
  moving,
  capacity,
  close,
}: {
  moving: Placement;
  capacity: number;
  close: () => void;
}) {
  const account = useProfile((s) => s.profile?.id);
  const room = useChannels((s) => s.lease?.channel);
  const placements = useHomeDesign((s) => s.placements);
  const [data, setData] = useState<FishingInventory | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [draft, setDraft] = useState(moving.catchIds ?? []);

  useEffect(() => {
    setData(null);
    setFailed(false);
    if (!account || !room) return;
    let current = true;
    void worldRequest<FishingInventory>("fishing", { action: "inventory", room, connectionId })
      .then((snapshot) => {
        if (!current) return;
        if (!Array.isArray(snapshot.inventory) || !Array.isArray(snapshot.fish))
          throw new Error("Tas belum tersedia.");
        setData(snapshot);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [account, room, attempt]);

  // Use the current layout, including unsaved moves between aquariums.
  const used = new Set(
    placements.filter((p) => p.id !== moving.id).flatMap((p) => p.catchIds ?? []),
  );
  // Put the aquarium's original occupants first without shifting cards after each tap.
  const choices = useMemo(() => {
    const pinned = new Set(moving.catchIds);
    return [...(data?.inventory ?? [])].sort(
      (a, b) => Number(pinned.has(b.id)) - Number(pinned.has(a.id)),
    );
  }, [data, moving.catchIds]);
  const bag = new Map(choices.map((f) => [f.id, f]));
  const species = new Map(data?.fish.map((f) => [f.id, f.name]));
  const selected = draft.filter((id) => bag.has(id) && !used.has(id));
  const full = selected.length >= capacity;

  function apply() {
    const state = useHomeDesign.getState();
    if (
      !data ||
      state.busy ||
      state.moving?.id !== moving.id ||
      state.moving.itemId !== moving.itemId
    )
      return;
    const piece = { ...state.moving };
    if (selected.length) piece.catchIds = selected;
    else delete piece.catchIds;
    const displayFish = { ...state.displayFish };
    for (const id of selected) {
      const { fishId, tier, sizeCm } = bag.get(id)!;
      displayFish[id] = { fishId, tier, sizeCm };
    }
    useHomeDesign.setState({ moving: piece, displayFish });
    close();
  }

  return (
    <GameModal
      title="Pilih ikan"
      className="game-light house-dialog house-aquarium-dialog"
      onClose={close}
      headerAccessory={
        <span className="house-aquarium-count" role="status">
          <Fish size={18} aria-hidden />
          {data ? selected.length : draft.length}/{capacity}
        </span>
      }
      footer={
        data && (
          <>
            <GameButton disabled={!selected.length} onClick={() => setDraft([])}>
              Kosongkan
            </GameButton>
            <GameButton className="house-primary" onClick={apply}>
              <Check size={18} aria-hidden /> Terapkan
            </GameButton>
          </>
        )
      }
    >
      {!account || !room ? (
        <p role="status">Masuk ke channel dunia untuk membuka tas.</p>
      ) : failed ? (
        <div role="alert">
          <p>Tas ikan belum bisa dibuka.</p>
          <GameButton onClick={() => retry((n) => n + 1)}>Coba lagi</GameButton>
        </div>
      ) : !data ? (
        <p role="status">Memuat isi tas…</p>
      ) : !bag.size ? (
        <p>Belum ada ikan di tas. Kamu bisa memasang akuarium kosong.</p>
      ) : (
        <div className="house-aquarium-list">
          {choices.map((f) => {
            const checked = selected.includes(f.id);
            const elsewhere = used.has(f.id);
            return (
              <button
                type="button"
                key={f.id}
                data-catch-id={f.id}
                aria-pressed={checked}
                disabled={elsewhere || (full && !checked)}
                onClick={() =>
                  setDraft(checked ? selected.filter((id) => id !== f.id) : [...selected, f.id])
                }
              >
                <strong>{species.get(f.fishId) ?? f.fishId}</strong>
                <span className="fish-disc" data-tier={f.tier}>
                  <FishIcon id={f.fishId} />
                  {f.favorite && <Star size={18} aria-label="Favorit" />}
                  {checked && <Check size={22} aria-hidden />}
                </span>
                <span>
                  {f.sizeCm.toFixed(1)} cm · {f.tier}
                </span>
                {elsewhere && <small>Di akuarium lain</small>}
              </button>
            );
          })}
        </div>
      )}
    </GameModal>
  );
}

export function HomeAquariumPicker({ moving }: { moving: Placement }) {
  const [open, setOpen] = useState(false);
  const capacity = homeItem(moving.itemId)?.aquarium;
  if (!capacity) return null;
  const count = moving.catchIds?.length ?? 0;
  return (
    <>
      <GameButton
        className="house-stand-button house-aquarium-button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        <Fish size={18} aria-hidden />
        {count ? "Atur ikan" : "Isi ikan"}{" "}
        <span>
          {count}/{capacity}
        </span>
      </GameButton>
      {open && <FishChoices moving={moving} capacity={capacity} close={() => setOpen(false)} />}
    </>
  );
}
