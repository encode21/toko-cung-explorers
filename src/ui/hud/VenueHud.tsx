import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useEffect, useState, type ReactNode } from "react";
import {
  Ticket as TicketIcon,
  Wallet,
  Camera,
  LogOut,
  MessagesSquare,
  Map as MapIcon,
  Bot,
  Check,
  ChevronRight,
  Shirt,
  UsersRound,
  Zap,
} from "lucide-react";
import { GameModal, GameButton } from "@/ui/game-ui/GamePanel";
import { useTouchControls } from "@/hooks/use-touch";
import { useVisit, visitCommand, recoverVisit } from "@/game/venues/store";
import { siteByKey, HABITATS, type Site } from "@/game/venues/layout";
import { ownMatch, useSports, sendSport, strike, type Match } from "@/game/venues/sports";
import { useNet } from "@/net/net-store";
import { useWarung } from "@/game/warung/store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { connectionId, renewChannel, useChannels } from "@/net/channel-store";
import { basketballTime } from "@/game/venues/basketball-motion";
import { MatchResult } from "./MatchResult";
import { winningTeam } from "@/game/venues/celebration";
import { FootballControls } from "./FootballGame";
import { BasketballControls } from "./BasketballGame";
import { HudMenuArtwork } from "./HudMenuArtwork";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { CityPhoneDock } from "./ActionDock";
import "./side-menus.css";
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
        <GameButton
          aria-label={`Bayar ${site.fee} & masuk`}
          disabled={busy}
          onClick={() => void visitCommand("enter")}
        >
          {busy ? "Memproses…" : <PurchaseAmount amount={site.price} />}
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
function CourtShortcuts({
  children,
  onExit,
  busy,
  match,
}: {
  children?: ReactNode;
  onExit: () => void;
  busy?: boolean;
  match?: boolean;
}) {
  return (
    <div className="court-shortcuts">
      {children}
      <button
        type="button"
        className="mmo-side-button"
        aria-label={match ? "Keluar pertandingan" : "Keluar"}
        aria-haspopup={match ? undefined : "dialog"}
        disabled={busy}
        onClick={onExit}
      >
        <HudMenuArtwork kind="warung-exit" />
        <span className="mmo-side-label">Keluar</span>
      </button>
    </div>
  );
}

function Board({ match, sport }: { match: Match; sport: Exclude<Site["sport"], "zoo"> }) {
  const me = match.players.find((p) => p.id === connectionId)!;
  const host = match.host === connectionId;
  const roster = useNet((s) => s.roster);
  const football = match.football;
  const basketball = !!match.basket;
  const playing = match.phase === "playing";
  const leave = () => sendSport("leave");
  useEffect(() => {
    if (!playing || basketball || football) return;
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === "KeyE") strike("power");
      if (e.code === "Space") {
        e.preventDefault();
        e.stopPropagation();
        strike("hit");
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [basketball, football, playing]);
  const resultAt = useSports((s) => s.resultAt);
  if (!playing) {
    const done = match.phase === "finished";
    const subtitle = "Lapangan " + (match.court + 1) + " · Tim " + teamName[me.team];
    const footer = (
      <>
        <GameButton className={host ? "game-button-soft" : ""} onClick={leave}>
          Kembali ke lapangan
        </GameButton>
        {host && (
          <GameButton onClick={() => sendSport(done ? "replay" : "start")}>
            {done ? "Main lagi" : "Mulai"}
          </GameButton>
        )}
      </>
    );
    if (done) {
      const winner = winningTeam(match.score);
      return (
        <MatchResult
          started={resultAt ?? 0}
          won={winner === me.team}
          title={winner === null ? "Hasil seri" : "Tim " + teamName[winner] + " menang!"}
          subtitle={subtitle}
          close={leave}
          footer={footer}
        >
          <div className="match-final-score" aria-label="Skor akhir">
            {teamName.map((name, i) => (
              <div key={name} data-team={i}>
                Tim {name}
                {i === me.team && " · Kamu"}
                <strong>{match.score[i]}</strong>
              </div>
            ))}
          </div>
        </MatchResult>
      );
    }
    return (
      <GameModal
        title="Ruang pertandingan"
        subtitle={subtitle}
        onClose={leave}
        className="game-light visit-modal court-modal"
        footer={footer}
      >
        <div className="visit-content">
          <div className="visit-row court-roster">
            {teamName.map((t, i) => (
              <div key={t} data-team={i}>
                <strong>
                  <Shirt aria-hidden size={18} />
                  {t}
                </strong>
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
  const status = match.basket
    ? basketballTime(match.seconds)
    : football
      ? Math.floor(match.seconds / 60) + ":" + String(match.seconds % 60).padStart(2, "0")
      : serving
        ? "Servis kamu"
        : match.serve >= 0
          ? "Servis " + teamName[match.serve]
          : "7 poin";
  const possession = match.carrier ?? match.passTo;
  return (
    <>
      <header
        className="visit-score court-score"
        data-basket={basketball || undefined}
        aria-label="Skor pertandingan"
      >
        {teamName.map((name, team) => (
          <div key={name} className="court-score-team" data-team={team}>
            <span>
              {name}
              {me.team === team && <small>Kamu</small>}
            </span>
            <strong>
              {match.score[team]}
              {basketball && <span className="basket-goal">/11</span>}
            </strong>
          </div>
        ))}
        <div className="court-score-info">
          {match.basket ? (
            <span
              className="basket-clock"
              aria-label="Waktu serangan"
              data-urgent={match.basket.clock <= 150}
            >
              {Math.ceil(match.basket.clock / 30)}
            </span>
          ) : football ? (
            <span>
              {match.pause
                ? "Gol!"
                : possession == null
                  ? "Bola lepas"
                  : "Bola " + teamName[match.players[possession]!.team]}
            </span>
          ) : (
            <span>Lapangan {match.court + 1}</span>
          )}
          <strong>{status}</strong>
        </div>
      </header>
      <CourtShortcuts onExit={leave} match />
      {!football && <CityPhoneDock />}
      {match.basket ? (
        <BasketballControls match={match} me={me} />
      ) : football ? (
        <FootballControls match={match} me={me} />
      ) : (
        <div className="visit-actions" role="group" aria-label="Aksi pertandingan">
          <button
            type="button"
            aria-keyshortcuts="E"
            onPointerDown={() => strike("power")}
            onClick={(e) => {
              if (!e.detail) strike("power");
            }}
          >
            <Zap aria-hidden strokeWidth={2.5} />
            Smash <kbd aria-hidden>E</kbd>
          </button>
          <button
            type="button"
            aria-keyshortcuts="Space"
            onPointerDown={() => strike("hit")}
            onClick={(e) => {
              if (!e.detail) strike("hit");
            }}
          >
            <HudMenuArtwork kind={sport} />
            {serving ? "Servis" : "Pukul"} <kbd aria-hidden>Spasi</kbd>
          </button>
        </div>
      )}
    </>
  );
}
function liveFootballScore(m?: Match) {
  return m?.football && m.phase === "playing" ? `Biru ${m.score[0]} – ${m.score[1]} Merah` : null;
}
function Courts({ site, close }: { site: Site; close: () => void }) {
  const [court, choose] = useState(0),
    [size, format] = useState(1),
    [team, pick] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const list = useSports((s) => s.matches),
    ready = useSports((s) => s.venue === site.key);
  useEffect(() => {
    if (ready || timedOut) return;
    const retry = window.setTimeout(() => sendSport("state"), 1500);
    const timeout = window.setTimeout(() => setTimedOut(true), 5000);
    return () => {
      window.clearTimeout(retry);
      window.clearTimeout(timeout);
    };
  }, [ready, timedOut]);
  const reconnect = async () => {
    setTimedOut(false);
    const visit = useVisit.getState().visit;
    // Refresh the signed visit without submitting a second ticket purchase.
    if ((await renewChannel()) && useVisit.getState().visit === visit) sendSport("state");
  };
  const m = ready ? list.find((r) => r.court === court) : undefined;
  const liveScore = liveFootballScore(m);
  const teams = teamName.map((name, i) => {
    const slots = m?.players.filter((p) => p.team === i && !p.keeper);
    const free = slots?.filter((p) => !p.id).length;
    return { name, free };
  });
  const chosen = team !== null && teams[team]?.free !== 0 ? team : null;
  const football = site.sport === "football";
  const touch = useTouchControls();
  const basketball = site.sport === "basketball";
  const instructions = basketball
    ? "3 lawan 3. " +
      (touch
        ? "Gerakkan joystick untuk menggiring. Ketuk Oper atau Tembak. Saat bertahan, pilih Rebut atau Blok."
        : "Gerak dengan WASD. E untuk oper atau rebut, Spasi untuk tembak, blok, atau rebound. Q dan R untuk aksi tambahan.") +
      " Bawa bola keluar garis 3 poin setelah merebutnya."
    : football
      ? touch
        ? "Arahkan joystick untuk menggiring. Ketuk Dribel untuk mengecoh, Minta untuk menerima operan, atau Terobos untuk lari menyambut umpan. Saat bertahan, pilih Jaga, Tekan, atau Rebut."
        : "WASD untuk bergerak, R untuk sprint. Q untuk dribel atau jaga. E untuk oper, minta bola, atau rebut. Spasi untuk tembak, terobos, atau tekan lawan."
      : touch
        ? "Arahkan dengan joystick. Ketuk Servis atau Pukul. Gunakan Smash saat bola tinggi."
        : "Arahkan dengan WASD. Tekan Spasi untuk servis atau memukul, E untuk smash saat bola tinggi.";
  const enter = (action: string) => {
    if (ready && chosen !== null)
      sendSport(action, { court, size: basketball ? 3 : size, team: chosen });
  };
  return (
    <GameModal
      title={site.label}
      subtitle={
        basketball
          ? "3 lawan 3 · 3 menit atau 11 poin"
          : football
            ? "5 lawan 5 · 5 menit atau 5 gol"
            : "Tim pertama meraih 7 poin menang"
      }
      onClose={close}
      className="game-light visit-modal court-modal"
      footer={
        !ready && timedOut ? (
          <GameButton onClick={reconnect}>Coba lagi</GameButton>
        ) : m?.phase === "playing" ? (
          <GameButton onClick={close}>Tonton di tepi lapangan</GameButton>
        ) : m ? (
          <GameButton
            disabled={m.phase !== "lobby" || chosen === null}
            onClick={() => enter("join")}
          >
            {m.phase !== "lobby"
              ? "Menunggu ronde baru"
              : chosen === null
                ? "Gabung tim"
                : "Gabung Tim " + teamName[chosen]}
          </GameButton>
        ) : (
          <>
            <GameButton
              className="game-button-soft"
              disabled={!ready || chosen === null}
              onClick={() => enter("solo")}
            >
              <Bot size={19} aria-hidden /> Lawan Bot
            </GameButton>
            <GameButton disabled={!ready || chosen === null} onClick={() => enter("create")}>
              <UsersRound size={18} aria-hidden /> Buat Ruang
            </GameButton>
          </>
        )
      }
    >
      <div className="visit-content court-options">
        {!ready && (
          <p role="status">
            {timedOut
              ? "Server pertandingan belum merespons. Coba lagi tanpa membeli tiket baru."
              : "Menghubungkan ke pertandingan…"}
          </p>
        )}
        {site.courts > 1 && (
          <div className="visit-grid" role="group" aria-label="Lapangan">
            {site.fields.map((_, i) => {
              const current = ready ? list.find((r) => r.court === i) : undefined;
              const pink = site.key === "kemang" && i === 5;
              return (
                <button key={i} aria-pressed={court === i} onClick={() => choose(i)}>
                  <span className="court-number" data-pink={pink || undefined}>
                    {i + 1}
                  </span>
                  {current
                    ? current.phase === "lobby"
                      ? "Gabung"
                      : current.score.join(" – ")
                    : pink
                      ? "Pink"
                      : "Kosong"}
                </button>
              );
            })}
          </div>
        )}
        <div className="court-settings">
          {!football &&
            !basketball &&
            (!m ? (
              <div className="visit-row" role="group" aria-label="Format pertandingan">
                {["Tunggal", "Ganda"].map((t, i) => (
                  <button key={t} aria-pressed={size === i + 1} onClick={() => format(i + 1)}>
                    {size === i + 1 && <Check size={16} strokeWidth={3} aria-hidden />}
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
            <div className="court-teams" role="group" aria-label="Pilih tim">
              <div className="court-team-title">
                <strong>Pilih tim kamu</strong>
                <span>
                  {teams.every((t) => t.free === 0) ? "Kedua tim penuh" : "Slot kosong diisi bot"}
                </span>
              </div>
              <div className="visit-row">
                {teams.map(({ name, free }, i) => (
                  <button
                    key={name}
                    data-team={i}
                    aria-pressed={chosen === i}
                    disabled={free === 0}
                    onClick={() => pick(i)}
                  >
                    <Shirt size={26} aria-hidden />
                    <span>
                      Tim {name}
                      {free !== undefined && (
                        <small>{free ? free + " slot tersisa" : "Tim penuh"}</small>
                      )}
                    </span>
                    <span className="court-check" aria-hidden>
                      {chosen === i && <Check size={15} strokeWidth={3.5} />}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {liveScore ? (
            <p>
              <strong>{liveScore}</strong>
              <br />
              Pertandingan sedang berlangsung. Kamu bisa menonton langsung dari tepi lapangan.
            </p>
          ) : (
            <p>
              {football && <strong>Serang ke kanan. </strong>}
              {instructions}
            </p>
          )}
        </div>
      </div>
    </GameModal>
  );
}
function Inside({ site }: { site: Site }) {
  const board = useVisit((s) => s.board),
    busy = useVisit((s) => s.busy),
    sheet = useHud((s) => s.sheet);
  const match = useSports(ownMatch);
  const liveScore = useSports((s) =>
    s.venue === site.key ? liveFootballScore(s.matches[0]) : null,
  );
  const [panel, open] = useState<"map" | "exit" | "play" | null>(null);
  const close = () => open(null);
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
  if (match && site.sport !== "zoo")
    return (
      <section data-hud-control className="visit-hud court-hud">
        <Board match={match} sport={site.sport} />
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
  if (site.sport !== "zoo")
    return (
      <nav className="visit-hud court-hud" data-hud-control aria-label="Menu lapangan">
        <div className="court-tools">
          <button
            type="button"
            className="court-picker"
            aria-label={liveScore ? "Tonton pertandingan" : "Pilih lapangan"}
            aria-description={site.label}
            aria-haspopup="dialog"
            onClick={() => open("play")}
          >
            <HudMenuArtwork kind={site.sport} />
            <span>
              <strong>{liveScore ?? site.label}</strong>
              <span className="court-picker-action">
                {liveScore ? "Tonton pertandingan" : "Pilih lapangan"}{" "}
                <ChevronRight size={14} strokeWidth={3} aria-hidden />
              </span>
            </span>
          </button>
          <CourtShortcuts onExit={() => open("exit")} busy={busy}>
            <button
              type="button"
              className="mmo-side-button"
              aria-label="Ambil foto"
              onClick={photo}
            >
              <PhoneAppArtwork kind="camera" />
              <span className="mmo-side-label">Foto</span>
            </button>
            <button
              type="button"
              className="mmo-side-button court-chat"
              onClick={() => useHud.getState().setSheet("chat")}
            >
              <PhoneAppArtwork kind="cungchat" />
              <span className="mmo-side-label">Chat</span>
            </button>
          </CourtShortcuts>
        </div>
        <CityPhoneDock />
      </nav>
    );
  return (
    <section className="visit-hud" data-hud-control>
      <nav className="visit-bar">
        <button aria-label="Peta Ragunan" onClick={() => open("map")}>
          <MapIcon size={18} />
          Ragunan
        </button>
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
      <button className="visit-mini" onClick={() => open("map")} aria-label="Perbesar peta habitat">
        <ZooMap />
      </button>
    </section>
  );
}
export function VenueHud() {
  const { gate, visit } = useVisit(),
    site = siteByKey(visit?.venue);
  if (gate) return <Ticket site={gate} />;
  return site ? <Inside site={site} key={site.key} /> : null;
}
