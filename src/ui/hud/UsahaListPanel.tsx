import { useEffect } from "react";
import {
  Anchor,
  Building2,
  ChevronRight,
  CookingPot,
  MapPin,
  Navigation,
  Store,
  Trophy,
} from "lucide-react";
import { boatCommand, fleetCommand, useFleet } from "@/game/fleet/store";
import { ojekCommand, useOjek } from "@/game/ojek/store";
import { useSceneTime } from "@/game/time/scene-time";
import { usahaCommand, useUsaha } from "@/game/usaha/store";
import { usahaOpen } from "@/game/usaha/model";
import { rupiah, warungOpenNow } from "@/game/warung/model";
import { useWarung } from "@/game/warung/store";
import { useWorldMissions } from "@/game/world-missions/store";
import type { WaypointId } from "@/game/navigation/map-destinations";
import { useGame } from "@/state/game-store";
import { useProlog } from "@/game/prolog/store";
import { useHud } from "@/state/hud-store";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { PhoneBusinessArtwork } from "./PhoneBusinessArtwork";
import "./warung-panel.css";
import "./warung-kas-balance.css";
import "./usaha-panel.css";

function guide(id: WaypointId) {
  useGame.getState().setWaypoint(id);
  useHud.getState().setSheet(null);
}

export function UsahaBalance() {
  const cash = useWarung((s) => s.data?.warung?.cash);
  const savings = useWarung((s) => s.data?.savings);
  const kas = useFleet((s) => s.fleet?.kas);
  const amount = cash ?? savings ?? kas?.cash ?? kas?.savings;
  if (amount == null) return null;
  return (
    <div className="warung-kas-balance">
      <KasMoneyIcon className="warung-kas-icon" />
      <span>
        {cash != null || kas?.cash != null ? "Kas usaha" : "Tabungan modal"} {rupiah(amount)}
      </span>
    </div>
  );
}

function BusinessArt({ kind }: { kind: "warung" | "ojek" | "nelayan" }) {
  return (
    <div className="usaha-art" aria-hidden>
      <svg viewBox="0 0 200 100" preserveAspectRatio="none">
        <circle cx="170" cy="24" r="13" fill="#fff2a7" />
        <path
          fill="#fff"
          opacity=".8"
          d="M12 40q0-7 9-7c4-14 20-12 23-2q14-2 14 9Zm125-19q0-5 6-5c4-10 15-9 18-1q10-1 10 6Z"
        />
        {kind === "nelayan" ? (
          <>
            <path fill="#72c5ac" d="M0 58q24-28 49 0m96 0q30-24 55-14v20Z" />
            <path fill="#48c6d9" d="M0 57h200v43H0z" />
            <path fill="#30acc8" d="M0 78q36 7 96 0t104 3v19H0Z" />
            <path
              stroke="#ccffff"
              strokeWidth="3"
              strokeLinecap="round"
              d="M14 69h18m122 5h29M42 90h11m75 4h19"
            />
          </>
        ) : (
          <>
            <path
              fill={kind === "ojek" ? "#91cebd" : "#f4bd87"}
              d="M0 32h12v15h17V36h18v18h12v16h81V42h15V30h23v24h10V37h12v42H0Z"
            />
            <path
              fill="#fff"
              opacity=".55"
              d="M33 40h4v5h-4zm7 0h4v5h-4zm119-4h5v7h-5zm9 0h5v7h-5zm-9 11h5v7h-5zm9 0h5v7h-5z"
            />
            <path fill="#76b678" d="M0 64q12-19 27-7 19-19 40 9h65q25-20 42-5 15-20 26-6v22H0Z" />
            <path fill={kind === "ojek" ? "#96adba" : "#f3c489"} d="M0 71h200v29H0Z" />
            {kind === "ojek" && (
              <path stroke="#fff7d0" strokeWidth="3" strokeDasharray="22 12" d="M0 80h200" />
            )}
          </>
        )}
        <ellipse cx="100" cy="88" rx="42" ry="5" fill="#493022" opacity=".16" />
      </svg>
      <svg viewBox="0 0 64 64" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <PhoneBusinessArtwork kind={kind} />
      </svg>
    </div>
  );
}

const properties = ["warteg", "kos"] as const;

/** Phase and what opens the next one (WorldJourney). Nothing is locked behind it. */
function JourneyPhase() {
  const journey = useWorldMissions((s) => s.board?.journey);
  if (!journey) return null;
  return (
    <section className="usaha-phase" data-usaha-row="phase">
      <header>
        <strong>{journey.name}</strong>
        <small>
          Fase {journey.phase} dari {journey.phases}
          {journey.next && ` · berikutnya ${journey.next}`}
        </small>
      </header>
      {journey.goals.length ? (
        <ul>
          {journey.goals.map((g) => (
            <li key={g.label} data-done={g.done || undefined}>
              <span>{g.label}</span>
              <b>
                {Math.min(g.progress, g.target)}/{g.target}
              </b>
            </li>
          ))}
        </ul>
      ) : (
        <p>Semua fase tercapai. Kejar puncak, medali, dan stempel sesukamu.</p>
      )}
    </section>
  );
}

/** The three playable jobs have direct actions. Fleet and hiring share a shorter second row. */
export function UsahaListPanel() {
  const warung = useWarung((s) => s.data?.warung);
  const hour = useSceneTime((s) => s.hour);
  const usaha = useUsaha((s) => s.data);
  const ojek = useOjek((s) => s.data?.ojek);
  const fleet = useFleet((s) => s.fleet);
  const boat = useFleet((s) => s.boat?.boat);
  const hasWarung = !!warung;
  useEffect(() => {
    void ojekCommand("read");
    void fleetCommand("read");
    void boatCommand("read");
    if (hasWarung && properties.some(usahaOpen)) void usahaCommand("read");
  }, [hasWarung]);

  const prologNext = useProlog((s) => s.data?.step === "juragan");
  const setSheet = useHud.getState().setSheet;
  const job = ojek?.job ?? ojek?.order;
  const trip = boat?.trip;
  const left = boat && Math.max(0, boat.tripsPerDay - boat.tripsToday);
  const open = fleet?.vacancies.filter((u) => !u.taken).length;
  const recruiting = fleet?.units.filter((u) => u.hiring).length;
  return (
    <div className="warung-panel usaha-home">
      <div className="warung-panel-body">
        <div className="usaha-journey">
          <JourneyPhase />
          <button
            type="button"
            className="warung-secondary usaha-endgame"
            data-usaha-row="endgame"
            data-prolog-next={prologNext || undefined}
            onClick={() => setSheet("endgame")}
          >
            <Trophy aria-hidden />
            <span>
              Perjalanan Juragan
              <small>Puncak usaha, reputasi, mastery, dan legacy</small>
            </span>
            <ChevronRight size={20} aria-hidden />
          </button>
        </div>
        <div className="usaha-jobs">
          <article data-usaha-row="warung">
            <BusinessArt kind="warung" />
            <h3>Warung</h3>
            <p>{warung?.name ?? "Mulai usaha sendiri"}</p>
            <strong>
              {warung
                ? `${warungOpenNow(warung, hour) ? "Buka" : "Tutup"} · ${warung.levelName}`
                : "Belum punya"}
            </strong>
            <div className="usaha-actions">
              <button type="button" className="warung-cta" onClick={() => setSheet("warung")}>
                <Store />
                {warung ? "Kelola" : "Buka warung"}
              </button>
              {warung && (
                <button
                  type="button"
                  className="warung-secondary"
                  aria-label="Tunjukkan jalan ke warung"
                  title="Tunjukkan jalan ke warung"
                  onClick={() => guide("usaha-warung")}
                >
                  <MapPin />
                </button>
              )}
            </div>
          </article>
          <article data-usaha-row="ojek">
            <BusinessArt kind="ojek" />
            <h3>Ojek</h3>
            <p>
              {job?.dropoff.name ??
                (ojek?.vehicleClass === "car" ? "GoCar" : (ojek?.motor?.name ?? "Motor umum"))}
            </p>
            <strong>
              {job
                ? "Order aktif"
                : ojek?.offer
                  ? "Ada tawaran"
                  : ojek
                    ? `${ojek.tripsThisHour} trip jam ini`
                    : "Antar penumpang"}
            </strong>
            <div className="usaha-actions">
              <button type="button" className="warung-cta" onClick={() => setSheet("ojek")}>
                <Navigation />
                {job ? "Lanjut order" : "Buka Ojek"}
              </button>
            </div>
          </article>
          <article data-usaha-row="melaut">
            <BusinessArt kind="nelayan" />
            <h3>Nelayan</h3>
            <p>
              {trip
                ? `${trip.crew.length}/${trip.capacity} orang · ${trip.crates} peti`
                : left === 0
                  ? "Besok di game"
                  : "Perahu umum gratis"}
            </p>
            <strong>
              {trip
                ? trip.status === "sailing"
                  ? "Berlayar"
                  : "Di kapal"
                : left === 0
                  ? "Kuota habis"
                  : left
                    ? `Sisa ${left} trip`
                    : "Dari dermaga"}
            </strong>
            <div className="usaha-actions">
              <button type="button" className="warung-cta" onClick={() => setSheet("melaut")}>
                <Anchor />
                {trip ? "Lanjut melaut" : left === 0 ? "Lihat hasil" : "Pilih kapal"}
              </button>
            </div>
          </article>
        </div>
        <div className="usaha-links">
          {(
            [
              [
                "armada",
                "garasi",
                "Armada",
                fleet?.units.length
                  ? `${fleet.units.length} unit · ${recruiting} buka lowongan`
                  : "Kelola unit & beli kapal",
              ],
              [
                "lowongan",
                "usaha",
                "Lowongan",
                fleet?.assignment
                  ? `Kerja · ${fleet.assignment.owner}`
                  : open != null
                    ? `${open} tersedia · Semua channel`
                    : "Cari kerja",
              ],
            ] as const
          ).map(([sheet, icon, title, detail]) => (
            <div key={sheet} data-usaha-row={sheet}>
              <button type="button" className="warung-secondary" onClick={() => setSheet(sheet)}>
                <svg
                  viewBox="0 0 64 64"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <PhoneBusinessArtwork kind={icon} />
                </svg>
                <span>
                  {title}
                  <small>{detail}</small>
                </span>
                <ChevronRight size={20} aria-hidden />
              </button>
            </div>
          ))}
        </div>
        <div className="usaha-next">
          {properties.some((kind) => !usahaOpen(kind)) && <span>Segera hadir</span>}
          {properties.map((kind) => {
            const name = kind === "warteg" ? "Warteg" : "Kos-kosan";
            const Icon = kind === "warteg" ? CookingPot : Building2;
            const price =
              kind === "warteg" ? usaha?.catalog?.wartegPrice : usaha?.catalog?.kosPrice;
            return (
              <div key={kind} data-usaha-row={kind}>
                {usahaOpen(kind) ? (
                  <button
                    type="button"
                    className="warung-secondary"
                    onClick={() => guide(`usaha-${kind}`)}
                  >
                    <MapPin />
                    {name} ·{" "}
                    {usaha?.[kind] ? "Milikmu" : price != null ? rupiah(price) : "Butuh warung"}
                  </button>
                ) : (
                  <>
                    <Icon />
                    {name}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
