import { useEffect, useState } from "react";
import { Star, Timer } from "lucide-react";
import { playCue } from "@/game/audio/sound-palette";
import { hallAt } from "@/game/entertainment/layout";
import { rack, roll, useBowling } from "@/game/entertainment/bowling";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameButton, GameModal, GamePanel } from "@/ui/game-ui/GamePanel";
import "./entertainment.css";

function closeGame() {
  useHud.getState().setSheet(null);
}

function Arcade() {
  const [end, setEnd] = useState(0);
  const [seconds, setSeconds] = useState(20);
  const [star, setStar] = useState(4);
  const [score, setScore] = useState(0);
  const playing = !!end && seconds > 0;
  function start() {
    setStar(Math.floor(Math.random() * 9));
    setEnd(performance.now() + 20000);
    setScore(0);
    setSeconds(20);
  }
  function hit(i: number) {
    if (!playing || performance.now() >= end || star !== i) return;
    playCue("scan", 0.45);
    setScore((s) => s + 1);
    setStar((i + 1 + Math.floor(Math.random() * 8)) % 9);
  }
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => setSeconds(Math.max(0, Math.ceil((end - performance.now()) / 1000))),
      100,
    );
    return () => clearInterval(timer);
  }, [end, playing]);
  return (
    <GameModal title="Bintang Kilat" className="game-light arcade-game" onClose={closeGame}>
      <div
        className="arcade-round"
        onKeyDown={(event) => {
          if (!event.repeat && /^[1-9]$/.test(event.key)) hit(Number(event.key) - 1);
        }}
      >
        <div className="arcade-grid">
          {Array.from({ length: 9 }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-disabled={!playing}
              aria-label={star === i ? "Bintang " + (i + 1) : "Kotak " + (i + 1)}
              data-star={star === i || undefined}
              onClick={() => hit(i)}
            >
              {star === i && <Star aria-hidden fill="#fff293" />}
              <span>{i + 1}</span>
            </button>
          ))}
        </div>
        <div className="arcade-score">
          <span>
            <Timer aria-hidden size={19} />
            {seconds} detik
          </span>
          <strong aria-live="polite">
            {seconds === 0 ? "Skor akhir" : "Skor"} {score}
          </strong>
          <p>Ketuk bintang atau tekan angka 1–9 yang sesuai sebelum waktu habis.</p>
          <GameButton
            data-game-initial-focus
            className="entertainment-play"
            aria-disabled={playing}
            onClick={() => {
              if (!playing) start();
            }}
          >
            {playing ? "Kejar bintang!" : end ? "Main lagi" : "Mulai"}
          </GameButton>
        </div>
      </div>
    </GameModal>
  );
}

function Bowling() {
  const { phase, fallen, attempt, lane } = useBowling();
  const done = phase === "done";
  const result = fallen.length === 10 ? (attempt === 1 ? "Strike!" : "Spare!") : "Selesai";
  const action = () => (done ? rack(lane) : roll());
  return (
    <GamePanel
      title={"Bowling · Lintasan " + (lane + 1)}
      className="game-light bowling-game"
      onClose={closeGame}
    >
      <div className="bowling-round">
        <div aria-live="polite">
          <strong>
            {done ? result : "Lemparan " + attempt + "/2"} · {fallen.length}/10 pin
          </strong>
          <p>
            {phase === "aim"
              ? "Lempar saat garis kuning sejajar dengan pin."
              : done
                ? "Ronde berakhir."
                : "Bola meluncur…"}
          </p>
        </div>
        <GameButton
          autoFocus
          className="entertainment-play"
          aria-disabled={phase === "rolling"}
          onClick={action}
        >
          {done ? "Main lagi" : phase === "rolling" ? "Tunggu…" : "Lempar"}
        </GameButton>
      </div>
    </GamePanel>
  );
}

export function EntertainmentPanel({ game }: { game: "arcade" | "bowling" }) {
  const inside = useGame((s) => !s.pendingTeleport && hallAt(...s.playerPos)?.kind === game);
  useEffect(() => {
    if (!inside && useHud.getState().sheet === game) closeGame();
  }, [game, inside]);
  return game === "arcade" ? <Arcade /> : <Bowling />;
}
