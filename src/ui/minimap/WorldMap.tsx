import { useEffect, useState } from "react";
import { BusFront, Check, Flag, MapPin, Navigation } from "lucide-react";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useProfile } from "@/identity/profile-store";
import { markMapAnnouncementSeen } from "@/ui/hud/announcements";
import { useDungeon } from "@/game/dungeon/store";
import { useMountain } from "@/game/mountain/store";
import { useHome } from "@/game/home/store";
import { GangMap } from "@/game/gang/GangMap";
import { gangName } from "@/game/gang/model";
import { gangCommand, useGang } from "@/game/gang/store";
import {
  isMountainPosition,
  MOUNTAIN_BOUNDS,
  MOUNTAIN_CHECKPOINTS,
  MOUNTAIN_CHECKPOINT_COUNT,
  MOUNTAIN_NAME,
  MOUNTAIN_HELIPAD,
  MOUNTAIN_SUMMIT,
  MOUNTAIN_TRAIL,
  type WorldLocation,
} from "@/game/mountain/model";
import { CityMap } from "./CityMap";
import { useMapFocus } from "./map-focus";
import "./location-map.css";

type WorldMapRegion = WorldLocation | "kampung";

/** Three travel regions; shops, homes and checkpoints remain local landmarks. */
export function WorldMap() {
  const [chosen, setView] = useState<WorldMapRegion | null>(() =>
    useMapFocus.getState().lots ? "city" : null,
  );
  const uid = useProfile((s) => s.profile?.id);
  useEffect(() => markMapAnnouncementSeen(uid), [uid]);
  const position = useGame((s) => s.playerPos);
  const gang = useGang((s) => s.data);
  const gangBusy = useGang((s) => s.busy);
  const gangRetry = useGang((s) => s.retry);
  const insideGang = useGang((s) => s.inside !== null);
  const insideHome = useHome((s) => s.inside);
  const current: WorldMapRegion =
    insideGang || insideHome
      ? "kampung"
      : isMountainPosition(position[0], position[2])
        ? "mountain"
        : "city";
  const view = chosen ?? current;
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const kampung = gang && (insideGang || gang.gang === gang.home.gang) ? gang : null;
  const openWarungs = kampung?.houses.filter((house) => house.warung?.open).length ?? 0;
  useEffect(() => {
    if (view !== "kampung" || insideGang || !gang || gang.gang === gang.home.gang || gangBusy)
      return;
    void gangCommand("read", { gang: gang.home.gang });
  }, [gang, gangBusy, insideGang, view]);
  const retryKampung = () =>
    void (gangRetry ? gangCommand(gangRetry.action, gangRetry) : gangCommand("read"));
  const guideToHelipad = () => {
    if (dungeon || current === "mountain") return;
    useGame.getState().setGuidanceMuted(false);
    useGame.getState().setWaypoint("venue-helicopter");
    useGame.getState().setToast("Ikuti petunjuk ke helipad kota, lalu naik helikopter.");
    useHud.getState().setSheet(null);
  };
  return (
    <section className="location-map" data-map-view={view} aria-label="Peta dunia">
      <nav className="location-map-tabs" aria-label="Wilayah">
        {(
          [
            ["city", "Jakarta"],
            ["kampung", "Kampung"],
            ["mountain", "Pegunungan"],
          ] as const
        ).map(([id, label]) => (
          <button
            type="button"
            data-world-location={id}
            key={id}
            aria-pressed={view === id}
            aria-current={current === id ? "location" : undefined}
            onClick={() => setView(id)}
          >
            {current === id && <MapPin size={14} aria-label="Kamu di sini" />}
            {label}
          </button>
        ))}
        {current !== "mountain" && (
          <button
            className="location-map-helipad"
            title="Petunjuk ke helipad"
            aria-label="Petunjuk ke helipad"
            disabled={dungeon}
            onClick={guideToHelipad}
          >
            <Navigation size={16} />
            <span>Helipad</span>
          </button>
        )}
      </nav>
      {view === "city" ? (
        <CityMap forceCity />
      ) : view === "kampung" ? (
        <div className="kampung-map-detail" data-kampung-map-detail>
          <aside className="kampung-map-info">
            <h3>{kampung ? gangName(kampung) : "Kampung"}</h3>
            <p>Denah rumah warga, warung, jalan utama, gerbang, dan halte Kampung.</p>
            {kampung ? (
              <dl>
                <div>
                  <dt>Rumah</dt>
                  <dd>{kampung.houses.length}</dd>
                </div>
                <div>
                  <dt>Warung buka</dt>
                  <dd>{openWarungs}</dd>
                </div>
              </dl>
            ) : (
              <p className="kampung-map-loading">
                {gangBusy ? "Memuat denah Kampung…" : "Denah Kampung belum tersambung."}
              </p>
            )}
            <ul aria-label="Legenda peta Kampung">
              <li>
                <i data-kind="home" /> Rumah warga
              </li>
              <li>
                <i data-kind="mine" /> Rumahmu
              </li>
              <li>
                <i data-kind="open" /> Warung buka
              </li>
            </ul>
          </aside>
          <div className="kampung-map-stage">
            {kampung ? (
              <GangMap overview />
            ) : (
              <div className="kampung-map-empty" role="status">
                <BusFront aria-hidden size={36} />
                <strong>{gangBusy ? "Denah sedang disiapkan" : "Denah belum tersedia"}</strong>
                <span>Rumah dan jalan akan muncul setelah data Kampung tersambung.</span>
                {!gangBusy && (
                  <button type="button" onClick={retryKampung}>
                    Coba lagi
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <MountainMap current={current} />
      )}
    </section>
  );
}

function MountainMap({ current }: { current: WorldMapRegion }) {
  const checkpoint = useMountain((s) => s.checkpoint);
  const completed = useMountain((s) => s.completed);
  const position = useGame((s) => s.playerPos);
  const point = (p: readonly number[]) => ({
    x: 50 + ((p[0]! - MOUNTAIN_BOUNDS.minX) / (MOUNTAIN_BOUNDS.maxX - MOUNTAIN_BOUNDS.minX)) * 660,
    y: 35 + ((p[2]! - MOUNTAIN_BOUNDS.minZ) / (MOUNTAIN_BOUNDS.maxZ - MOUNTAIN_BOUNDS.minZ)) * 430,
  });
  const base = point(MOUNTAIN_HELIPAD.position),
    summit = point(MOUNTAIN_SUMMIT.position),
    me = point(position);
  return (
    <div className="mountain-map-detail">
      <div className="mountain-map-info">
        <h3>{MOUNTAIN_NAME}</h3>
        <p>Dari basecamp, ikuti jalur hingga puncak. Sentuh setiap CP secara berurutan.</p>
        <ol>
          {MOUNTAIN_CHECKPOINTS.map((cp) => (
            <li key={cp.id} data-complete={checkpoint >= cp.id}>
              <span>{checkpoint >= cp.id ? <Check aria-label="Aktif" size={17} /> : cp.id}</span>
              {cp.name}
            </li>
          ))}
          <li data-complete={completed}>
            <span>
              <Flag aria-hidden size={16} />
            </span>
            Puncak{completed ? " tercapai" : ""}
          </li>
        </ol>
        <p className="mountain-map-return">
          Untuk pulang ke kota, naik helikopter di helipad basecamp.
        </p>
      </div>
      <svg
        viewBox="0 0 760 500"
        className="mountain-map-route"
        role="img"
        aria-label={`Jalur dari helipad basecamp melewati ${MOUNTAIN_CHECKPOINT_COUNT} checkpoint menuju puncak ${MOUNTAIN_NAME}`}
      >
        <path
          d="M70 398Q-5 276 85 155Q170 14 361 22Q606-15 701 179Q789 346 624 454Q306 543 70 398Z"
          fill="#a7bd7f"
        />
        {[0, 1, 2, 3].map((i) => (
          <ellipse
            key={i}
            cx="368"
            cy={210 - i * 19}
            rx={245 - i * 42}
            ry={175 - i * 30}
            fill="none"
            stroke="#78975f"
            strokeWidth="2"
            opacity=".5"
          />
        ))}
        <polyline
          points={MOUNTAIN_TRAIL.map((p) => {
            const v = point(p);
            return `${v.x},${v.y}`;
          }).join(" ")}
          fill="none"
          stroke="#b9965e"
          strokeWidth="15"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <polyline
          points={MOUNTAIN_TRAIL.map((p) => {
            const v = point(p);
            return `${v.x},${v.y}`;
          }).join(" ")}
          fill="none"
          stroke="#fff0ce"
          strokeWidth="9"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <g transform={`translate(${base.x} ${base.y})`}>
          <circle r="18" fill="#fff5da" stroke="#ad8738" strokeWidth="3" />
          <text textAnchor="middle" y="7" fill="#79584d" fontSize="22" fontWeight="800">
            H
          </text>
          <text textAnchor="middle" y="43" fill="#40583a" fontSize="19" fontWeight="800">
            Basecamp
          </text>
        </g>
        {MOUNTAIN_CHECKPOINTS.map((cp) => {
          const p = point(cp.position);
          return (
            <g key={cp.id} transform={`translate(${p.x} ${p.y})`}>
              <circle
                r="17"
                fill={checkpoint >= cp.id ? "#46744c" : "#fff5da"}
                stroke="#fff9e9"
                strokeWidth="4"
              />
              <text
                textAnchor="middle"
                y="7"
                fill={checkpoint >= cp.id ? "white" : "#79584d"}
                fontSize="20"
                fontWeight="800"
              >
                {cp.id}
              </text>
              <text
                x={cp.id % 2 ? -27 : 27}
                y="7"
                textAnchor={cp.id % 2 ? "end" : "start"}
                fill="#344f32"
                fontSize="18"
                fontWeight="800"
              >
                {cp.name}
              </text>
            </g>
          );
        })}
        <g transform={`translate(${summit.x} ${summit.y})`}>
          <path d="M0 6V-25H25V-10H0" stroke="#8b4c39" strokeWidth="3" fill="#d9654c" />
          <text x="37" y="0" fill="#344f32" fontSize="20" fontWeight="800">
            Puncak
          </text>
        </g>
        {current === "mountain" && (
          <g transform={`translate(${me.x} ${me.y})`}>
            <circle r="11" fill="#2485a3" stroke="#fff" strokeWidth="4" />
            <text
              x="17"
              y="-14"
              fontSize="16"
              fontWeight="800"
              fill="#134e63"
              stroke="#fff9e9"
              strokeWidth="4"
              paintOrder="stroke"
            >
              Kamu
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
