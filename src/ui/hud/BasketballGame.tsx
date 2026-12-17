import { useEffect } from "react";
import {
  Shuffle,
  ArrowRightLeft,
  ChevronsUp,
  Crosshair,
  FastForward,
  Hand,
  HandHelping,
  PersonStanding,
  ShieldCheck,
  ShieldHalf,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { strike, type Athlete, type Match } from "@/game/venues/sports";
import { HudMenuArtwork } from "./HudMenuArtwork";

const actions = {
  shoot: ["Tembak", Crosshair],
  pass: ["Oper", ArrowRightLeft],
  cross: ["Silang", Shuffle],
  drive: ["Terobos", Zap],
  call: ["Minta", HandHelping],
  screen: ["Screen", PersonStanding],
  steal: ["Rebut", Hand],
  guard: ["Jaga", ShieldCheck],
  block: ["Blok", Hand],
  chase: ["Kejar", FastForward],
  board: ["Rebound", ChevronsUp],
  box: ["Box out", ShieldHalf],
} satisfies Record<string, [string, LucideIcon]>;
type Action = keyof typeof actions;

const attack = { KeyQ: "cross", KeyR: "drive", KeyE: "pass", Space: "shoot" } as const;
const support = { KeyQ: "screen", KeyE: "call", Space: "drive" } as const;
const defence = { KeyQ: "guard", KeyR: "chase", KeyE: "steal", Space: "block" } as const;
const rebound = { KeyQ: "box", KeyR: "chase", Space: "board" } as const;
const events = {
  clear: "Bawa bola ke luar garis 3 poin",
  intercept: "Operan dipotong",
  steal: "Bola direbut",
  block: "Tembakan diblok",
  board: "Rebound",
  miss: "Bola memantul",
  two: "+2 poin",
  three: "+3 poin",
  out: "Bola keluar",
  clock: "Waktu serangan habis",
};

export function BasketballControls({ match, me }: { match: Match; me: Athlete }) {
  const b = match.basket!;
  const carrying = match.carrier !== null && match.players[match.carrier] === me;
  const attacking = match.serve === me.team;
  const loose = b.state === "shot" || b.state === "rebound";
  const keys: Record<string, Action> = loose
    ? rebound
    : carrying
      ? attack
      : attacking
        ? support
        : defence;
  const waiting = b.state === "reset" || (carrying && b.state === "gather");
  const cooldown = me.cool > 0;
  const layup = carrying && Math.hypot(me.x, me.z + 12.425) < 2.15;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = keys[e.code];
      if (
        !action ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,select,[contenteditable=true]"))
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      if (!waiting && !e.repeat) strike(action);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [keys, waiting]);
  const message =
    b.clear && attacking && !loose && !match.pause
      ? "Bawa bola ke luar garis 3 poin"
      : b.event
        ? events[b.event]
        : null;
  return (
    <>
      {message && (
        <div className="basket-notice" role="status" data-team={match.serve}>
          {message}
        </div>
      )}
      <div className="visit-actions basket-controls" role="group" aria-label="Aksi pertandingan">
        {Object.entries(keys).map(([key, action]) => {
          const [name, Icon] = actions[action];
          const label = action === "shoot" && layup ? "Layup" : name;
          const disabled =
            waiting || (cooldown && !["pass", "shoot", "screen", "call"].includes(action));
          return (
            <button
              type="button"
              key={key}
              data-key={key}
              aria-keyshortcuts={key === "Space" ? key : key.slice(-1)}
              disabled={disabled}
              onPointerDown={(e) => {
                if (e.button === 0) strike(action);
              }}
              onClick={(e) => {
                if (!e.detail) strike(action);
              }}
            >
              {action === "shoot" ? (
                <HudMenuArtwork kind="basketball" />
              ) : (
                <Icon aria-hidden strokeWidth={2.6} />
              )}
              {label}
              <kbd aria-hidden>{key === "Space" ? "Spasi" : key.slice(-1)}</kbd>
            </button>
          );
        })}
      </div>
    </>
  );
}
