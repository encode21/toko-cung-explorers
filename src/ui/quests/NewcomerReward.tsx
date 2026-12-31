import { useEffect, useState } from "react";
import { Compass, Sparkles, Star, Trophy } from "lucide-react";
import { useNewcomer } from "@/game/companion/newcomer";
import { goalGuide } from "@/game/journey/guide";
import { markPhase, phaseRose } from "@/game/journey/phase";
import { collect, readyRewards, type GoalReward } from "@/game/journey/reward";
import { startGuideAction } from "@/game/story/guide-action";
import { useStory } from "@/game/story/store";
import { isOwnWarung, useWarung } from "@/game/warung/store";
import { useWorldMissions } from "@/game/world-missions/store";
import { useNpcConversation } from "@/hooks/use-npc-conversation";
import { useProfile } from "@/identity/profile-store";
import { useGame } from "@/state/game-store";
import { useGameUi } from "@/state/game-ui-store";
import { useHud } from "@/state/hud-store";
import { GameModal } from "@/ui/game-ui/GamePanel";
import { QuestConfetti } from "./QuestConfetti";
import "./quest-complete.css";
import "@/game/prolog/prolog-completion.css";

const number = (n: number) => n.toLocaleString("id-ID");

/**
 * The big moments. Newcomers collect a finished goal wherever they are, also behind the counter, then see
 * the next one; everyone gets the card for a new journey phase. Later goals use the small RewardNotice.
 */
export function NewcomerReward({ visible }: { visible: boolean }) {
  const newcomer = useNewcomer();
  const board = useWorldMissions((s) => s.board);
  const story = useStory((s) => s.data);
  const chapter = useWarung((s) => s.data?.story);
  // Never over a bag being packed: that one is timed.
  const packing = useWarung((s) => !!s.order);
  const sheet = useHud((s) => s.sheet);
  const overlay = useGame((s) => s.overlay);
  const blocked = useGameUi((s) => s.panels > 0 || s.portrait || s.traveling);
  const talking = useNpcConversation();
  // The offered reward is kept here, so the card stays put while its claim refreshes the board.
  const [step, setStep] = useState<GoalReward | "phase" | "next" | null>(null);
  const [later, setLater] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // The prolog has its own guidance; `journey` appears once it is done.
  const journey = board?.journey;
  const main = journey?.main;
  const phase = journey?.phase;
  const uid = useProfile((s) => s.profile?.id);
  const [risen, setRisen] = useState(false);
  useEffect(() => setRisen(!!uid && !!phase && phaseRose(uid, phase)), [uid, phase]);
  const ready = newcomer && main ? readyRewards(board, story, chapter)[0] : undefined;
  const key = ready?.key ?? "";
  const calm = visible && !packing && !sheet && !blocked && !talking && overlay === "none";

  useEffect(() => {
    // A new phase also stands in for "next": its own card leads there.
    if (risen && (!step || step === "next") && calm) setStep("phase");
    else if (!step && ready && key !== later && calm) {
      setFailed(false);
      setStep(ready);
    }
    // Claimed from another screen meanwhile.
    if (step && typeof step === "object" && !busy && step.key !== key) setStep(null);
  }, [step, risen, ready, key, later, calm, busy]);

  if (!step || !journey || !main) return null;
  const close = () => {
    setLater(key);
    setStep(null);
  };

  if (step === "phase") {
    const seen = (then: "next" | null) => {
      if (uid) markPhase(uid, journey.phase);
      setRisen(false);
      setStep(then);
    };
    return (
      <>
        <GameModal
          title="Naik babak!"
          className="quest-complete-modal"
          bodyClassName="quest-complete-body"
          onClose={() => seen(null)}
          footer={
            <button type="button" className="quest-complete-confirm" onClick={() => seen("next")}>
              Lanjut
            </button>
          }
        >
          <div className="newcomer-reward">
            <div className="quest-complete-star newcomer-reward-star" aria-hidden>
              <Trophy fill="#ffbf28" color="#db8520" />
              <Sparkles className="quest-complete-sparkle" fill="currentColor" strokeWidth={0} />
            </div>
            <strong className="quest-complete-amount">{journey.name}</strong>
          </div>
          <p className="quest-complete-message">
            Selamat! Kamu masuk babak {journey.phase} dari {journey.phases}
            {journey.next ? (
              <>
                . Berikutnya: <strong>{journey.next}</strong>.
              </>
            ) : (
              ", puncak perjalananmu."
            )}
          </p>
        </GameModal>
        <QuestConfetti trigger={journey.phase} />
      </>
    );
  }

  if (step !== "next") {
    const reward = step;
    return (
      <>
        <GameModal
          title="Misi tercapai!"
          className="quest-complete-modal prolog-complete-modal"
          bodyClassName="quest-complete-body"
          onClose={close}
          footer={
            <>
              <button type="button" className="prolog-complete-later" onClick={close}>
                Nanti
              </button>
              <button
                type="button"
                className="quest-complete-confirm"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setFailed(false);
                  const left = await collect(reward);
                  setBusy(false);
                  // Another finished goal is offered first, and a failed claim stays open.
                  if (left.some((r) => r.key === reward.key)) setFailed(true);
                  else setStep(left.length ? null : "next");
                }}
              >
                {busy ? "Mengambil…" : "Ambil hadiah"}
              </button>
            </>
          }
        >
          <div className="newcomer-reward">
            <div className="quest-complete-star newcomer-reward-star" aria-hidden>
              <Star fill="#ffbf28" color="#db8520" />
              <Sparkles className="quest-complete-sparkle" fill="currentColor" strokeWidth={0} />
            </div>
            <strong className="quest-complete-amount">{reward.amount}</strong>
          </div>
          <p className="quest-complete-message">
            Selamat! Kamu menyelesaikan <strong>{reward.label}</strong>.
          </p>
          {failed && (
            <p className="quest-complete-message" role="alert">
              Hadiah belum bisa diambil. Coba lagi.
            </p>
          )}
        </GameModal>
        <QuestConfetti key={reward.key} trigger={1} />
      </>
    );
  }

  // Already behind the own counter: nothing to look up, just keep serving.
  const serving =
    !!useWarung.getState().inside &&
    isOwnWarung() &&
    /^(serve|review_5|visit)/.test(main.metric ?? "");
  const guide = serving ? null : goalGuide(main);
  return (
    <GameModal
      title="Misi berikutnya"
      className={`quest-complete-modal${guide ? " prolog-complete-modal" : ""}`}
      bodyClassName="quest-complete-body"
      onClose={close}
      footer={
        <>
          {guide && (
            <button type="button" className="prolog-complete-later" onClick={close}>
              Nanti
            </button>
          )}
          <button
            type="button"
            className="quest-complete-confirm"
            onClick={() => {
              close();
              if (guide) startGuideAction(guide);
            }}
          >
            {guide ? guide.label : serving ? "Lanjut melayani" : "Siap!"}
          </button>
        </>
      }
    >
      <Compass className="prolog-complete-icon" aria-hidden />
      <p className="prolog-complete-message">
        <strong>{main.label}</strong>
        {main.target > 1 && `${number(main.progress)}/${number(main.target)} · `}
        {guide?.help ?? main.why}
      </p>
    </GameModal>
  );
}
