import { inAirport } from "@/game/airport/model";
import { inMandalika } from "@/game/mandalika/model";
import { useEffect, useState } from "react";
import { BusFront, MapPin, Navigation, House, Sprout, Store, Trees } from "lucide-react";
import { guideToShop } from "@/game/kebun/store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useProfile } from "@/identity/profile-store";
import { markMapAnnouncementSeen } from "@/ui/hud/announcements";
import { useDungeon } from "@/game/dungeon/store";
import { AirportMap } from "./AirportMap";
import { MandalikaMap } from "./MandalikaMap";
import { BromoMap } from "./BromoMap";
import { inBromo } from "@/game/bromo/model";
import { MountainMap } from "./MountainMap";
import { useHome } from "@/game/home/store";
import { GangMap } from "@/game/gang/GangMap";
import { gangName } from "@/game/gang/model";
import { gangCommand, useGang } from "@/game/gang/store";
import { isMountainPosition, type WorldLocation } from "@/game/mountain/model";
import { CityMap } from "./CityMap";
import { useMapFocus } from "./map-focus";
import "./location-map.css";

type WorldMapRegion = WorldLocation | "kampung" | "bromo" | "mandalika" | "bandara";

/** Travel regions are separate from city POIs, shops, homes and checkpoints remain local landmarks. */
export function WorldMap() {
  const [chosen, setView] = useState<WorldMapRegion | null>(() =>
    useMapFocus.getState().lots ? "city" : null,
  );
  const [highlight, setHighlight] = useState<number | null>(null);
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
      : inAirport(position[0], position[2])
        ? "bandara"
        : inMandalika(position[0], position[2])
          ? "mandalika"
          : inBromo(position[0], position[2])
            ? "bromo"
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
            ["bromo", "Bromo"],
            ["mandalika", "Mandalika"],
            ["bandara", "Bandara"],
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
        {(current === "city" || current === "kampung") && (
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
      {view === "bandara" ? (
        <AirportMap current={current} />
      ) : view === "mandalika" ? (
        <MandalikaMap current={current} />
      ) : view === "bromo" ? (
        <BromoMap current={current} />
      ) : view === "city" ? (
        <CityMap forceCity />
      ) : view === "kampung" ? (
        <div className="kampung-map-detail" data-kampung-map-detail>
          <aside className="region-info kampung-map-info">
            <div className="region-title">
              <span>
                <Trees size={16} />
                Kampung
              </span>
              <h3>{kampung ? gangName(kampung) : "Rumah warga"}</h3>
              {kampung ? (
                <p>
                  {kampung.houses.length} rumah · {openWarungs} warung buka
                </p>
              ) : (
                <p>{gangBusy ? "Memuat denah…" : "Denah belum tersambung."}</p>
              )}
            </div>
            {kampung && (
              <div className="region-index" aria-label="Daftar rumah">
                {insideGang && (
                  <button
                    type="button"
                    onClick={() => {
                      useHud.getState().setSheet(null);
                      guideToShop();
                    }}
                  >
                    <b>
                      <Sprout size={16} />
                    </b>
                    <span>
                      Toko Benih &amp; Panen<small>Seberang halte</small>
                    </span>
                    <Navigation size={16} aria-label="Tunjukkan arah" />
                  </button>
                )}
                {kampung.houses.map((h) => (
                  <button
                    key={h.number}
                    type="button"
                    data-mine={h.mine}
                    aria-pressed={highlight === h.number}
                    onClick={() => setHighlight(highlight === h.number ? null : h.number)}
                  >
                    <b>{h.number}</b>
                    <span>
                      {h.ownerName ?? kampung.text["empty"]}
                      {h.mine && <small>Rumahmu</small>}
                    </span>
                    {h.warung?.open && <Store size={16} aria-label="Warung buka" />}
                  </button>
                ))}
              </div>
            )}
            <div className="region-foot" aria-label="Legenda peta Kampung">
              <span>
                <House size={15} /> Rumahmu
              </span>
              <span>
                <Store size={15} /> Warung buka
              </span>
              <span>
                <BusFront size={15} /> Halte Kampung
              </span>
            </div>
          </aside>
          <div className="kampung-map-stage">
            {kampung ? (
              <GangMap overview highlight={highlight} onHighlight={setHighlight} />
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
