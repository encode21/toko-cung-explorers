import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { useNewcomer } from "@/game/companion/newcomer";
import { collect, readyRewards } from "@/game/journey/reward";
import { useStory } from "@/game/story/store";
import { useWarung } from "@/game/warung/store";
import { useWorldMissions } from "@/game/world-missions/store";
import { useNpcConversation } from "@/hooks/use-npc-conversation";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { useHudClear } from "./use-hud-clear";
import "./reward-notice.css";

const SHOW_MS = 8000;
// Kept across HUD remounts. A goal is announced once; it stays claimable in its own menu.
const announced = new Set<string>();

/** Past the newcomer phase a finished goal gets one passing line. The game goes on behind it. */
export function RewardNotice({ visible }: { visible: boolean }) {
  const newcomer = useNewcomer();
  const board = useWorldMissions((s) => s.board);
  const story = useStory((s) => s.data);
  const chapter = useWarung((s) => s.data?.story);
  // The order card needs this spot on a phone, and packing is timed.
  const packing = useWarung((s) => !!s.order);
  const serving = useWarung((s) => s.serviceView);
  const sheet = useHud((s) => s.sheet);
  const overlay = useGame((s) => s.overlay);
  const talking = useNpcConversation();
  const clear = useHudClear();
  const [busy, setBusy] = useState(false);
  const [, refresh] = useState(0);
  const rewards = !newcomer && board?.journey ? readyRewards(board, story, chapter) : [];
  const reward = rewards.find((r) => !announced.has(r.key));
  const shown =
    visible && clear && !packing && !sheet && !talking && overlay === "none" ? reward : undefined;
  const key = shown?.key;
  // Letting one pass lets the whole backlog pass, instead of showing it one by one.
  const all = rewards.map((r) => r.key).join("|");

  useEffect(() => {
    if (!key || busy) return;
    const timer = window.setTimeout(() => {
      all.split("|").forEach((k) => announced.add(k));
      refresh((n) => n + 1);
    }, SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [key, busy, all]);

  if (!shown) return null;
  return (
    <section
      key={shown.key}
      className="reward-notice game-light game-light-card"
      aria-label="Misi tercapai"
      data-serving={serving || undefined}
      data-hud-control
      data-ui-panel
    >
      <Star aria-hidden fill="#ffbf28" color="#db8520" />
      <p role="status">
        <strong>
          Misi tercapai <b>{shown.amount}</b>
        </strong>
        <span>{shown.label}</span>
      </p>
      <GameButton
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const left = await collect(shown);
          setBusy(false);
          announced.add(shown.key);
          useGame
            .getState()
            .setToast(
              left.some((r) => r.key === shown.key)
                ? "Hadiah belum bisa diambil. Coba lagi dari menu Misi."
                : `Hadiah misi · ${shown.amount}`,
            );
        }}
      >
        {busy ? "Mengambil…" : "Ambil"}
      </GameButton>
    </section>
  );
}
