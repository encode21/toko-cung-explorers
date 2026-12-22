import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useEffect, useState } from "react";
import { Bike, MapPin, Wrench } from "lucide-react";
import { ojekCommand, orderRide, summonMotor, useOjek } from "@/game/ojek/store";
import { ownedMotor } from "@/game/garasi/collection";
import { garasiCommand, useGarasi } from "@/game/garasi/store";
import { vehicleThumbnail } from "@/game/vehicles/thumbnails";
import { VehicleThumbnail } from "./VehicleThumbnail";
import { useHud } from "@/state/hud-store";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { OjekDriverView } from "./OjekDriverView";
import { OjekRouteMap } from "./OjekRouteMap";
import { OjekDestinationPicker } from "./OjekDestinationPicker";
import type { FleetCareer } from "@/game/fleet/store";
import "./ojek-panel.css";

const rp = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
type OjekTab = "drive" | "ride" | "motor";

function RouteStop({ label, name }: { label: string; name: string }) {
  return (
    <div className="ojek-route-stop">
      <MapPin aria-hidden="true" />
      <span>
        <small>{label}</small>
        <strong>{name}</strong>
      </span>
    </div>
  );
}

/** Karier: ojek → GoCar → Juragan (server counts delivered trips per class). */
function OjekCareer({ career }: { career: FleetCareer }) {
  const next = career.next;
  return (
    <p className="ojek-setoran ojek-career" role="status">
      Ojek {career.motorTrips} · GoCar {career.carTrips} · Rating {career.rating.toFixed(1)}
      {" — "}
      {!next
        ? "Juragan: boleh buka lowongan di Usaha → Armada."
        : next.kind === "gocar"
          ? `GoCar terbuka setelah ${next.need} perjalanan ojek (${next.have}/${next.need}).`
          : `Buka lowongan setelah ${next.need} perjalanan GoCar (${next.have}/${next.need}) dan rating ${next.rating.toFixed(1)}.`}
    </p>
  );
}

/** Phone app: driving, requesting a ride and choosing a motor. Money is Kas usaha or savings. */
export function OjekPanel() {
  const garage = useGarasi((s) => s.data);
  const data = useOjek((s) => s.data);
  const busy = useOjek((s) => s.busy);
  const error = useOjek((s) => s.error);
  const [dropoff, setDropoff] = useState("");
  const [tab, setTab] = useState<OjekTab>("drive");
  const canDrive = !!data && !data.ojek.job;
  const offerId = data?.ojek.offer?.id;

  const tripId = data?.ojek.job?.id ?? data?.ojek.order?.id;
  useEffect(() => {
    if (offerId || tripId) setTab("drive");
  }, [offerId, tripId]);

  useEffect(() => void ojekCommand("read"), []);
  const motorId = data?.ojek.motor?.id;
  useEffect(() => {
    if (tab === "motor" && motorId) void garasiCommand("read");
  }, [tab, motorId]);
  // Drivers see fresh player orders while the app is open.
  useEffect(() => {
    if (!canDrive) return;
    void ojekCommand("rides");
    const t = setInterval(() => void ojekCommand("rides"), 5000);
    return () => clearInterval(t);
  }, [canDrive]);

  if (!data)
    return (
      <div className="ojek-panel ojek-app ojek-app-loading" role={error ? "alert" : "status"}>
        <p>{error ?? "Memuat ojek…"}</p>
        {error && (
          <button type="button" className="ojek-action" onClick={() => void ojekCommand("read")}>
            Coba lagi
          </button>
        )}
      </div>
    );
  const { ojek, motors, spots } = data;
  const { ride } = ojek;
  const current = ojek.motor;
  const motor =
    tab === "motor" && garage && current && garage.garasi.motor?.id === current.id
      ? ownedMotor(garage)
      : undefined;
  const destination = spots.find((spot) => spot.id === dropoff);
  const activeTab = tab === "ride" && !ojek.hasWarung ? "drive" : tab;
  const callMotor = () => {
    useHud.getState().setSheet(null);
    void summonMotor();
  };

  return (
    <div className="ojek-panel ojek-app">
      {activeTab === "motor" && (
        <div className="ojek-wallet">
          <span>{ojek.hasWarung ? "Kas usaha" : "Tabungan modal"}</span>
          <strong>
            <KasMoneyIcon />
            {rp(ojek.hasWarung ? (ojek.cash ?? 0) : ojek.savings)}
          </strong>
        </div>
      )}

      {ojek.career && activeTab !== "ride" && <OjekCareer career={ojek.career} />}
      {error && (
        <p className="ojek-app-error" role="alert">
          {error}
        </p>
      )}
      {activeTab === "drive" ? (
        <OjekDriverView data={data} onOpenMotor={() => setTab("motor")} />
      ) : (
        <div className="ojek-app-scroll" key={activeTab}>
          {ojek.offer && (
            <button type="button" className="ojek-incoming-link" onClick={() => setTab("drive")}>
              Order masuk · Lihat tawaran
            </button>
          )}
          {activeTab === "ride" && (
            <section className="ojek-app-section" aria-label="Pesan Ojek">
              {ride ? (
                <>
                  <OjekRouteMap dropoff={ride.dropoff} stage="preview" />
                  <div className="ojek-section-heading">
                    <h3>Perjalananmu</h3>
                    <strong>{rp(ride.fare)}</strong>
                  </div>
                  <p className="ojek-ride-status" role="status">
                    {ride.status === "open"
                      ? "Mencari driver…"
                      : `${ride.driver ?? "Driver"} menuju lokasimu`}
                  </p>
                  <RouteStop label="Tujuan" name={ride.dropoff.name} />
                </>
              ) : (
                <>
                  <OjekDestinationPicker
                    spots={spots}
                    value={dropoff}
                    onChange={setDropoff}
                    disabled={busy}
                  />
                  {destination && <OjekRouteMap dropoff={destination} stage="preview" />}
                </>
              )}
              <p className="ojek-copy">
                Ongkos ditahan dari Kas usaha dan kembali kalau batal atau tidak ada driver.
              </p>
            </section>
          )}
          {activeTab === "motor" && (
            <>
              {current ? (
                <div className="ojek-current-motor">
                  <VehicleThumbnail
                    vehicle={motor}
                    className="ojek-motor-thumb"
                    src={vehicleThumbnail(current.id)}
                    alt=""
                  />
                  <span>
                    <small>Motorku</small>
                    <strong>{current.name}</strong>
                  </span>
                  <button type="button" className="ojek-action" disabled={busy} onClick={callMotor}>
                    Panggil
                  </button>
                </div>
              ) : (
                <p className="ojek-copy">
                  Motor umum di parkiran gratis dipakai untuk mulai narik.
                </p>
              )}
              <section className="ojek-app-section" aria-label="Dealer Motor">
                <h3>Dealer Motor</h3>
                {!ojek.hasWarung && (
                  <p className="ojek-copy">Belum punya warung? Motor dibeli dari tabungan modal.</p>
                )}
                {(ojek.motorUnits ?? 0) > 1 && (
                  <p className="ojek-copy">
                    Armada motormu: {ojek.motorUnits} unit · atur di Usaha → Armada.
                  </p>
                )}
                <ul className="ojek-app-list ojek-motor-list">
                  {motors.map((m) => {
                    // Every purchase adds a unit (same model too); it never replaces the motor you have.
                    const owned = ojek.motorModels?.includes(m.id) ?? current?.id === m.id;
                    const affordable =
                      (ojek.hasWarung ? (ojek.cash ?? 0) : ojek.savings) >= m.price;
                    return (
                      <li key={m.id}>
                        <VehicleThumbnail
                          vehicle={owned ? motor : undefined}
                          className="ojek-motor-thumb"
                          src={vehicleThumbnail(m.id)}
                          alt={`Model ${m.name} di game`}
                          loading="lazy"
                        />
                        <div className="ojek-list-info">
                          <strong>{m.name}</strong>
                          <b>{rp(m.price)}</b>
                          <small>
                            Ongkos {m.fare_percent}%
                            {!affordable
                              ? ojek.hasWarung
                                ? " · Kas belum cukup"
                                : " · Tabungan belum cukup"
                              : ""}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="ojek-action"
                          disabled={busy || !affordable}
                          aria-label={`${owned ? "Tambah unit" : "Beli"} ${m.name} ${rp(m.price)}`}
                          onClick={() => void ojekCommand("buy_motor", { model: m.id })}
                        >
                          <PurchaseAmount amount={m.price} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
              <details className="ojek-app-help">
                <summary>Motor & setoran</summary>
                <p>
                  Motor juragan di parkiran: ongkos naik sesuai tipe, setorannya juga makin besar (
                  {motors
                    .map((m) => `${m.name} ${m.setoran_percent ?? ojek.setoranPercent}%`)
                    .join(", ")}
                  ). Motor sendiri tanpa setoran, ongkos naik sesuai tipe, dan bisa dipanggil di
                  mana saja.
                </p>
              </details>
            </>
          )}
        </div>
      )}
      {activeTab === "ride" && (
        <div className="ojek-app-checkout">
          {ride ? (
            <button
              type="button"
              className="ojek-action ojek-action-secondary ojek-action-wide"
              disabled={busy}
              onClick={() => void ojekCommand("cancel_ride", { rideId: ride.id })}
            >
              Batalkan pesanan
            </button>
          ) : (
            <button
              type="button"
              className="ojek-action ojek-action-order ojek-action-wide"
              disabled={busy || !destination}
              onClick={() => destination && void orderRide(destination.id)}
            >
              {destination ? `Pesan ke ${destination.name}` : "Pilih tujuan dulu"}
            </button>
          )}
        </div>
      )}
      <nav className="ojek-app-tabs" aria-label="Menu Ojek">
        <button type="button" aria-pressed={activeTab === "drive"} onClick={() => setTab("drive")}>
          <Bike aria-hidden="true" />
          Narik
        </button>
        {ojek.hasWarung && (
          <button type="button" aria-pressed={activeTab === "ride"} onClick={() => setTab("ride")}>
            <MapPin aria-hidden="true" />
            Pesan{ride && <span className="ojek-tab-dot" aria-label="Perjalanan aktif" />}
          </button>
        )}
        <button type="button" aria-pressed={activeTab === "motor"} onClick={() => setTab("motor")}>
          <Wrench aria-hidden="true" />
          Motor
        </button>
      </nav>
    </div>
  );
}
