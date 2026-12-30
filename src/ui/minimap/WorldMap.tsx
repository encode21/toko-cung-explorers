import { SeribuMap } from "./SeribuMap";
import { useEffect, useState } from "react";
import { MapPin, Navigation, House, Sprout, Store, Trees } from "lucide-react";
import { guideToShop } from "@/game/kebun/store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useProfile } from "@/identity/profile-store";
import { markMapAnnouncementSeen } from "@/ui/hud/announcements";
import { useDungeon } from "@/game/dungeon/store";
import { AirportMap } from "./AirportMap";
import { TouringMap } from "./TouringMap";
import { MandalikaMap } from "./MandalikaMap";
import { BromoMap } from "./BromoMap";
import { MountainMap } from "./MountainMap";
import { useHome } from "@/game/home/store";
import { GangMap } from "@/game/gang/GangMap";
import { gangName, gangHalte, houseFront, GANG_HALTE_LOCAL, housePose } from "@/game/gang/model";
import { gangCommand, useGang } from "@/game/gang/store";
import { CityMap } from "./CityMap";
import { useMapFocus } from "./map-focus";
import { regionAt, type WorldMapRegion } from "./map-region";
import { shopPosition, STALL } from "@/game/kebun/model";
import { MapPoiIcon } from "./MapPoiIcon";
import { RegionMap } from "./RegionMap";
import { gangPlan } from "./gang-plan";
import "./location-map.css";

/** Travel regions are separate from city POIs, shops, homes and checkpoints remain local landmarks. */
export function WorldMap() {
  const [chosen, setView] = useState<WorldMapRegion | null>(() =>
    useMapFocus.getState().lots ? "city" : null,
  );
  const [highlight, setHighlight] = useState<number | null>(null);

  const uid = useProfile((s) => s.profile?.id);
  useEffect(() => markMapAnnouncementSeen(uid), [uid]);
  const region = useGame((s) => regionAt(s.playerPos[0], s.playerPos[2]));
  const gang = useGang((s) => s.data);
  const gangBusy = useGang((s) => s.busy);
  const gangRetry = useGang((s) => s.retry);
  const gangId = useGang((s) => s.inside);
  const insideGang = gangId !== null;
  const insideHome = useHome((s) => s.inside);
  const guest = useHome((s) => s.guest);
  const current: WorldMapRegion = insideGang || insideHome ? "kampung" : region;
  const view = chosen ?? current;
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const kampung = gang && (insideGang || gang.gang === gang.home.gang) ? gang : null;
  // Indoor coordinates are in a separate scene. Only mark a known address on this street.
  const homeNumber =
    insideHome && !insideGang && kampung
      ? guest
        ? kampung.houses.find((h) => h.ownerId === guest)?.number
        : kampung.home.number
      : undefined;
  const street = kampung && gangPlan(kampung);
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
            ["touring","Touring"],
            ["bromo", "Bromo"],
            ["seribu", "Kep. Seribu"],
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
      {view === "seribu" ? (
        <SeribuMap current={current} />
      ) : view === "bandara" ? (
        <AirportMap current={current} />
      ) : view === "mandalika" ? (
        <MandalikaMap current={current} />
      ) : view === "touring" ? (
        <TouringMap current={current} />
      ) : view === "bromo" ? (
        <BromoMap current={current} />
      ) : view === "city" ? (
        <CityMap forceCity />
      ) : view === "kampung" ? (
        <RegionMap
          className="kampung-map-detail"
          gang={kampung?.gang}
          area={kampung?.gang === gangId ? gangId : null}
          entrance={kampung && homeNumber ? houseFront(homeNumber, kampung.layout) : undefined}
          project={street ? street.project : () => [0, 0]}
          searchLabel="Cari lokasi Kampung"
          places={
            kampung && street
              ? [
                  {
                    name: "Halte Kampung",
                    spawn: gangHalte(kampung.layout),
                    captionSide: "left",
                    x: street.px(GANG_HALTE_LOCAL[0]),
                    y: street.py(GANG_HALTE_LOCAL[2]),
                    icon: <MapPoiIcon kind="bus" />,
                    detail: "Bus ke Jakarta dan gang lain",
                    active: highlight === 0,
                    select: () => setHighlight(0),
                  },
                  {
                    name: "Toko Benih & Panen",
                    spawn: shopPosition(kampung.layout),
                    captionSide: "right",
                    x: street.px(STALL[0]),
                    y: street.py(STALL[2]),
                    icon: <Sprout />,
                    detail: "Beli benih dan jual hasil kebun",
                    keywords: "farm belanja pertanian",
                    active: highlight === -1,
                    select: () => setHighlight(-1),
                  },
                  ...kampung.houses.map((h) => {
                    const p = housePose(h.number, kampung.layout);
                    return {
                      name: `#${h.number} · ${h.ownerName ?? kampung.text["empty"] ?? "Kosong"}`,
                      x: street.px(p.x),
                      y: street.py(p.z),
                      card: true,
                      spawn: houseFront(h.number, kampung.layout),
                      icon: h.warung ? <MapPoiIcon kind="store" /> : <House />,
                      keywords: h.number + " " + (h.warung ? "warung" : "rumah"),
                      detail: [
                        h.mine ? "Rumahmu" : "",
                        h.warung?.name,
                        h.warung?.open ? "Buka" : "",
                      ]
                        .filter(Boolean)
                        .join(" · "),
                      active: highlight === h.number,
                      select: () => setHighlight(highlight === h.number ? null : h.number),
                    };
                  }),
                ]
              : []
          }
          title={
            <>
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
            </>
          }
          info={
            kampung &&
            (highlight === 0 || highlight === -1) && (
              <>
                <p className="world-map-caption">
                  {highlight === 0
                    ? "Halte Kampung berada di dekat gerbang. Naik bus untuk ke Jakarta atau mengunjungi gang lain."
                    : "Toko Benih & Panen ada di seberang halte. Beli benih untuk ditanam atau jual hasil kebunmu di sini."}
                </p>
                {insideGang && (
                  <button
                    type="button"
                    onClick={() => {
                      useHud.getState().setSheet(null);
                      if (highlight === -1) guideToShop();
                      else {
                        useGame.getState().setGuidanceMuted(false);
                        useGame.getState().setWaypoint("gang-gate");
                        useGame.getState().setToast("Ikuti petunjuk ke Halte Kampung.");
                      }
                    }}
                  >
                    <Navigation size={16} />
                    {highlight === 0 ? "Arah ke halte" : "Arah ke toko"}
                  </button>
                )}
              </>
            )
          }
          footer={
            <div className="region-foot" aria-label="Legenda peta Kampung">
              <span>
                <House size={15} /> Rumahmu
              </span>
              <span>
                <Store size={15} /> Warung buka
              </span>
              <span>
                <Sprout size={15} /> Toko Benih &amp; Panen
              </span>
            </div>
          }
        >
          <div className="kampung-map-stage" data-kampung-map-detail>
            {kampung ? (
              <GangMap overview highlight={highlight} onHighlight={setHighlight} />
            ) : (
              <div className="kampung-map-empty" role="status">
                <House aria-hidden size={36} />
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
        </RegionMap>
      ) : (
        <MountainMap current={current} />
      )}
    </section>
  );
}
