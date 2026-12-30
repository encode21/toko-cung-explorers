import { useRef, type CSSProperties, type PointerEvent } from "react";
import {
  Anchor,
  ArrowLeftRight,
  Bomb,
  Cloud,
  ChevronsDown,
  ChevronsRight,
  ChevronsUp,
  Crosshair,
  Crown,
  Eclipse,
  Flame,
  CornerUpLeft,
  CornerUpRight,
  Focus,
  HeartPlus,
  LockKeyhole,
  type LucideProps,
  MoonStar,
  RotateCw,
  Shield,
  Slice,
  ShieldCheck,
  ShieldHalf,
  Snowflake,
  Sparkles,
  Sun,
  Sword,
  Swords,
  WandSparkles,
  Waves,
  Wind,
  Zap,
} from "lucide-react";
import { useProfile } from "@/identity/profile-store";
import { ProfilePhotoPortrait } from "@/ui/profile/ProfilePhotoPortrait";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { Earned } from "./GunBadges";
import { action, controls, sprinting, touchLook } from "@/game/arena/input";
import type { Fighter, Match } from "@/game/arena/store";
import {
  grenade,
  smoke,
  weapons,
  ZONE,
  swords,
  swordCooldown,
} from "../../../../relay/arena-world.mjs";

const elements = [
  [Flame, Waves],
  [Zap, Wind],
  [Snowflake, ShieldHalf],
  [Eclipse, MoonStar],
  [Sun, Sparkles],
];
const keys: Record<string, string> = {
  hook: "E",
  jump: "Spasi",
  slide: "Ctrl",
  leanLeft: "Q",
  leanRight: "E",
  dash: "Q",
  reload: "R",
  aim: "M2",
  knife: "3",
  nade: "4",
  smoke: "5",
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
  slide: ChevronsDown,
  leanLeft: CornerUpLeft,
  leanRight: CornerUpRight,
  reload: RotateCw,
  aim: Focus,
  swap: ArrowLeftRight,
  knife: Slice,
  nade: Bomb,
  smoke: Cloud,
  parry: Shield,
  lock: LockKeyhole,
};
const roleIcons: Record<string, typeof Sword> = {
  Mage: WandSparkles,
  Support: HeartPlus,
  Tanker: ShieldCheck,
  Assassin: Swords,
};
export function DungeonIcon({ kit, ...props }: LucideProps & { kit: number }) {
  const Icon = roleIcons[swords[kit]!.role] ?? Sword;
  return <Icon {...props} />;
}
/** The icon of a skill, the same as on its battle button. */
export function SkillIcon({ kit, index }: { kit: number; index: number }) {
  const Icon = index === 2 ? Crown : elements[kit]![index]!;
  return <Icon aria-hidden />;
}
export function Ability({
  name,
  label,
  cd,
  gun,
  hunt,
  kit,
  small,
  air = true,
  on = false,
}: {
  name: string;
  label: string;
  cd: number;
  gun: boolean;
  hunt: boolean;
  kit: number;
  small: boolean;
  /** The map with jet and grapple, where Q and E are taken. */
  air?: boolean;
  /** What is in your hand right now. */
  on?: boolean;
}) {
  const Icon =
    name === "fire"
      ? gun
        ? Crosshair
        : Sword
      : gun && (name === "one" || name === "two")
        ? null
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
              : name === "smoke"
                ? smoke.cooldown
                : name === "parry"
                  ? 2
                  : 1.65;
  const drag = useRef({ id: -1, x: 0, y: 0 });
  // These stay on until the next tap on touch, so the thumb is free to fire.
  const held: Record<string, boolean> = {
    aim: controls.aim,
    slide: controls.crouch,
    leanLeft: controls.lean < 0,
    leanRight: controls.lean > 0,
  };
  const shortcut =
    gun && (name === "one" || name === "two")
      ? name === "one"
        ? "1"
        : "2"
      : gun && !air && name === "dash"
        ? "V"
        : !gun && name === "dash"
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
      aria-pressed={gun ? on || held[name] : undefined}
      title={small && !gun ? label + " (" + shortcut + ")" : label}
      className={
        "battle-action is-" +
        name +
        (cd > 0 ? " cooling" : "") +
        (gun && (on || held[name]) ? " on" : "")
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
        const slides = name === "slide" && sprinting();
        action(name, e.pointerType === "mouse" || slides || !(name in held && held[name]));
        if (slides && e.pointerType !== "mouse") controls.crouch = false;
      }}
      onPointerMove={onMove}
      onPointerUp={(e) => {
        if (gun && name === "fire" && drag.current.id === e.pointerId) action(name, false);
      }}
      onLostPointerCapture={(e) => {
        if (drag.current.id !== e.pointerId) return;
        drag.current.id = -1;
        if (gun && name === "fire") controls.fire = false;
        else if (!(gun && name in held) || e.pointerType === "mouse") action(name, false);
      }}
    >
      {hunt && name === "fire" ? (
        <DungeonIcon kit={kit} strokeWidth={2.3} />
      ) : Icon ? (
        <Icon strokeWidth={2.3} />
      ) : (
        <RifleIcon kit={name === "one" ? kit : 4} />
      )}
      {cd > 0 && <span>{cd.toFixed(1)}</span>}
      {small && <kbd>{shortcut}</kbd>}
      {small && gun && <em>{label.split(" ")[0]}</em>}
    </GameButton>
  );
}

/** The guns, then what `hold` stands for. */
export const weaponName = (kit: number) =>
  weapons[kit]?.name ?? ["Granat", "Bom asap", "Pisau"][kit - 5];
export function RifleIcon({ kit }: { kit: number }) {
  if (kit === 5) return <Bomb className="battle-rifle" aria-hidden="true" />;
  if (kit === 6) return <Cloud className="battle-rifle" aria-hidden="true" />;
  if (kit === 7) return <Slice className="battle-rifle" aria-hidden="true" />;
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
  const profile = useProfile((s) => s.profile);
  const kit = p.slot ? 4 : p.kit;
  return (
    <>
      <div className="battle-vitals" data-low={(p.hp > 0 && p.hp <= 35) || undefined}>
        <div className="battle-face">
          <ProfilePhotoPortrait character={profile?.equippedCharacter} photo={profile?.photo} />
        </div>
        {gun && <Earned p={p} />}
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
          <RifleIcon kit={p.hold ? 4 + p.hold : kit} />
          {p.hold ? (
            <div>
              <small>{weaponName(4 + p.hold)}</small>
              {p.hold < 3 && <b>1</b>}
            </div>
          ) : (
            <div>
              <small>{p.reload > 0 ? "ISI ULANG" : weapons[kit]!.name}</small>
              <b>{p.ammo[p.slot]}</b> / {weapons[kit]!.ammo}
            </div>
          )}
        </div>
      )}
    </>
  );
}
export function MiniRadar({ m, p }: { m: Match; p: Fighter }) {
  const w = Math.max(m.map.wall, m.map.depth);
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
              opacity={b.from ? 0.35 : 1}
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
              <circle
                key={v.id}
                cx={v.x}
                cy={v.z}
                r="1.45"
                fill={m.pack?.by === v.id ? "#ffac52" : "#65e4ff"}
              />
            ))}
          {m.pack && !m.pack.by && p.team === m.attack && (
            <circle cx={m.pack.x} cy={m.pack.z} r="1.7" fill="#ffac52" stroke="white" />
          )}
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
/** Looking through the glass. The middle stays clear, the tube hides the rest. */
export function Scope({ kit, hit }: { kit: number; hit: boolean }) {
  const sniper = kit === 3;
  return (
    <div
      className={"battle-scope" + (sniper ? " sniper" : "") + (hit ? " hit" : "")}
      aria-hidden="true"
    >
      <svg viewBox="-100 -100 200 200">
        {sniper ? (
          <>
            <path d="M-98 0H-5M5 0H98M0 -98V-5M0 5V98" strokeWidth=".55" />
            <path d="M-98 0H-46M46 0H98M0 46V98" strokeWidth="2.4" />
            {[12, 22, 32].map((v) => (
              <path key={v} d={`M${v} -2v4M${-v} -2v4M-2 ${v}h4`} strokeWidth=".7" />
            ))}
          </>
        ) : (
          <>
            <circle r="24" strokeWidth="1.1" />
            <path d="M-34 0H-24M24 0H34M0 24V34M0 -24V-34" strokeWidth="1.4" />
            <path d="M-4 13L0 9L4 13M-3 19L0 16L3 19" strokeWidth="1" />
          </>
        )}
        <circle className="dot" r={sniper ? 0.9 : 1.7} />
      </svg>
    </div>
  );
}
