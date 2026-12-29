import { useRef, type CSSProperties, type PointerEvent } from "react";
import {
  Anchor,
  ArrowLeftRight,
  Bomb,
  ChevronsRight,
  ChevronsUp,
  Crosshair,
  Crown,
  Eclipse,
  Flame,
  Focus,
  LockKeyhole,
  MoonStar,
  RotateCw,
  Shield,
  ShieldHalf,
  Snowflake,
  Sparkles,
  Sun,
  Sword,
  Waves,
  Wind,
  Zap,
} from "lucide-react";
import { useProfile } from "@/identity/profile-store";
import { avatarFromSeed } from "@/identity/avatar";
import { AvatarPortrait } from "@/ui/profile/AvatarPortrait";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { action, controls, touchLook } from "@/game/arena/input";
import type { Fighter, Match } from "@/game/arena/store";
import { grenade, weapons, ZONE, swordCooldown } from "../../../../relay/arena-world.mjs";

const elements = [
  [Flame, Waves],
  [Zap, Wind],
  [Snowflake, ShieldHalf],
  [Eclipse, MoonStar],
  [Sun, Sparkles],
];
const keys: Record<string, string> = {
  hook: "E",
  jump: "␣",
  slide: "C",
  dash: "Q",
  reload: "R",
  aim: "M2",
  swap: "F",
  nade: "G",
  ultimate: "X",
  one: "Q",
  two: "E",
  lock: "F",
  parry: "R",
  fire: "M1",
};
const icons: Record<string, typeof Shield> = {
  ultimate: Crown,
  hook: Anchor,
  jump: ChevronsUp,
  dash: ChevronsRight,
  slide: Wind,
  reload: RotateCw,
  aim: Focus,
  swap: ArrowLeftRight,
  nade: Bomb,
  parry: Shield,
  lock: LockKeyhole,
};
export function Ability({
  name,
  label,
  cd,
  gun,
  kit,
  small,
}: {
  name: string;
  label: string;
  cd: number;
  gun: boolean;
  kit: number;
  small: boolean;
}) {
  const Icon =
    name === "fire"
      ? gun
        ? Crosshair
        : Sword
      : name === "one" || name === "two"
        ? elements[kit]![name === "one" ? 0 : 1]!
        : icons[name]!;
  const total =
    name === "ultimate"
      ? swordCooldown[2]
      : name === "one"
        ? swordCooldown[0]
        : name === "two"
          ? swordCooldown[1]
          : name === "hook"
            ? 2.2
            : name === "nade"
              ? grenade.cooldown
              : name === "parry"
                ? 2
                : 1.65;
  const drag = useRef({ id: -1, x: 0, y: 0 });
  const shortcut =
    !gun && name === "dash"
      ? "Spasi"
      : !gun && name === "fire"
        ? "Kiri"
        : !gun && name === "parry"
          ? "R / Kanan"
          : keys[name];
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (
      gun &&
      (name === "fire" || name === "aim") &&
      e.pointerType !== "mouse" &&
      drag.current.id === e.pointerId &&
      e.currentTarget.hasPointerCapture(e.pointerId)
    ) {
      touchLook(e.clientX - drag.current.x, e.clientY - drag.current.y, true);
      drag.current.x = e.clientX;
      drag.current.y = e.clientY;
    }
  };
  return (
    <GameButton
      aria-label={label}
      aria-pressed={name === "aim" ? controls.aim : undefined}
      title={small && !gun ? label + " (" + shortcut + ")" : label}
      className={
        "battle-action is-" +
        name +
        (cd > 0 ? " cooling" : "") +
        (name === "aim" && controls.aim ? " on" : "")
      }
      style={{ "--angle": Math.max(0, (cd / total) * 360) + "deg" } as CSSProperties}
      onPointerDown={(e) => {
        if (!gun && e.button === 2) {
          action("parry", true);
          return;
        }
        if (drag.current.id !== -1) return;
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
        // On touch, aim stays on until the next tap, so the thumb is free to fire.
        action(name, name !== "aim" || e.pointerType === "mouse" || !controls.aim);
      }}
      onPointerMove={onMove}
      onLostPointerCapture={(e) => {
        if (drag.current.id !== e.pointerId) return;
        drag.current.id = -1;
        if (name !== "aim" || e.pointerType === "mouse") action(name, false);
      }}
    >
      <Icon strokeWidth={2.3} />
      {cd > 0 && <span>{cd.toFixed(1)}</span>}
      {small && <kbd>{shortcut}</kbd>}
    </GameButton>
  );
}

export function RifleIcon({ kit }: { kit: number }) {
  if (kit === 5) return <Bomb className="battle-rifle" aria-hidden="true" />;
  return (
    <svg viewBox="0 0 120 46" aria-hidden="true" className="battle-rifle" fill="currentColor">
      {kit === 4 ? (
        <path d="M26 7h69v11H58l-2 12H43l-3 12H24l5-22h-5zM45 20v6h7v-6z" />
      ) : (
        <>
          <path d="M1 12h21l6-4h34l3 3h25v10H61l7 14-11 5-8-18H35l-4 16H18l6-19-17 6-6 6z" />
          <path d={kit === 1 ? "M86 13h13v5H86z" : "M84 13h34v5H84z"} />
          <path d="M36 9V5h12v4M83 15V5h4v11" />
          {kit === 3 && <path d="M21 1h39v6H21zM24 0h5v8h-5zM55 0h5v8h-5z" />}
          <path d="M66 14h15M29 16h19" stroke="#394148" strokeWidth="2" strokeDasharray="3 1" />
        </>
      )}
    </svg>
  );
}

export function Vitals({ p, gun, team }: { p: Fighter; gun: boolean; team: string }) {
  const own = useProfile((s) => s.appearanceDraft ?? s.profile?.avatar);
  const kit = p.slot ? 4 : p.kit;
  return (
    <>
      <div className="battle-vitals">
        <AvatarPortrait size="sm" avatar={own ?? avatarFromSeed(p.id)} />
        <div>
          <div>
            <b>{p.hp}</b> <small>HP {p.shield > 0 ? " +" + p.shield : ""}</small> <em>{team}</em>
          </div>
          <div className="battle-gauge">
            <i style={{ width: p.hp + "%" }} />
          </div>
          <div className="battle-gauge secondary">
            <i
              style={{
                width: (gun ? p.fuel : p.moveCD > 0 ? 100 - (p.moveCD / 1.65) * 100 : 100) + "%",
              }}
            />
          </div>
        </div>
      </div>
      {gun && (
        <div className="battle-weapon">
          <RifleIcon kit={kit} />
          <div>
            <small>{p.reload > 0 ? "ISI ULANG" : weapons[kit]!.name}</small>
            <b>{p.ammo[p.slot]}</b> / {weapons[kit]!.ammo}
          </div>
        </div>
      )}
    </>
  );
}
export function MiniRadar({ m, p }: { m: Match; p: Fighter }) {
  const w = m.map.wall;
  const angle = (-p.yaw * 180) / Math.PI;
  return (
    <div className="battle-radar">
      <svg viewBox={[-w, -w, w * 2, w * 2].join(" ")} aria-label="Peta arena">
        <g transform={"rotate(" + angle + ")"}>
          {m.map.boxes.map((b, i) => (
            <rect
              key={i}
              x={b.x - b.w / 2}
              y={b.z - b.d / 2}
              width={b.w}
              height={b.d}
              fill={b.h > 5 ? "#939fa5" : "#53616d"}
            />
          ))}
          {m.points.map((z) => {
            const color = ["#35caff", "#ff614e"][z.team ?? -1] ?? "#ffac52";
            return (
              <g key={z.id} transform={"translate(" + z.x + " " + z.z + ") rotate(" + -angle + ")"}>
                <circle r={ZONE} fill={color + "59"} stroke={color} strokeWidth=".69" />
                <text y="1.9" textAnchor="middle" fontSize="5.4" fontWeight="800" fill="white">
                  {z.id}
                </text>
              </g>
            );
          })}
          {m.bomb && <circle cx={m.bomb.x} cy={m.bomb.z} r="1.7" fill="#ff2a1a" stroke="white" />}
          {m.players
            .filter((v) => v.team === p.team && v.hp > 0 && v.id !== p.id)
            .map((v) => (
              <circle key={v.id} cx={v.x} cy={v.z} r="1.45" fill="#65e4ff" />
            ))}
          <g transform={"translate(" + p.x + " " + p.z + ") rotate(" + -angle + ")"}>
            <path d="M0 0L-6 -11Q0 -14 6 -11Z" fill="#fff3" />
            <path d="M0 -3L2.2 2L0 1L-2.2 2Z" fill="white" />
          </g>
        </g>
      </svg>
      <span>{Math.round(Math.hypot(p.x, p.z))} M</span>
    </div>
  );
}
