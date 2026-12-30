import {
  type CSSProperties,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import {
  ArrowLeft,
  Bomb,
  Crosshair,
  Crown,
  Eye,
  Flag,
  Menu,
  Skull,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import { GameButton as Button } from "@/ui/game-ui/GamePanel";
import { useChannels } from "@/net/channel-store";
import { getActiveChannel } from "@/net/useWorldChannel";
import { useNet } from "@/net/net-store";
import { useTouchControls } from "@/hooks/use-touch";
import { visitArena, useVisit } from "@/game/venues/store";
import { type Gate } from "@/game/arena/gates";
import { bladeNames, bladeOrigin } from "@/game/arena/blade";
import {
  useArena,
  bossOpen,
  podiumX,
  observer,
  type Match,
  type Fighter,
  type Command,
} from "@/game/arena/store";
import { action, bindCombat, controls, touchLook } from "@/game/arena/input";
import { bindSound, sound } from "@/game/arena/sounds";
import {
  badges,
  blends,
  modes,
  spreadOf,
  gunMaps,
  goalOf,
  stages,
  swords,
  weapons,
  huntLevels,
  rescue,
  kalderaAwards,
  guardians,
  bombTimes,
  grenade,
  timeLimits,
  usable,
} from "../../../../relay/arena-world.mjs";
import { ConnectionStatus } from "../ConnectionStatus";
import {
  Ability,
  DungeonIcon,
  MiniRadar,
  Scope,
  Vitals,
  RifleIcon,
  weaponName,
} from "./CombatIcons";
import { BladeButton } from "./BladeButton";
import { KalderaBoard } from "./KalderaBoard";
import { ArenaLobby } from "./ArenaLobby";
import { MapLoader } from "./MapLoader";
import { MatchChat } from "./ArenaChat";
import { DungeonLobby } from "./DungeonLobby";
import { BadgePop, BadgeRow, CareerBoard, KillFeed, Scoreboard, badgeTier } from "./GunBadges";
import "./arena.css";

const details: Record<string, string> = {
  capture:
    "Rebut titik A, B, dan C. Isi sampai 100%, lalu titik itu memberi poin selama tim kamu memegangnya. 100 poin menang, atau skor tertinggi setelah 8 menit.",
  deathmatch:
    "Tim pertama yang mencapai target eliminasi menang, atau skor tertinggi setelah 8 menit. Targetnya 20, naik sampai 50 di 5 lawan 5. Pemain yang tumbang hidup kembali.",
  elimination:
    "Satu nyawa, 90 detik per ronde. Menangkan tiga ronde. Saat waktu habis, tim dengan pemain atau HP terbanyak menang.",
  bomb: "Penyerang memasang bom di A atau B, penjaga menjinakkannya. Peran bertukar tiap ronde. Menangkan tiga ronde.",
  best: "Menangkan dua ronde. HP dan jurus pulih setiap ronde.",
  life: "Duel satu lawan satu. Sekali tumbang, duel selesai.",
  duel: "Raih lima eliminasi untuk menang. Kamu bisa hidup kembali.",
  hunt: "Lewati empat tahap bersama 1–5 pemain. Kalahkan Raksasa Kaldera untuk membuka dua tantangan bos.",
};
const team = (n: number) => (n === 0 ? "Biru" : n === 1 ? "Merah" : "Penonton");
const sendArena: Command = (action, args) => {
  void getActiveChannel()?.send({
    type: "broadcast",
    event: "arena",
    payload: { action, ...args },
  });
};
export default function ArenaHud({ gate }: { gate: Gate }) {
  const id = useChannels((s) => s.lease?.playerId ?? "");
  const busy = useVisit((s) => s.busy),
    error = useVisit((s) => s.error);
  const connected = useNet((s) => s.connected);
  useEffect(() => {
    if (connected) sendArena("sync");
  }, [connected]);
  return (
    <>
      <ArenaPanel
        gun={gate.key === "gun"}
        id={id}
        send={sendArena}
        exit={() => {
          if (!busy) void visitArena(gate, false);
        }}
      />
      {error && <div className="battle-alert">{error}</div>}
      <ConnectionStatus />
    </>
  );
}
/** Names a blend for the whole team, long enough to read after the effect itself is gone. */
function BlendCall({ m }: { m: Match }) {
  const [shown, setShown] = useState<{ id: number; blend: number }>();
  const last = m.effects.find((e) => e.kind === "blend");
  const id = last?.id,
    blend = last?.blend ?? 0;
  useEffect(() => {
    if (id !== undefined) setShown({ id, blend });
  }, [id, blend]);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(undefined), 1800);
    return () => clearTimeout(timer);
  }, [shown]);
  if (!shown) return null;
  const { name, kits } = blends[shown.blend]!;
  return (
    <div className="battle-blend" key={shown.id} role="status">
      <strong>{name}</strong>
      <span>
        {kits.map((k) => (
          <b key={k} style={{ color: swords[k]!.color }}>
            {swords[k]!.name}
          </b>
        ))}
      </span>
    </div>
  );
}
/** Everyone else in the dungeon, so a Support sees who needs help. */
function Squad({ m, id }: { m: Match; id: string }) {
  const mates = m.players.filter((v) => v.id !== id && v.team === 0 && !v.waiting);
  if (!mates.length) return null;
  return (
    <ul className="battle-squad" aria-label="Tim">
      {mates.map((v) => (
        <li
          key={v.id}
          className={v.hp <= 0 ? "down" : v.hp < 35 ? "low" : ""}
          style={{ "--role": swords[v.kit]!.color } as CSSProperties}
        >
          <span>
            <b>{v.name}</b>
            <em>{v.offline ? "Terputus" : v.hp > 0 ? v.hp : "Tumbang"}</em>
          </span>
          <i>
            <i style={{ width: (v.hp > 0 ? v.hp / v.max : (v.rescue ?? 0)) * 100 + "%" }} />
          </i>
        </li>
      ))}
    </ul>
  );
}
function Rescue({ m, p }: { m: Match; p: Fighter }) {
  const mate = m.players.find(
    (v) =>
      v.id !== p.id &&
      v.hp <= 0 &&
      !v.waiting &&
      !v.offline &&
      Math.hypot(v.x - p.x, v.z - p.z) < rescue.range,
  );
  if (!mate || p.hp <= 0) return null;
  return (
    <div className="battle-focus rescue" role="status">
      Membangkitkan {mate.name} · {Math.round((mate.rescue ?? 0) * 100)}% · jangan menyerang
    </div>
  );
}
function Loadout({ kit, pick }: { kit: number; pick: (kit: number) => void }) {
  return (
    <div className="battle-options">
      <strong>
        Senjata utama + pistol <small>Gratis</small>
      </strong>
      <div className="battle-choices">
        {weapons.slice(0, 4).map((w, i) => (
          <Button key={w.name} aria-label={w.name} aria-pressed={i === kit} onClick={() => pick(i)}>
            <RifleIcon kit={i} />
            {w.name}
          </Button>
        ))}
      </div>
      <p>
        {weapons[kit]!.ammo} peluru · Jangkauan {weapons[kit]!.range} m
      </p>
    </div>
  );
}
const castTip =
  " Jurus langsung keluar meski kamu sedang menebas. Hanya hindaran yang membatalkannya.";
function SwordGuide({ mobile, kit, hunt }: { mobile: boolean; kit: number; hunt: boolean }) {
  if (mobile)
    return (
      <p>
        {hunt
          ? "Gerakkan analog dari titik sentuh di kiri layar. Geser sisi kanan untuk memutar kamera."
          : "Gerakkan analog untuk berjalan dan geser layar untuk memutar kamera."}{" "}
        Ketuk Serang untuk kombo atau tahan lalu lepas untuk tebasan kuat. Ketuk perisai untuk
        menangkis dan gembok untuk mengikuti lawan, lalu geser layar untuk ganti target. Tombol
        mahkota mengaktifkan Ultimate.{hunt && castTip}
      </p>
    );
  const [first, second] = swords[kit]!.skills;
  return (
    <>
      <div className="battle-shortcuts">
        {[
          ["WASD", "Bergerak"],
          ["Shift", "Lari"],
          ["Klik kiri", "Kombo"],
          ["Klik kanan / R", "Tangkis"],
          ["Spasi", "Hindar"],
          ["F", "Kunci / lepas target"],
          ["Tab", "Ganti target"],
          ["Q", first],
          ["E", second],
          ["Seret kanan", "Putar kamera"],
          ["Esc", "Buka menu"],
          ["X", "Ultimate · " + swords[kit]!.skills[2]],
        ].map(([key, label]) => (
          <div key={key}>
            <kbd>{key}</kbd>
            {label}
          </div>
        ))}
      </div>
      <p>
        Tahan klik kiri, lalu lepas untuk tebasan kuat. Tekan F untuk mengikuti musuh atau
        membebaskan kursor.{hunt && castTip}
      </p>
    </>
  );
}
/** Shown for a few seconds in the middle of a run, when a stage awards a new sword. */
function BladePop({ tier }: { tier: number }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setShown(false), 5000);
    return () => clearTimeout(timer);
  }, []);
  return shown ? (
    <div className="battle-notice battle-blade-pop" role="status">
      <Swords size={18} /> {bladeNames[tier - 1]} didapat
      <small>karena {bladeOrigin(tier)}</small>
    </div>
  ) : null;
}
type PanelProps = { gun: boolean; id: string; send: Command; exit: () => void };
export function ArenaPanel({ gun, id, send, exit }: PanelProps) {
  useEffect(bindSound, []);
  // iPad with a trackpad can report a fine pointer even in desktop browsing mode.
  const mobile =
    useTouchControls() ||
    (!gun && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const data = useArena((s) => s.data),
    menu = useArena((s) => s.menu);
  const [mode, setMode] = useState(gun ? "capture" : "hunt");
  const [difficulty, setDifficulty] = useState(1);
  const [boss, setBoss] = useState(0);
  const [board, setBoard] = useState(false);
  const [access, setAccess] = useState("solo");
  const [kit, setKit] = useState(0);
  const room = data?.room,
    p = room?.players.find((v) => v.id === id);
  const host = room?.host === id;
  const level = room?.level ?? difficulty;
  const hunt = !gun && (room?.mode ?? mode) === "hunt";
  const pick = (kit: number) => {
    setKit(kit);
    send("kit", { kit });
  };
  const leave = () => send("leave");
  const play = room?.phase === "play";
  const done = room?.phase === "done";
  const podium = done ? room.podium : null;
  const mvp = podium?.[0];
  const [scores, setScores] = useState("");
  const resultId = room?.id + "/" + room?.game;
  const showPodium = !!mvp && scores !== resultId;
  const finale = useArena((s) => s.finale);
  const nextBoss =
    done && hunt && room.winner === 0 && room.stage < 5 ? guardians[room.stage] : undefined;
  useEffect(() => {
    if (!gun) useArena.setState({ huntPreview: hunt });
  }, [gun, hunt]);
  const header = done
    ? room.mode === "hunt"
      ? room.winner === 0
        ? room.stage >= 4
          ? kalderaAwards[room.stage]
          : "Kaldera ditaklukkan"
        : "Kelompok tumbang"
      : room.winner < 0
        ? "Seri"
        : p?.team === room.winner
          ? "Kamu menang!"
          : "Tim " + team(room.winner) + " menang"
    : gun
      ? "Markas Cawang"
      : "Gua Kaldera";
  return (
    <div
      className={"game-ui battle " + (gun ? "battle-gun" : "battle-sword")}
      style={{ "--element": !gun ? swords[p?.kit ?? kit]!.color : "#ff7227" } as CSSProperties}
      data-hud-control
      onContextMenu={(e) => e.preventDefault()}
    >
      {play && p && <CombatHud m={room} p={p} send={send} mobile={mobile} />}
      {play && gun && p && !menu && (
        <MatchChat m={room} watching={p.team < 0} mobile={mobile} send={send} />
      )}
      {play && gun && <MapLoader key={room.id + "/" + room.game} m={room} />}
      {play && menu && (
        <div className="battle-backdrop">
          <section className="game-panel battle-panel battle-small">
            <header>Menu arena</header>
            <div className="battle-options">
              {gun ? (
                <p>
                  WASD bergerak · Shift lari · Tahan Ctrl (atau C) jongkok, saat lari slide ·{" "}
                  {room.map.air
                    ? "Spasi lompat / jet, pantul di dinding, lepas kait · Q / V menghindar · E kait"
                    : "Spasi lompat · Q / E mengintip · V menghindar"}{" "}
                  · 1 senjata utama · 2 pistol · 3 pisau · 4 granat · 5 bom asap · R isi ulang ·
                  Klik untuk menembak, menebas atau melempar · Tahan X pasang / jinakkan bom · Klik
                  kanan bidik. Berhenti atau jongkok supaya tembakan lebih akurat. Langkah lari
                  terdengar lawan. Tahan Tab untuk papan skor. Enter chat tim, Shift + Enter chat
                  semua.
                </p>
              ) : (
                <SwordGuide mobile={mobile} kit={p?.kit ?? 0} hunt={hunt} />
              )}
              <Button className="battle-cta" onClick={() => useArena.setState({ menu: false })}>
                Lanjut bermain
              </Button>
              <Button onClick={leave}>Keluar pertandingan</Button>
              <Button onClick={exit}>Kembali ke World</Button>
            </div>
          </section>
        </div>
      )}
      {!play && !done && !gun && (
        <DungeonLobby
          key={room?.id ?? "home"}
          data={data}
          id={id}
          kit={p?.kit ?? data?.kit ?? kit}
          pick={pick}
          level={level}
          setLevel={setDifficulty}
          from={room ? (room.from ?? 0) : bossOpen(data?.medals, level, boss) ? boss : 0}
          setFrom={setBoss}
          access={access}
          setAccess={setAccess}
          mode={mode}
          setMode={setMode}
          details={details}
          showBoard={() => setBoard(true)}
          send={send}
          exit={exit}
        />
      )}
      {!play && !done && gun && (
        <ArenaLobby
          showBoard={() => setBoard(true)}
          key={room?.id ?? "home"}
          data={data}
          id={id}
          send={send}
          exit={exit}
          mode={mode}
          setMode={setMode}
          details={details}
          loadout={<Loadout kit={p?.kit ?? data?.kit ?? kit} pick={pick} />}
        />
      )}
      {done && !finale && (
        <div className={"battle-backdrop battle-lobby" + (showPodium ? " battle-victory" : "")}>
          <section className="game-panel battle-panel" data-ui-panel>
            <header>
              {gun ? <Crosshair /> : <Swords />}
              <div>
                {gun && <small>JAKARTA / GUN</small>}
                {header}
              </div>
              {mvp && (
                <Button onClick={() => setScores(showPodium ? resultId : "")}>
                  {showPodium ? "Skor" : "Podium"}
                </Button>
              )}
              {(gun || hunt) && data && (
                <Button onClick={() => setBoard(true)}>
                  <Trophy size={16} /> Prestasi
                </Button>
              )}
              <Button onClick={exit}>
                <ArrowLeft size={17} /> World
              </Button>
            </header>
            <div className="battle-columns" key={room?.id ?? "lobby"}>
              <div className="battle-options">
                <strong>
                  {modes[room.mode]}{" "}
                  {room.mode === "hunt" && (
                    <small>
                      {
                        ["Solo", "Undangan", "Publik"][
                          ["solo", "friends", "public"].indexOf(room.access)
                        ]
                      }
                    </small>
                  )}
                </strong>
                <h2>
                  {room.mode === "hunt"
                    ? room.stage >= 4
                      ? "Tantangan " + (room.stage - 3) + " · " + guardians[room.stage - 1]
                      : room.score[0] + " / 4 tahap"
                    : room.score.join("   –   ")}
                </h2>
                <p>
                  {nextBoss
                    ? "Tantangan berikutnya · " + nextBoss
                    : room.reason || "Pertandingan selesai."}
                </p>
                {hunt && !!p?.blade && (
                  <>
                    <strong className="battle-blade">
                      <Swords size={18} /> {bladeNames[p.blade - 1]} didapat!
                    </strong>
                    <p>
                      Hadiah karena {bladeOrigin(p.blade)}. Pakai di punggungmu saat berada di
                      World.
                    </p>
                    <BladeButton />
                  </>
                )}
                {hunt && (
                  <p>
                    {huntLevels[level]!.name} ·{" "}
                    {room.winner === 0
                      ? data?.medals?.some((v) => v.stage === room.stage && v.level === level)
                        ? bladeNames[room.stage] + " tercatat di Prestasi."
                        : "Kalahkan bos sebelumnya dulu supaya kemenangan ini tercatat."
                      : "Pencapaian tahap yang tuntas tetap tersimpan. Pilih Ulang tahap untuk mencoba lagi."}
                  </p>
                )}
                {gun && p?.badges && Object.keys(p.badges).length > 0 && (
                  <>
                    <strong>Badge kamu</strong>
                    <BadgeRow earned={p.badges} />
                  </>
                )}
              </div>
              <div className="battle-options battle-roster">
                <strong>
                  <Users size={17} />
                  Peserta · {room.players.length}
                  {hunt && "/5"}
                  {gun && <small>Eliminasi / assist / tumbang</small>}
                </strong>
                {room.players.map((v) => (
                  <div className="battle-row" key={v.id} data-mvp={mvp?.id === v.id || undefined}>
                    {mvp?.id === v.id && <Crown size={16} aria-label="MVP" />}
                    <span>
                      {v.id === room.host ? "★ " : ""}
                      {v.name}
                      {v.id === id ? " (kamu)" : ""}
                    </span>
                    <b>
                      {gun && team(v.team)} {v.kills}
                      {gun && " / " + (v.assists ?? 0) + " / " + (v.deaths ?? 0)}{" "}
                      <Skull size={15} />
                    </b>
                  </div>
                ))}
              </div>
            </div>
            {data?.error && <p role="alert">{data.error}</p>}
            <footer>
              <Button onClick={leave}>Tinggalkan ruang</Button>
              {showPodium && room && (
                <span className="battle-result">
                  {gun
                    ? modes[room.mode] + " · " + room.score.join(" – ")
                    : "Pedang " + ["emas", "embun", "gerhana"][room.stage - 3] + " terbuka"}
                </span>
              )}
              {host && done && room.mode === "hunt" && room.winner === 1 && (
                <Button onClick={() => send("retry")}>Ulang tahap</Button>
              )}
              {host && nextBoss && <Button onClick={() => send("rematch")}>Main lagi</Button>}
              {host && (
                <Button
                  className="battle-cta"
                  onClick={() => send(nextBoss ? "challenge" : "rematch")}
                >
                  {nextBoss ? "Tantang bos" : "Main lagi"}
                </Button>
              )}
            </footer>
          </section>
          {room && showPodium && podium && (
            <section className="battle-mvp" aria-label="MVP pertandingan" aria-live="polite">
              <div className="battle-mvp-medal">
                <Crown aria-hidden /> MVP
              </div>
              {podium.map((v, i) => (
                <div
                  key={v.id}
                  className="battle-mvp-name"
                  data-best={i === 0}
                  style={{ left: (0.5 + podiumX(i)) * 100 + "%" }}
                >
                  <small>{gun ? weapons[v.kit]!.name : swords[v.kit]!.role}</small>
                  <strong>{v.name}</strong>
                  <span>
                    {v.kills} <Skull size={13} aria-label="eliminasi" /> · {v.dealt} DMG
                  </span>
                  {hunt && v.healed > 0 && <span>+{v.healed} HP tim</span>}
                  {gun && v.objectives > 0 && (
                    <span>
                      {v.objectives} {room.mode === "capture" ? "titik" : "aksi bom"}
                    </span>
                  )}
                </div>
              ))}
            </section>
          )}
        </div>
      )}
      {!play && hunt && board && data && <KalderaBoard data={data} close={() => setBoard(false)} />}
      {!play && gun && board && data && <CareerBoard data={data} close={() => setBoard(false)} />}
    </div>
  );
}

function CombatHud({
  m,
  p,
  send,
  mobile,
}: {
  m: Match;
  p: Fighter;
  send: Command;
  mobile: boolean;
}) {
  const menu = useArena((s) => s.menu),
    watch = useArena((s) => s.watch),
    locked = useArena((s) => s.locked);
  const current = observer(m, p.id, watch);
  const spectating = current?.id !== p.id || p.waiting || p.team < 0;
  const enabled = !menu && !spectating && !m.pause && p.hp > 0 && m.breakTime <= 0;
  const drag = useRef({ x: 0, y: 0, id: -1, orbit: false, moved: false });
  const thumb = useRef<{ id: number; x: number; y: number } | null>(null);
  const lookArea = useRef<HTMLDivElement>(null);
  const { gun } = m;
  const { air } = m.map;
  const scope = useArena((s) => s.scope);
  const loose = useArena((s) => s.loose);
  const hunt = m.mode === "hunt";
  const floating = mobile && hunt;
  const blade = swords[p.kit]!;
  const boss = m.bots.find((b) => b.boss && b.hp > 0);
  const trail = m.map.trail;
  const remaining = m.bots.filter((b) => b.hp > 0).length;
  const [inviting, setInviting] = useState(false);
  const available = useArena((s) => s.data?.available);
  const { id: room, round, game } = m;
  const kills = useRef(p.kills);
  const latest = useRef(m);
  latest.current = m;
  const [downed, setDowned] = useState("");
  const [earned, setEarned] = useState<string[]>([]);
  const [tally, setTally] = useState(false);
  const streak = useRef({ count: 0, at: 0 });
  const replay = useArena((s) => s.replay);
  const fallen = p.hp <= 0;
  useEffect(() => {
    const scored = p.kills - kills.current;
    kills.current = p.kills;
    if (scored <= 0) return;
    const outs = latest.current.effects
      .filter((e) => e.kind === "out" && e.by === p.id)
      .slice(-scored);
    const victim = outs.at(-1)?.actor;
    const list = Object.keys(badges).filter((k) => outs.some((e) => e.badges?.includes(k)));
    setEarned(list);
    if (list[0]) sound("badge", badgeTier(list[0]), true);
    setDowned(latest.current.players.find((v) => v.id === victim)?.name ?? "Lawan");
    const now = performance.now();
    const chained = now - streak.current.at < 5000;
    streak.current = { count: (chained ? streak.current.count : 0) + scored, at: now };
    if (latest.current.gun) sound("kill", streak.current.count - 1, true);
    const timer = setTimeout(() => setDowned(""), 1900);
    return () => {
      clearTimeout(timer);
      setDowned("");
    };
  }, [p.kills, p.id]);
  useEffect(() => {
    streak.current = { count: 0, at: 0 };
  }, [fallen, round, game]);
  useEffect(() => {
    // An open menu needs Tab to move between its buttons.
    if (!gun || menu) return setTally(false);
    const tab = (e: KeyboardEvent) => {
      if (e.code !== "Tab") return;
      e.preventDefault();
      setTally(e.type === "keydown");
    };
    const hide = () => setTally(false);
    window.addEventListener("keydown", tab);
    window.addEventListener("keyup", tab);
    window.addEventListener("blur", hide);
    return () => {
      window.removeEventListener("keydown", tab);
      window.removeEventListener("keyup", tab);
      window.removeEventListener("blur", hide);
    };
  }, [gun, menu]);
  // Stay bound through a respawn, so the mouse stays captured for the next life.
  const bound = enabled || (gun && !menu && !spectating && !m.pause && fallen && m.breakTime <= 0);
  useEffect(() => {
    if (!floating || !bound || inviting) return;
    const area = lookArea.current;
    const clear = () => {
      thumb.current = null;
      drag.current.id = -1;
      area?.removeAttribute("data-moving");
      area?.style.removeProperty("--stick");
    };
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("blur", clear);
      clear();
    };
  }, [floating, bound, inviting, round, game]);
  useEffect(() => {
    return bound && !inviting
      ? bindCombat({ id: room, round, game, gun, air }, p.id, send)
      : undefined;
  }, [bound, inviting, room, round, game, gun, air, p.id, send]);
  useEffect(() => {
    const area = lookArea.current;
    if (!area || gun || mobile || !bound || inviting || !locked) return;
    let cancelled = false;
    const free = () => {
      if (document.pointerLockElement === area) document.exitPointerLock?.();
    };
    void area
      .requestPointerLock?.()
      ?.then(() => {
        if (cancelled) free();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      free();
    };
  }, [gun, mobile, bound, inviting, locked]);
  const spawnYaw = useRef(0);
  spawnYaw.current = p.yaw;
  useEffect(() => {
    if (!gun) return;
    controls.crouch = controls.aim = false;
    controls.lean = 0;
    if (fallen) return;
    controls.yaw = spawnYaw.current;
    controls.pitch = air ? -0.29 : 0;
  }, [gun, air, fallen]);
  const canSkip = gun && fallen && p.respawn > 0 && p.respawn <= 2.5;
  useEffect(() => {
    if (!canSkip) return;
    const skip = (e: KeyboardEvent) => {
      if (e.code === "Space" && !e.repeat) send("respawn");
    };
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, [canSkip, send]);
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!enabled || inviting) return;
    const mouse = e.pointerType === "mouse";
    if (floating && !mouse) {
      const area = e.currentTarget;
      const rect = area.getBoundingClientRect();
      if (e.clientX < rect.left + rect.width / 2) {
        if (thumb.current) return;
        e.preventDefault();
        area.setPointerCapture(e.pointerId);
        thumb.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        area.style.setProperty("--origin-x", e.clientX - rect.left + "px");
        area.style.setProperty("--origin-y", e.clientY - rect.top + "px");
        area.setAttribute("data-moving", "true");
        return;
      }
      if (drag.current.id !== -1) return;
    }
    const orbit = !gun && !locked && mouse && e.button === 2;
    if (mouse && !orbit && (gun || !mobile || e.button !== 0)) return;
    // A right tap parries. Holding and dragging orbits without firing a shot.
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, orbit, moved: false };
  }
  // pointerdown only reports the first button, so firing while aiming needs mousedown.
  function press(e: MouseEvent<HTMLDivElement>) {
    if (!enabled || inviting || (e.button !== 0 && e.button !== 2)) return;
    if (!gun && ((mobile && e.button === 0) || (e.button === 2 && drag.current.orbit))) return;
    if (gun && !document.pointerLockElement) {
      void e.currentTarget.requestPointerLock?.()?.catch(() => {});
      // This click only catches the mouse again.
      if (loose) {
        useArena.setState({ loose: false });
        return;
      }
    }
    action(e.button === 2 ? (gun ? "aim" : "parry") : "fire", true);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (enabled && thumb.current?.id === e.pointerId) {
      moveStick(e.currentTarget, e.clientX - thumb.current.x, e.clientY - thumb.current.y);
      return;
    }
    const d = drag.current;
    if (e.pointerId !== d.id || !enabled) return;
    if (!gun && locked) {
      // While locked on, a swipe picks the next foe on that side.
      if (Math.abs(e.clientX - d.x) < 44) return;
      controls.swap = Math.sign(e.clientX - d.x);
      d.x = e.clientX;
      return;
    }
    if (d.orbit && !d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    d.moved = true;
    touchLook(e.clientX - d.x, e.clientY - d.y, gun);
    d.x = e.clientX;
    d.y = e.clientY;
  }
  const touch = (key: string, label: string, cd = 0) => (
    <Ability
      key={key}
      name={key}
      label={label}
      gun={gun}
      hunt={hunt}
      small={!mobile}
      kit={p.kit}
      cd={cd}
      air={!!air}
      on={gun && key === (["", "nade", "smoke", "knife"][p.hold] || (p.slot ? "two" : "one"))}
    />
  );
  const peek = (
    <>
      {touch("leanLeft", "Intip kiri")}
      {touch("leanRight", "Intip kanan")}
    </>
  );
  if (hunt && fallen && !spectating) return null;
  return (
    <>
      <div
        ref={lookArea}
        className={"battle-look" + (!gun && !locked ? " free" : "") + (floating ? " floating" : "")}
        onPointerDown={down}
        onMouseDown={press}
        onPointerMove={move}
        onPointerUp={(e) => {
          const d = drag.current;
          if (enabled && d.id === e.pointerId && d.orbit && !d.moved) action("parry", true);
        }}
        onLostPointerCapture={(e) => {
          if (e.pointerId === thumb.current?.id) {
            thumb.current = null;
            controls.x = controls.z = 0;
            controls.run = false;
            e.currentTarget.removeAttribute("data-moving");
            e.currentTarget.style.removeProperty("--stick");
          }
          if (e.pointerId === drag.current.id) {
            drag.current.id = -1;
            drag.current.orbit = false;
          }
        }}
      >
        {floating && !spectating && (
          <div className="battle-stick" aria-label="Analog gerak">
            <i />
          </div>
        )}
      </div>
      {scope >= 0 && (
        <Scope
          kit={scope}
          hit={m.effects.some((e) => e.kind === "hit" && e.actor === current?.id)}
        />
      )}
      <Button
        className="battle-menu"
        aria-label="Menu arena"
        onClick={() => useArena.setState({ menu: true })}
      >
        <Menu />
        {!gun && !mobile && <kbd>Esc</kbd>}
      </Button>
      {available && m.stage < 3 && (
        <Button className="battle-invite" onClick={() => setInviting(!inviting)}>
          Undang
        </Button>
      )}
      {inviting && (
        <div className="battle-pop">
          {available?.map((v) => (
            <Button key={v.id} disabled={v.invited} onClick={() => send("invite", { id: v.id })}>
              {v.name}
            </Button>
          ))}
          <Button onClick={() => setInviting(false)}>Tutup</Button>
        </div>
      )}
      {gun && current && current.team >= 0 && <MiniRadar m={m} p={current} />}
      <div className={"battle-score" + (boss ? " boss" : "")}>
        {boss ? (
          <>
            <strong>
              <Skull size={15} />
              Tk. {m.stage + 1} · {boss.name}
              <small>
                {boss.hp} / {boss.max}
              </small>
            </strong>
            <div className="battle-gauge">
              <i style={{ width: (boss.hp / boss.max) * 100 + "%" }} />
            </div>
            <div className={"battle-gauge battle-poise" + (boss.down > 0 ? " down" : "")}>
              <i style={{ width: (boss.down > 0 ? 1 : boss.stagger / boss.poise) * 100 + "%" }} />
            </div>
            {boss.down > 0 && <span>Tumbang! Serang sekarang</span>}
            {boss.rise > 0 && <span>Bangkit dari tanah</span>}
            {boss.immune > 0 ? (
              <span>Mengamuk! Menjauh dulu</span>
            ) : (
              boss.enraged &&
              boss.down <= 0 && <span>Fase 2 · Serangannya mengejar semua orang</span>
            )}
          </>
        ) : (
          <>
            {hunt ? (
              <strong>
                <Flag size={16} />
                {m.stage < 4 ? m.stage + 1 + " / 4" : "Tantangan " + (m.stage - 3)} ·{" "}
                {stages[m.stage]} · {huntLevels[m.level ?? 1]!.name}
              </strong>
            ) : gun && mobile ? (
              <Button
                className="battle-tab"
                aria-label="Papan skor"
                aria-pressed={tally}
                onClick={() => setTally(!tally)}
              >
                <Versus m={m} p={p} />
              </Button>
            ) : (
              <Versus m={m} p={p} />
            )}
            {m.mode === "capture" ? (
              <Zones m={m} />
            ) : hunt ? (
              <span>
                {trail?.phase === "exit"
                  ? kalderaAwards[m.stage] + " · Lewati gerbang emas"
                  : trail?.phase === "open"
                    ? "Masuki arena"
                    : trail?.phase === "guards"
                      ? "Kalahkan penjaga jalur · " + remaining
                      : "Penjaga tersisa " + remaining}
              </span>
            ) : (
              m.mode === "bomb" && (
                <span className={m.bomb ? "battle-armed" : ""}>{bombStatus(m, p)}</span>
              )
            )}
          </>
        )}
      </div>
      {hunt && <Squad m={m} id={p.id} />}
      {hunt && !!p.blade && <BladePop key={p.blade} tier={p.blade} />}
      {m.pause > 0 ? (
        <div className="battle-notice">Menunggu koneksi · {m.pause} dtk</div>
      ) : m.breakTime > 0 ? (
        <div className="battle-notice">
          {m.why && m.why + " · "}
          {hunt ? "Tahap berikutnya" : "Ronde berikutnya"} · {Math.ceil(m.breakTime)}
        </div>
      ) : loose && enabled ? (
        <div className="battle-notice pointer-events-none">Klik untuk lanjut · Esc untuk menu</div>
      ) : m.intro > 0 ? (
        <div className="battle-notice">
          {gun && gunMaps.find((v) => v.id === m.field)?.name + " · "}
          {Math.ceil(m.intro)}
        </div>
      ) : p.respawn > 0 ? (
        <div className="battle-notice">
          {replay ? "Replay" : "Tumbang"} · kembali dalam {Math.ceil(p.respawn)}
        </div>
      ) : null}
      {downed && gun && !fallen && !earned.length && (
        <div className="battle-kill">
          <Skull size={17} /> {downed} tumbang
        </div>
      )}
      {downed && gun && !fallen && <BadgePop key={p.kills} list={earned} />}
      {gun && <KillFeed m={m} id={p.id} />}
      {gun && tally && <Scoreboard m={m} id={p.id} />}
      {gun && fallen && p.wounds?.length > 0 && (replay || p.respawn > 0) && (
        <Wounds m={m} p={p} skip={canSkip ? () => send("respawn") : undefined} />
      )}
      {gun && fallen && p.team >= 0 && !p.waiting && m.phase === "play" && (
        <NextGun kit={p.kit} send={send} />
      )}
      {spectating ? (
        <div className="battle-watch">
          {p.waiting
            ? "Masuk pada tahap berikutnya"
            : hunt && fallen
              ? "Teman bisa membangkitkanmu"
              : "Menonton"}{" "}
          · {current?.name}
          <Button onClick={() => useArena.setState({ watch: watch + 1 })}>
            <Eye size={16} /> Ganti
          </Button>
          {p.waiting && (
            <select
              aria-label={hunt ? "Peran" : "Pedang"}
              value={p.kit}
              onChange={(e) => send("kit", { kit: Number(e.target.value) })}
            >
              {swords.map((s, i) => (
                <option key={s.name} value={i}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </div>
      ) : (
        <>
          {p.flash > 0 && <div className="battle-hit" />}
          {enabled && m.intro <= 0 && <UseBomb m={m} p={p} mobile={mobile} />}
          {gun && !fallen && p.hold > 0 && p.hold < 3 && !p.throw && (
            <div className="battle-hint">
              {mobile ? "Tekan Tembak untuk melempar" : "Klik untuk melempar · 1 untuk batal"}
            </div>
          )}
          {gun && !fallen && <HitFrom m={m} id={p.id} />}
          {gun && !fallen && <BlastAlert m={m} p={p} />}
          {gun && !fallen && scope < 0 && (
            <div
              className={
                "battle-cross" +
                (p.ads ? " holo" : "") +
                (m.effects.some((e) => (e.kind === "hit" || e.kind === "stab") && e.actor === p.id)
                  ? " hit"
                  : "") +
                (downed ? " kill" : "")
              }
              style={
                {
                  "--gap":
                    Math.round(spreadOf(weapons[p.slot ? 4 : p.kit]!, p, p.ads, m.map) * 420) +
                    "px",
                } as CSSProperties
              }
            >
              <i />
              <b />
              <b />
              <b />
              <b />
            </div>
          )}
          {hunt && <BlendCall m={m} />}
          {hunt && <Rescue m={m} p={p} />}
          {!gun && p.focus > 0 && <div className="battle-focus">Serangan balik siap!</div>}
          {(!gun || !fallen) && <Vitals p={p} gun={gun} team={gun ? team(p.team) : blade.name} />}
          {!gun && boss && (
            <div className="battle-chapter">
              <Flag size={13} />
              {m.stage + 1} · {hunt ? stages[m.stage] : modes[m.mode]}
            </div>
          )}
          {mobile && !floating && (
            <div
              className="battle-stick"
              hidden={gun && fallen}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                stick(e, gun);
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) stick(e, gun);
              }}
              onLostPointerCapture={(e) => {
                controls.x = controls.z = 0;
                controls.run = false;
                e.currentTarget.classList.remove("sprinting");
                e.currentTarget.style.setProperty("--stick", "none");
              }}
            >
              <i />
            </div>
          )}
          {mobile && gun && !air && (
            <div className="battle-pad mobile peek" hidden={fallen}>
              {peek}
            </div>
          )}
          <div
            className={"battle-pad " + (mobile ? "mobile" : "desktop") + (locked ? " locked" : "")}
            hidden={gun && fallen}
          >
            {gun ? (
              <>
                {mobile ? (
                  touch("swap", "Ganti")
                ) : (
                  <>
                    {touch("one", "Utama")}
                    {touch("two", "Pistol")}
                  </>
                )}
                {touch("knife", "Pisau")}
                {touch("reload", "Isi")}
                {touch("nade", "Granat", p.nadeCD)}
                {touch("smoke", "Asap", p.smokeCD)}
                {mobile && touch("aim", "Bidik")}
                {air ? touch("hook", "Kait", p.hookCD) : !mobile && peek}
                {touch("slide", "Jongkok / slide", p.moveCD)}
                {touch("jump", air ? "Jet" : "Lompat")}
              </>
            ) : (
              <>
                {touch("one", blade.skills[0]!, p.cd1)}
                {touch("two", blade.skills[1]!, p.cd2)}
                {touch("ultimate", "Ultimate · " + blade.skills[2], p.cd3)}
                {touch("parry", "Tangkis", p.guardCD)}
                {touch("lock", locked ? "Lepas" : "Kunci")}
              </>
            )}
            {touch("dash", "Hindar", p.moveCD)}
            {(mobile || !gun) &&
              touch("fire", gun ? ["Tembak", "Lempar", "Lempar", "Tebas"][p.hold]! : "Serang")}
          </div>
        </>
      )}
    </>
  );
}
const time = (s: number) => {
  const n = Math.max(0, Math.ceil(s));
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
};
function bombStatus(m: Match, p: Fighter) {
  const attacks = p.team === m.attack;
  if (m.bomb) return p.team < 0 ? "Bom aktif" : attacks ? "Jaga bom" : "Jinakkan bom";
  const job =
    p.team < 0 ? team(m.attack) + " menyerang" : attacks ? "Pasang bom di A / B" : "Jaga A dan B";
  return job;
}
/** Both sides with their score, and between them the time left and what wins. */
function Versus({ m, p }: { m: Match; p: Fighter }) {
  const timed = m.gun && time(m.bomb ? m.bomb.ttl : m.clock);
  const side = (n: number) => (
    <div className={"team" + n} data-mine={p.team === n || undefined}>
      <small>{p.team === n ? (m.gun ? "Tim kamu" : "Kamu") : p.team < 0 ? team(n) : "Lawan"}</small>
      <b>{Math.floor(m.score[n]!)}</b>
    </div>
  );
  return (
    <div className="battle-versus">
      {side(0)}
      <div>
        <b>{timed || "Ronde " + m.round}</b>
        <small>
          {modes[m.mode]} ·{" "}
          {timed && m.mode in { elimination: 1, bomb: 1 } && "Ronde " + m.round + " · "}
          Target {goalOf(m)}
        </small>
      </div>
      {side(1)}
    </div>
  );
}
/** The three zones with how far each is taken. */
function Zones({ m }: { m: Match }) {
  return (
    <div className="battle-zones">
      {m.points.map((z) => {
        const fill = Math.round(z.fill ?? 0);
        const fight = !!z.on?.[0] && !!z.on[1];
        return (
          <div
            key={z.id}
            className={"team" + (z.team ?? -1) + (fight ? " fight" : "")}
            aria-label={"Titik " + z.id + " " + Math.abs(fill) + "%"}
            style={
              {
                "--fill": Math.abs(fill) + "%",
                "--by": fill >= 0 ? "#35caff" : "#ff614e",
              } as CSSProperties
            }
          >
            <b>{z.id}</b>
            <small>{Math.abs(fill)}%</small>
          </div>
        );
      })}
    </div>
  );
}
/** Hold to plant or defuse. On touch this is the button itself. */
function UseBomb({ m, p, mobile }: { m: Match; p: Fighter; mobile: boolean }) {
  const job = usable(m, p);
  useEffect(() => {
    if (job) return () => void action("use", false);
    return undefined;
  }, [job]);
  if (!job) return null;
  const label = job === "plant" ? "pasang bom" : "jinakkan bom";
  return (
    <Button
      className="battle-use"
      style={{ "--fill": (p.use / bombTimes[job]) * 100 + "%" } as CSSProperties}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        action("use", true);
      }}
      onLostPointerCapture={() => action("use", false)}
    >
      <Bomb size={18} /> {mobile ? "Tahan untuk " + label : "Tahan X · " + label}
    </Button>
  );
}
/** Pick the weapon for the next life. The mouse is captured, so the number keys work too. */
function NextGun({ kit, send }: { kit: number; send: Command }) {
  const touch = useTouchControls();
  useEffect(() => {
    const pick = (e: KeyboardEvent) => {
      const n = Number(e.code.replace("Digit", ""));
      if (!e.repeat && n >= 1 && n <= 4) send("kit", { kit: n - 1 });
    };
    window.addEventListener("keydown", pick);
    return () => window.removeEventListener("keydown", pick);
  }, [send]);
  return (
    <div className="battle-next">
      <strong>Senjata berikutnya</strong>
      {weapons.slice(0, 4).map((w, i) => (
        <Button key={w.name} aria-pressed={i === kit} onClick={() => send("kit", { kit: i })}>
          <RifleIcon kit={i} />
          <span>
            {!touch && <kbd>{i + 1}</kbd>} {w.name}
          </span>
        </Button>
      ))}
    </div>
  );
}
/** Every blast about to go off nearby: which way it lies, how far, and whether it reaches you. */
function BlastAlert({ m, p }: { m: Match; p: Fighter }) {
  const far = (v: { x: number; y: number; z: number }) =>
    Math.hypot(v.x - p.x, v.y - p.y, v.z - p.z);
  const threats = [
    ...m.nades
      // Your own throw only matters once it has had time to leave.
      .filter((n) => !n.smoke && (n.by !== p.id || n.ttl < grenade.fuse - 0.6))
      .map((n) => ({ id: n.id, at: n, reach: grenade.radius, name: "granat" })),
    ...(m.bomb && m.bomb.ttl < 8
      ? [{ id: 0, at: m.bomb, reach: bombTimes.reach, name: "bom" }]
      : []),
  ]
    .map((v) => ({ ...v, d: far(v.at) }))
    .filter((v) => v.d < v.reach * 2)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  const near = threats[0];
  if (!near) return null;
  return (
    <>
      {threats.map((v) => {
        const turn = Math.atan2(v.at.x - p.x, p.z - v.at.z) - controls.yaw;
        return (
          <div
            key={v.id}
            className="battle-blast"
            data-near={v.d <= v.reach || undefined}
            style={{ "--turn": turn + "rad" } as CSSProperties}
          ></div>
        );
      })}
      <div className="battle-hint blast" data-near={near.d <= near.reach || undefined} role="alert">
        <Bomb size={18} /> Awas {near.name}! {Math.max(1, Math.round(near.d))} m
      </div>
    </>
  );
}
/** Arcs around the crosshair that point at whoever just shot you. */
function HitFrom({ m, id }: { m: Match; id: string }) {
  const [hits, setHits] = useState<{ id: number; x: number; z: number; until: number }[]>([]);
  const last = useRef(0);
  useEffect(() => {
    const now = performance.now();
    const fresh = m.effects.filter((e) => e.to === id && e.id > last.current);
    last.current = m.effects.at(-1)?.id ?? last.current;
    setHits((old) => {
      const kept = old.filter((h) => h.until > now);
      if (!fresh.length && kept.length === old.length) return old;
      for (const e of fresh) {
        const by = m.players.find((v) => v.id === e.actor);
        if (by) kept.push({ id: e.id, x: by.x, z: by.z, until: now + 900 });
      }
      return kept.slice(-4);
    });
  }, [m, id]);
  const me = m.players.find((v) => v.id === id);
  return me
    ? hits.map((h) => (
        <div
          key={h.id}
          className="battle-from"
          style={{
            transform: `rotate(${Math.atan2(h.x - me.x, me.z - h.z) - controls.yaw}rad)`,
          }}
        />
      ))
    : null;
}
/** Everything that hit you in this life, shown beside the replay. */
function Wounds({ m, p, skip }: { m: Match; p: Fighter; skip: (() => void) | undefined }) {
  const touch = useTouchControls();
  const name = (id: string) => m.players.find((v) => v.id === id)?.name ?? "Lawan";
  return (
    <div className="battle-wounds">
      <strong>
        <Skull size={16} />{" "}
        {p.killer === p.id ? "Terkena granat sendiri" : "Ditumbangkan " + name(p.killer)}
      </strong>
      {p.wounds.map((w) => (
        <div key={w.by + w.kit}>
          <RifleIcon kit={w.kit} />
          <span>
            {name(w.by)}
            <small>
              {weaponName(w.kit)} · {w.hits}× kena
              {w.heads > 0 && " · " + w.heads + " headshot"} · {w.far} m
            </small>
          </span>
          <b>-{w.amount}</b>
        </div>
      ))}
      {skip && <Button onClick={skip}>{touch ? "Lewati" : "Lewati (Spasi)"}</Button>}
    </div>
  );
}
function stick(e: PointerEvent<HTMLDivElement>, gun: boolean) {
  const b = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - b.left - b.width / 2,
    y = e.clientY - b.top - b.height / 2;
  moveStick(e.currentTarget, x, y, gun ? b.width : 0);
}
function moveStick(area: HTMLDivElement, x: number, y: number, gunWidth = 0) {
  const len = Math.hypot(x, y),
    mag = Math.max(len, gunWidth ? gunWidth * 0.32 : 35);
  controls.x = x / mag;
  controls.z = -y / mag;
  controls.run = gunWidth ? len > gunWidth * (controls.run ? 0.33 : 0.41) : len > 41;
  if (gunWidth) area.classList.toggle("sprinting", controls.run);
  if (gunWidth && controls.run) controls.crouch = false;
  area.style.setProperty(
    "--stick",
    "translate(" + controls.x * 30 + "px," + -controls.z * 30 + "px)",
  );
}
