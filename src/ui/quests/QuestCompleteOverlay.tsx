import { GameModal } from "@/ui/game-ui/GamePanel";
import { formatMissionTime, useQuestCompletion } from "@/game/core/completion-store";
import { Clock3, Sparkles, Star } from "lucide-react";
import { QuestConfetti } from "./QuestConfetti";
import "./quest-complete.css";

/** Celebrate the confirmed quest reward; dismissing never claims it a second time. */
export function QuestCompleteOverlay() {
  const result = useQuestCompletion((s) => s.result);
  const dismiss = useQuestCompletion((s) => s.dismiss);

  if (!result) return null;

  const totalXp = result.xpAwarded + result.clueXp;
  const formatNumber = (value: number) => value.toLocaleString("id-ID");

  return (
    <>
      <GameModal
        title="Kerja Sambilan Selesai"
        onClose={dismiss}
        className="quest-complete-modal"
        bodyClassName="quest-complete-body"
        footer={
          <button type="button" className="quest-complete-confirm" onClick={dismiss}>
            Ok
          </button>
        }
      >
        <dl className="quest-complete-reward">
          <dt className="sr-only">XP diterima</dt>
          <dd>
            <div className="quest-complete-star" aria-hidden>
              <Star fill="#ffbf28" color="#db8520" />
              <Sparkles className="quest-complete-sparkle" fill="currentColor" strokeWidth={0} />
            </div>
            <strong className="quest-complete-amount">+{formatNumber(totalXp)} XP</strong>
          </dd>
        </dl>
        <p className="quest-complete-message">
          Kamu berhasil menyelesaikan <strong>{result.title}</strong>!
        </p>
        <dl className="quest-complete-stats">
          <div>
            <dt>
              <Clock3 aria-hidden /> Waktu
            </dt>
            <dd>{formatMissionTime(result.durationSeconds)}</dd>
          </div>
        </dl>
        {result.clueXp > 0 && (
          <p className="quest-complete-xp-detail">
            {formatNumber(result.clueXp)} XP jejak + {formatNumber(result.xpAwarded)} XP chapter
          </p>
        )}
      </GameModal>
      <QuestConfetti trigger={result} />
    </>
  );
}
