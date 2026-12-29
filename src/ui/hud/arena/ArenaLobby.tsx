import { Fragment, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Crown,
  DoorOpen,
  Eye,
  LogOut,
  Plus,
  Map as MapIcon,
  Shirt,
  Swords,
  Trophy,
  Gauge,
  LockKeyhole,
  UserPlus,
  type LucideIcon,
  Users,
  X,
} from "lucide-react";
import { useProfile } from "@/identity/profile-store";
import { GameButton as Button } from "@/ui/game-ui/GamePanel";
import { bossOpen, lobbySquad, podiumX, type Command, type Snapshot } from "@/game/arena/store";
import {
  botLevels,
  gunMaps,
  gunModes,
  duelModes,
  dungeonOutfits,
  swords,
  huntLevels,
  guardians,
  gunRoomLimit,
  gunTeamSize,
  modes,
  outfits,
  weapons,
} from "../../../../relay/arena-world.mjs";
import "./arena-lobby.css";

const sides = ["Blue", "Red"];
const accessTypes = { solo: "Solo", friends: "Undang teman", public: "Publik" };
type Props = {
  gun: boolean;
  showBoard: () => void;
  level: number;
  setLevel: (n: number) => void;
  from: number;
  setFrom: (n: number) => void;
  access: string;
  setAccess: (s: string) => void;
  data: Snapshot | null;
  id: string;
  send: Command;
  exit: () => void;
  mode: string;
  setMode: (value: string) => void;
  details: Record<string, string>;
  loadout: ReactNode;
};

export function ArenaLobby({
  gun,
  showBoard,
  level,
  setLevel,
  from,
  setFrom,
  access,
  setAccess,
  data,
  id,
  send,
  exit,
  mode,
  setMode,
  details,
  loadout,
}: Props) {
  const [panel, setPanel] = useState("");
  const [draft, setDraft] = useState(gunMaps[0]!.id);
  const room = data?.room;
  const me = room?.players.find((v) => v.id === id);
  const host = room?.host === id;
  const { team, squad } = lobbySquad(data ?? { room: null }, id);
  const automatic = !room && data?.team === undefined;
  const kit = me?.kit ?? data?.kit ?? 0;
  const outfit = me?.outfit ?? data?.outfit ?? 0;
  const name = useProfile((s) => s.profile?.displayName);
  const figures = room ? squad : [{ id, name: name || "Kamu", kit, ready: false }];
  const counts = sides.map((_, i) =>
    room ? room.players.filter((v) => v.team === i).length : Number(!automatic && team === i),
  );
  const selected = room?.mode ?? mode;
  const hunt = selected === "hunt";
  const field = room?.field ?? draft;
  const fieldName = (id?: string) => gunMaps.find((v) => v.id === id)?.name;
  const costumes = gun ? outfits : dungeonOutfits;
  const loadoutTab = gun ? "Senjata" : hunt ? "Peran" : "Pedang";
  const tabs: [string, LucideIcon][] = [[loadoutTab, gun ? Crosshair : hunt ? Users : Swords]];
  if (gun || hunt) tabs.push(["Kostum", Shirt]);
  if (gun) tabs.push(["Map", MapIcon]);
  if (hunt) tabs.push(["Level", Gauge]);
  if (!room) tabs.push(["Ruang", DoorOpen]);
  else if (gun) tabs.push(["Tim", Users], ["Bot", Bot]);
  else if (host && room.access === "friends") tabs.push(["Undang", UserPlus]);
  const choose = (team: number) => {
    setPanel("");
    send("assign", { id, team });
  };
  return (
    <section
      className="arena-lobby"
      data-team={gun && !automatic ? team : undefined}
      aria-label={gun ? "Lobi Markas Cawang" : "Lobi Gua Kaldera"}
    >
      <header>
        <div className="prep-title">
          {gun ? <Crosshair /> : <Swords />}
          <div>
            <small>{gun ? "Jakarta · FPS" : "Bromo · Sword"}</small>
            {gun ? "Markas Cawang" : "Gua Kaldera"}
          </div>
        </div>
        {gun ? (
          <div className="prep-sides" role="group" aria-label="Pilih tim">
            {[1, 0].map((t) => (
              <Button
                key={t}
                data-team={t}
                aria-label={"Tim " + sides[t]}
                aria-pressed={!automatic && team === t}
                disabled={counts[t]! >= gunTeamSize && t !== team}
                onClick={() => choose(t)}
              >
                {!automatic && team === t && <Check size={17} strokeWidth={3} />} {sides[t]}{" "}
                <span>
                  {counts[t]}/{gunTeamSize}
                </span>
              </Button>
            ))}
            {room && (
              <Button
                aria-label="Penonton"
                title="Penonton"
                aria-pressed={team === -1}
                onClick={() => choose(-1)}
              >
                <Eye size={18} />
              </Button>
            )}
          </div>
        ) : !room && hunt ? (
          <div className="prep-sides" aria-label="Akses kelompok" role="group">
            {Object.entries(accessTypes).map(([key, label]) => (
              <Button key={key} aria-pressed={access === key} onClick={() => setAccess(key)}>
                {label}
              </Button>
            ))}
          </div>
        ) : (
          <strong className="prep-sides">
            {hunt
              ? room?.access === "friends"
                ? "Undangan"
                : room?.access === "solo"
                  ? "Solo"
                  : "Publik"
              : modes[selected]}{" "}
            · {figures.length}/{hunt && room?.access !== "solo" ? 5 : hunt ? 1 : 2}
          </strong>
        )}
        <div className="prep-exit">
          {(gun || hunt) && data && (
            <Button aria-label="Prestasi" title="Prestasi" onClick={showBoard}>
              <Trophy size={18} />
              <span>Prestasi</span>
            </Button>
          )}
          {room && (
            <Button
              aria-label="Tinggalkan ruang"
              title="Tinggalkan ruang"
              onClick={() => send("leave")}
            >
              <LogOut size={18} />
            </Button>
          )}
          <Button onClick={exit}>
            <ArrowLeft size={17} /> World
          </Button>
        </div>
      </header>
      {figures.map((v, i) => (
        <div
          key={v.id}
          className="prep-tag"
          data-self={v.id === id}
          style={{ left: (0.5 + podiumX(i)) * 100 + "%" }}
        >
          <b>
            {room?.host === v.id ? <Crown size={15} /> : v.ready && <Check size={15} />}
            <span>{v.name}</span>
          </b>
          <small>
            {gun && v.id === id && room ? "Kamu · " : ""}
            {gun ? weapons[v.kit]!.name : swords[v.kit]!.role + " · " + swords[v.kit]!.name}
          </small>
        </div>
      ))}
      {data?.error && (
        <p className="prep-error" role="alert">
          {data.error}
        </p>
      )}
      {panel && (
        <aside className="game-panel" aria-label={panel} data-ui-panel>
          <div className="prep-heading">
            {panel}
            <Button aria-label="Tutup" onClick={() => setPanel("")}>
              <X size={18} />
            </Button>
          </div>
          <div className="prep-content">
            {panel === loadoutTab && loadout}
            {panel === "Kostum" && (
              <>
                <div className="prep-picker">
                  <Button
                    aria-label="Kostum sebelumnya"
                    onClick={() => send("outfit", { step: -1 })}
                  >
                    <ChevronLeft />
                  </Button>
                  <strong aria-live="polite">{costumes[outfit]}</strong>
                  <Button
                    aria-label="Kostum berikutnya"
                    onClick={() => send("outfit", { step: 1 })}
                  >
                    <ChevronRight />
                  </Button>
                </div>
                <p>
                  Kostum {outfit + 1}/{costumes.length} · Gratis
                </p>
              </>
            )}
            {panel === "Map" && (
              <>
                {gunMaps.map((v) => (
                  <Button
                    key={v.id}
                    className="prep-map"
                    aria-pressed={field === v.id}
                    disabled={!!room && !host}
                    onClick={() => (room ? send("field", { field: v.id }) : setDraft(v.id))}
                  >
                    {v.name}
                    <small>{v.detail}</small>
                  </Button>
                ))}
                {room && !host && <p>Ketua ruang yang memilih map.</p>}
              </>
            )}
            {panel === "Level" && (
              <>
                <strong>Kesulitan · {huntLevels[level]!.name}</strong>
                <div className="battle-choices" role="group" aria-label="Kesulitan">
                  {huntLevels.map((l, i) => (
                    <Button
                      key={l.name}
                      aria-pressed={level === i}
                      disabled={!!room && !host}
                      onClick={() => (room ? send("level", { level: i }) : setLevel(i))}
                    >
                      {l.name}
                    </Button>
                  ))}
                </div>
                <p>
                  HP musuh {Math.round(huntLevels[level]!.health * 100)}% · Serangan{" "}
                  {Math.round(huntLevels[level]!.damage * 100)}% · Kecepatan{" "}
                  {Math.round(huntLevels[level]!.tempo * 100)}% · Poin ×{level + 1}
                </p>
                <strong>Mulai dari</strong>
                <div className="battle-choices" role="group" aria-label="Mulai dari">
                  {[0, 4, 5].map((stage) => {
                    const open = bossOpen(data?.medals, level, stage);
                    return (
                      <Button
                        key={stage}
                        aria-pressed={from === stage}
                        disabled={!open || (!!room && !host)}
                        onClick={() => (room ? send("from", { stage }) : setFrom(stage))}
                      >
                        {!open && <LockKeyhole size={13} aria-hidden />}
                        Tk. {stage + 1}
                        {stage > 0 && " · " + guardians[stage - 1]}
                      </Button>
                    );
                  })}
                </div>
                <p>
                  {bossOpen(data?.medals, level, 5)
                    ? "Kedua bos bisa langsung kamu lawan di kesulitan ini."
                    : "Kalahkan " +
                      guardians[bossOpen(data?.medals, level, 4) ? 3 : 2] +
                      " di kesulitan ini atau yang lebih tinggi untuk membuka Tk. " +
                      (bossOpen(data?.medals, level, 4) ? 6 : 5) +
                      "."}
                </p>
              </>
            )}
            {panel === "Undang" && (
              <>
                <p>Teman harus masuk Gua Kaldera di channel yang sama.</p>
                {data?.available?.map((v) => (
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
            {panel === "Ruang" &&
              (data?.rooms?.length ? (
                data.rooms.map((v) => (
                  <Button key={v.id} onClick={() => send("join", { id: v.id })}>
                    {v.invited ? "Undangan · " : ""}
                    {v.host} · {modes[v.mode]} · {gun && fieldName(v.field) + " · "}
                    {v.count}
                    {v.mode === "hunt" && "/5 · " + huntLevels[v.level ?? 1]!.name}
                    {v.stage === null && v.from ? " · Langsung Tk. " + (v.from + 1) : ""}
                    {v.stage !== null ? " · Susul tahap " + (v.stage + 2) : ""}
                  </Button>
                ))
              ) : (
                <p>Belum ada ruang terbuka di channel ini. Pilih mode lalu buat ruang.</p>
              ))}
            {panel === "Mode" && (
              <>
                {!room &&
                  (gun ? gunModes : ["hunt", ...duelModes]).map((v) => (
                    <Button
                      key={v}
                      aria-pressed={mode === v}
                      onClick={() => {
                        setMode(v);
                        setPanel("");
                      }}
                    >
                      {modes[v]}
                    </Button>
                  ))}
                <strong>{modes[selected]}</strong>
                <p>{details[selected]}</p>
              </>
            )}
            {room && panel === "Bot" && (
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
                {[1, 0].map((t) => (
                  <Fragment key={t}>
                    <div className="prep-bots" data-team={t}>
                      <strong>
                        Tim {sides[t]} · {counts[t]}/{gunTeamSize}
                      </strong>
                      {host && (
                        <Button
                          disabled={
                            counts[t]! >= gunTeamSize || room.players.length >= gunRoomLimit
                          }
                          onClick={() => send("bot", { team: t })}
                        >
                          <Plus size={16} /> Bot {sides[t]}
                        </Button>
                      )}
                    </div>
                    {room.players
                      .filter((v) => v.bot && v.team === t)
                      .map((v) => (
                        <div key={v.id} className="prep-row" data-team={t}>
                          <Bot size={15} />
                          <span>
                            {v.name} · {weapons[v.kit]!.name}
                          </span>
                          {host && (
                            <Button
                              className="battle-unbot"
                              aria-label={"Hapus " + v.name}
                              onClick={() => send("unbot", { id: v.id })}
                            >
                              <X size={16} />
                            </Button>
                          )}
                        </div>
                      ))}
                  </Fragment>
                ))}
                <p>Kedua tim harus sama banyak untuk mulai.</p>
              </>
            )}
            {room && panel === "Tim" && (
              <>
                <p>
                  Kedua tim harus seimbang untuk mulai. Pilih Red atau Blue di atas untuk pindah
                  tim.
                </p>
                {[1, 0, -1].map((t) =>
                  room.players
                    .filter((v) => v.team === t)
                    .map((v) => (
                      <div key={v.id} className="prep-row" data-team={t}>
                        {v.id === room.host ? (
                          <Crown size={15} />
                        ) : v.ready && t >= 0 ? (
                          <Check size={15} />
                        ) : null}
                        <span>{v.name}</span>
                        {host ? (
                          <select
                            aria-label={"Tim " + v.name}
                            value={t}
                            onChange={(e) =>
                              send("assign", { id: v.id, team: Number(e.target.value) })
                            }
                          >
                            {[0, 1, -1].map((n) => (
                              <option
                                key={n}
                                value={n}
                                disabled={n >= 0 && n !== t && counts[n]! >= gunTeamSize}
                              >
                                {sides[n] ?? "Penonton"}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <b>{sides[t] ?? "Penonton"}</b>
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
                      </div>
                    )),
                )}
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
              onClick={() => setPanel(panel === label ? "" : label)}
            >
              <Icon />
              {label}
              {hunt && label === "Kostum" && panel !== "Kostum" && (
                <small>{costumes[outfit]}</small>
              )}
              {label === "Map" && panel !== "Map" && <small>{fieldName(field)}</small>}
              {label === "Ruang" && !!data?.rooms?.length && <sup>{data.rooms.length}</sup>}
            </Button>
          ))}
        </nav>
        <Button
          className="prep-mode"
          aria-label="Mode"
          aria-pressed={panel === "Mode"}
          onClick={() => setPanel(panel === "Mode" ? "" : "Mode")}
        >
          <span>
            {gun ? (
              <>
                {room ? counts[1] + " vs " + counts[0] : "Mode"} ·{" "}
                {automatic ? "Tim otomatis" : team === -1 ? "Penonton" : "Tim " + sides[team]}
              </>
            ) : hunt ? (
              "Level · " + huntLevels[level]!.name + (from ? " · Tk. " + (from + 1) : "")
            ) : (
              "Duel · 1 vs 1"
            )}
          </span>
          {modes[selected]}
        </Button>
        {!data ? (
          <Button onClick={() => send("sync")}>Coba lagi</Button>
        ) : (
          <Button
            className="prep-go"
            disabled={team < 0 && !host}
            onClick={() =>
              !room
                ? send("create", {
                    mode,
                    ...(gun && { field }),
                    ...(hunt && { access, level, from }),
                  })
                : send(host ? "start" : "ready")
            }
          >
            {!room
              ? "Buat ruang"
              : host
                ? "Mulai"
                : team < 0
                  ? "Penonton"
                  : me?.ready
                    ? "Batal siap"
                    : "Siap"}
          </Button>
        )}
      </footer>
    </section>
  );
}
