import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useEffect, useState } from "react";
import {
  Anchor,
  Check,
  Fish,
  LockKeyhole,
  MapPin,
  Package,
  RefreshCw,
  Ship,
  Star,
  Users,
} from "lucide-react";
import { useChannels } from "@/net/channel-store";
import { boatClass } from "@/game/fleet/voyage";
import { boatCommand, fleetCommand, useFleet, type FleetUnit } from "@/game/fleet/store";
import { summonVehicle } from "@/game/garasi/store";
import { rupiah } from "@/game/warung/model";
import type { WaypointId } from "@/game/navigation/map-destinations";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameChoice } from "@/ui/game-ui/GamePrimitives";
import "./warung-panel.css";
import "./usaha-panel.css";
import "./juragan-panel.css";
import "./boat-menu.css";

const KIND_ICON = { motor: "🛵", car: "🚗", boat: "🚤" } as const;

function voyageStatus(u: FleetUnit) {
  if (!u.voyage) return "";
  return u.voyage.status === "sailing"
    ? "Sedang melaut"
    : `${u.voyage.members}/${u.capacity} orang · ${u.voyage.room}`;
}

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
  const kas = useFleet((s) => s.fleet?.kas);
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
            dengan rating minimal 4,5. Ajak awak mulai kapal Lv. 2.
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
                {voyageStatus(u) ||
                  (u.busy
                    ? `Dipakai ${u.worker ?? "pekerja"}`
                    : u.hiring
                      ? "Lowongan dibuka"
                      : "Siap dipakai")}
                {!u.voyage && u.capacity ? ` · ${u.capacity} awak` : ""}
              </span>
            </div>
            <button
              type="button"
              className="warung-secondary"
              aria-pressed={u.hiring}
              disabled={busy || (!u.hiring && (u.kind === "boat" ? (u.capacity ?? 1) < 2 : !hire))}
              onClick={() => void fleetCommand("set_hiring", { unitId: u.id, hiring: !u.hiring })}
            >
              {u.hiring
                ? "Tutup lowongan"
                : u.kind !== "boat"
                  ? "Buka lowongan"
                  : (u.capacity ?? 1) > 1
                    ? "Ajak awak"
                    : "Solo"}
            </button>
            {u.kind === "boat" ? (
              <button type="button" className="warung-cta" onClick={() => guide("venue-nelayan")}>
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
              <strong>
                {b.name} · Lv. {boatClass(b.id).level}
              </strong>
              <span>
                {rupiah(b.price)} · {b.capacity} awak
              </span>
            </div>
            <button
              type="button"
              className="warung-cta"
              disabled={busy || money < b.price}
              aria-label={`Beli ${b.name} ${rupiah(b.price)}`}
              onClick={() => void fleetCommand("buy_boat", { model: b.id })}
            >
              <PurchaseAmount amount={b.price} />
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
                {u.voyage ? " · " + voyageStatus(u) : u.taken ? " · sedang dipakai" : ""}
              </span>
            </div>
            {u.kind === "boat" ? (
              <button
                type="button"
                className="warung-secondary"
                disabled={u.taken}
                onClick={() => guide("venue-nelayan")}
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

function BoatCard({
  model,
  units,
  busy,
  quotaUsed,
  share,
  workerShare,
}: {
  model: string;
  units: FleetUnit[];
  busy: boolean;
  quotaUsed: boolean;
  share: number;
  workerShare: number;
}) {
  const [selected, select] = useState(0);
  const { level, name } = boatClass(model);
  const choices = units.filter((unit) => boatClass(unit.model).level === level);
  const channel = useChannels((s) => s.lease?.channel);
  const blocked = (u: FleetUnit) => {
    if (u.voyage?.status === "sailing") return "Di laut";
    if (u.busy || u.taken) return "Penuh";
    return u.voyage && channel && u.voyage.room !== channel ? u.voyage.room : "";
  };
  const unit =
    choices.find((u) => u.id === selected) ??
    (level > 1 ? (choices.find((u) => !blocked(u)) ?? choices[0]) : undefined);
  const reason = unit && blocked(unit);
  const available = level === 1 || !!unit;
  const capacity = unit?.capacity ?? level;
  const options = choices.map((u) => ({
    value: String(u.id),
    label: [u.owner, `#${u.id}`, blocked(u)].filter(Boolean).join(" · "),
  }));
  if (level === 1) options.unshift({ value: "0", label: "Umum" });
  return (
    <article className="boat-card">
      <BoatArt model={model} />
      <strong>{unit?.name ?? name}</strong>
      <span>
        <Users />{" "}
        {capacity === 1
          ? "Solo"
          : (unit?.voyage ? unit.voyage.members + "/" : "") + capacity + " orang"}{" "}
        ·{" "}
        {available
          ? (unit ? (unit.owner ? workerShare : 100) : share) + "% hasil"
          : "Bisa ajak awak"}
      </span>
      <small>{unit ? (unit.owner ?? "Kapalmu") : available ? "Gratis" : "Belum dimiliki"}</small>
      {options.length > 1 && (
        <GameChoice
          className="boat-unit-picker"
          label={`Pilih kapal level ${level}`}
          options={options}
          value={String(unit?.id ?? 0)}
          onChange={(id) => select(Number(id))}
        />
      )}
      {available ? (
        <button
          type="button"
          className="warung-cta"
          disabled={busy || quotaUsed || !!reason}
          onClick={() => void boatCommand("board", unit ? { unitId: unit.id } : {})}
        >
          {reason || (unit?.owner && capacity > 1 ? "Gabung" : "Naik")}
        </button>
      ) : (
        <button
          type="button"
          className="warung-secondary"
          onClick={() => useHud.getState().setSheet("armada")}
        >
          <LockKeyhole /> Lihat Armada
        </button>
      )}
    </article>
  );
}

function BoatArt({ model }: { model: string }) {
  const { level } = boatClass(model);
  return (
    <div className="boat-art">
      <img src={`/models/boats/level-${level}.webp`} alt="" />
      <b>Lv. {level}</b>
    </div>
  );
}

/** The dock handles boarding and settlement. SailingHud owns net controls at sea. */
export function MelautPanel() {
  const boat = useFleet((s) => s.boat);
  const fleet = useFleet((s) => s.fleet);
  const pending = useFleet((s) => s.busy);
  const error = useFleet((s) => s.error);
  const retryAt = useFleet((s) => s.boatRetryAt);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (retryAt <= Date.now()) return;
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= retryAt) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [retryAt]);
  const retry = Math.ceil((retryAt - now) / 1000);
  const busy = pending || retry > 0;
  if (!boat)
    return (
      <div className="warung-panel juragan-panel" data-juragan="melaut">
        <p className="warung-panel-intro" role="status">
          {error || "Memuat dermaga…"}
        </p>
        {error && (
          <button
            type="button"
            className="warung-cta"
            disabled={busy}
            onClick={() => void boatCommand("read")}
          >
            {retry > 0 ? `Coba lagi dalam ${retry} dtk` : "Coba lagi"}
          </button>
        )}
      </div>
    );
  const b = boat.boat;
  const trip = b.trip;
  const quotaUsed = b.tripsToday >= b.tripsPerDay;
  const myBoats = (fleet?.units ?? []).filter((u) => u.kind === "boat");
  const hiredBoats = (fleet?.vacancies ?? []).filter((u) => u.kind === "boat");
  const paid = b.lastPayment;
  const owned = myBoats.find((u) => u.id === trip?.unitId);
  const recruiting = owned && trip && trip.capacity > 1 && trip.crew.length < trip.capacity;
  const [x, z] = [b.dock?.x ?? -559, b.dock?.z ?? -47];
  const pos = useGame.getState().playerPos;
  const atDock = Math.hypot(pos[0] - x, pos[2] - z) <= (b.dock?.radius ?? 28);
  return (
    <div className="warung-panel boat-menu" data-juragan="melaut">
      <div className="boat-stats">
        <span>
          <Star fill="#ffcc52" /> {b.rating.toFixed(1)}
        </span>
        <span>
          <Anchor /> {b.tripsToday}/{b.tripsPerDay} hari ini
        </span>
        <span>
          <Package /> {rupiah(b.cratePrice)}/peti
        </span>
      </div>
      {retry > 0 ? <p role="status">Coba lagi dalam {retry} dtk</p> : <ErrorLine />}
      <div className="warung-panel-body">
        {!trip ? (
          <>
            {paid && (
              <section className="boat-payment" role="status">
                <img src={`/models/boats/level-${boatClass(paid.boat).level}.webp`} alt="" />
                <div>
                  <strong>Hasil terakhir</strong>
                  <span>
                    <Fish /> {paid.crates} peti · {rupiah(paid.value)}
                    {paid.rare > 0 && ` · ${paid.rare} langka`}
                  </span>
                  {paid.contract && (
                    <small>
                      {paid.contract.met ? "Kontrak tercapai" : "Target belum tercapai"}
                    </small>
                  )}
                </div>
                <div>
                  <span>Bagianmu {paid.sharePercent}%</span>
                  <b>+{rupiah(paid.net)}</b>
                  {!!paid.ownerCuts && <small>+{rupiah(paid.ownerCuts)} dari awak</small>}
                </div>
              </section>
            )}
            <h3>{quotaUsed ? "Kuota habis · Kembali besok di game" : "Pilih kapal"}</h3>
            <div className="boat-cards">
              {["umum", "sedang", "besar"].map((model) => (
                <BoatCard
                  key={model}
                  model={model}
                  units={[...myBoats, ...hiredBoats]}
                  busy={busy || !atDock}
                  quotaUsed={quotaUsed}
                  share={b.publicPercent}
                  workerShare={b.workerPercent}
                />
              ))}
            </div>
          </>
        ) : (
          <>
            <section className="boat-crew">
              <BoatArt model={trip.boat} />
              <div>
                <h3>{boatClass(trip.boat).name}</h3>
                <span>
                  <Users /> {trip.crew.length}/{trip.capacity} · {trip.room}
                </span>
                <strong>{trip.crew.map((member) => member.name).join(" · ")}</strong>
              </div>
              {recruiting && (
                <button
                  type="button"
                  className="warung-secondary"
                  disabled={busy}
                  onClick={() =>
                    void fleetCommand("set_hiring", { unitId: owned.id, hiring: !owned.hiring })
                  }
                >
                  {owned.hiring ? "Tutup lowongan" : "Ajak awak"}
                </button>
              )}
            </section>
            {recruiting && owned.hiring && (
              <p role="status">Teman satu channel bisa pilih Gabung di dermaga.</p>
            )}
            {trip.status === "boarding" ? (
              <>
                <h3>
                  Kontrak <small>Opsional</small>
                </h3>
                <div className="boat-cards">
                  {b.contracts.map((c, index) => {
                    const picked = trip.contract === c.id;
                    return (
                      <button
                        type="button"
                        key={c.id}
                        className="boat-deal"
                        aria-pressed={picked}
                        disabled={busy || !c.available || picked}
                        onClick={() => void boatCommand("contract", { contract: c.id })}
                      >
                        <span>
                          {Array.from({ length: Math.min(3, index + 1) }, (_, i) => (
                            <Package key={i} />
                          ))}
                        </span>
                        <strong>{c.target} peti</strong>
                        <span>{rupiah(c.crate_price)}/peti</span>
                        <b>
                          {picked ? (
                            <>
                              <Check /> Dipilih
                            </>
                          ) : c.available ? (
                            "Ambil"
                          ) : (
                            <>
                              <LockKeyhole /> ★ {c.min_rating.toFixed(1)}
                            </>
                          )}
                        </b>
                      </button>
                    );
                  })}
                </div>
                <p>Target meleset? Harga biasa dan rating turun.</p>
              </>
            ) : (
              <p>Buka Nelayan di luar ruangan di kota untuk melanjutkan.</p>
            )}
          </>
        )}
      </div>
      {!trip ? (
        <footer>
          {atDock ? (
            <button
              type="button"
              className="warung-secondary"
              disabled={busy}
              onClick={() => void fleetCommand("read")}
            >
              <RefreshCw /> Cek kapal teman
            </button>
          ) : (
            <button
              type="button"
              className="warung-secondary"
              onClick={() => guide("venue-nelayan")}
            >
              <MapPin /> Ke dermaga
            </button>
          )}
          <button
            type="button"
            className="warung-secondary"
            onClick={() => useHud.getState().setSheet("armada")}
          >
            <Ship /> Armada
          </button>
        </footer>
      ) : (
        trip.status === "boarding" && (
          <footer>
            <button
              type="button"
              className="warung-secondary"
              disabled={busy}
              onClick={() => void boatCommand("leave")}
            >
              Turun
            </button>
            <button
              type="button"
              className="warung-cta"
              disabled={busy}
              onClick={() => void boatCommand("depart")}
            >
              <Anchor /> Berangkat
            </button>
          </footer>
        )
      )}
    </div>
  );
}
