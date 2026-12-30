import { useEffect, useRef, useState } from "react";
import { Bomb, Crosshair, Heart, Skull, Trophy, X } from "lucide-react";
import { GameButton } from "@/ui/game-ui/GamePanel";
import type { Fighter, Match, Snapshot } from "@/game/arena/store";
import { badges } from "../../../../relay/arena-world.mjs";
import { RifleIcon } from "./CombatIcons";
import "./gun-badges.css";

const metals = {
  steel: ["#f2f6fb", "#8b9bb0", "#3c4757"],
  gold: ["#fff3b8", "#f5a623", "#8a4a07"],
  crimson: ["#ffd0b8", "#ee3b2b", "#6d0c14"],
};
/** Metal, wing pairs and how many skulls. The order of `badges` decides which one is shown large. */
const looks: Record<string, [metal: keyof typeof metals, wings: number, skulls: number]> = {
  mega: ["crimson", 3, 3],
  ultra: ["crimson", 2, 3],
  unstoppable: ["crimson", 3, 1],
  triple: ["gold", 2, 3],
  chainhead: ["gold", 2, 1],
  mass: ["gold", 1, 2],
  double: ["gold", 1, 2],
  killer: ["gold", 2, 1],
  first: ["crimson", 1, 0],
  stopper: ["steel", 1, 1],
  revenge: ["steel", 1, 1],
  long: ["steel", 1, 0],
  head: ["steel", 0, 1],
};
const skull =
  "M0 -11C-7 -11 -10.5 -6.5 -10.5 -1.5C-10.5 2 -8.5 4 -6 5V9.5H-3.2V7H-1.2V9.5H1.2V7H3.2V9.5H6V5C8.5 4 10.5 2 10.5 -1.5C10.5 -6.5 7 -11 0 -11ZM-4.4 -3.4A2.9 2.9 0 1 1 -4.4 2.4A2.9 2.9 0 1 1 -4.4 -3.4ZM4.4 -3.4A2.9 2.9 0 1 1 4.4 2.4A2.9 2.9 0 1 1 4.4 -3.4ZM0 2.4L1.4 5H-1.4Z";
const marks: Record<string, string> = {
  first: "M0 -15C6 -6 9 -2 9 4A9 9 0 0 1 -9 4C-9 -2 -6 -6 0 -15Z",
  long: "M0 -14V14M-14 0H14M0 -9A9 9 0 1 1 0 9A9 9 0 1 1 0 -9",
  head: "M0 -19V-13M0 13V19M-19 0H-13M13 0H19M0 -16A16 16 0 1 1 0 16A16 16 0 1 1 0 -16",
  chainhead: "M0 -19V-13M0 13V19M-19 0H-13M13 0H19M0 -16A16 16 0 1 1 0 16A16 16 0 1 1 0 -16",
  killer: "M-17 -10L-12 -1H-17L-11 11M17 -10L12 -1H17L11 11",
  unstoppable: "M-11 -13L-12 -21L-5 -17L0 -23L5 -17L12 -21L11 -13Z",
  mass: "M0 -21L4 -14L12 -18L12 -10L20 -8L15 0L20 8L12 10L12 18L4 14L0 21L-4 14L-12 18L-12 10L-20 8L-15 0L-20 -8L-12 -10L-12 -18L-4 -14Z",
  stopper: "M-16 16L16 -16",
  revenge: "M-13 -9A16 16 0 1 1 -15 6M-13 -9L-15 -17M-13 -9L-5 -11",
};
export function BadgeIcon({ id, size = 48 }: { id: string; size?: number }) {
  const [metal, wings, skulls] = looks[id] ?? looks["head"]!;
  const [light, mid, dark] = metals[metal];
  const fill = "url(#badge-" + metal + ")";
  const line = !["first", "mass", "unstoppable"].includes(id);
  return (
    <svg viewBox="-60 -32 120 64" width={size * 1.875} height={size} aria-hidden="true">
      <defs>
        <linearGradient id={"badge-" + metal} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset=".52" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      {Array.from({ length: wings }, (_, i) =>
        [-1, 1].map((s) => (
          <path
            key={i + "/" + s}
            transform={`scale(${s} 1) translate(0 ${i * 9 - 9})`}
            d={`M20 -4L${56 - i * 9} -13L${50 - i * 9} -2L20 7Z`}
            fill={fill}
            stroke="#10141d"
            strokeWidth="1.5"
          />
        )),
      )}
      <path d="M0 -30L25 -16V13L0 30L-25 13V-16Z" fill={fill} stroke="#10141d" strokeWidth="2" />
      <path d="M0 -25L21 -13V11L0 25L-21 11V-13Z" fill="#161b27" stroke={light} strokeWidth=".8" />
      {marks[id] && (
        <path
          d={marks[id]}
          fill={line ? "none" : mid}
          stroke={line ? mid : "none"}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {Array.from({ length: skulls }, (_, i) => {
        const [x, y] =
          skulls === 1 ? [0, 1] : skulls === 2 ? [i * 16 - 8, 0] : [i * 14 - 14, i === 1 ? -5 : 5];
        const scale = skulls === 1 ? 0.95 : skulls === 2 ? 0.72 : 0.64;
        return (
          <path
            key={i}
            d={skull}
            fillRule="evenodd"
            transform={`translate(${x} ${y}) scale(${scale})`}
            fill={light}
          />
        );
      })}
      {id === "mega" && <path d="M-9 17H9L6 22H-6Z" fill={mid} />}
    </svg>
  );
}
/** The badge of your last kill, with the lesser ones it also earned below it. */
export function BadgePop({ list }: { list: string[] }) {
  const [first, ...rest] = list;
  if (!first) return null;
  return (
    <div className="gun-badge" role="status" data-metal={looks[first]?.[0]}>
      <BadgeIcon id={first} size={74} />
      <strong>{badges[first]?.name}</strong>
      {rest.length > 0 && (
        <div>
          {rest.slice(0, 3).map((id) => (
            <span key={id}>
              <BadgeIcon id={id} size={22} /> {badges[id]?.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
/** Every badge of this match, kept above your profile while you play. */
export function Earned({ p }: { p: Fighter }) {
  const list = Object.keys(badges).filter((id) => p.badges?.[id]);
  if (!list.length) return null;
  return (
    <div className="gun-earned" aria-label="Badge pertandingan ini">
      {list.slice(0, 7).map((id) => (
        // A new count is a new element, so it pops again.
        <span key={id + p.badges![id]} title={badges[id]!.name}>
          <BadgeIcon id={id} size={24} />
          {p.badges![id]! > 1 && <b>{p.badges![id]}</b>}
        </span>
      ))}
    </div>
  );
}
export const badgeTier = (id: string) => looks[id]?.[1] ?? 0;

type Fall = {
  id: number;
  by: { name: string; team: number; me: boolean } | null;
  who: { name: string; team: number; me: boolean };
  kit: number | undefined;
  head: boolean;
  until: number;
};
/** Who took down whom, newest last. Effects live for a third of a second, so keep them here. */
export function KillFeed({ m, id }: { m: Match; id: string }) {
  const [falls, setFalls] = useState<Fall[]>([]);
  const last = useRef(0);
  useEffect(() => {
    const now = performance.now();
    const fresh = m.effects.filter((e) => e.kind === "out" && e.id > last.current);
    last.current = m.effects.at(-1)?.id ?? last.current;
    const find = (key?: string) => {
      const v = m.players.find((p) => p.id === key);
      return v ? { name: v.name, team: v.team, me: v.id === id } : null;
    };
    setFalls((old) => {
      const kept = old.filter((f) => f.until > now);
      if (!fresh.length && kept.length === old.length) return old;
      for (const e of fresh) {
        const who = find(e.actor);
        if (who)
          kept.push({
            id: e.id,
            by: find(e.by),
            who,
            kit: e.kit,
            head: !!e.head,
            until: now + 5000,
          });
      }
      return kept.slice(-4);
    });
  }, [m, id]);
  return (
    <div className="gun-feed" aria-label="Daftar eliminasi">
      {falls.map((f) => (
        <div key={f.id} data-mine={f.by?.me || f.who.me || undefined}>
          {f.by && <b className={"team" + f.by.team}>{f.by.name}</b>}
          {f.kit !== undefined && f.kit !== 5 ? <RifleIcon kit={f.kit} /> : <Bomb size={14} />}
          {f.head && <Crosshair size={13} aria-label="Headshot" />}
          <b className={"team" + f.who.team}>{f.who.name}</b>
        </div>
      ))}
    </div>
  );
}
const rank = (a: Fighter, b: Fighter) =>
  b.kills - a.kills || (b.assists ?? 0) - (a.assists ?? 0) || (a.deaths ?? 0) - (b.deaths ?? 0);
/** Hold Tab, or tap the score on a phone. */
export function Scoreboard({ m, id }: { m: Match; id: string }) {
  const mine = m.players.find((v) => v.id === id)?.team ?? 0;
  return (
    <div className="gun-scores">
      {(mine === 1 ? [1, 0] : [0, 1]).map((t) => (
        <table key={t} className={"team" + t}>
          <thead>
            <tr>
              <th scope="col">
                Tim {t ? "Merah" : "Biru"} ·{" "}
                {m.players.filter((v) => v.team === t && v.hp > 0).length} hidup
              </th>
              <th scope="col">Status</th>
              <th scope="col">Eliminasi</th>
              <th scope="col">Assist</th>
              <th scope="col">Tumbang</th>
            </tr>
          </thead>
          <tbody>
            {m.players
              .filter((v) => v.team === t)
              .sort(rank)
              .map((v) => (
                <tr key={v.id} data-me={v.id === id || undefined} data-out={v.hp <= 0 || undefined}>
                  <th scope="row">
                    {v.name}
                    {mine === t && m.pack?.by === v.id && <Bomb size={12} aria-label="Bawa bom" />}
                  </th>
                  <td>
                    <span>
                      {v.hp > 0 ? <Heart size={12} /> : <Skull size={12} />}
                      {v.hp > 0 ? "Hidup" : "Mati"}
                    </span>
                  </td>
                  <td>{v.kills}</td>
                  <td>{v.assists ?? 0}</td>
                  <td>{v.deaths ?? 0}</td>
                </tr>
              ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}
/** Badges with how often each was earned, rarest first. */
export function BadgeRow({ earned, all }: { earned: Record<string, number>; all?: boolean }) {
  return (
    <div className="gun-badges">
      {Object.entries(badges)
        .filter(([id]) => all || earned[id])
        .map(([id, { name, detail }]) => (
          <div key={id} title={detail} data-locked={!earned[id] || undefined}>
            <BadgeIcon id={id} size={34} />
            <b>{name}</b>
            {all && <small>{detail}</small>}
            <span>×{earned[id] ?? 0}</span>
          </div>
        ))}
    </div>
  );
}
export function CareerBoard({ data, close }: { data: Snapshot; close: () => void }) {
  const c = data.career;
  return (
    <div className="battle-backdrop kaldera-board">
      <section className="game-panel battle-panel" role="dialog" aria-label="Prestasi Gun">
        <header>
          <Trophy size={22} /> Prestasi Gun
          <GameButton aria-label="Tutup prestasi" onClick={close}>
            <X size={20} />
          </GameButton>
        </header>
        <div className="battle-options gun-career">
          <div className="gun-totals">
            {[
              ["Pertandingan", c?.matches],
              ["Menang", c?.wins],
              ["Eliminasi", c?.kills],
              ["Assist", c?.assists],
              ["Tumbang", c?.deaths],
              ["Headshot", c?.heads],
              ["Rentetan terbaik", c?.best],
            ].map(([label, n]) => (
              <div key={label}>
                <b>{n ?? 0}</b>
                {label}
              </div>
            ))}
          </div>
          <BadgeRow earned={c?.badges ?? {}} all />
          <p>
            <Skull size={14} /> Tercatat setelah pertandingan selesai, termasuk melawan bot.
          </p>
        </div>
      </section>
    </div>
  );
}
