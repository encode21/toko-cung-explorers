import { useCallback, useEffect } from "react";
import {
  Crosshair,
  FastForward,
  Footprints,
  HandHelping,
  MoveUpRight,
  ShieldCheck,
  Shuffle,
  Swords,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { footballKeys } from "@/game/venues/football-motion";
import { sendSport, strike, type Athlete, type Match } from "@/game/venues/sports";
import { HudMenuArtwork } from "./HudMenuArtwork";

const actions = {
  cut: ["Dribel", Shuffle],
  sprint: ["Sprint", Zap],
  pass: ["Oper", MoveUpRight],
  power: ["Tembak", Crosshair],
  call: ["Minta", HandHelping],
  through: ["Terobos", FastForward],
  guard: ["Jaga", ShieldCheck],
  tackle: ["Rebut", Footprints],
  press: ["Tekan", Swords],
} satisfies Record<string, [string, LucideIcon]>;
type Action = keyof typeof actions;
const tactics = ["Bertahan", "Seimbang", "Menyerang"];

export function FootballControls({ match, me }: { match: Match; me: Athlete }) {
  const keys: Record<string, Action> = footballKeys(match, me);
  const mode = match.tactics?.[me.team] ?? 0;
  const waiting = !!match.pause;
  const tired = !!me.boost;
  const recovering = !!me.skill;
  const receiving = match.carrier === null;
  const missed = me.cool > 0;
  const disabled = useCallback(
    (action: Action) => {
      if (waiting) return true;
      if (action === "sprint") return tired;
      if (action === "cut") return recovering || receiving;
      return action === "tackle" && (recovering || missed);
    },
    [waiting, tired, recovering, receiving, missed],
  );
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const action = keys[e.code];
      if (
        !action ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,select,[contenteditable=true]"))
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat && !disabled(action)) strike(action);
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [keys, disabled]);
  return (
    <>
      <div className="football-tactics" role="group" aria-label="Taktik tim">
        {tactics.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={mode === i - 1}
            onClick={() => sendSport("tactic", { mode: i - 1 })}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        className="visit-actions basket-controls football-controls"
        role="group"
        aria-label="Aksi pertandingan"
      >
        {Object.entries(keys).map(([key, action]) => {
          const [name, Icon] = actions[action];
          const active =
            me.order === action ||
            (action === "sprint" && !!me.sprint) ||
            (action === "call" && !!me.call);
          return (
            <button
              key={key}
              type="button"
              data-key={key}
              data-active={active || undefined}
              aria-keyshortcuts={key === "Space" ? key : key.slice(-1)}
              disabled={disabled(action)}
              onPointerDown={(e) => {
                if (e.button === 0) strike(action);
              }}
              onClick={(e) => {
                if (!e.detail) strike(action);
              }}
            >
              {action === "power" ? (
                <HudMenuArtwork kind="football" />
              ) : (
                <Icon aria-hidden strokeWidth={2.6} />
              )}
              {name}
              <kbd aria-hidden>{key === "Space" ? "Spasi" : key.slice(-1)}</kbd>
            </button>
          );
        })}
      </div>
    </>
  );
}
