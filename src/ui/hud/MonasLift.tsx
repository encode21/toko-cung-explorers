import { Binoculars, ChevronRight, Landmark, LogOut, Trees } from "lucide-react";
import { MONAS_LEVELS, useLift, visitMonas } from "@/game/venues/monas-lift";
import { GameModal } from "@/ui/game-ui/GamePanel";

const icons = [LogOut, Landmark, Trees, Binoculars] as const;

export function MonasLift() {
  const level = useLift((s) => s.level);
  const current = MONAS_LEVELS[level];
  if (!current) return null;
  return (
    <GameModal
      className="game-light"
      title="Lift Monas"
      subtitle={"Sekarang di " + current.name}
      onClose={() => useLift.setState({ level: -1 })}
    >
      <div className="grid gap-2">
        {[3, 2, 1, 0]
          .filter((i) => i !== level)
          .map((i) => {
            const stop = MONAS_LEVELS[i]!;
            const Icon = icons[i]!;
            return (
              <button
                key={i}
                type="button"
                className="game-light-card text-left"
                onClick={() => visitMonas(i)}
              >
                <span className="game-light-icon">
                  <Icon size={22} />
                </span>
                <span>
                  <strong>{stop.name}</strong>
                  <small>{stop.hint}</small>
                </span>
                <ChevronRight size={18} />
              </button>
            );
          })}
      </div>
    </GameModal>
  );
}
