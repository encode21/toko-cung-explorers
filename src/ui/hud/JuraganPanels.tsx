import { useEffect, useState } from "react";
import { boatCommand, fleetCommand, haulGrade, useFleet, type FleetUnit } from "@/game/fleet/store";
import { summonVehicle } from "@/game/garasi/store";
import { rupiah } from "@/game/warung/model";
import type { WaypointId } from "@/game/navigation/map-destinations";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import "./warung-panel.css";
import "./usaha-panel.css";
import "./juragan-panel.css";

const KIND_ICON = { motor: "🛵", car: "🚗", boat: "🚤" } as const;

function guide(id: WaypointId) {
  useGame.getState().setWaypoint(id);
  useHud.getState().setSheet(null);
}

function ErrorLine() {
  const error = useFleet((s) => s.error);
  return error ? (
    <p className="ojek-app-error" role="alert">
      {error}
    </p>
  ) : null;
}

function Wallet() {
  const kas = useFleet((s) => s.fleet?.kas ?? s.boat?.kas);
  if (!kas) return null;
  return (
    <div className="warung-panel-intro">
      <p>
        {kas.cash !== null
          ? `Kas usaha ${rupiah(kas.cash)}`
          : `Tabungan modal ${rupiah(kas.savings)}`}
        {" — dipakai untuk beli kendaraan dan kapal."}
      </p>
    </div>
  );
}

/** HP → Usaha → Armada: units the player owns, vacancy switch per unit, boat dealer, setoran receipts. */
export function ArmadaPanel() {
  const fleet = useFleet((s) => s.fleet);
  const busy = useFleet((s) => s.busy);
  useEffect(() => void fleetCommand("read"), []);
  if (!fleet) return <p className="warung-panel-intro">Memuat armada…</p>;
  const money = fleet.kas.cash ?? fleet.kas.savings;
  const hire = fleet.career.hireUnlocked;
  const call = (u: FleetUnit) => {
    useHud.getState().setSheet(null);
    void summonVehicle(u.kind === "motor" ? `unit:${u.id}` : u.model, "here");
  };
  return (
    <div className="warung-panel usaha-list juragan-panel" data-juragan="armada">
      <Wallet />
      <ErrorLine />
      <div className="warung-panel-body">
        {!hire && (
          <p className="ojek-setoran">
            Lowongan motor/mobil terbuka setelah {fleet.career.next?.need ?? 20} perjalanan GoCar
            dengan rating minimal 4,5. Kapal boleh dibuka kapan saja.
          </p>
        )}
        <p className="ojek-copy">
          Pekerja menerima {fleet.split.workerPercent}%, kamu {fleet.split.ownerPercent}%. Kerja
          sendiri: 100%.
        </p>
        {fleet.units.length === 0 && (
          <p className="ojek-copy">Belum ada unit. Beli motor di Ojek atau kapal di bawah.</p>
        )}
        {fleet.units.map((u) => (
          <div className="warung-row" key={u.id} data-unit-kind={u.kind}>
            <i className="warung-badge" aria-hidden="true">
              {KIND_ICON[u.kind]}
            </i>
            <div>
              <strong>{u.name}</strong>
              <span>
                {u.busy
                  ? `Dipakai ${u.worker ?? "pekerja"}`
                  : u.hiring
                    ? "Lowongan dibuka"
                    : "Siap dipakai"}
                {u.capacity ? ` · ${u.capacity} awak` : ""}
              </span>
            </div>
            <button
              type="button"
              className="warung-secondary"
              aria-pressed={u.hiring}
              disabled={busy || (!hire && u.kind !== "boat" && !u.hiring)}
              onClick={() => void fleetCommand("set_hiring", { unitId: u.id, hiring: !u.hiring })}
            >
              {u.hiring ? "Tutup lowongan" : "Buka lowongan"}
            </button>
            {u.kind === "boat" ? (
              <button type="button" className="warung-cta" onClick={() => guide("venue-fishing")}>
                Ke dermaga
              </button>
            ) : (
              <button
                type="button"
                className="warung-cta"
                disabled={busy || u.busy}
                onClick={() => call(u)}
              >
                Panggil
              </button>
            )}
          </div>
        ))}
        <h3 className="juragan-heading">Dealer kapal</h3>
        {fleet.catalog.boats.map((b) => (
          <div className="warung-row" key={b.id}>
            <i className="warung-badge" aria-hidden="true">
              🚤
            </i>
            <div>
              <strong>{b.name}</strong>
              <span>
                {rupiah(b.price)} · {b.capacity} awak
              </span>
            </div>
            <button
              type="button"
              className="warung-cta"
              disabled={busy || money < b.price}
              onClick={() => void fleetCommand("buy_boat", { model: b.id })}
            >
              {money < b.price ? "Belum cukup" : "Beli"}
            </button>
          </div>
        ))}
        {fleet.receipts.length > 0 && (
          <>
            <h3 className="juragan-heading">Setoran masuk</h3>
            <ul className="juragan-receipts">
              {fleet.receipts.map((r) => (
                <li key={r.at + r.amount}>
                  +{rupiah(r.amount)} ·{" "}
                  {new Date(r.at).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

/** HP → Usaha → Lowongan: open units from every channel, the split before taking it, and GoCar rentals. */
export function LowonganPanel() {
  const fleet = useFleet((s) => s.fleet);
  const busy = useFleet((s) => s.busy);
  useEffect(() => {
    void fleetCommand("read");
    // Doubles as the reconnect heartbeat while a permit is active.
    const t = setInterval(() => void fleetCommand("read"), 20000);
    return () => clearInterval(t);
  }, []);
  if (!fleet) return <p className="warung-panel-intro">Memuat lowongan…</p>;
  const a = fleet.assignment;
  const take = async (u: FleetUnit) => {
    const s = await fleetCommand("take_job", { unitId: u.id, expectedNetPercent: u.workerPercent });
    if (s?.assignment) {
      useHud.getState().setSheet(null);
      void summonVehicle(`assignment:${s.assignment.id}`, "here");
    }
  };
  const rent = async () => {
    const s = await fleetCommand("rent_car");
    if (s?.assignment) {
      useHud.getState().setSheet(null);
      void summonVehicle(`assignment:${s.assignment.id}`, "here", "city-car");
    }
  };
  return (
    <div className="warung-panel usaha-list juragan-panel" data-juragan="lowongan">
      <ErrorLine />
      <div className="warung-panel-body">
        {a ? (
          <div className="warung-row" data-owned>
            <i className="warung-badge" aria-hidden="true">
              {KIND_ICON[a.vehicleClass]}
            </i>
            <div>
              <strong>{a.unit?.name ?? "Mobil sewa NPC"}</strong>
              <span>
                Milik {a.owner} · kamu {a.driverPercent}% · satu perjalanan. Putus koneksi lebih
                dari {a.graceSeconds} detik melepas unit.
              </span>
            </div>
            <button
              type="button"
              className="warung-cta"
              onClick={() => {
                useHud.getState().setSheet(null);
                void summonVehicle(
                  `assignment:${a.id}`,
                  "here",
                  a.kind === "rental" ? "city-car" : undefined,
                );
              }}
            >
              Panggil
            </button>
            <button
              type="button"
              className="warung-secondary"
              disabled={busy}
              onClick={() => void fleetCommand("release")}
            >
              Kembalikan
            </button>
          </div>
        ) : (
          <div className="warung-row" data-usaha-row="gocar-rental">
            <i className="warung-badge" aria-hidden="true">
              🚕
            </i>
            <div>
              <strong>Mobil sewa NPC (GoCar)</strong>
              <span>
                {fleet.career.gocarUnlocked
                  ? `Tanpa modal, satu order · kamu ${fleet.split.rentalDriverPercent}%, setoran ${100 - fleet.split.rentalDriverPercent}%`
                  : fleet.career.next?.kind === "gocar"
                    ? `Terbuka setelah ${fleet.career.next.need} perjalanan ojek (${fleet.career.next.have}/${fleet.career.next.need})`
                    : "Belum terbuka"}
              </span>
            </div>
            <button
              type="button"
              className="warung-cta"
              disabled={busy || !fleet.career.gocarUnlocked}
              onClick={() => void rent()}
            >
              Sewa
            </button>
          </div>
        )}
        <h3 className="juragan-heading">Lowongan Juragan (semua channel)</h3>
        {fleet.vacancies.length === 0 && (
          <p className="ojek-copy">Belum ada lowongan. Coba lagi nanti.</p>
        )}
        {fleet.vacancies.map((u) => (
          <div className="warung-row" key={u.id} data-locked={u.taken || undefined}>
            <i className="warung-badge" aria-hidden="true">
              {KIND_ICON[u.kind]}
            </i>
            <div>
              <strong>{u.name}</strong>
              <span>
                {u.owner} · kamu {u.workerPercent}%, Juragan {100 - (u.workerPercent ?? 75)}%
                {u.taken ? " · sedang dipakai" : ""}
              </span>
            </div>
            {u.kind === "boat" ? (
              <button
                type="button"
                className="warung-secondary"
                onClick={() => guide("venue-fishing")}
              >
                Ke dermaga
              </button>
            ) : (
              <button
                type="button"
                className="warung-cta"
                disabled={
                  busy || u.taken || !!a || (u.kind === "car" && !fleet.career.gocarUnlocked)
                }
                onClick={() => void take(u)}
              >
                Ambil
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Melaut: board at the dermaga, pick a contract, cast and haul when the fish bite. */
export function MelautPanel() {
  const boat = useFleet((s) => s.boat);
  const fleet = useFleet((s) => s.fleet);
  const busy = useFleet((s) => s.busy);
  const [now, setNow] = useState(Date.now());
  const [grade, setGrade] = useState<string | null>(null);
  useEffect(() => {
    void boatCommand("read");
    void fleetCommand("read");
    const t = setInterval(() => void boatCommand("read"), 10000);
    return () => clearInterval(t);
  }, []);
  const trip = boat?.boat.trip;
  const netOut = !!trip?.netOut;
  useEffect(() => {
    if (!netOut) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [netOut]);
  if (!boat) return <p className="warung-panel-intro">Memuat dermaga…</p>;
  const b = boat.boat;
  const myBoats = (fleet?.units ?? []).filter((u) => u.kind === "boat");
  const hiredBoats = (fleet?.vacancies ?? []).filter((u) => u.kind === "boat");
  const biting = !!trip?.biteAt && now >= trip.biteAt - 300;
  const haul = async () => {
    setGrade(trip?.biteAt ? haulGrade(Date.now() - trip.biteAt) : null);
    await boatCommand("haul");
  };
  return (
    <div className="warung-panel usaha-list juragan-panel" data-juragan="melaut">
      <Wallet />
      <ErrorLine />
      <div className="warung-panel-body">
        <p className="ojek-setoran" role="status">
          Rating nelayan {b.rating.toFixed(1)} · melaut {b.tripsToday}/{b.tripsPerDay} hari ini ·
          peti {rupiah(b.cratePrice)}
        </p>
        {!trip ? (
          <>
            <div className="warung-row">
              <i className="warung-badge" aria-hidden="true">
                ⛵
              </i>
              <div>
                <strong>Perahu umum</strong>
                <span>Tanpa modal · kamu {b.publicPercent}% hasil tangkapan</span>
              </div>
              <button
                type="button"
                className="warung-cta"
                disabled={busy}
                onClick={() => void boatCommand("board")}
              >
                Naik
              </button>
            </div>
            {[...myBoats, ...hiredBoats].map((u) => (
              <div className="warung-row" key={u.id}>
                <i className="warung-badge" aria-hidden="true">
                  🚤
                </i>
                <div>
                  <strong>{u.name}</strong>
                  <span>
                    {u.owner
                      ? `${u.owner} · kamu ${b.workerPercent}%`
                      : "Kapalmu · 100% + 25% tiap awak"}{" "}
                    · {u.capacity} awak
                  </span>
                </div>
                <button
                  type="button"
                  className="warung-cta"
                  disabled={busy}
                  onClick={() => void boatCommand("board", { unitId: u.id })}
                >
                  Naik
                </button>
              </div>
            ))}
            <button
              type="button"
              className="warung-secondary"
              onClick={() => guide("venue-fishing")}
            >
              Tunjukkan jalan ke dermaga
            </button>
          </>
        ) : (
          <>
            <div className="warung-row" data-owned>
              <i className="warung-badge" aria-hidden="true">
                🚤
              </i>
              <div>
                <strong>
                  {trip.status === "boarding" ? "Menunggu berangkat" : "Sedang melaut"}
                </strong>
                <span>
                  {trip.crew.length}/{trip.capacity} awak · {trip.room} · jaring {trip.casts}/
                  {b.haulsPerTrip} · {trip.crates} peti
                  {trip.rare ? ` · ${trip.rare} ikan langka` : ""}
                </span>
              </div>
            </div>
            {trip.status === "boarding" && (
              <>
                <h3 className="juragan-heading">Kontrak pengepul (opsional)</h3>
                {b.contracts.map((c) => (
                  <div
                    className="warung-row"
                    key={c.id}
                    data-owned={trip.contract === c.id || undefined}
                  >
                    <div>
                      <strong>
                        {c.target} peti @ {rupiah(c.crate_price)}
                      </strong>
                      <span>
                        {c.available
                          ? "Gagal: dibayar harga biasa, rating turun"
                          : `Butuh rating ${c.min_rating.toFixed(1)}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="warung-secondary"
                      disabled={busy || !c.available || trip.contract === c.id}
                      onClick={() => void boatCommand("contract", { contract: c.id })}
                    >
                      {trip.contract === c.id ? "Dipilih" : "Ambil"}
                    </button>
                  </div>
                ))}
                <div className="juragan-actions">
                  <button
                    type="button"
                    className="warung-cta"
                    disabled={busy}
                    onClick={() => void boatCommand("depart")}
                  >
                    Berangkat
                  </button>
                  <button
                    type="button"
                    className="warung-secondary"
                    disabled={busy}
                    onClick={() => void boatCommand("leave")}
                  >
                    Turun
                  </button>
                </div>
              </>
            )}
            {trip.status === "sailing" && (
              <div className="juragan-net" data-biting={biting || undefined}>
                <p role="status">
                  {!netOut
                    ? trip.casts >= b.haulsPerTrip
                      ? "Jaring selesai. Kapal kembali ke dermaga otomatis."
                      : "Tebar jaring, lalu tarik tepat saat ikan masuk."
                    : biting
                      ? "Ikan masuk! Tarik sekarang!"
                      : "Tunggu ikan masuk jaring…"}
                  {grade && !netOut ? ` Tarikan terakhir: ${grade}.` : ""}
                </p>
                {netOut ? (
                  <button
                    type="button"
                    className="warung-cta juragan-haul"
                    disabled={busy}
                    onClick={() => void haul()}
                  >
                    Tarik jaring
                  </button>
                ) : (
                  <button
                    type="button"
                    className="warung-cta"
                    disabled={busy || trip.casts >= b.haulsPerTrip}
                    onClick={() => {
                      setGrade(null);
                      void boatCommand("cast");
                    }}
                  >
                    Tebar jaring
                  </button>
                )}
              </div>
            )}
          </>
        )}
        {b.lastPayment && !trip && (
          <p className="ojek-setoran" role="status">
            Bukti bayar terakhir: {b.lastPayment.crates} peti senilai {rupiah(b.lastPayment.value)}{" "}
            · kamu {b.lastPayment.sharePercent}% = {rupiah(b.lastPayment.net)}
            {b.lastPayment.ownerCuts ? ` + setoran awak ${rupiah(b.lastPayment.ownerCuts)}` : ""}
            {b.lastPayment.contract
              ? b.lastPayment.contract.met
                ? " · kontrak tercapai"
                : " · kontrak gagal"
              : ""}
          </p>
        )}
      </div>
    </div>
  );
}
