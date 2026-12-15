import { useEffect, useState } from "react";
import {
  Ticket as TicketIcon,
  Wallet,
  Camera,
  LogOut,
  MessagesSquare,
  Map as MapIcon,
  Trophy,
} from "lucide-react";
import { GameModal, GameButton } from "@/ui/game-ui/GamePanel";
import { useVisit, visitCommand, recoverVisit } from "@/game/venues/store";
import { siteByKey, HABITATS, type Site } from "@/game/venues/layout";
import { ownMatch, useSports, sendSport, strike, type Match } from "@/game/venues/sports";
import { useNet } from "@/net/net-store";
import { useWarung } from "@/game/warung/store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { connectionId, useChannels } from "@/net/channel-store";
import "./venue-hud.css";

const money = (n: number) => "Rp" + n.toLocaleString("id-ID");
const teamName = ["Biru", "Merah"];
function Ticket({ site }: { site: Site }) {
  const { busy, error } = useVisit();
  const data = useWarung((s) => s.data);
  const balance = data?.warung?.cash ?? data?.savings;
  return (
    <GameModal
      title={site.label}
      subtitle={site.street}
      className="game-light visit-modal"
      onClose={() => !busy && useVisit.setState({ gate: null })}
      footer={
        <GameButton disabled={busy} onClick={() => void visitCommand("enter")}>
          {busy ? "Memproses…" : "Bayar " + site.fee + " & masuk"}
        </GameButton>
      }
    >
      <div className="visit-content">
        <p>
          {site.sport === "zoo"
            ? "Jelajahi enam habitat, baca cerita satwa, dan ambil foto bersama teman."
            : "Lawan bot atau teman satu channel. Main sepuasnya sampai keluar."}
        </p>
        <div className="game-light-card visit-price">
          <span className="game-light-icon">
            <TicketIcon size={22} aria-hidden />
          </span>
          <span>Tiket per pemain</span>
          <b>{site.fee}</b>
        </div>
        {balance !== undefined && (
          <div className="game-light-card visit-price">
            <span className="game-light-icon">
              <Wallet size={22} aria-hidden />
            </span>
            <span>{data?.warung ? "Kas usaha" : "Tabungan"}</span>
            <b>{money(balance)}</b>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </GameModal>
  );
}
function ZooMap({ large = false }: { large?: boolean }) {
  const pos = useGame((s) => s.playerPos);
  return (
    <svg
      viewBox="-66 -73 132 146"
      role="img"
      aria-label="Peta Ragunan"
      width={large ? 220 : 76}
      style={{ maxHeight: large ? "52dvh" : 84 }}
    >
      <rect x="-66" y="-73" width="132" height="146" rx="15" fill="#a9c777" />
      {[-1, 1].map((side) => (
        <rect
          key={side}
          x={side < 0 ? -56 : 6}
          y="-64"
          width="50"
          height="128"
          rx="8"
          fill="none"
          stroke="#fff1cc"
          strokeWidth="6"
        />
      ))}
      <path d="M0 71V-63M-56 -21H56M-56 21H56" fill="none" stroke="#fff1cc" strokeWidth="6" />
      {HABITATS.map((a, i) => (
        <g key={a.name}>
          <rect
            x={a.x - 20}
            y={a.z - 15}
            width="40"
            height="30"
            rx="7"
            fill={i ? "#518653" : "#289fc7"}
          />
          <text
            x={a.x}
            y={a.z + 5}
            textAnchor="middle"
            fill="white"
            fontWeight="bold"
            fontSize={15}
          >
            {i + 1}
          </text>
        </g>
      ))}
      <path fill="#ed8c37" d="M-7 63h14v8h-14z" />
      <circle cx={pos[0] + 3000} cy={pos[2]} r={5} fill="#1cadd4" stroke="#fff" strokeWidth="2.8" />
    </svg>
  );
}
function Board({ match }: { match: Match }) {
  const me = match.players.find((p) => p.id === connectionId)!;
  const host = match.host === connectionId;
  const roster = useNet((s) => s.roster);
  const football = match.football;
  const playing = match.phase === "playing";
  const leave = () => sendSport("leave");
  useEffect(() => {
    if (!playing) return;
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === "KeyE") strike(football ? "pass" : "power");
      if (e.code === "Space") {
        e.preventDefault();
        e.stopPropagation();
        strike(football ? "power" : "hit");
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [football, playing]);
  const score = match.score.join(" – ");
  if (!playing) {
    const done = match.phase === "finished";
    const title = done
      ? (match.score[0] === match.score[1]
          ? "Seri"
          : teamName[match.score[0] > match.score[1] ? 0 : 1] + " menang") +
        " · " +
        score
      : "Ruang pertandingan";
    return (
      <GameModal
        title={title}
        subtitle={"Lapangan " + (match.court + 1) + " · Tim " + teamName[me.team]}
        onClose={leave}
        className="game-light visit-modal"
        footer={
          <>
            <GameButton onClick={leave}>Kembali ke lapangan</GameButton>
            {host && (
              <GameButton onClick={() => sendSport(done ? "replay" : "start")}>
                {done ? "Main lagi" : "Mulai"}
              </GameButton>
            )}
          </>
        }
      >
        <div className="visit-content">
          <div className="visit-row">
            {teamName.map((t, i) => (
              <div key={t}>
                <strong>{t}</strong>
                {match.players
                  .filter((p) => p.team === i)
                  .map((p) => (
                    <p key={p.slot}>
                      {p.keeper
                        ? "Kiper bot"
                        : p.id === connectionId
                          ? "Kamu"
                          : p.id
                            ? (roster.find((r) => r.id === p.id)?.name ?? "Pemain")
                            : "Bot"}
                    </p>
                  ))}
              </div>
            ))}
          </div>
          <p>
            {host ? "Bot mengisi posisi kosong." : "Menunggu pembuat ruang memulai pertandingan."}
          </p>
        </div>
      </GameModal>
    );
  }
  const serving = match.serve === me.team && me.slot === 0;
  return (
    <>
      <header className="visit-score">
        <strong>{score}</strong>
        <span>
          {teamName[me.team]} ·{" "}
          {football
            ? Math.floor(match.seconds / 60) + ":" + String(match.seconds % 60).padStart(2, "0")
            : serving
              ? "Servis kamu"
              : match.serve >= 0
                ? "Servis " + teamName[match.serve]
                : "7 poin"}
        </span>
        <button onClick={leave} aria-label="Keluar pertandingan">
          <LogOut size={17} />
        </button>
      </header>
      <div className="visit-actions">
        <button
          onPointerDown={() => strike(football ? "pass" : "power")}
          onClick={(e) => {
            if (!e.detail) strike(football ? "pass" : "power");
          }}
        >
          {football ? "Oper" : "Smash"} <small>E</small>
        </button>
        <button
          onPointerDown={() => strike(football ? "power" : "hit")}
          onClick={(e) => {
            if (!e.detail) strike(football ? "power" : "hit");
          }}
        >
          {football ? "Tembak" : serving ? "Servis" : "Pukul"} <small>Spasi</small>
        </button>
      </div>
    </>
  );
}
function Courts({ site, close }: { site: Site; close: () => void }) {
  const [court, choose] = useState(0),
    [size, format] = useState(1),
    [team, pick] = useState(0);
  const list = useSports((s) => s.matches),
    ready = useSports((s) => s.venue === site.key);
  const m = list.find((r) => r.court === court);
  const football = site.sport === "football";
  const enter = (action: string) => sendSport(action, { court, size, team });
  return (
    <GameModal
      title={site.label}
      subtitle={football ? "5 lawan 5 · 5 menit atau 5 gol" : "Tim pertama meraih 7 poin menang"}
      onClose={close}
      className="game-light visit-modal"
      footer={
        m?.phase === "playing" ? (
          <GameButton onClick={close}>Tonton di tepi lapangan</GameButton>
        ) : m ? (
          <GameButton disabled={m.phase !== "lobby"} onClick={() => enter("join")}>
            {m.phase === "lobby" ? "Gabung tim " + teamName[team] : "Menunggu ronde baru"}
          </GameButton>
        ) : (
          <>
            <GameButton disabled={!ready} onClick={() => enter("solo")}>
              Lawan Bot
            </GameButton>
            <GameButton disabled={!ready} onClick={() => enter("create")}>
              Main Bareng
            </GameButton>
          </>
        )
      }
    >
      <div className="visit-content">
        {!ready && <p role="status">Menunggu koneksi pertandingan…</p>}
        {site.courts > 1 && (
          <div className="visit-grid">
            {site.fields.map((_, i) => {
              const current = list.find((r) => r.court === i);
              return (
                <button key={i} aria-pressed={court === i} onClick={() => choose(i)}>
                  #{i + 1}{" "}
                  {current
                    ? current.phase === "lobby"
                      ? "Gabung"
                      : current.score.join(" – ")
                    : site.key === "kemang" && i === 5
                      ? "Pink"
                      : "Kosong"}
                </button>
              );
            })}
          </div>
        )}
        {!football &&
          (!m ? (
            <div className="visit-row">
              {["Tunggal", "Ganda"].map((t, i) => (
                <button key={t} aria-pressed={size === i + 1} onClick={() => format(i + 1)}>
                  {t}
                </button>
              ))}
            </div>
          ) : (
            <b>
              {m.size === 2 ? "Ganda" : "Tunggal"} · {m.score.join(" – ")}
            </b>
          ))}
        {(!m || m.phase === "lobby") && (
          <div className="visit-row">
            {teamName.map((t, i) => (
              <button key={t} aria-pressed={team === i} onClick={() => pick(i)}>
                Tim {t}{" "}
                {m &&
                  "· " +
                    m.players.filter((p) => p.team === i && p.id).length +
                    "/" +
                    (football ? 4 : m.size)}
              </button>
            ))}
          </div>
        )}
        <p>
          {football
            ? "Dekati bola untuk menggiring atau merebutnya. Arahkan dengan joystick atau WASD. E mengoper, Spasi menembak."
            : "Arahkan dengan joystick atau WASD. Spasi untuk servis dan pukulan, E untuk smash saat bola tinggi."}
        </p>
      </div>
    </GameModal>
  );
}
function Inside({ site }: { site: Site }) {
  const board = useVisit((s) => s.board),
    busy = useVisit((s) => s.busy),
    sheet = useHud((s) => s.sheet);
  const match = useSports(ownMatch);
  const [panel, open] = useState<"map" | "exit" | "play" | null>(null);
  const close = () => open(null);
  const zoo = site.sport === "zoo";
  const photo = () => {
    useVisit.setState({ board: null });
    useHud.getState().setSheet("camera");
  };
  const connected = useNet((s) => s.connected);
  useEffect(
    () =>
      useChannels.subscribe(({ lease }, previous) => {
        const active = useVisit.getState().visit;
        if (
          active &&
          previous.lease?.visit?.visitId === active.visitId &&
          lease?.visit?.visitId !== active.visitId
        ) {
          recoverVisit();
          useGame.getState().setToast("Kunjungan berakhir. Kamu kembali ke gerbang.");
        }
      }),
    [],
  );
  useEffect(() => {
    if (connected && site.courts) sendSport("state");
  }, [connected, site]);
  useEffect(() => {
    if (match) open(null);
  }, [match]);
  if (sheet) return null;
  if (!connected) return <div className="visit-score">Menyambungkan kembali…</div>;
  if (match)
    return (
      <section data-hud-control className="visit-hud">
        <Board match={match} />
      </section>
    );
  if (board !== null) {
    const animal = HABITATS[board]!;
    return (
      <GameModal
        className="game-light visit-modal"
        title={animal.name}
        subtitle={"Habitat " + (board + 1) + " · Ragunan"}
        onClose={() => useVisit.setState({ board: null })}
        footer={<GameButton onClick={photo}>Ambil foto</GameButton>}
      >
        <p className="visit-content">{animal.info}</p>
      </GameModal>
    );
  }
  if (panel === "play") return <Courts site={site} close={close} />;
  if (panel === "exit")
    return (
      <GameModal
        className="game-light visit-modal"
        title="Kembali ke Jakarta?"
        onClose={close}
        footer={
          <GameButton disabled={busy} onClick={() => void visitCommand("exit")}>
            Keluar
          </GameButton>
        }
      >
        <p className="visit-content">
          Kunjungan berakhir. Untuk masuk kembali kamu perlu membeli tiket baru.
        </p>
      </GameModal>
    );
  if (panel === "map")
    return (
      <GameModal title="Peta Ragunan" className="game-light visit-modal" onClose={close}>
        <div className="visit-row visit-content">
          <ZooMap large />
          <div>
            {HABITATS.map((a, i) => (
              <p key={a.name}>
                {i + 1}. {a.name}
              </p>
            ))}
            <b>Jingga · Pintu keluar</b>
          </div>
        </div>
      </GameModal>
    );
  return (
    <section className="visit-hud" data-hud-control>
      <nav className="visit-bar">
        {zoo ? (
          <button aria-label="Peta Ragunan" onClick={() => open("map")}>
            <MapIcon size={18} />
            Ragunan
          </button>
        ) : (
          <button onClick={() => open("play")}>
            <Trophy size={18} />
            Pilih lapangan
          </button>
        )}
        <button aria-label="Ambil foto" onClick={photo}>
          <Camera size={19} />
        </button>
        <button aria-label="Chat" onClick={() => useHud.getState().setSheet("chat")}>
          <MessagesSquare size={19} />
        </button>
        <button disabled={busy} onClick={() => open("exit")}>
          <LogOut size={16} />
          Keluar
        </button>
      </nav>
      {zoo && (
        <button
          className="visit-mini"
          onClick={() => open("map")}
          aria-label="Perbesar peta habitat"
        >
          <ZooMap />
        </button>
      )}
    </section>
  );
}
export function VenueHud() {
  const { gate, visit } = useVisit(),
    site = siteByKey(visit?.venue);
  if (gate) return <Ticket site={gate} />;
  return site ? <Inside site={site} key={site.key} /> : null;
}
