import { useEffect, useState } from "react";
import {
  CARD_MESSAGE_MAX,
  CARD_MESSAGES,
  christmasCaption,
  renderChristmasCard,
} from "@/game/share/christmas-card";
import { shareResultCard } from "@/game/share/result-card";
import { useProfile } from "@/identity/profile-store";
import { useNet } from "@/net/net-store";
import { useGame } from "@/state/game-store";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import "./share-card.css";
import "./christmas-card.css";

/** Pick or write a greeting under the photo, then share the framed picture. */
export function ChristmasCard({ photo, onClose }: { photo: string; onClose: () => void }) {
  const [message, setMessage] = useState<string>(CARD_MESSAGES[0]);
  const [card, setCard] = useState<{ file: File; url: string; message: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [sharing, setSharing] = useState(false);
  const profile = useProfile((s) => s.profile?.displayName);
  const guest = useNet((s) => s.name);
  const from = profile || guest || "Explorer";
  const text = message.trim() || CARD_MESSAGES[0];

  // Render before the tap so navigator.share keeps the user's activation.
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      renderChristmasCard(photo, { message: text, from }).then(
        (blob) => {
          if (!alive) return;
          setFailed(false);
          setCard({
            file: new File([blob], "kartu-natal-toko-cung-world.png", { type: "image/png" }),
            url: URL.createObjectURL(blob),
            message: text,
          });
        },
        () => alive && setFailed(true),
      );
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [photo, text, from]);
  useEffect(() => () => void (card && URL.revokeObjectURL(card.url)), [card]);

  // Typing redraws the card; never hand over the previous wording.
  const ready = card?.message === text;
  function save() {
    if (!card) return;
    const link = document.createElement("a");
    link.href = card.url;
    link.download = card.file.name;
    link.click();
    useGame.getState().setToast("Kartu Natal tersimpan di perangkatmu.");
  }
  async function share() {
    if (!card || sharing) return;
    setSharing(true);
    const toast = useGame.getState().setToast;
    try {
      const result = await shareResultCard(card.file, christmasCaption(card.message));
      if (result.startsWith("downloaded")) toast("Kartu Natal tersimpan. Siap dibagikan!");
    } catch {
      toast("Kartu belum bisa dibagikan. Coba lagi.");
    } finally {
      setSharing(false);
    }
  }

  return (
    <GameModal
      title="Kartu Natal"
      className="share-result-sheet christmas-card-sheet"
      bodyClassName="share-result-body"
      onClose={onClose}
    >
      <div className="share-card" aria-busy={!card && !failed}>
        {card ? (
          <img src={card.url} alt={`Kartu Natal: ${card.message}`} />
        ) : (
          <p className="share-card-placeholder" role="status">
            {failed ? "Kartu belum bisa dibuat. Ambil ulang fotonya." : "Menyiapkan kartu…"}
          </p>
        )}
      </div>
      <div className="christmas-card-form">
        <div role="group" aria-label="Pilihan ucapan">
          {CARD_MESSAGES.map((choice) => (
            <button
              key={choice}
              type="button"
              aria-pressed={text === choice}
              onClick={() => setMessage(choice)}
            >
              {choice}
            </button>
          ))}
        </div>
        <label>
          Tulis ucapanmu
          <textarea
            rows={2}
            maxLength={CARD_MESSAGE_MAX}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
          />
        </label>
        <div className="share-card-actions">
          <GameButton className="share-card-copy" disabled={!ready} onClick={save}>
            Simpan
          </GameButton>
          <GameButton
            className="share-card-submit"
            disabled={!ready || sharing}
            onClick={() => void share()}
          >
            {sharing ? "Membagikan…" : "Bagikan"}
          </GameButton>
        </div>
      </div>
    </GameModal>
  );
}
