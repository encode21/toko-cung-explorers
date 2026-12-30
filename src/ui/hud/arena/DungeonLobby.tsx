import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Castle,
  Flag,
  ChevronsUp,
  Globe,
  Heart,
  Play,
  Plus,
  ScrollText,
  Skull,
  UserRound,
  UsersRound,
  Blend,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  BookOpen,
  Swords,
  LockKeyhole,
  LogOut,
  Sword,
  Trophy,
  UserPlus,
  X,
} from "lucide-react";
import { useProfile } from "@/identity/profile-store";
import { GameButton as Button } from "@/ui/game-ui/GamePanel";
import { bossOpen, lobbySquad, useArena, type Command, type Snapshot } from "@/game/arena/store";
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
import { LobbyMenu } from "./ArenaLobby";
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

type View = "" | "create" | "find" | "settings" | "invite" | "mission" | "skills";

function OpenRooms({ data, send, full }: Pick<Props, "data" | "send"> & { full: boolean }) {
  const [filter, setFilter] = useState("");
  const rooms = [...(data?.rooms ?? [])]
    .filter((v) => !full || !filter || (filter === "hunt") === (v.mode === "hunt"))
    .sort((a, b) => Number(b.invited) - Number(a.invited));
  return (
    <aside className="prep-rooms" data-full={full} aria-label="Lobby terbuka">
      <div className="prep-heading">
        Lobby terbuka <small>{rooms.length}</small>
      </div>
      {full && (
        <div className="prep-filter" role="group" aria-label="Saring mode">
          {["", "hunt", "duel"].map((key) => (
            <Button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {key === "hunt" ? "Dungeon" : key ? "Duel" : "Semua"}
            </Button>
          ))}
        </div>
      )}
      <div className="prep-content">
        {!data ? (
          <>
            <p>Menyambung ke arena…</p>
            <Button onClick={() => send("sync")}>Coba lagi</Button>
          </>
        ) : rooms.length ? (
          rooms.map((v) => (
            <Button
              key={v.id}
              className="prep-room"
              data-invited={v.invited || undefined}
              onClick={() => send("join", { id: v.id })}
            >
              <span>
                {v.invited && <em>Mengundangmu</em>}
                <b>{v.host}</b>
                <small>
                  {modes[v.mode]}
                  {v.mode === "hunt" && " · " + huntLevels[v.level]!.name}
                  {v.stage !== null
                    ? " · Susul Tk. " + (v.stage + 2)
                    : v.from
                      ? " · Tk. " + (v.from + 1)
                      : ""}
                </small>
              </span>
              <strong>
                {v.count}/{v.mode === "hunt" ? 5 : 2}
                <small>Gabung</small>
              </strong>
            </Button>
          ))
        ) : (
          <p>
            {full && filter
              ? "Belum ada lobby untuk mode ini."
              : "Belum ada lobby terbuka. Buat lobby publik atau ajak temanmu."}
          </p>
        )}
      </div>
    </aside>
  );
}

function Skills({
  kit,
  hunt,
  level,
  mates,
  close,
}: Pick<Props, "kit" | "level"> & {
  hunt: boolean;
  mates: { name: string; kit: number }[] | undefined;
  close: () => void;
}) {
  const sword = swords[kit]!;
  return (
    <aside className="cave-plaque cave-skills" aria-label="Jurus">
      <div className="cave-detail" key={kit}>
        <div className="cave-line">
          <h2>{hunt ? sword.role : sword.name}</h2>
          <p>
            {hunt
              ? jobs[kit] || "Menahan " + percent(1 - huntLevels[level]!.armor) + " damage"
              : sword.detail}
          </p>
          <Button aria-label="Tutup jurus" onClick={close}>
            <X size={18} />
          </Button>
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
    </aside>
  );
}

const teamIcons = { solo: UserRound, friends: UserPlus, public: Globe };
const panels = { Tim: UsersRound, Kesulitan: ChevronsUp, Tahap: Flag };
const rules = { best: Trophy, life: Heart, duel: Skull };
const stages = [
  { stage: 0, art: "" },
  { stage: 4, art: "resi-embun" },
  { stage: 5, art: "batara-gerhana" },
];

function Mission({
  data,
  id,
  mode,
  setMode,
  details,
  access,
  setAccess,
  level,
  setLevel,
  from,
  setFrom,
  send,
}: Props) {
  const room = data?.room;
  const selected = room?.mode ?? mode;
  const hunt = selected === "hunt";
  const [panel, setPanel] = useState<keyof typeof panels>("Tim");
  const locked = !!room && room.host !== id;
  function choice(
    label: string,
    icon: ReactNode,
    active: boolean,
    choose: () => void,
    description = "",
    unavailable = false,
  ) {
    return (
      <Button
        key={label}
        aria-label={label}
        title={description ? label + " · " + description : label}
        aria-description={description || undefined}
        aria-pressed={active}
        disabled={locked || unavailable}
        onClick={choose}
      >
        <span className="cave-tile-art">{icon}</span>
        {unavailable ? (
          <LockKeyhole className="cave-badge" aria-label="Terkunci" />
        ) : (
          active && <Check className="cave-badge" aria-hidden />
        )}
      </Button>
    );
  }
  return (
    <>
      {!room && (
        <div className="cave-tiles cave-modes" role="group" aria-label="Mode">
          {choice(
            "Dungeon",
            <>
              <img src="/assets/arena/dungeon.webp" alt="" />
              <b>
                Dungeon <small>1–5 pemain</small>
              </b>
            </>,
            hunt,
            () => setMode("hunt"),
          )}
          {choice(
            "Duel",
            <>
              <img src="/assets/arena/duel.webp" alt="" />
              <b>
                Duel <small>1 vs 1</small>
              </b>
            </>,
            !hunt,
            () => setMode(hunt ? duelModes[0]! : selected),
          )}
        </div>
      )}
      {hunt ? (
        <div className="cave-options">
          {!room && (
            <nav className="cave-tabs" aria-label="Pilihan Dungeon">
              {(Object.keys(panels) as Array<keyof typeof panels>).map((name) => {
                const Icon = panels[name];
                return (
                  <Button key={name} aria-pressed={panel === name} onClick={() => setPanel(name)}>
                    <Icon aria-hidden /> {name}
                  </Button>
                );
              })}
            </nav>
          )}
          {!room && panel === "Tim" && (
            <div className="cave-tiles cave-teams" role="group" aria-label="Tim">
              {(Object.keys(teamIcons) as Array<keyof typeof teamIcons>).map((key) => {
                const Icon = teamIcons[key];
                return choice(
                  accessTypes[key],
                  <>
                    <Icon aria-hidden />
                    <b>{accessTypes[key]}</b>
                  </>,
                  key === access,
                  () => setAccess(key),
                );
              })}
            </div>
          )}
          {(room || panel === "Kesulitan") && (
            <div className="cave-tiles" role="group" aria-label="Kesulitan">
              {huntLevels.map((l, i) =>
                choice(
                  l.name,
                  <span className="cave-level" data-level={i}>
                    <svg viewBox="0 0 36 36" aria-hidden>
                      {Array.from({ length: i + 1 }, (_, n) => (
                        <path
                          key={n}
                          transform={`translate(0 ${11 - i * 5 + n * 10})`}
                          d="M2 8 18 0l16 8v7L18 7 2 15Z"
                          fill="currentColor"
                        />
                      ))}
                    </svg>
                    {l.name}
                    <small>Poin ×{i + 1}</small>
                  </span>,
                  i === level,
                  () => (room ? send("level", { level: i }) : setLevel(i)),
                  "HP " +
                    percent(l.health) +
                    " · Serangan " +
                    percent(l.damage) +
                    " · Kecepatan " +
                    percent(l.tempo) +
                    " · Poin ×" +
                    (i + 1),
                ),
              )}
            </div>
          )}
          {(room || panel === "Tahap") && (
            <div className="cave-tiles cave-stages" role="group" aria-label="Tahap awal">
              {stages.map(({ stage, art }) => {
                const open = bossOpen(data?.medals, level, stage);
                return choice(
                  "Tk. " + (stage + 1) + " " + (stage ? guardians[stage - 1] : "Dari awal"),
                  <>
                    {art ? (
                      <img src={"/assets/arena/" + art + ".webp"} alt="" />
                    ) : (
                      <Castle aria-hidden />
                    )}
                    <b>Tahap {stage + 1}</b>
                    {!room && <small>{stage ? guardians[stage - 1] : "Dari awal"}</small>}
                  </>,
                  from === stage,
                  () => (room ? send("from", { stage }) : setFrom(stage)),
                  open ? "" : "Kalahkan " + guardians[stage - 2],
                  !open,
                );
              })}
            </div>
          )}
        </div>
      ) : room ? (
        <div className="cave-detail">
          <h2>{modes[selected]}</h2>
          <p>{details[selected]}</p>
        </div>
      ) : (
        <div className="cave-tiles cave-rules" role="group" aria-label="Aturan duel">
          {duelModes.map((key) => {
            const Icon = rules[key as keyof typeof rules];
            return choice(
              modes[key]!,
              <>
                <Icon aria-hidden />
                <b>
                  {modes[key]}
                  <small>{details[key]}</small>
                </b>
              </>,
              selected === key,
              () => setMode(key),
              details[key],
            );
          })}
        </div>
      )}
    </>
  );
}

export function DungeonLobby(props: Props) {
  const {
    data,
    send,
    id,
    mode,
    setMode,
    kit,
    pick,
    access,
    setAccess,
    level,
    from,
    showBoard,
    exit,
  } = props;
  const room = data?.room;
  const solo = room?.access === "solo";
  const [view, setView] = useState<View>(solo ? "mission" : "");
  const host = room?.host === id;
  const { squad } = lobbySquad(data ?? { room: null }, id);
  const me = squad.find((v) => v.id === id);
  const profile = useProfile((s) => s.profile?.displayName);
  const outfit = me?.outfit ?? data?.outfit ?? 0;
  const selected = room?.mode ?? mode;
  const hunt = selected === "hunt";
  const size = !hunt ? 2 : solo ? 1 : 5;
  const create = view === "create";
  const home = !room && !create;
  const mission = view === "mission";
  const skills = view === "skills";
  useEffect(() => {
    // The mode outlives the room in ArenaPanel. Return to role previews after a duel.
    if (home) setMode("hunt");
  }, [home, setMode]);
  const panel = !room || solo ? 0 : skills ? 1 : mission || view === "invite" ? -1 : 0;
  useEffect(() => {
    useArena.setState({ heroPanel: panel });
    return () => useArena.setState({ heroPanel: 0 });
  }, [panel]);
  const back = () => setView("");
  const error = data?.error && (
    <p className="prep-error" role="alert">
      {data.error}
    </p>
  );
  if (create) {
    return (
      <section className="arena-lobby cave cave-create" aria-label="Buat Lobby">
        <header className="prep-title">
          <Button aria-label="Kembali" onClick={back}>
            <ArrowLeft />
          </Button>
          Buat Lobby
        </header>
        <Mission {...props} />
        <Button
          className="prep-go cave-go"
          disabled={!data}
          onClick={() => send("create", { mode, ...(hunt && { access, level, from }) })}
        >
          <Plus aria-hidden /> Buat Lobby
        </Button>
        {error}
      </section>
    );
  }
  if (!room) {
    return (
      <section className="arena-lobby cave" aria-label="Lobi Gua Kaldera">
        <header>
          <div className="prep-title">
            <Swords />
            <div>
              <small>Arena · Dungeon</small>Gua Kaldera
            </div>
          </div>
        </header>
        {error}
        <LobbyMenu
          data={data}
          view={view}
          setView={setView}
          create={() => {
            setAccess("public");
            setView("create");
          }}
          score="Prestasi"
          showBoard={showBoard}
          exit={exit}
        />
        <OpenRooms data={data} send={send} full={view === "find"} />
        <Button
          className="prep-go cave-go cave-solo"
          disabled={!data}
          onClick={() => send("create", { mode: "hunt", access: "solo", level, from })}
        >
          <Play aria-hidden /> Main solo
        </Button>
      </section>
    );
  }
  const action = host ? (solo ? "Masuk gua" : "Mulai") : me?.ready ? "Batal siap" : "Siap";
  return (
    <section className="arena-lobby cave" aria-label="Lobi Gua Kaldera">
      <header>
        <div className="prep-title">
          <Swords />
          <div>
            <small>
              {(hunt ? accessTypes[room.access as keyof typeof accessTypes] : modes[selected]) +
                " · " +
                squad.length +
                "/" +
                size}
            </small>
            Gua Kaldera
          </div>
        </div>
        {size > 1 && (
          <ul className="cave-party" aria-label={"Kelompok " + squad.length + "/" + size}>
            {squad.map((v) => (
              <li key={v.id}>
                <i>
                  <DungeonIcon kit={v.kit} size={20} role="img" aria-label={swords[v.kit]!.role} />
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
                    onClick={() => setView(view === "invite" ? "" : "invite")}
                  >
                    <UserPlus size={18} />
                  </Button>
                ) : (
                  <i />
                )}
                <span>{host && hunt && room.access === "friends" ? "Undang" : "Kosong"}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="prep-exit">
          {hunt && (
            <Button aria-label="Prestasi" onClick={showBoard}>
              <Trophy size={18} />
            </Button>
          )}
          <Button aria-label="Tinggalkan ruang" onClick={() => send("leave")}>
            <LogOut size={18} />
            Tinggalkan
          </Button>
        </div>
      </header>
      {error}
      {mission && (
        <aside className={"cave-plaque" + (hunt ? " cave-mission" : "")} aria-label="Misi">
          <Mission {...props} />
        </aside>
      )}
      {view === "invite" && (
        <aside className="cave-plaque cave-invite" aria-label="Undang teman">
          <div className="cave-line">
            <h2>Undang teman</h2>
            <Button aria-label="Tutup" onClick={back}>
              <X size={18} />
            </Button>
          </div>
          <div className="prep-content">
            {data?.available?.map((v) => (
              <Button
                key={v.id}
                className="prep-room"
                disabled={v.invited}
                onClick={() => send("invite", { id: v.id })}
              >
                <span>
                  <b>{v.name}</b>
                </span>
                <strong>{v.invited ? "Diundang" : "Undang"}</strong>
              </Button>
            ))}
            {!data?.available?.length && (
              <p>Minta teman masuk Gua Kaldera di channel ini untuk menerima undangan.</p>
            )}
          </div>
        </aside>
      )}
      {skills && (
        <Skills
          kit={kit}
          hunt={hunt}
          level={level}
          mates={hunt && !solo ? squad.filter((v) => v.id !== id) : undefined}
          close={back}
        />
      )}
      <div className="cave-hero">
        {hunt && (
          <Button aria-label="Kostum sebelumnya" onClick={() => send("outfit", { step: -1 })}>
            <ChevronLeft />
          </Button>
        )}
        <div>
          <b>{me?.name ?? (profile || "Kamu")}</b>
          <span aria-live="polite">{hunt ? dungeonOutfits[outfit] : swords[kit]!.name}</span>
        </div>
        {hunt && (
          <Button aria-label="Kostum berikutnya" onClick={() => send("outfit", { step: 1 })}>
            <ChevronRight />
          </Button>
        )}
      </div>
      <footer>
        <nav aria-label={hunt ? "Pilih peran" : "Pilih pedang"}>
          {swords.map((s, i) => (
            <Button
              key={s.name}
              aria-label={hunt ? s.role : s.name}
              title={hunt ? s.role : s.name}
              aria-pressed={i === kit}
              onClick={() => pick(i)}
            >
              <DungeonIcon kit={i} aria-hidden />
            </Button>
          ))}
        </nav>
        <Button
          className="cave-guide"
          aria-label="Jurus"
          title="Jurus"
          aria-pressed={skills}
          onClick={() => setView(skills ? "" : "skills")}
        >
          <BookOpen size={22} />
        </Button>
        <Button
          className="prep-mode"
          aria-pressed={mission}
          aria-label={hunt ? (host ? "Atur misi" : "Misi") : "Aturan duel"}
          title={hunt ? huntLevels[level]!.name + " · Tk. " + (from + 1) : modes[selected]}
          onClick={() => setView(mission ? "" : "mission")}
        >
          {hunt ? (
            <>
              <ChevronsUp size={18} />
              {level + 1}
              <Flag size={18} />
              {from + 1}
            </>
          ) : (
            <ScrollText size={22} />
          )}
        </Button>
        <Button className="prep-go cave-go" onClick={() => send(host ? "start" : "ready")}>
          {action}
        </Button>
      </footer>
    </section>
  );
}
