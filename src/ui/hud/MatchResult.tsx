import { useEffect, useState, type ReactNode } from "react";
import { Handshake, Trophy } from "lucide-react";
import { GameModal, useGamePanelLock } from "@/ui/game-ui/GamePanel";
import { QuestConfetti } from "@/ui/quests/QuestConfetti";
import { RESULT_DELAY } from "@/game/venues/celebration";
import "./match-result.css";

function FinalScene({ title, elapsed }: { title: string; elapsed: number }) {
  useGamePanelLock();
  return (
    <div
      className="match-finale"
      data-hud-control
      role="status"
      style={{ animationDelay: -elapsed + "ms" }}
    >
      <strong>
        <Trophy size={19} aria-hidden />
        {title}
      </strong>
      <span>
        <Handshake size={21} aria-hidden />
        Terima kasih sudah bermain!
      </span>
    </div>
  );
}

export function MatchResult({
  started,
  won,
  title,
  subtitle,
  close,
  children,
  footer,
}: {
  started: number;
  won: boolean;
  title: string;
  subtitle: string;
  close: () => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  const [elapsed] = useState(() => performance.now() - started);
  const [show, setShow] = useState(elapsed >= RESULT_DELAY);
  useEffect(() => {
    if (show) return;
    const timer = window.setTimeout(() => setShow(true), RESULT_DELAY - elapsed);
    return () => window.clearTimeout(timer);
  }, [show, elapsed]);
  if (!show) return <FinalScene title={title} elapsed={elapsed} />;
  return (
    <>
      <GameModal
        title={title}
        subtitle={subtitle}
        onClose={close}
        className="game-light visit-modal court-modal match-result"
        footer={footer}
      >
        {children}
      </GameModal>
      {won && elapsed < RESULT_DELAY && (
        <QuestConfetti trigger={started} modalSelector=".match-result" />
      )}
    </>
  );
}
