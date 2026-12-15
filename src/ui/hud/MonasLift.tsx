import { ArrowUpDown } from "lucide-react";
import { MONAS_LEVELS, useLift, visitMonas } from "@/game/venues/monas-lift";
import { GameModal, GameButton } from "@/ui/game-ui/GamePanel";

export function MonasLift() {
  const level = useLift((s) => s.level);
  const current = MONAS_LEVELS[level];
  if (!current) return null;
  return (
    <GameModal
      title="Lift Monas"
      subtitle={"Sekarang di " + current.name}
      onClose={() => useLift.setState({ level: -1 })}
    >
      <div className="grid gap-2">
        {[3, 2, 1, 0]
          .filter((i) => i !== level)
          .map((i) => {
            const stop = MONAS_LEVELS[i]!;
            return (
              <GameButton
                key={i}
                className={i === 3 ? "" : "game-button-soft"}
                onClick={() => visitMonas(i)}
              >
                <ArrowUpDown size={17} />
                {stop.name}
                {i >= 2 ? " · " + stop.y + " m" : ""}
              </GameButton>
            );
          })}
      </div>
    </GameModal>
  );
}
