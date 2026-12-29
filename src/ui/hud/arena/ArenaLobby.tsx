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
  Trophy,
  type LucideIcon,
  Users,
  X,
} from "lucide-react";
import { useProfile } from "@/identity/profile-store";
import { GameButton as Button } from "@/ui/game-ui/GamePanel";
import { lobbySquad, podiumX, type Command, type Snapshot } from "@/game/arena/store";
import {
  botLevels,
  gunMaps,
  gunModes,
  gunRoomLimit,
  gunTeamSize,
  modes,
  outfits,
  weapons,
} from "../../../../relay/arena-world.mjs";
import "./arena-lobby.css";

const sides = ["Blue", "Red"];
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

export function ArenaLobby({
  showBoard,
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
  const field = room?.field ?? draft;
  const fieldName = (id?: string) => gunMaps.find((v) => v.id === id)?.name;
  const tabs: [string, LucideIcon][] = [
    ["Senjata", Crosshair],
    ["Kostum", Shirt],
    ["Map", MapIcon],
  ];
  if (!room) tabs.push(["Ruang", DoorOpen]);
  else tabs.push(["Tim", Users], ["Bot", Bot]);
  const choose = (team: number) => {
    setPanel("");
    send("assign", { id, team });
  };
  return (
    <section
      className="arena-lobby"
      data-team={!automatic ? team : undefined}
      aria-label="Lobi Markas Cawang"
    >
      <header>
        <div className="prep-title">
          <Crosshair />
          <div>
            <small>Jakarta · FPS</small>
            Markas Cawang
          </div>
        </div>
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
        <div className="prep-exit">
          {data && (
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
            {v.id === id && room ? "Kamu · " : ""}
            {weapons[v.kit]!.name}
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
            {panel === "Ruang" &&
              (data?.rooms?.length ? (
                data.rooms.map((v) => (
                  <Button key={v.id} onClick={() => send("join", { id: v.id })}>
                    {v.invited ? "Undangan · " : ""}
                    {v.host} · {modes[v.mode]} · {fieldName(v.field)} · {v.count}
                    {v.stage !== null ? " · Susul tahap " + (v.stage + 2) : ""}
                  </Button>
                ))
              ) : (
                <p>Belum ada ruang terbuka di channel ini. Pilih mode lalu buat ruang.</p>
              ))}
            {panel === "Mode" && (
              <>
                {!room &&
                  gunModes.map((v) => (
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
            {room ? counts[1] + " vs " + counts[0] : "Mode"} ·{" "}
            {automatic ? "Tim otomatis" : team === -1 ? "Penonton" : "Tim " + sides[team]}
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
                    field,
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
