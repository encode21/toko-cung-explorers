import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { watchGameVersion } from "@/lib/game-version";
import { useGameUi } from "@/state/game-ui-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import "./game-update-notice.css";

// Keep "Nanti" across HUD remounts in this tab, including camera and channel changes.
let deferredVersion: string | null = null;

export function GameUpdateNotice({ visible }: { visible: boolean }) {
  const [version, setVersion] = useState<string | null>(null);
  const blocked = useGameUi((s) => s.traveling || s.panels > 0 || s.portrait);
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    return watchGameVersion((next) => setVersion(next === deferredVersion ? null : next));
  }, []);

  if (!visible || blocked || !version) return null;
  return (
    <section
      className="game-update-notice game-light game-light-card"
      aria-label="Pembaruan game"
      data-hud-control
      data-ui-panel
    >
      <span role="status">
        <strong>Pembaruan tersedia!</strong>
        Muat ulang game untuk memakai versi terbaru.
      </span>
      <GameButton
        className="game-button-soft"
        onClick={() => {
          deferredVersion = version;
          setVersion(null);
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
