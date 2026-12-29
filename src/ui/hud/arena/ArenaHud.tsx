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
  ChevronLeft,
  ChevronRight,
  Bomb,
  Check,
  Crosshair,
  Eye,
  Flag,
  Menu,
  Skull,
  Swords,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { GameButton as Button } from "@/ui/game-ui/GamePanel";
import { useChannels } from "@/net/channel-store";
import { getActiveChannel } from "@/net/useWorldChannel";
import { useNet } from "@/net/net-store";
import { useTouchControls } from "@/hooks/use-touch";
import { visitArena, useVisit } from "@/game/venues/store";
import { type Gate } from "@/game/arena/gates";
import { useArena, observer, type Match, type Fighter, type Command } from "@/game/arena/store";
import { action, bindCombat, controls, touchLook } from "@/game/arena/input";
import { bindSound, sound } from "@/game/arena/sounds";
import {
  blends,
  modes,
  spreadOf,
  goal,
  stages,
  swords,
  weapons,
  gunModes,
  outfits,
  dungeonOutfits,
  botLevels,
  huntLevels,
  kalderaAwards,
  guardians,
  bombTimes,
  usable,
  duelModes,
} from "../../../../relay/arena-world.mjs";
import { ConnectionStatus } from "../ConnectionStatus";
import { Ability, MiniRadar, Vitals, RifleIcon } from "./CombatIcons";
import { KalderaBoard } from "./KalderaBoard";
import "./arena.css";

const details: Record<string, string> = {
  capture:
    "Rebut titik A, B, dan C. Isi sampai 100%, lalu titik itu memberi poin selama tim kamu memegangnya. 100 poin menang.",
  deathmatch: "Tim pertama dengan 20 eliminasi menang. Pemain yang tumbang hidup kembali.",
  elimination: "Satu nyawa per ronde. Menangkan tiga ronde untuk meraih kemenangan.",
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
function Loadout({
  gun,
  kit,
  hunt,
  pick,
}: {
  gun: boolean;
  kit: number;
  hunt: boolean;
  pick: (kit: number) => void;
}) {
  const sword = swords[kit]!;
  const partners = blends
    .filter((b) => b.kits.includes(kit))
    .map((b) => swords[b.kits.find((k) => k !== kit)!]!.name + " → " + b.name);
  return (
    <div className="battle-options">
      <strong>
        {gun ? "Senjata utama + pistol" : "Pedang elemen"} <small>Gratis</small>
      </strong>
      <div className="battle-choices">
        {(gun ? weapons.slice(0, 4) : swords).map((w, i) => (
          <Button key={w.name} aria-label={w.name} aria-pressed={i === kit} onClick={() => pick(i)}>
            {gun ? <RifleIcon kit={i} /> : <Swords size={19} style={{ color: swords[i]!.color }} />}
            {w.name}
            {!gun && <span>{swords[i]!.role}</span>}
          </Button>
        ))}
      </div>
      {gun ? (
        <p>
          {weapons[kit]!.ammo} peluru · Jangkauan {weapons[kit]!.range} m
        </p>
      ) : (
        <div className="kaldera-skills">
          <strong>
            {sword.role} · {sword.name}
          </strong>
          {sword.skills.map((skill, i) => (
            <div key={skill}>
              <b>{i === 2 ? "Ultimate" : "Jurus " + (i + 1)}</b>
              <span>{skill}</span>
              <b>{sword.damage[i]} DMG</b>
            </div>
          ))}
          <p>
            {sword.detail} · {sword.ultimate}
          </p>
        </div>
      )}
      {!gun && hunt && (
        <>
          <p>
            Jurus 1 memecah tanah ke depan. Jurus 2 mengangkat musuh lalu membantingnya. Ultimate
            merangkai terjangan, tebasan udara, dan hantaman elemen.
          </p>
          <p>Paduan bersama teman · {partners.join(" · ")}</p>
        </>
      )}
    </div>
  );
}
function SwordGuide({ mobile, kit }: { mobile: boolean; kit: number }) {
  if (mobile)
    return (
      <p>
        Gerakkan analog untuk berjalan dan geser layar untuk memutar kamera. Ketuk Serang untuk
        kombo atau tahan lalu lepas untuk tebasan kuat. Ketuk perisai untuk menangkis dan gembok
        untuk mengikuti lawan. Tombol mahkota mengaktifkan Ultimate.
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
        membebaskan kursor.
      </p>
    </>
  );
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
  const [board, setBoard] = useState(false);
  const [access, setAccess] = useState("solo");
  const [kit, setKit] = useState(0);
  const room = data?.room,
    p = room?.players.find((v) => v.id === id);
  const host = room?.host === id;
  const level = room?.level ?? difficulty;
  const hunt = !gun && (room?.mode ?? mode) === "hunt";
  const outfit = p?.outfit ?? data?.outfit ?? 0;
  const cycle = (step: 1 | -1) => send("outfit", { step });
  const pick = (kit: number) => {
    setKit(kit);
    send("kit", { kit });
  };
  const leave = () => send("leave");
  const play = room?.phase === "play";
  const done = room?.phase === "done";
  const finale = useArena((s) => s.finale);
  const nextBoss = done && hunt && room.winner === 0 ? guardians[room.stage] : undefined;
  const levels = hunt && !play && !done && (
    <div className="battle-choices kaldera-levels" role="group" aria-label="Kesulitan">
      {huntLevels.map((l, i) => (
        <Button
          key={l.name}
          aria-pressed={i === level}
          disabled={!!room && !host}
          onClick={() => (room ? send("level", { level: i }) : setDifficulty(i))}
        >
          {l.name}
        </Button>
      ))}
    </div>
  );
  const fitting = !done && (gun || (room?.mode ?? mode) === "hunt");
  const costumes = gun ? outfits : dungeonOutfits;
  useEffect(() => {
    if (!gun) useArena.setState({ huntPreview: fitting });
  }, [gun, fitting]);
  const header = done
    ? room.mode === "hunt"
      ? room.winner === 0
        ? room.stage >= 4
          ? kalderaAwards[room.stage]
          : "Kaldera ditaklukkan"
        : "Kelompok tumbang"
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
      {play && menu && (
        <div className="battle-backdrop">
          <section className="game-panel battle-panel battle-small">
            <header>Menu arena</header>
            <div className="battle-options">
              {gun ? (
                <p>
                  WASD bergerak · Shift lari · Spasi lompat / jet, pantul di dinding, lepas kait · C
                  slide · Q dash · E kait · F ganti · R isi ulang · G granat · Tahan X pasang /
                  jinakkan bom · Klik kanan bidik
                </p>
              ) : (
                <SwordGuide mobile={mobile} kit={p?.kit ?? 0} />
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
      {!play && !finale && (
        <div className={"battle-backdrop battle-lobby" + (fitting ? " fitting" : "")}>
          <section className="game-panel battle-panel" data-ui-panel>
            <header>
              {gun ? <Crosshair /> : <Swords />}
              <div>
                <small>{gun ? "JAKARTA   /   GUN" : "BROMO   /   SWORD"}</small>
                {header}
              </div>
              {hunt && data && (
                <Button onClick={() => setBoard(true)}>
                  <Trophy size={16} /> Prestasi
                </Button>
              )}
              <Button onClick={exit}>
                <ArrowLeft size={17} /> World
              </Button>
            </header>
            <div className="battle-columns" key={room?.id ?? "lobby"}>
              {!data ? (
                <div className="battle-options">
                  Menghubungkan ke arena…<Button onClick={() => send("sync")}>Coba lagi</Button>
                </div>
              ) : !room ? (
                <div className="battle-options">
                  <strong>Pilih permainan</strong>
                  <div className="battle-choices">
                    {(gun ? gunModes : ["hunt", ...duelModes]).map((v) => (
                      <Button key={v} aria-pressed={v === mode} onClick={() => setMode(v)}>
                        {modes[v]}
                      </Button>
                    ))}
                  </div>
                  <p>{details[mode]}</p>
                  {mode === "hunt" && (
                    <div className="battle-choices">
                      {[
                        ["solo", "Solo"],
                        ["friends", "Undang teman"],
                        ["public", "Publik"],
                      ].map(([v, label]) => (
                        <Button key={v} aria-pressed={v === access} onClick={() => setAccess(v!)}>
                          {label}
                        </Button>
                      ))}
                    </div>
                  )}
                  <Loadout
                    gun={gun}
                    kit={gun ? kit : (data.kit ?? kit)}
                    hunt={mode === "hunt"}
                    pick={pick}
                  />
                </div>
              ) : (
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
                  {done ? (
                    <>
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
                      {hunt && (
                        <p>
                          {huntLevels[level]!.name} ·{" "}
                          {room.winner === 0
                            ? "Pedang " +
                              ["emas", "embun", "gerhana"][room.stage - 3] +
                              " bisa kamu pamerkan di World."
                            : "Pencapaian tahap yang tuntas tetap tersimpan. Pilih Ulang tahap untuk mencoba lagi."}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <p>{details[room.mode]}</p>
                      <Loadout
                        gun={gun}
                        kit={p?.kit ?? kit}
                        hunt={room.mode === "hunt"}
                        pick={pick}
                      />
                      {host && room.access === "friends" && (
                        <>
                          <strong>Undang ke kelompok</strong>
                          <p>Teman harus masuk Gua Kaldera di channel yang sama.</p>
                          {data.available?.map((v) => (
                            <Button
                              key={v.id}
                              disabled={v.invited}
                              onClick={() => send("invite", { id: v.id })}
                            >
                              {v.name} · {v.invited ? "Diundang" : "Undang"}
                            </Button>
                          ))}
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
              {data && (
                <div className="battle-options battle-roster">
                  {hunt && !done && (
                    <>
                      <strong>Kesulitan · {huntLevels[level]!.name}</strong>
                      {room && levels}
                      <p>
                        HP musuh {Math.round(huntLevels[level]!.health * 100)}% · Serangan{" "}
                        {Math.round(huntLevels[level]!.damage * 100)}% · Poin ×{level + 1}
                      </p>
                    </>
                  )}
                  <strong>
                    <Users size={17} />
                    {room
                      ? "Peserta · " + room.players.length + (hunt ? "/5" : "")
                      : "Ruang tersedia"}
                  </strong>
                  {!room ? (
                    data.rooms?.length ? (
                      data.rooms.map((v) => (
                        <Button key={v.id} onClick={() => send("join", { id: v.id })}>
                          {v.invited ? "Undangan · " : ""}
                          {v.host} · {modes[v.mode]} · {v.count}
                          {v.mode === "hunt" && "/5 · " + huntLevels[v.level ?? 1]!.name}
                          {v.stage !== null ? " · Susul tahap " + (v.stage + 2) : ""}
                        </Button>
                      ))
                    ) : (
                      <p>Belum ada ruang terbuka di channel ini. Buat ruang untuk memulai.</p>
                    )
                  ) : (
                    room.players.map((v) => (
                      <div className="battle-row" key={v.id}>
                        <span>
                          {v.id === room.host ? "★ " : ""}
                          {v.name}
                          {v.id === id ? " (kamu)" : ""}
                        </span>
                        {done ? (
                          <b>
                            {v.kills} <Skull size={15} />
                          </b>
                        ) : (
                          <>
                            {(v.ready || v.id === room.host) && <Check size={16} />}
                            {host && gun ? (
                              <select
                                aria-label={"Tim " + v.name}
                                value={v.team}
                                onChange={(e) =>
                                  send("assign", { id: v.id, team: Number(e.target.value) })
                                }
                              >
                                {[0, 1, -1].map((t) => (
                                  <option key={t} value={t}>
                                    {team(t)}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <b>{room.mode === "hunt" ? swords[v.kit]!.role : team(v.team)}</b>
                            )}
                            {host && v.bot && (
                              <Button
                                className="battle-unbot"
                                aria-label={"Hapus " + v.name}
                                onClick={() => send("unbot", { id: v.id })}
                              >
                                <X size={16} />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    ))
                  )}
                  {room && gun && !done && (
                    <>
                      <strong>Level bot</strong>
                      <div className="battle-choices">
                        {botLevels.map((v, i) => (
                          <Button
                            key={v}
                            aria-pressed={i === room.level}
                            disabled={!host}
                            onClick={() => send("level", { level: i })}
                          >
                            {v}
                          </Button>
                        ))}
                      </div>
                      {host && room.players.filter((v) => v.team >= 0).length < 6 && (
                        <Button onClick={() => send("bot")}>Tambah bot</Button>
                      )}
                      <p>
                        Dua tim seimbang, masing-masing 1–3 pemain. Tambah bot untuk main sendiri.
                        Sisanya bisa menonton.
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
            {data?.error && <p role="alert">{data.error}</p>}
            {data && (
              <footer>
                {room ? (
                  <Button onClick={leave}>Tinggalkan ruang</Button>
                ) : hunt ? (
                  levels
                ) : (
                  <span>{gun ? "PvP · 1v1 / 2v2 / 3v3" : "Orang ketiga · PvE / PvP"}</span>
                )}
                {host && done && room.mode === "hunt" && room.winner === 1 && (
                  <Button onClick={() => send("retry")}>Ulang tahap</Button>
                )}
                {host && nextBoss && <Button onClick={() => send("rematch")}>Main lagi</Button>}
                {!room ? (
                  <Button
                    className="battle-cta"
                    onClick={() => send("create", { mode, access, ...(hunt && { level }) })}
                  >
                    Buat ruang
                  </Button>
                ) : host ? (
                  <Button
                    className="battle-cta"
                    onClick={() => send(nextBoss ? "challenge" : done ? "rematch" : "start")}
                  >
                    {nextBoss ? "Tantang bos" : done ? "Main lagi" : "Mulai"}
                  </Button>
                ) : (
                  !done && (
                    <Button className="battle-cta" onClick={() => send("ready")}>
                      {p?.ready ? "Batal siap" : "Siap"}
                    </Button>
                  )
                )}
              </footer>
            )}
          </section>
          {fitting && (
            <div className="battle-outfit">
              <Button aria-label="Kostum sebelumnya" onClick={() => cycle(-1)}>
                <ChevronLeft />
              </Button>
              <div aria-live="polite">
                <small>
                  {hunt && swords[outfit]
                    ? swords[outfit].role
                    : `Kostum ${outfit + 1}/${costumes.length}`}{" "}
                  · Gratis
                </small>
                <strong>{costumes[outfit]}</strong>
              </div>
              <Button aria-label="Kostum berikutnya" onClick={() => cycle(1)}>
                <ChevronRight />
              </Button>
            </div>
          )}
        </div>
      )}
      {!play && hunt && board && data && <KalderaBoard data={data} close={() => setBoard(false)} />}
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
  const lookArea = useRef<HTMLDivElement>(null);
  const { gun } = m;
  const hunt = m.mode === "hunt";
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
  const headshot = useRef(false);
  const replay = useArena((s) => s.replay);
  const fallen = p.hp <= 0;
  useEffect(() => {
    const scored = p.kills > kills.current;
    kills.current = p.kills;
    if (!scored) return;
    const out = latest.current.effects.filter((e) => e.kind === "out" && e.by === p.id).at(-1);
    const victim = out?.actor;
    headshot.current = !!out?.head;
    setDowned(latest.current.players.find((v) => v.id === victim)?.name ?? "Lawan");
    if (latest.current.gun) sound("kill", 0, true);
    const timer = setTimeout(() => setDowned(""), 1500);
    return () => {
      clearTimeout(timer);
      setDowned("");
    };
  }, [p.kills, p.id]);
  // Stay bound through a respawn, so the mouse stays captured for the next life.
  const bound = enabled || (gun && !menu && !spectating && !m.pause && fallen && m.breakTime <= 0);
  useEffect(() => {
    return bound && !inviting ? bindCombat({ id: room, round, game, gun }, p.id, send) : undefined;
  }, [bound, inviting, room, round, game, gun, p.id, send]);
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
    if (!gun || fallen) return;
    controls.yaw = spawnYaw.current;
    controls.pitch = -0.29;
  }, [gun, fallen]);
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
    if (gun && !document.pointerLockElement)
      void e.currentTarget.requestPointerLock?.()?.catch(() => {});
    action(e.button === 2 ? (gun ? "aim" : "parry") : "fire", true);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (e.pointerId !== d.id || !enabled || (!gun && locked)) return;
    if (d.orbit && !d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    d.moved = true;
    touchLook(e.clientX - d.x, e.clientY - d.y, gun);
    d.x = e.clientX;
    d.y = e.clientY;
  }
  const touch = (key: string, label: string, cd = 0) => (
    <Ability key={key} name={key} label={label} gun={gun} small={!mobile} kit={p.kit} cd={cd} />
  );
  const score = m.score.map(Math.floor);
  return (
    <>
      <div
        ref={lookArea}
        className={"battle-look" + (!gun && !locked ? " free" : "")}
        onPointerDown={down}
        onMouseDown={press}
        onPointerMove={move}
        onPointerUp={(e) => {
          const d = drag.current;
          if (enabled && d.id === e.pointerId && d.orbit && !d.moved) action("parry", true);
        }}
        onLostPointerCapture={(e) => {
          if (e.pointerId === drag.current.id) {
            drag.current.id = -1;
            drag.current.orbit = false;
          }
        }}
      />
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
          </>
        ) : (
          <>
            <strong>
              {hunt ? (
                <>
                  <Flag size={16} />
                  {m.stage < 4 ? m.stage + 1 + " / 4" : "Tantangan " + (m.stage - 3)} ·{" "}
                  {stages[m.stage]} · {huntLevels[m.level ?? 1]!.name}
                </>
              ) : (
                <>
                  <b>{score[0]}</b>
                  {modes[m.mode]} · {goal[m.mode]}
                  <b>{score[1]}</b>
                </>
              )}
            </strong>
            {m.mode === "capture" ? (
              <Zones m={m} />
            ) : (
              <span className={m.bomb ? "battle-armed" : ""}>
                {hunt
                  ? trail?.phase === "exit"
                    ? kalderaAwards[m.stage] + " · Lewati gerbang emas"
                    : trail?.phase === "open"
                      ? "Masuki arena"
                      : trail?.phase === "guards"
                        ? "Kalahkan penjaga jalur · " + remaining
                        : "Penjaga tersisa " + remaining
                  : m.mode === "bomb"
                    ? bombStatus(m, p)
                    : "Ronde " + m.round}
              </span>
            )}
          </>
        )}
      </div>
      {m.pause > 0 ? (
        <div className="battle-notice">Menunggu koneksi · {m.pause} dtk</div>
      ) : m.breakTime > 0 ? (
        <div className="battle-notice">
          {m.why && m.why + " · "}
          {hunt ? "Tahap berikutnya" : "Ronde berikutnya"} · {Math.ceil(m.breakTime)}
        </div>
      ) : m.intro > 0 ? (
        <div className="battle-notice">{Math.ceil(m.intro)}</div>
      ) : p.respawn > 0 ? (
        <div className="battle-notice">
          {replay ? "Replay" : "Tumbang"} · kembali dalam {Math.ceil(p.respawn)}
        </div>
      ) : null}
      {downed && gun && !fallen && (
        <div className="battle-kill">
          <Skull size={17} /> {headshot.current && <em>Headshot</em>} {downed} tumbang
        </div>
      )}
      {gun && fallen && p.wounds?.length > 0 && (replay || p.respawn > 0) && (
        <Wounds m={m} p={p} skip={canSkip ? () => send("respawn") : undefined} />
      )}
      {gun && fallen && p.team >= 0 && !p.waiting && m.phase === "play" && (
        <NextGun kit={p.kit} send={send} />
      )}
      {spectating ? (
        <div className="battle-watch">
          {p.waiting ? "Masuk pada tahap berikutnya" : "Menonton"} · {current?.name}
          <Button onClick={() => useArena.setState({ watch: watch + 1 })}>
            <Eye size={16} /> Ganti
          </Button>
          {p.waiting && (
            <select
              aria-label="Pedang"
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
          {gun && !fallen && <HitFrom m={m} id={p.id} />}
          {gun && !fallen && (
            <div
              className={
                "battle-cross" +
                (m.effects.some((e) => e.kind === "hit" && e.actor === p.id) ? " hit" : "") +
                (downed ? " kill" : "")
              }
              style={
                {
                  "--gap":
                    Math.round(
                      spreadOf(weapons[p.slot ? 4 : p.kit]!, p.bloom, p.ads, p.slide) * 420,
                    ) + "px",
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
          {!gun && p.focus > 0 && <div className="battle-focus">Serangan balik siap!</div>}
          {(!gun || !fallen) && <Vitals p={p} gun={gun} team={gun ? team(p.team) : blade.name} />}
          {!gun && boss && (
            <div className="battle-chapter">
              <Flag size={13} />
              {m.stage + 1} · {hunt ? stages[m.stage] : modes[m.mode]}
            </div>
          )}
          {mobile && (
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
          <div
            className={"battle-pad " + (mobile ? "mobile" : "desktop") + (locked ? " locked" : "")}
            hidden={gun && fallen}
          >
            {gun ? (
              <>
                {touch("swap", "Ganti")}
                {touch("reload", "Isi")}
                {touch("nade", "Granat", p.nadeCD)}
                {touch("aim", "Bidik")}
                {touch("hook", "Kait", p.hookCD)}
                {touch("slide", "Slide", p.moveCD)}
                {touch("jump", "Jet")}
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
            {touch("dash", gun ? "Dash" : "Hindar", p.moveCD)}
            {touch("fire", gun ? "Tembak" : "Serang")}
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
  if (m.bomb)
    return (
      (p.team < 0 ? "Bom aktif" : attacks ? "Jaga bom" : "Jinakkan bom") + " · " + time(m.bomb.ttl)
    );
  const job =
    p.team < 0 ? team(m.attack) + " menyerang" : attacks ? "Pasang bom di A / B" : "Jaga A dan B";
  return job + " · " + time(m.clock);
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
        <Skull size={16} /> Ditumbangkan {name(p.killer)}
      </strong>
      {p.wounds.map((w) => (
        <div key={w.by + w.kit}>
          <RifleIcon kit={w.kit} />
          <span>
            {name(w.by)}
            <small>
              {weapons[w.kit]?.name ?? "Granat"} · {w.hits}× kena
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
  const len = Math.hypot(x, y),
    mag = Math.max(len, gun ? b.width * 0.32 : 35);
  controls.x = x / mag;
  controls.z = -y / mag;
  controls.run = gun ? len > b.width * (controls.run ? 0.33 : 0.41) : len > 41;
  if (gun) e.currentTarget.classList.toggle("sprinting", controls.run);
  e.currentTarget.style.setProperty(
    "--stick",
    "translate(" + controls.x * 30 + "px," + -controls.z * 30 + "px)",
  );
}
