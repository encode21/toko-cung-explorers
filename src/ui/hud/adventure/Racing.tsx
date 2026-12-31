import { useEffect, useState } from "react";
import { ArrowUp, BookOpen, Flag, Heart, MapPin, Medal, Timer, Trophy, Zap } from "lucide-react";
import { connectionId, useChannels } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { worldRequest } from "@/services/world/client";
import { mobilityCommand, mobilityNow, useMobility } from "@/game/mobility/store";
import { inMandalika, MX, MZ } from "@/game/mandalika/model";
import { rejoinPoint } from "@/game/mandalika/track";
import {
  checkedRaceBoard,
  formatTime,
  gridGuide,
  inMeetPit,
  meetReason,
  raceClass,
  racePins,
  watching,
  type Race,
  type RaceClass,
  type RaceAction,
  type RaceBoard,
  type RaceMode,
} from "@/game/mandalika/racing";
import { vehicleFor, type RideModel } from "@/game/vehicles/model";
import { SHOWROOM_EXHIBITS } from "@/game/showroom/models";
import { PhoneAppArtwork } from "../PhoneAppArtwork";
import { VehicleThumbnail } from "../VehicleThumbnail";
import { isWoodenTruck } from "@/game/vehicles/engkel";
import { vehicleThumbnail } from "@/game/vehicles/thumbnails";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { ShowroomVehiclePreview } from "../ShowroomVehiclePreview";
import "./adventure.css";

const tabs = [
  ["lap", "Time Trial", <Timer aria-hidden />],
  ["drag", "Drag 1v1", <PhoneAppArtwork kind="racing" />],
  ["rank", "Peringkat", <Trophy aria-hidden />],
  ["meet", "Car Meet", <PhoneAppArtwork kind="garasi" />],
] as const;
type Tab = (typeof tabs)[number][0];
const instructions = {
  lap: [
    "Panggil kendaraan pribadi dari Garasi. Berhenti di kotak putih menghadap timur, sebelum garis kotak-kotak.",
    "Ketuk Mulai Time Trial. Lewati garis start, lalu ikuti 16 gerbang berurutan. Kejar medali perunggu, perak dan emas, lalu bayangan rekor pribadimu.",
    "Kalau keluar jalur, ikuti penanda kuning untuk kembali. Gerbang yang sudah dilewati tetap tercatat dan waktu terus berjalan.",
  ],
  drag: [
    "Ajak teman satu channel dengan kendaraan sekelas. Cari dua kotak kuning 200 m sebelum garis finis.",
    "Berhenti di lajur berbeda menghadap timur. Satu pemain memilih Buka tantangan, lawannya memilih Terima. Sendirian? Pilih Lawan waktu dan kalahkan patokan kelasmu, lencananya sama.",
    "Tahan rem selama hitung mundur 5 detik. Pacu kendaraan sejauh 400 m di lajurmu. Dalam duel, pemenang ditentukan setelah kalian berdua finis.",
  ],
  rank: [
    "Pilih kelas Jalan, Sport atau Motor, lalu pilih Putaran atau Drag.",
    "Sepuluh waktu tercepat pekan ini tampil di sini. Setiap pembalap diwakili waktu terbaiknya.",
    "Peringkat dimulai lagi setiap Senin pukul 00.00 WIB. Rekor pribadi dan bayangan putaran terbaik tetap tersimpan.",
  ],
  meet: [
    "Masuk dari ujung pembatas lintasan dekat Bengkel Jaya. Parkir di garis kuning depan paddock.",
    "Tetap di kursi pengemudi lalu ketuk Daftar mobil. Mobilmu akan dipajang di depan paddock. Satu mobil per pekan.",
    "Ketuk mobil peserta untuk melihatnya dalam 3D. Di pit, kamu bisa memilih satu mobil pemain lain per pekan. Tiga suara, atau ikut di tiga pekan, membuka lencana Favorit Pit.",
  ],
};
const medalNames = ["Perunggu", "Perak", "Emas"];
const classes: RaceClass[] = ["Jalan", "Sport", "Motor"];
const exhibit = (model: RideModel) => SHOWROOM_EXHIBITS.find((e) => e.model === model);
const vehicleName = (model: RideModel) => exhibit(model)?.name ?? model;
function result(r: Race) {
  if (r.status === "invalid") return r.error;
  if (r.status === "waiting") return "Menunggu lawan finis";
  if (r.mode === "lap") return r.elapsed === r.best ? "Rekor pribadi" : "Finis";
  if (r.solo) return r.elapsed <= (r.other ?? 0) ? "Menang lawan patokan" : "Patokan belum tembus";
  return !r.other
    ? "Lawan tidak finis"
    : r.elapsed === r.other
      ? "Seri"
      : r.elapsed < r.other
        ? "Menang"
        : "Kalah";
}
function Clock({ race }: { race: Race }) {
  const [now, tick] = useState(mobilityNow);
  useEffect(() => {
    if (!race.start) return;
    const timer = setInterval(() => tick(mobilityNow()), 50);
    return () => clearInterval(timer);
  }, [race.start]);
  if (race.status === "open") return <>Menunggu lawan · 1v1</>;
  if (!race.start) return <>Lewati garis start →</>;
  if (now < race.start) return <>Tahan rem · {Math.ceil((race.start - now) / 1000)}</>;
  return (
    <>
      <strong>{formatTime(now - race.start)}</strong>{" "}
      {race.mode === "lap"
        ? `Gerbang ${race.gate + 1}/16`
        : `${Math.max(0, Math.ceil(400 - race.position))} m`}
    </>
  );
}

export function RaceHud() {
  const setSheet = useHud((s) => s.setSheet);
  const pin = useHud((s) => s.racePin);
  const yaw = useMobility((s) => vehicleFor(s.vehicles ?? [], connectionId)?.pose.yaw ?? 0);
  const race = useMobility((s) => s.race);
  const [x, , z] = useGame((s) => s.playerPos);
  const active = watching(race);
  const [dismissed, dismiss] = useState<Race | null>(null);
  useEffect(() => {
    if (!race || active) return;
    const handle = setTimeout(() => dismiss(race), 6500);
    return () => clearTimeout(handle);
  }, [race, active]);
  if (!inMandalika(x, z)) return null;
  const near = Math.abs(z - MZ) < 12 && Math.abs(x - MX + 110) < 12;
  const target = race?.recovering
    ? rejoinPoint(race.position)
    : !active && pin
      ? racePins[pin]
      : null;
  const dx = target ? MX + target.x - x : 0,
    dz = target ? MZ + target.z - z : 0;
  return (
    <button
      type="button"
      data-hud-control
      className="adventure-race-clock"
      onClick={() => setSheet("racing")}
    >
      {target ? (
        <ArrowUp size={19} style={{ transform: `rotate(${yaw - Math.atan2(dx, dz)}rad)` }} />
      ) : (
        <Flag size={17} fill="currentColor" />
      )}
      {race?.recovering ? (
        <span className="adventure-rejoin">
          <span>
            <Clock race={race} />
          </span>
          <span>Kembali ke jalur · {Math.round(Math.hypot(dx, dz))} m</span>
        </span>
      ) : race && active && race.status !== "waiting" ? (
        <Clock race={race} />
      ) : race && race !== dismissed && ["invalid", "finished", "waiting"].includes(race.status) ? (
        <>
          {result(race)} {race.elapsed ? formatTime(race.elapsed) : ""}
        </>
      ) : target ? (
        pin === "meet" && inMeetPit(x, z) ? (
          "Di pit · Car Meet"
        ) : (
          `${target.name} · ${Math.round(Math.hypot(dx, dz))} m`
        )
      ) : near ? (
        gridGuide(x, z, true)
      ) : (
        "Mandalika Racing"
      )}
    </button>
  );
}

export function Racing() {
  const setSheet = useHud((s) => s.setSheet);
  const [x, , z] = useGame((s) => s.playerPos);
  const here = inMandalika(x, z);
  const room = useChannels((s) => s.lease?.channel);
  const vehicle = useMobility((s) => vehicleFor(s.vehicles ?? [], connectionId));
  const driver =
    vehicle?.mine && vehicle.occupants.some((s) => s.seat === 0 && s.connectionId === connectionId);
  const current = driver ? raceClass(vehicle.model) : null;
  const race = useMobility((s) => s.race);
  const busy = useMobility((s) => s.busy);
  const pin = useHud((s) => s.racePin);
  const [tab, setTab] = useState<Tab>(pin ?? (race?.mode === "drag" ? "drag" : "lap"));
  const [guide, setGuide] = useState(false);
  const [group, setGroup] = useState<RaceClass>(current ?? "Sport");
  const [mode, setMode] = useState<RaceMode>(tab === "drag" ? "drag" : "lap");
  const [preview, inspect] = useState("");
  const [board, setBoard] = useState<RaceBoard>();
  const [refresh, reload] = useState(0);
  const [boardError, setBoardError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const active = watching(race);
  useEffect(() => {
    let live = true;
    setBoard(undefined);
    setBoardError("");
    const read = async () => {
      try {
        const data = await worldRequest<RaceBoard>("adventure", {
          action: "board",
          room: room ?? "CHANNEL-01",
          class: group,
          mode,
        });
        if (!live) return;
        setBoard(checkedRaceBoard(data));
        setBoardError("");
      } catch (e) {
        if (live) setBoardError(e instanceof Error ? e.message : "Peringkat belum tersedia.");
      }
    };
    void read();
    const timer = tab === "drag" ? setInterval(read, 4000) : undefined;
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [room, group, mode, tab, refresh]);
  async function play(action: RaceAction, target?: string) {
    setNotice("");
    setError("");
    await mobilityCommand("race", { raceAction: action, raceTarget: target });
    const state = useMobility.getState();
    if (state.error || !state.race) {
      setError(state.error || "Balapan belum tersambung.");
      return;
    }
    useHud.setState({ racePin: null });
    if (state.race.status === "saved") {
      inspect("");
      setNotice(action === "enter" ? "Mobil terdaftar minggu ini." : "Suara tersimpan.");
      reload((n) => n + 1);
    } else setSheet(null);
  }
  const drag = tab === "drag";
  const model = vehicle?.model ?? (drag ? "cung-supra" : "cung-rx7");
  const image = vehicleThumbnail(
    model,
    vehicle && isWoodenTruck(model, vehicle.stockColor ?? vehicle.color) ? "engkel_bak" : undefined,
  );
  const selected = board?.entries.find((e) => e.id === preview);
  const startDisabled = busy || !here || !driver || active;
  const registered = !!board?.entries.some((e) => !!e.mine);
  const reason = meetReason(x, z, vehicle, connectionId, registered, active, busy);
  return (
    <GameModal
      title="Mandalika Racing"
      headerAccessory={
        <GameButton
          aria-pressed={guide}
          onClick={() => {
            inspect("");
            setGuide(!guide);
          }}
        >
          <BookOpen size={17} /> {guide ? "Kembali" : "Panduan"}
        </GameButton>
      }
      className="game-light adventure adventure-racing"
      onClose={() => setSheet(null)}
      bodyClassName="game-scroll-flush"
    >
      <nav className="adventure-tabs" aria-label="Mode Mandalika">
        {tabs.map(([id, name, art]) => (
          <button
            type="button"
            key={id}
            aria-pressed={tab === id}
            onClick={() => {
              inspect("");
              setTab(id);
              setError("");
              setNotice("");
              if (id === "lap" || id === "drag") {
                setMode(id);
                setGroup(current ?? group);
              }
            }}
          >
            {art}
            {name}
          </button>
        ))}
      </nav>
      {guide && (
        <div className="adventure-body adventure-guide" key={"guide-" + tab}>
          <ol>
            {instructions[tab].map((step, index) => (
              <li key={step}>
                <span className="adventure-number">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          {tab !== "rank" && (
            <GameButton
              className="adventure-action"
              onClick={() => {
                if (!here) return setSheet("map");
                useHud.setState({ racePin: pin === tab ? null : tab });
                setSheet(null);
              }}
            >
              <MapPin size={17} />{" "}
              {!here ? "Buka peta" : pin === tab ? "Hapus penanda" : "Tandai " + racePins[tab].name}
            </GameButton>
          )}
        </div>
      )}
      <div className="adventure-body" key={tab} hidden={guide}>
        {(error || boardError) && (
          <div role="alert" className="adventure-error">
            {error || boardError}{" "}
            <GameButton
              onClick={() => {
                setError("");
                reload((n) => n + 1);
              }}
            >
              Muat ulang
            </GameButton>
          </div>
        )}
        {notice && (
          <p role="status" className="adventure-caption">
            {notice}
          </p>
        )}
        {active && (
          <div className="adventure-line adventure-live">
            <strong>{race?.status === "open" ? "Tantangan terbuka" : "Balapan berlangsung"}</strong>
            <GameButton
              disabled={busy}
              className="game-button-soft"
              onClick={() => void play("cancel")}
            >
              Batalkan
            </GameButton>
          </div>
        )}
        {race?.status === "finished" && race.mode === tab && (
          <p className="adventure-caption">
            {result(race)} · {formatTime(race.elapsed)}{" "}
            {race.other ? ` · ${race.solo ? "Patokan" : "Lawan"} ${formatTime(race.other)}` : ""}
          </p>
        )}
        {(tab === "lap" || drag) && (
          <>
            <div className="adventure-grid">
              <div className="adventure-poster" data-mode={tab}>
                <span className="adventure-tag">
                  <Flag size={14} aria-hidden />{" "}
                  {drag ? "400 m · Dua lajur" : "4,3 km · 16 gerbang"}
                </span>
                {image && <VehicleThumbnail vehicle={vehicle ?? undefined} src={image} alt="" />}
                <strong>{vehicle ? vehicleName(model) : "Sirkuit Mandalika"}</strong>
              </div>
              <div className="adventure-instructions">
                <h3>{drag ? "Tantang satu lawan" : "Pacu satu putaran"}</h3>
                <div className="adventure-best">
                  <Timer size={24} aria-hidden />
                  <div>
                    <small>{current ?? group} · Rekor pribadi</small>
                    <strong>{board?.best ? formatTime(board.best) : "—"}</strong>
                  </div>
                  {board?.best && !drag && <span>Ghost aktif</span>}
                </div>
                <p>
                  {!here
                    ? "Naik yacht dari Dermaga Cung ke Mandalika."
                    : !driver
                      ? "Panggil kendaraan pribadi, lalu duduk di kursi pengemudi."
                      : drag
                        ? `Hadap timur. Tunggu lawan sekelas${board?.target ? `, atau kalahkan ${formatTime(board.target)} sendirian` : ""}.`
                        : "Hadap timur. Lewati garis start, lalu ikuti gerbang biru."}
                </p>
                {driver && here && (
                  <strong>
                    <MapPin size={15} aria-hidden /> {gridGuide(x, z, drag)}
                  </strong>
                )}
                {!here || !driver ? (
                  <GameButton onClick={() => setSheet(here ? "garasi" : "map")}>
                    <PhoneAppArtwork kind={here ? "garasi" : "map"} />
                    {here ? "Buka Garasi" : "Buka peta"}
                  </GameButton>
                ) : (
                  <GameButton
                    className="adventure-action"
                    disabled={startDisabled}
                    onClick={() => void play(drag ? "open" : "lap")}
                  >
                    {drag ? <Zap size={18} aria-hidden /> : <Flag size={18} aria-hidden />}
                    {drag ? "Buka tantangan" : "Mulai Time Trial"}
                  </GameButton>
                )}
                {!drag && board?.medals && (
                  <ul className="adventure-medals" aria-label="Waktu medali">
                    {board.medals.map((time, i) => (
                      <li key={time} data-earned={!!board.best && board.best <= time}>
                        <Medal size={16} aria-hidden /> {medalNames[i]} {formatTime(time)}
                        {!!board.best && board.best <= time && (
                          <span className="sr-only">, sudah diraih</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {here && driver && drag && board?.target && (
                  <GameButton
                    className="game-button-soft"
                    disabled={startDisabled}
                    onClick={() => void play("solo")}
                  >
                    <Timer size={18} aria-hidden /> Lawan waktu
                  </GameButton>
                )}
              </div>
            </div>
            {drag &&
              board &&
              (!board.offers.length ? (
                <p className="adventure-caption">Belum ada tantangan di channel ini.</p>
              ) : (
                board.offers.map((o) => (
                  <div className="adventure-row" key={o.id}>
                    <VehicleThumbnail
                      src={vehicleThumbnail(o.model)}
                      alt=""
                      className="adventure-opponent"
                    />
                    <div>
                      <strong>
                        {o.name} · {o.class}
                      </strong>
                      <small>{vehicleName(o.model)}</small>
                    </div>
                    <GameButton
                      disabled={startDisabled || current !== o.class}
                      onClick={() => void play("join", o.id)}
                    >
                      Terima
                    </GameButton>
                  </div>
                ))
              ))}
          </>
        )}
        {tab === "rank" && (
          <>
            <div className="adventure-picks">
              {classes.map((c) => (
                <button key={c} aria-pressed={c === group} onClick={() => setGroup(c)}>
                  {c}
                </button>
              ))}
              <span />
              {(["lap", "drag"] as const).map((m) => (
                <button key={m} aria-pressed={m === mode} onClick={() => setMode(m)}>
                  {m === "lap" ? "Putaran" : "Drag"}
                </button>
              ))}
            </div>
            {board && (
              <>
                <p className="adventure-caption">
                  Pekan mulai{" "}
                  {new Date(board.week).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "long",
                  })}{" "}
                  · Reset Senin 00.00 WIB
                </p>
                {board.leaders.length ? (
                  <div className="adventure-results">
                    {board.leaders.map((l, i) => (
                      <div className="adventure-row adventure-rank" data-rank={i + 1} key={i}>
                        <span className="adventure-number">{i + 1}</span>
                        <strong>{l.name}</strong>
                        <strong>{formatTime(l.time)}</strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p>Belum ada waktu sah untuk kelas ini.</p>
                )}
              </>
            )}
          </>
        )}
        {tab === "meet" && selected && (
          <>
            <div className="adventure-line adventure-preview">
              <GameButton className="game-button-soft" onClick={() => inspect("")}>
                Kembali
              </GameButton>
              <strong>
                {vehicleName(selected.model)} · {selected.name}
              </strong>
              <GameButton
                disabled={busy || active || !!board?.vote || !!selected.mine || !here}
                onClick={() => void play("vote", selected.id)}
              >
                Pilih
              </GameButton>
            </div>
            <ShowroomVehiclePreview
              model={selected.model}
              name={vehicleName(selected.model)}
              color={selected.color}
              tuning={selected.tuning ?? undefined}
              appearance={selected}
              image={vehicleThumbnail(selected.model)}
            />
          </>
        )}
        {tab === "meet" && board && !selected && (
          <>
            <div className="adventure-line adventure-live">
              <PhoneAppArtwork kind="garasi" />
              <div>
                <h3>
                  {registered ? "Mobilmu terdaftar" : reason ? "Belum bisa daftar" : "Siap daftar"}
                </h3>
                <p aria-live="polite" id="meet-reason">
                  {reason || `Siap mendaftarkan ${vehicleName(model)}. Satu mobil per pekan.`}
                </p>
              </div>
              <GameButton
                aria-describedby="meet-reason"
                disabled={!!reason}
                onClick={() => void play("enter")}
              >
                {registered ? "Terdaftar" : "Daftar mobil"}
              </GameButton>
            </div>
            {!board.entries.length && (
              <p className="adventure-caption">Belum ada mobil terdaftar minggu ini.</p>
            )}
            <div className="adventure-cars">
              {board.entries.map((e) => (
                <div key={e.id} className="adventure-row adventure-entry">
                  <button
                    className="adventure-car"
                    aria-label={"Lihat 3D " + e.name}
                    onClick={() => inspect(e.id)}
                  >
                    <span className="adventure-car-art">
                      <VehicleThumbnail vehicle={e} src={vehicleThumbnail(e.model)} alt="" />
                      <b>3D</b>
                    </span>
                    <span>
                      <strong>{vehicleName(e.model)}</strong>
                      <small>
                        <i style={{ backgroundColor: e.color }} /> {e.name}
                      </small>
                    </span>
                  </button>
                  <strong>
                    <Heart size={16} fill="#ff986b" /> {e.votes}
                  </strong>
                  <GameButton
                    disabled={busy || active || !!board.vote || !!e.mine || !here}
                    onClick={() => void play("vote", e.id)}
                  >
                    {e.mine ? "Milikmu" : board.vote === e.id ? "Dipilih" : "Pilih"}
                  </GameButton>
                </div>
              ))}
            </div>
          </>
        )}
        {!board && !error && !boardError && <p role="status">Memuat data sirkuit…</p>}
        {!selected && (
          <button className="adventure-reward" onClick={() => setSheet("passport")}>
            <Medal size={22} aria-hidden />
            {tab === "meet"
              ? "3 suara atau 3 pekan · Favorit Pit"
              : mode === "drag"
                ? "Menang duel · Raja Sprint"
                : "10 putaran · Legenda Sirkuit"}{" "}
            →
          </button>
        )}
      </div>
    </GameModal>
  );
}
