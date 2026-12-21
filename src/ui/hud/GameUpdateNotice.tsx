import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { watchGameVersion, type GameUpdate } from "@/lib/game-version";
import { useGameUi } from "@/state/game-ui-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import "./game-update-notice.css";

// Keep "Nanti" across HUD remounts in this tab, including camera and channel changes.
let deferredVersion: string | null = null;
const labels = { new: "Baru", fix: "Perbaikan", info: "Info" };

export function GameUpdateNotice({ visible }: { visible: boolean }) {
  const [update, setUpdate] = useState<GameUpdate | null>(null);
  const blocked = useGameUi((s) => s.traveling || s.panels > 0 || s.portrait);
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    return watchGameVersion((next) => setUpdate(next?.version === deferredVersion ? null : next));
  }, []);

  if (!visible || blocked || !update) return null;
  const { version, notes } = update;
  return (
    <section
      className="game-update-notice game-light game-light-card"
      aria-label="Pembaruan game"
      data-notes={notes.length > 0 || undefined}
      data-hud-control
      data-ui-panel
    >
      <div role="status">
        <strong>Pembaruan tersedia!</strong>
        {notes.length ? (
          <ul key={version} aria-label="Perubahan di versi terbaru" tabIndex={0}>
            {notes.map(({ kind, text }) => (
              <li key={`${kind}:${text}`}>
                <span data-kind={kind}>{labels[kind]}</span>
                {text}
              </li>
            ))}
          </ul>
        ) : (
          "Muat ulang game untuk memakai versi terbaru."
        )}
      </div>
      <GameButton
        className="game-button-soft"
        onClick={() => {
          deferredVersion = version;
          setUpdate(null);
        }}
      >
        Nanti
      </GameButton>
      <GameButton onClick={() => window.location.reload()}>
        <RefreshCw size={16} aria-hidden />
        Perbarui Sekarang
      </GameButton>
    </section>
  );
}
