import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Blend,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  DoorOpen,
  Flame,
  LockKeyhole,
  LogOut,
  Sword,
  Trophy,
  UserPlus,
  X,
} from "lucide-react";
import { useProfile } from "@/identity/profile-store";
import { GameButton as Button } from "@/ui/game-ui/GamePanel";
import { bossOpen, lobbySquad, type Command, type Snapshot } from "@/game/arena/store";
import {
  blends,
  duelModes,
  dungeonOutfits,
  guardians,
  huntLevels,
  modes,
  swords,
} from "../../../../relay/arena-world.mjs";
import { DungeonIcon, SkillIcon } from "./CombatIcons";
import "./dungeon-lobby.css";

const accessTypes = { solo: "Solo", friends: "Undang teman", public: "Publik" };
/** What each role does for the group, in the order of swords. The Tanker's depends on the level. */
const jobs = [
  "Penyerang jarak dekat",
  "Penyerang jarak jauh",
  "",
  "Menikam dari belakang",
  "Memulihkan HP tim",
];
const percent = (n: number) => Math.round(n * 100) + "%";

function Choices({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="cave-choices" role="group" aria-label={label}>
      {children}
    </div>
  );
}

function RolePlaque({
  kit,
  hunt,
  pick,
  mates,
  level,
}: {
  kit: number;
  level: number;
  hunt: boolean;
  /** Undefined when playing alone. */
  mates: { name: string; kit: number }[] | undefined;
  pick: (kit: number) => void;
}) {
  const sword = swords[kit]!;
  const label = (i: number) => (hunt ? swords[i]!.role : swords[i]!.name);
  return (
    <section className="cave-plaque cave-role" aria-label={hunt ? "Peran" : "Pedang"}>
      <Choices label={hunt ? "Pilih peran" : "Pilih pedang"}>
        {swords.map((s, i) => (
          <Button key={s.name} aria-pressed={i === kit} onClick={() => pick(i)}>
            <DungeonIcon kit={i} size={22} />
            {label(i)}
          </Button>
        ))}
      </Choices>
      <div className="cave-detail" key={kit}>
        <div className="cave-line">
          <h2>{label(kit)}</h2>
          <p>
            {hunt
              ? jobs[kit] || "Menahan " + percent(1 - huntLevels[level]!.armor) + " damage"
              : sword.detail}
          </p>
        </div>
        <ul>
          {mates && (
            <li>
              <Blend aria-hidden />
              <span>
                <b>Paduan tim</b>
                {blends
                  .filter((b) => b.kits.includes(kit))
                  .map((b) => {
                    const other = b.kits.find((k) => k !== kit)!;
                    const mate = mates.find((v) => v.kit === other);
                    return b.name + " dengan " + (mate?.name ?? swords[other]!.role);
                  })
                  .join(", ")}
              </span>
            </li>
          )}
          {hunt && (
            <li>
              <Sword aria-hidden />
              <span>
                <b>Serangan biasa</b>
                {sword.style}
              </span>
            </li>
          )}
          {sword.skills.map((skill, i) => {
            const mend = hunt && sword.mend?.[i];
            return (
              <li key={skill}>
                <SkillIcon kit={kit} index={i} />
                <span>
                  <b>{skill}</b>
                  {hunt ? sword.guide[i] : i === 2 && sword.ultimate}
                </span>
                <strong data-heal={!!mend}>
                  {mend ? "+" + mend.heal : (hunt ? sword.raid : sword.damage)[i]}
                  <small>{mend ? "HP" : "damage"}</small>
                </strong>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

type Props = {
  data: Snapshot | null;
  id: string;
  kit: number;
  pick: (kit: number) => void;
  level: number;
  setLevel: (n: number) => void;
  from: number;
  setFrom: (n: number) => void;
  access: string;
  setAccess: (s: string) => void;
  mode: string;
  setMode: (value: string) => void;
  details: Record<string, string>;
  showBoard: () => void;
  send: Command;
  exit: () => void;
};

/** Everything a run needs on one screen: role on the left, hero in the middle, mission on the right. */
export function DungeonLobby({
  data,
  id,
  kit,
  pick,
  level,
  setLevel,
  from,
  setFrom,
  access,
  setAccess,
  mode,
  setMode,
  details,
  showBoard,
  send,
  exit,
}: Props) {
  const [view, setView] = useState<"" | "rooms" | "invite">("");
  const room = data?.room;
  const me = room?.players.find((v) => v.id === id);
  const host = room?.host === id;
  const profile = useProfile((s) => s.profile?.displayName);
  const selected = room?.mode ?? mode;
  const hunt = selected === "hunt";
  const { squad } = lobbySquad(data ?? { room: null }, id);
  const size = !hunt ? 2 : room?.access === "solo" ? 1 : 5;
  const locked = !!room && !host;
  const outfit = me?.outfit ?? data?.outfit ?? 0;
  const solo = hunt && access === "solo";
  const next = [4, 5].find((stage) => !bossOpen(data?.medals, level, stage));
  const go = () => {
    if (room) return send(host ? "start" : "ready");
    send("create", { mode, ...(hunt && { access, level, from }) });
    if (solo) send("start");
  };
  return (
    <section className="cave" aria-label="Lobi Gua Kaldera">
      <header>
        <h1>Gua Kaldera</h1>
        {room ? (
          <strong>
            {hunt ? accessTypes[room.access as keyof typeof accessTypes] : modes[selected]} ·{" "}
            {squad.length}/{size}
          </strong>
        ) : (
          <Choices label="Mode">
            <Button aria-pressed={hunt} onClick={() => setMode("hunt")}>
              Dungeon
            </Button>
            <Button aria-pressed={!hunt} onClick={() => setMode(hunt ? duelModes[0]! : mode)}>
              Duel
            </Button>
          </Choices>
        )}
        <nav aria-label="Menu">
          {hunt && data && (
            <Button aria-label="Prestasi" onClick={showBoard}>
              <Trophy size={18} />
              <span>Prestasi</span>
            </Button>
          )}
          {room ? (
            <Button aria-label="Tinggalkan ruang" onClick={() => send("leave")}>
              <LogOut size={18} />
              <span>Tinggalkan</span>
            </Button>
          ) : (
            <Button
              aria-label="Ruang"
              aria-pressed={view === "rooms"}
              onClick={() => setView(view === "rooms" ? "" : "rooms")}
            >
              <DoorOpen size={18} />
              <span>Ruang</span>
              {!!data?.rooms?.length && <b>{data.rooms.length}</b>}
            </Button>
          )}
          <Button onClick={exit}>
            <ArrowLeft size={18} /> World
          </Button>
        </nav>
      </header>

      <RolePlaque
        kit={kit}
        level={level}
        hunt={hunt}
        pick={pick}
        mates={
          hunt && (room?.access ?? access) !== "solo" ? squad.filter((v) => v.id !== id) : undefined
        }
      />

      {data?.error && <p role="alert">{data.error}</p>}
      <div className="cave-hero">
        <strong>
          {host && <Crown size={15} aria-label="Ketua" />}
          <span>{me?.name ?? (profile || "Kamu")}</span>
        </strong>
        {hunt && (
          <div>
            <Button aria-label="Kostum sebelumnya" onClick={() => send("outfit", { step: -1 })}>
              <ChevronLeft />
            </Button>
            <span aria-live="polite">{dungeonOutfits[outfit]}</span>
            <Button aria-label="Kostum berikutnya" onClick={() => send("outfit", { step: 1 })}>
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>

      <div className="cave-mission">
        <section className="cave-plaque" aria-label="Misi">
          {view ? (
            <>
              <div className="cave-back">
                <h2>{view === "rooms" ? "Ruang terbuka" : "Undang teman"}</h2>
                <Button aria-label="Tutup" onClick={() => setView("")}>
                  <X size={18} />
                </Button>
              </div>
              {view === "rooms" &&
                data?.rooms?.map((v) => (
                  <Button
                    key={v.id}
                    className="cave-room"
                    onClick={() => send("join", { id: v.id })}
                  >
                    <b>{v.host}</b>
                    <span>
                      {v.invited && "Mengundangmu · "}
                      {modes[v.mode]} ·{" "}
                      {v.mode === "hunt"
                        ? huntLevels[v.level]!.name + " · " + v.count + "/5"
                        : v.count + "/2"}
                      {v.stage === null && v.from ? " · Langsung Tk. " + (v.from + 1) : ""}
                      {v.stage !== null ? " · Susul tahap " + (v.stage + 2) : ""}
                    </span>
                  </Button>
                ))}
              {view === "rooms" && !data?.rooms?.length && (
                <p>
                  Belum ada ruang terbuka di channel ini. Buat ruang Publik supaya yang lain ikut.
                </p>
              )}
              {view === "invite" &&
                data?.available?.map((v) => (
                  <Button
                    key={v.id}
                    className="cave-room"
                    disabled={v.invited}
                    onClick={() => send("invite", { id: v.id })}
                  >
                    <b>{v.name}</b>
                    <span>{v.invited ? "Sudah diundang" : "Undang ke ruangmu"}</span>
                  </Button>
                ))}
              {view === "invite" && !data?.available?.length && (
                <p>
                  Belum ada teman yang bisa diundang. Minta mereka masuk Gua Kaldera di channel ini.
                </p>
              )}
            </>
          ) : (
            <>
              {room ? (
                size > 1 && (
                  <ul className="cave-party" aria-label={"Kelompok " + squad.length + "/" + size}>
                    {squad.map((v) => (
                      <li key={v.id}>
                        <i>
                          <DungeonIcon
                            kit={v.kit}
                            size={20}
                            role="img"
                            aria-label={swords[v.kit]!.role}
                          />
                          {room.host === v.id ? (
                            <Crown aria-label="Ketua" />
                          ) : (
                            v.ready && <Check aria-label="Siap" />
                          )}
                        </i>
                        <span>{v.id === id ? "Kamu" : v.name}</span>
                      </li>
                    ))}
                    {Array.from({ length: size - squad.length }, (_, i) => (
                      <li key={i} data-empty>
                        {host && hunt && room.access === "friends" ? (
                          <Button
                            aria-label={"Undang teman " + (i + 1)}
                            onClick={() => setView("invite")}
                          >
                            <UserPlus size={18} />
                          </Button>
                        ) : (
                          <i />
                        )}
                        <span>
                          {host && hunt && room.access === "friends" ? "Undang" : "Kosong"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )
              ) : hunt ? (
                <Choices label="Main dengan siapa">
                  {Object.entries(accessTypes).map(([key, label]) => (
                    <Button key={key} aria-pressed={access === key} onClick={() => setAccess(key)}>
                      {label}
                    </Button>
                  ))}
                </Choices>
              ) : null}
              {hunt ? (
                <>
                  <div className="cave-line">
                    <h2>Kesulitan</h2>
                    <p>
                      HP {percent(huntLevels[level]!.health)}, serangan{" "}
                      {percent(huntLevels[level]!.damage)}, kecepatan{" "}
                      {percent(huntLevels[level]!.tempo)}, poin ×{level + 1}
                    </p>
                  </div>
                  <Choices label="Kesulitan">
                    {huntLevels.map((l, i) => (
                      <Button
                        key={l.name}
                        aria-label={l.name}
                        aria-pressed={level === i}
                        disabled={locked}
                        onClick={() => (room ? send("level", { level: i }) : setLevel(i))}
                      >
                        <span className="cave-flames" aria-hidden>
                          {Array.from({ length: i + 1 }, (_, n) => (
                            <Flame key={n} size={16} />
                          ))}
                        </span>
                        {l.name}
                      </Button>
                    ))}
                  </Choices>
                  <div className="cave-line">
                    <h2>Mulai dari</h2>
                    {next && (
                      <p>
                        Tk. {next + 1}: kalahkan {guardians[next - 2]}
                      </p>
                    )}
                  </div>
                  <Choices label="Mulai dari">
                    {[0, 4, 5].map((stage) => {
                      const open = bossOpen(data?.medals, level, stage);
                      return (
                        <Button
                          key={stage}
                          aria-pressed={from === stage}
                          disabled={!open || locked}
                          onClick={() => (room ? send("from", { stage }) : setFrom(stage))}
                        >
                          <b>
                            {!open && <LockKeyhole size={13} aria-label="Terkunci" />}Tk.{" "}
                            {stage + 1}
                          </b>
                          {stage ? guardians[stage - 1] : "Dari awal"}
                        </Button>
                      );
                    })}
                  </Choices>
                </>
              ) : (
                <>
                  <h2>{room ? modes[selected] : "Aturan duel"}</h2>
                  {!room && (
                    <Choices label="Aturan duel">
                      {duelModes.map((v) => (
                        <Button key={v} aria-pressed={mode === v} onClick={() => setMode(v)}>
                          {modes[v]}
                        </Button>
                      ))}
                    </Choices>
                  )}
                  <p>{details[selected]}</p>
                </>
              )}
            </>
          )}
        </section>
        {data ? (
          <Button className="cave-go" onClick={go}>
            {!room
              ? solo
                ? "Masuk gua"
                : "Buat ruang"
              : host
                ? "Mulai"
                : me?.ready
                  ? "Batal siap"
                  : "Siap"}
          </Button>
        ) : (
          <Button className="cave-go" onClick={() => send("sync")}>
            Coba lagi
          </Button>
        )}
      </div>
    </section>
  );
}
