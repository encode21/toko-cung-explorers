import { useLayoutEffect, useRef, useState } from "react";
import { Anchor } from "lucide-react";
import { mobilityNow } from "@/game/mobility/store";
import { haulMotion, idleHaul, pullNet } from "@/game/fleet/haul";
import { gameUiBlocked } from "@/state/game-ui-store";
import { GameButton } from "@/ui/game-ui/GamePanel";

export function HaulControl({
  biteAt,
  cast,
  onHaul,
}: {
  biteAt: number;
  cast: number;
  onHaul: () => Promise<void>;
}) {
  const held = useRef(false);
  const [pull, setPull] = useState(idleHaul);
  const complete = useRef(onHaul);
  useLayoutEffect(() => {
    complete.current = onHaul;
  });
  useLayoutEffect(() => {
    let last = performance.now();
    let state = idleHaul;
    let frame: number;
    const release = () => {
      held.current = false;
    };
    const key = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.code !== "Enter") return;
      if (e.type === "keyup") return release();
      if (
        gameUiBlocked(1) ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target instanceof HTMLButtonElement && !e.target.closest(".sailing-actions"))
      )
        return;
      e.preventDefault();
      if (!e.repeat) held.current = true;
    };
    const tick = (time: number) => {
      if (mobilityNow() > biteAt + 3000) return;
      if (document.hidden || gameUiBlocked(1)) release();
      state = pullNet(state, held.current, (time - last) / 1000, cast);
      last = time;
      setPull(state);
      haulMotion.holding = held.current && !state.locked;
      haulMotion.progress = state.progress;
      if (state.progress >= 1) {
        void complete.current();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", release);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
      haulMotion.holding = false;
      haulMotion.progress = 0;
    };
  }, [biteAt, cast]);

  const ease = pull.locked || (pull.tension >= 0.6 && pull.progress < 0.9);
  return (
    <div className="sailing-actions sailing-haul" data-ease={ease || undefined}>
      <div>
        <strong role="status">
          {pull.locked
            ? "Tali macet! Lepas dulu"
            : ease
              ? "Lepas sebentar!"
              : "Tahan untuk menarik"}
        </strong>
        <div className="haul-gauge">
          Tarikan <progress value={pull.progress} aria-label="Tarikan jaring" />
        </div>
        <div className="haul-gauge">
          Tegangan <progress value={pull.tension} aria-label="Tegangan tali" />
        </div>
      </div>
      <GameButton
        aria-keyshortcuts="Space Enter"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          held.current = true;
        }}
        onLostPointerCapture={() => {
          held.current = false;
        }}
      >
        <Anchor size={18} aria-hidden /> {ease ? "Lepas" : "Tahan"} Spasi
      </GameButton>
    </div>
  );
}
