import { useEffect, useState, type ReactNode } from "react";
import {
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Crown,
  Eye,
  LockKeyhole,
  LogOut,
  type LucideIcon,
  Map as MapIcon,
  MessageCircle,
  Plus,
  Shirt,
  Trophy,
  UserPlus,
  X,
} from "lucide-react";
import { useProfile } from "@/identity/profile-store";
import { useNet } from "@/net/net-store";
import { GameButton as Button, GameModal } from "@/ui/game-ui/GamePanel";
import { GameSettingsPanel } from "@/ui/game-ui/GameSettingsPanel";
import { community } from "@/game/social/community";
import {
  lobbySquad,
  roomX,
  type Command,
  type Fighter,
  type Match,
  type Snapshot,
} from "@/game/arena/store";
import {
  botLevels,
  gunMaps,
  gunModes,
  gunTeamSize,
  modes,
  outfits,
  playable,
  weapons,
} from "../../../../relay/arena-world.mjs";
import { ChatForm, ChatLines, useChatKey, useRoomChat } from "./ArenaChat";
import { mapPicture } from "./MapLoader";
import "./arena-lobby.css";

const sides = ["Blue", "Red"];
const taglines: Record<string, string> = {
  capture: "Rebut tiga titik dan pertahankan",
  deathmatch: "Kejar target eliminasi, selalu hidup lagi",
  elimination: "Satu nyawa per ronde",
  bomb: "Pasang bom, atau jinakkan",
};
const modePictures: Record<string, string> = {
  capture: "cawang",
  deathmatch: "burninghall",
  elimination: "crackdown",
  bomb: "luxville",
};
const fieldName = (id?: string) => gunMaps.find((v) => v.id === id)?.name;
/** Picture tiles, like the mode choice of the dungeon. */
function Tiles({
  label,
  items,
  chosen,
  disabled,
  pick,
}: {
  label: string;
  items: { id: string; name: string; detail: string; picture: string; locked?: boolean }[];
  chosen: string | undefined;
  disabled?: boolean;
  pick: (id: string) => void;
}) {
  return (
    <div className="prep-tiles" role="group" aria-label={label}>
      {items.map((v) => (
        <Button
          key={v.id}
          aria-label={v.name}
          aria-description={v.detail}
          title={v.detail}
          aria-pressed={chosen === v.id}
          disabled={disabled || v.locked}
          data-locked={v.locked || undefined}
          onClick={() => pick(v.id)}
        >
          <img src={mapPicture(v.picture)} alt="" loading="lazy" />
          <b>
            {v.name}
            <small>{v.detail}</small>
          </b>
          {v.locked ? (
            <LockKeyhole className="prep-badge" aria-label="Terkunci" />
          ) : (
            chosen === v.id && <Check className="prep-badge" aria-hidden />
          )}
        </Button>
      ))}
    </div>
  );
}
const modeTiles = gunModes.map((id) => ({
  id,
  name: modes[id]!,
  detail: taglines[id]!,
  picture: modePictures[id]!,
}));
/** Every map, with the ones this mode cannot use locked at the end. */
const mapTiles = (mode: string) =>
  gunMaps
    .map((v) => {
      const locked = !playable(v.id, mode);
      const detail = locked ? "Khusus " + v.modes!.map((k) => modes[k]).join(", ") : v.detail;
      return { id: v.id, name: v.name, detail, picture: v.id, locked };
    })
    .sort((a, b) => Number(a.locked) - Number(b.locked));
type Props = {
  showBoard: () => void;
  data: Snapshot | null;
  id: string;
  send: Command;
  exit: () => void;
  mode: string;
  setMode: (value: string) => void;
  details: Record<string, string>;
  loadout: ReactNode;
};

export function ArenaLobby(props: Props) {
  const { data } = props;
  const room = data?.room;
  return room ? (
    <Room {...props} room={room} />
  ) : (
    <section className="arena-lobby" aria-label="Lobi Markas Cawang">
      <header>
        <Title />
      </header>
      <Menu {...props} />
    </section>
  );
}

function Title() {
  return (
    <div className="prep-title">
      <Crosshair />
      <div>
        <small>Jakarta · FPS</small>
        Markas Cawang
      </div>
    </div>
  );
}

export function LobbyMenu({
  data,
  create,
  view,
  setView,
  showBoard,
  exit,
  score,
}: Pick<Props, "data" | "showBoard" | "exit"> & {
  create: () => void;
  view: string;
  setView: (next: "" | "find" | "settings") => void;
  score: string;
}) {
  return (
    <>
      <nav className="prep-menu" aria-label="Menu utama">
        <Button className="prep-play" onClick={create}>
          Buat Lobby
        </Button>
        <Button
          aria-pressed={view === "find"}
          onClick={() => setView(view === "find" ? "" : "find")}
        >
          Find Lobby
        </Button>
        <Button disabled={!data} onClick={showBoard}>
          {score}
        </Button>
        <Button onClick={() => setView("settings")}>Settings</Button>
        <Button onClick={exit}>Exit</Button>
      </nav>
      {view === "settings" && (
        <GameModal
          title="Settings"
          className="game-settings-modal"
          bodyClassName="game-settings-body"
          wide
          onClose={() => setView("")}
        >
          <GameSettingsPanel arena />
        </GameModal>
      )}
    </>
  );
}

/** Before a room: the menu on the left, your fighter in the middle, open lobbies on the right. */
function Menu({ data, send, exit, mode, setMode, details, showBoard }: Props) {
  const [view, setView] = useState<"" | "create" | "find" | "settings">("");
  const [step, setStep] = useState(0);
  const [field, setField] = useState(gunMaps[0]!.id);
  const [seats, setSeats] = useState(gunTeamSize);
  const [only, setOnly] = useState("");
  const name = useProfile((s) => s.profile?.displayName);
  const rooms = [...(data?.rooms ?? [])]
    .filter((v) => view !== "find" || !only || v.mode === only)
    .sort((a, b) => Number(b.invited) - Number(a.invited));
  const steps = [modes[mode], fieldName(field), seats + " vs " + seats];
  const create = () => {
    setStep(0);
    setView("create");
  };
  return (
    <>
      <div className="prep-tag" data-self style={{ left: "50%" }}>
        <b>
          <span>{name || "Kamu"}</span>
        </b>
        <small>{weapons[data?.kit ?? 0]!.name}</small>
      </div>
      {data?.error && (
        <p className="prep-error" role="alert">
          {data.error}
        </p>
      )}
      {view !== "create" ? (
        <LobbyMenu {...{ data, create, view, setView, showBoard, exit }} score="Score" />
      ) : (
        <section className="prep-create" aria-label="Buat Lobby">
          <div className="prep-steps">
            <Button aria-label="Kembali" onClick={() => (step ? setStep(step - 1) : setView(""))}>
              <ChevronLeft />
            </Button>
            {["Mode", "Map", "Tim"].map((label, i) => (
              <Button
                key={label}
                aria-current={step === i ? "step" : undefined}
                disabled={i > step}
                onClick={() => setStep(i)}
              >
                {label}
                <small>{i < step ? steps[i] : i + 1 + " dari 3"}</small>
              </Button>
            ))}
          </div>
          <div className="prep-choices" data-step={step}>
            {step === 0 && (
              <Tiles
                label="Mode"
                items={modeTiles}
                chosen={mode}
                pick={(v) => {
                  setMode(v);
                  if (!playable(field, v)) setField(gunMaps.find((f) => playable(f.id, v))!.id);
                  setStep(1);
                }}
              />
            )}
            {step === 1 && (
              <Tiles
                label="Map"
                items={mapTiles(mode)}
                chosen={field}
                pick={(v) => {
                  setField(v);
                  setStep(2);
                }}
              />
            )}
            {step === 2 &&
              Array.from({ length: gunTeamSize }, (_, i) => i + 1).map((n) => (
                <Button key={n} aria-pressed={seats === n} onClick={() => setSeats(n)}>
                  {n} vs {n}
                </Button>
              ))}
          </div>
          {step === 2 && (
            <>
              <p>{details[mode]}</p>
              <Button
                className="prep-go"
                disabled={!data}
                onClick={() => send("create", { mode, field, seats })}
              >
                Buat Lobby
              </Button>
            </>
          )}
        </section>
      )}
      {view !== "create" && (
        <aside className="prep-rooms" data-full={view === "find"} aria-label="Lobby terbuka">
          <div className="prep-heading">
            Lobby terbuka <small>{data?.rooms?.length ?? 0}</small>
          </div>
          {view === "find" && (
            <div className="prep-filter" role="group" aria-label="Saring mode">
              {["", ...gunModes].map((v) => (
                <Button key={v} aria-pressed={only === v} onClick={() => setOnly(v)}>
                  {modes[v] ?? "Semua"}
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
                    {v.invited && <em>Mengajakmu</em>}
                    <b>{v.host}</b>
                    <small>
                      {modes[v.mode]} · {fieldName(v.field)}
                    </small>
                  </span>
                  <strong>
                    {v.count}/{(v.seats ?? gunTeamSize) * 2}
                    <small>
                      {v.seats} vs {v.seats}
                    </small>
                  </strong>
                </Button>
              ))
            ) : (
              <p>
                {only && view === "find"
                  ? "Belum ada lobby " + modes[only] + "."
                  : "Belum ada lobby terbuka di channel ini. Buat satu dan ajak temanmu."}
              </p>
            )}
          </div>
        </aside>
      )}
    </>
  );
}

/** Friends elsewhere in this channel, next to the players already waiting in Cawang. */
function Invites({ data, room, send }: { data: Snapshot; room: Match; send: Command }) {
  const [friends, setFriends] = useState<{ id: string; name: string }[]>();
  const roster = useNet((s) => s.roster);
  useEffect(() => {
    let live = true;
    void community<{ friends: { id: string; name: string }[] }>("people").then(
      (v) => live && setFriends(v.friends),
      () => live && setFriends([]),
    );
    return () => {
      live = false;
    };
  }, []);
  const here = data.available ?? [];
  const people = [
    ...here.map((v) => ({ ...v, place: "Di Markas Cawang" })),
    ...(friends ?? [])
      .filter((f) => roster.some((p) => p.userId === f.id) && !here.some((v) => v.id === f.id))
      .map((f) => ({ ...f, place: "Teman · online di World" })),
  ].filter((v) => !room.players.some((p) => p.id === v.id));
  return (
    <>
      <strong>Undang pemain online</strong>
      {people.map((v) => {
        const sent = !!data.invited?.includes(v.id);
        return (
          <Button
            key={v.id}
            className="prep-room"
            disabled={sent}
            onClick={() => send("invite", { id: v.id })}
          >
            <span>
              <b>{v.name}</b>
              <small>{sent ? "Undangan terkirim" : v.place}</small>
            </span>
            {sent ? <Check size={18} /> : <UserPlus size={18} />}
          </Button>
        );
      })}
      {!people.length && (
        <p>{friends ? "Belum ada teman yang online di channel ini." : "Mencari teman…"}</p>
      )}
    </>
  );
}

function Room({ showBoard, data, room, id, send, details, loadout }: Props & { room: Match }) {
  const [panel, setPanel] = useState("");
  /** The seat the host is filling, or the player the host is moving. */
  const [seat, setSeat] = useState<{ team: number; player?: string } | null>(null);
  const me = room.players.find((v) => v.id === id);
  const lines = useRoomChat(room.id);
  // A rematch reopens this lobby, with the old messages already read.
  const [seen, setSeen] = useState(() => lines.at(-1)?.id ?? 0);
  const chatting = panel === "Chat";
  const last = lines.at(-1);
  useEffect(() => {
    if (chatting && last) setSeen(last.id);
  }, [chatting, last]);
  const unread = chatting ? [] : lines.filter((v) => v.id > seen && v.from !== id);
  useChatKey(() => {
    setSeat(null);
    setPanel("Chat");
    document.querySelector<HTMLInputElement>(".arena-chat-form input")?.focus();
  });
  const host = room.host === id;
  const { team, squad } = lobbySquad(data ?? { room }, id);
  const seats = room.seats ?? gunTeamSize;
  const shown = squad[0]?.team ?? 0;
  const counts = sides.map((_, i) => room.players.filter((v) => v.team === i).length);
  const rivals = room.players.filter((v) => v.team === 1 - shown);
  const outfit = me?.outfit ?? 0;
  const target = room.players.find((v) => v.id === seat?.player);
  // The seat may fill up, or its player may leave, while the panel is open.
  const open = host && seat && (seat.player ? !!target : counts[seat.team]! < seats) ? seat : null;
  if (seat && !open) setSeat(null);
  const tabs: [string, LucideIcon][] = [
    ["Senjata", Crosshair],
    ["Kostum", Shirt],
    ["Map", MapIcon],
    ["Bot", Bot],
    ["Chat", MessageCircle],
  ];
  const chosen: Record<string, string | undefined> = {
    Map: fieldName(room.field),
    Bot: botLevels[room.level],
  };
  const show = (name: string) => {
    setSeat(null);
    setPanel(panel === name ? "" : name);
  };
  const pick = (next: typeof seat) => {
    setPanel("");
    setSeat(next);
  };
  const close = () => {
    setPanel("");
    setSeat(null);
  };
  const assign = (player: string, team: number) => {
    close();
    send("assign", { id: player, team });
  };
  const mark = (v: Fighter) =>
    room.host === v.id ? (
      <Crown size={15} aria-label="Ketua" />
    ) : v.bot ? (
      <Bot size={15} aria-label="Bot" />
    ) : (
      v.ready && <Check size={15} aria-label="Siap" />
    );
  const drop = (v: Fighter) =>
    host &&
    v.bot && (
      <Button
        className="prep-drop"
        aria-label={"Hapus " + v.name}
        title={"Hapus " + v.name}
        onClick={() => send("unbot", { id: v.id })}
      >
        <X size={18} strokeWidth={3} />
      </Button>
    );
  const chip = (v: Fighter) => {
    const face = (
      <>
        {mark(v)}
        <span>{v.name}</span>
      </>
    );
    return (
      <div key={v.id} className="prep-chip">
        {host && v.id !== id ? (
          <Button
            aria-label={"Atur " + v.name}
            onClick={() => pick({ team: v.team, player: v.id })}
          >
            {face}
          </Button>
        ) : (
          <div>{face}</div>
        )}
        {drop(v)}
      </div>
    );
  };
  const title = target?.name ?? (open ? "Slot kosong · " + sides[open.team] : panel);
  return (
    <section
      className="arena-lobby"
      data-team={team < 0 ? undefined : team}
      aria-label="Lobi Markas Cawang"
    >
      {/* Fetches the loading picture before the match needs it. */}
      <img src={mapPicture(room.field)} alt="" hidden />
      <header>
        <Title />
        <div className="prep-sides" role="group" aria-label="Pilih tim">
          {[1, 0].map((t) => (
            <Button
              key={t}
              data-team={t}
              aria-label={"Tim " + sides[t]}
              aria-pressed={team === t}
              disabled={counts[t]! >= seats && t !== team}
              onClick={() => assign(id, t)}
            >
              {team === t && <Check size={17} strokeWidth={3} />} {sides[t]}{" "}
              <span>
                {counts[t]}/{seats}
              </span>
            </Button>
          ))}
          <Button
            aria-label="Penonton"
            title="Penonton"
            aria-pressed={team === -1}
            onClick={() => assign(id, -1)}
          >
            <Eye size={18} />
          </Button>
        </div>
        <div className="prep-exit">
          <Button aria-label="Score" title="Score" onClick={showBoard}>
            <Trophy size={18} />
            <span>Score</span>
          </Button>
          <Button
            aria-label="Tinggalkan ruang"
            title="Tinggalkan ruang"
            onClick={() => send("leave")}
          >
            <LogOut size={18} />
          </Button>
        </div>
      </header>
      <div className="prep-rivals" data-team={1 - shown} aria-label={"Tim " + sides[1 - shown]}>
        <strong>{(team < 0 ? "" : "Lawan · ") + sides[1 - shown]}</strong>
        {rivals.map(chip)}
        {Array.from({ length: Math.max(0, seats - rivals.length) }, (_, i) => (
          <div key={i} className="prep-chip">
            {host ? (
              <Button
                aria-label={"Isi slot " + sides[1 - shown]}
                onClick={() => pick({ team: 1 - shown })}
              >
                <Plus size={17} /> Tambah
              </Button>
            ) : (
              <div>Kosong</div>
            )}
          </div>
        ))}
      </div>
      {room.players.some((v) => v.team === -1) && (
        <div className="prep-watch">
          <Eye size={17} aria-label="Penonton" />
          {room.players.filter((v) => v.team === -1).map(chip)}
        </div>
      )}
      {Array.from({ length: seats }, (_, i) => {
        const v = squad[i];
        const style = { left: (0.5 + roomX(i)) * 100 + "%" };
        if (!v)
          return host ? (
            <Button
              key={"free" + i}
              className="prep-free"
              style={style}
              aria-label={"Isi slot " + sides[shown]}
              onClick={() => pick({ team: shown })}
            >
              <Plus />
              Tambah
            </Button>
          ) : (
            <div key={"free" + i} className="prep-free" style={style}>
              Menunggu
            </div>
          );
        const plate = (
          <>
            <b>
              {mark(v)}
              <span>{v.name}</span>
            </b>
            <small>
              {v.id === id ? "Kamu · " : ""}
              {weapons[v.kit]!.name}
            </small>
          </>
        );
        return (
          <div key={v.id} className="prep-tag" data-self={v.id === id} style={style}>
            {host && v.id !== id ? (
              <Button
                aria-label={"Atur " + v.name}
                onClick={() => pick({ team: v.team, player: v.id })}
              >
                {plate}
              </Button>
            ) : (
              plate
            )}
            {drop(v)}
          </div>
        );
      })}
      {data?.error && (
        <p className="prep-error" role="alert">
          {data.error}
        </p>
      )}
      {unread.length > 0 && !open && (
        <div className="prep-said" aria-hidden="true">
          <b>{unread.at(-1)!.name}</b> {unread.at(-1)!.text}
        </div>
      )}
      {(panel || open) && (
        <aside
          className="game-panel"
          data-team={open && open.team >= 0 ? open.team : undefined}
          aria-label={title}
          data-chat={chatting || undefined}
          data-ui-panel
        >
          <div className="prep-heading">
            {title}
            <Button aria-label="Tutup" onClick={close}>
              <X size={18} />
            </Button>
          </div>
          <div className="prep-content">
            {open && target && (
              <>
                {[1, 0, -1]
                  .filter((t) => t !== target.team && !(target.bot && t < 0))
                  .map((t) => (
                    <Button
                      key={t}
                      disabled={t >= 0 && counts[t]! >= seats}
                      onClick={() => assign(target.id, t)}
                    >
                      {t < 0 ? "Jadikan penonton" : "Pindah ke " + sides[t]}
                    </Button>
                  ))}
              </>
            )}
            {open && !target && data && (
              <>
                <div className="battle-choices">
                  <Button onClick={() => send("bot", { team: open.team })}>
                    <Bot size={17} /> Tambah bot
                  </Button>
                  <Button
                    onClick={() => {
                      for (const t of [0, 1])
                        for (let n = counts[t]!; n < seats; n++) send("bot", { team: t });
                    }}
                  >
                    Isi semua slot
                  </Button>
                </div>
                <Invites data={data} room={room} send={send} />
              </>
            )}
            {panel === "Senjata" && loadout}
            {panel === "Kostum" && (
              <>
                <div className="prep-picker">
                  <Button
                    aria-label="Kostum sebelumnya"
                    onClick={() => send("outfit", { step: -1 })}
                  >
                    <ChevronLeft />
                  </Button>
                  <strong aria-live="polite">{outfits[outfit]}</strong>
                  <Button
                    aria-label="Kostum berikutnya"
                    onClick={() => send("outfit", { step: 1 })}
                  >
                    <ChevronRight />
                  </Button>
                </div>
                <p>
                  Kostum {outfit + 1}/{outfits.length} · Gratis
                </p>
              </>
            )}
            {panel === "Map" && (
              <>
                <Tiles
                  label="Map"
                  items={mapTiles(room.mode)}
                  chosen={room.field}
                  disabled={!host}
                  pick={(field) => send("field", { field })}
                />
                {!host && <p>Ketua ruang yang memilih map.</p>}
              </>
            )}
            {panel === "Bot" && (
              <>
                <strong>Level bot</strong>
                <div className="battle-choices">
                  {botLevels.map((label, i) => (
                    <Button
                      key={label}
                      aria-pressed={room.level === i}
                      disabled={!host}
                      onClick={() => send("level", { level: i })}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
                <p>
                  {host
                    ? "Berlaku untuk semua bot di kedua tim."
                    : "Ketua ruang yang memilih level bot."}
                </p>
              </>
            )}
            {chatting && (
              <>
                <ChatForm send={send} />
                {lines.length ? (
                  <ChatLines lines={lines} />
                ) : (
                  <p>Semua orang di lobby bisa membaca pesanmu.</p>
                )}
              </>
            )}
            {panel === "Mode" && (
              <>
                <Tiles
                  label="Mode"
                  items={modeTiles}
                  chosen={room.mode}
                  disabled={!host}
                  pick={(mode) => send("mode", { mode })}
                />
                <p>{details[room.mode]}</p>
                {!host && <p>Ketua ruang yang memilih mode.</p>}
              </>
            )}
          </div>
        </aside>
      )}
      <footer>
        <nav aria-label="Persiapan">
          {tabs.map(([label, Icon]) => (
            <Button
              key={label}
              aria-label={label}
              aria-pressed={panel === label}
              onClick={() => show(label)}
            >
              <Icon />
              {label}
              {label === "Chat" && unread.length > 0 && (
                <em aria-label={unread.length + " pesan baru"}>{unread.length}</em>
              )}
              {chosen[label] && panel !== label && <small>{chosen[label]}</small>}
            </Button>
          ))}
        </nav>
        <Button
          className="prep-mode"
          aria-label="Mode"
          aria-pressed={panel === "Mode"}
          onClick={() => show("Mode")}
        >
          <span>
            {seats} vs {seats} · {team === -1 ? "Penonton" : "Tim " + sides[team]}
          </span>
          {modes[room.mode]}
        </Button>
        <Button
          className="prep-go"
          disabled={team < 0 && !host}
          onClick={() => send(host ? "start" : "ready")}
        >
          {host ? "Mulai" : team < 0 ? "Penonton" : me?.ready ? "Batal siap" : "Siap"}
        </Button>
      </footer>
    </section>
  );
}
