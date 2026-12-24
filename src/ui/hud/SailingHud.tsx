import { useEffect, useRef, useState } from "react";
import { Anchor, Clock3, Minimize2, Ship, Users } from "lucide-react";
import { boatCommand, useFleet } from "@/game/fleet/store";
import { mobilityNow } from "@/game/mobility/store";
import { bitePhase, boatClass, NET_FLIGHT_MS, NET_WINDUP_MS, voyage } from "@/game/fleet/voyage";
import { useHud } from "@/state/hud-store";
import { gameUiBlocked } from "@/state/game-ui-store";
import { GameButton, GameIconButton, useGamePanelLock } from "@/ui/game-ui/GamePanel";
import { useTouchControls } from "@/hooks/use-touch";
import { HAUL_LEAD_MS } from "@/game/fleet/haul";
import { HaulControl } from "./HaulControl";
import "./sailing.css";

const minimize = () => useHud.getState().setSheet(null);

export function SailingHud() {
  useGamePanelLock();
  const touch = useTouchControls();
  const data = useFleet((s) => s.boat?.boat);
  const trip = data?.trip;
  const busy = useFleet((s) => s.busy);
  const error = useFleet((s) => s.error);
  const readyAt = useFleet((s) => s.castReadyAt);
  const retryAt = useFleet((s) => s.boatRetryAt);
  const [now, setNow] = useState(Date.now);
  const [catchText, setCatchText] = useState("");
  const [landingAt, setLandingAt] = useState(0);
  const action = useRef<HTMLDivElement>(null);
  const netOut = trip?.netOut;
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), netOut ? 80 : 250);
    return () => clearInterval(timer);
  }, [netOut]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (gameUiBlocked(1) || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.code === "Escape") minimize();
      if (
        e.code !== "Space" ||
        (e.target instanceof HTMLButtonElement && !action.current?.contains(e.target))
      )
        return;
      e.preventDefault();
      if (!e.repeat) action.current?.querySelector("button")?.click();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  if (!trip || !data) return null;
  const { level, name } = boatClass(trip.boat);
  // The trip runs on the server clock. Only cooldowns set on this device use its own.
  const seaTime = mobilityNow();
  const { remaining, phase, canCast } = voyage(trip.returnsAt, data.routeSeconds, seaTime);
  const target = data.contracts.find((c) => c.id === trip.contract)?.target;
  const seconds = Math.ceil(remaining);
  const cooldown = Math.ceil((readyAt - now) / 1000);
  const retry = Math.ceil((retryAt - now) / 1000);
  const done = trip.casts >= data.haulsPerTrip;
  const crewDone = done && trip.crew.every((member) => member.casts >= data.haulsPerTrip);
  const bite = netOut && bitePhase(trip.biteAt, seaTime);
  const casting = bite === "waiting" && now < landingAt;
  const docked = phase === "docked";
  const fishing = !docked && !done && (netOut || canCast);
  const challenge = !touch && fishing && netOut && trip.biteAt !== null && bite !== "missed";
  const pull =
    challenge && !casting && seaTime >= trip.biteAt! - HAUL_LEAD_MS && !busy && retry <= 0;
  const label = docked
    ? "Cek hasil"
    : crewDone
      ? "Bersandar"
      : netOut
        ? bite === "missed"
          ? "Angkat jaring"
          : "Tarik jaring"
        : cooldown > 0
          ? `Siap dalam ${cooldown} dtk`
          : "Tebar jaring";
  function hint() {
    if (retry > 0) return `Koneksi sibuk · coba lagi dalam ${retry} dtk`;
    if (error) return error;
    if (docked) return "Kapal merapat. Menunggu pembayaran…";
    if (phase === "departing") return "Menuju lokasi tangkap…";
    if (casting) return "Menebar jaring…";
    if (bite === "missed") return "Ikan lepas. Angkat jaringmu.";
    if (bite === "biting") return "Ikan masuk! Tarik sekarang!";
    if (netOut) return "Tunggu ikan masuk…";
    if (crewDone) return catchText.replace(" · Merapikan jaring…", "") || "Semua jaring selesai!";
    if (done) return "Menunggu awak lain selesai…";
    if (phase === "returning") return "Kembali ke dermaga…";
    if (!canCast) return "Bersiap kembali ke dermaga…";
    if (cooldown > 0) return catchText || "Merapikan jaring…";
    return touch
      ? "Tebar jaring, lalu tarik saat ikan masuk."
      : "Spasi untuk menebar · Lepas saat tali tegang";
  }

  async function handleNet() {
    if (!trip || !data) return;
    if (docked) {
      await boatCommand("read");
    } else if (crewDone) {
      await boatCommand("dock", { tripId: trip.id });
    } else if (trip.netOut) {
      const next = (await boatCommand("haul"))?.boat.trip;
      if (!next || next.id !== trip.id || next.casts <= trip.casts) return;
      const gained = next.crates - trip.crates;
      setCatchText(
        gained
          ? `+${gained} peti${next.rare > trip.rare ? " · Ikan langka!" : ""} · Merapikan jaring…`
          : "Ikan lepas · Merapikan jaring…",
      );
    } else if (voyage(trip.returnsAt, data.routeSeconds, mobilityNow()).canCast) {
      setCatchText("");
      const next = (await boatCommand("cast"))?.boat.trip;
      if (next?.netOut) setLandingAt(Date.now() + NET_WINDUP_MS + NET_FLIGHT_MS);
    }
  }

  return (
    <section
      className="sailing-hud"
      aria-label="Melaut"
      data-juragan="melaut"
      data-hud-control
      data-phase={phase}
      data-biting={bite === "biting" || undefined}
    >
      <header>
        <div className="sailing-boat">
          <Ship size={21} aria-hidden />
          <strong>
            {name} · Lv. {level}
          </strong>
          <Users size={15} aria-hidden /> {trip.crew.length}/{trip.capacity}
        </div>
        <div className="sailing-time" aria-label="Sisa waktu melaut">
          <Clock3 size={16} aria-hidden />
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </div>
        <GameIconButton label="Kecilkan tampilan melaut" onClick={minimize}>
          <Minimize2 aria-hidden />
        </GameIconButton>
      </header>
      <div className="sailing-catch">
        Jaring {trip.casts}/{data.haulsPerTrip} · {trip.crates}
        {target ? `/${target}` : ""} peti
        {trip.rare > 0 && ` · ${trip.rare} langka`}
      </div>
      {pull ? (
        <HaulControl key={trip.biteAt} biteAt={trip.biteAt!} cast={trip.casts} onHaul={handleNet} />
      ) : (
        <div ref={action} className="sailing-actions">
          <span role="status" aria-atomic="true">
            {hint()}
          </span>
          {(fishing || docked || crewDone) && (
            <GameButton
              disabled={
                busy || challenge || casting || retry > 0 || (!docked && !netOut && cooldown > 0)
              }
              onClick={() => void handleNet()}
            >
              <Anchor size={18} aria-hidden />
              {label}
            </GameButton>
          )}
          {/* A crewmate who stopped casting must not hold everyone else at sea. */}
          {done && !crewDone && !docked && (
            <GameButton onClick={minimize}>
              <Anchor size={18} aria-hidden />
              Tunggu di dermaga
            </GameButton>
          )}
        </div>
      )}
    </section>
  );
}
