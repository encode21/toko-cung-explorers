import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CarFront, ChevronDown, Plus, Search, X } from "lucide-react";
import { useGarageWarmup } from "@/game/assets/cars/vehicle-warmup";
import { garasiCommand, summonVehicle, useGarasi } from "@/game/garasi/store";
import { garageTier, ownedVehicles, type GarageVehicle } from "@/game/garasi/collection";
import { isShowroomRoom } from "@/game/showroom/layout";
import { openShowroomDirections } from "@/game/showroom/navigation";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameButton, GameIconButton } from "@/ui/game-ui/GamePanel";
import { ShowroomVehiclePreview } from "./ShowroomVehiclePreview";
import { VehicleThumbnail } from "./VehicleThumbnail";
import { VehicleSpecs } from "./VehicleSpecs";
import "./garasi-panel.css";

function GarageDetailSkeleton() {
  return (
    <div className="garasi-skeleton" aria-hidden>
      <span className="garasi-skeleton-kind" />
      <span className="garasi-skeleton-title" />
      <div className="garasi-skeleton-specs">
        <span />
        <span />
        <span />
      </div>
      <span className="garasi-skeleton-description" />
      <span className="garasi-skeleton-action" />
    </div>
  );
}

export function GarasiPanel() {
  const data = useGarasi((s) => s.data);
  const busy = useGarasi((s) => s.busy);
  const error = useGarasi((s) => s.error);
  const inShowroom = useGame((s) => isShowroomRoom(s.playerPos[0], s.playerPos[2]));
  const selectedId = useGarasi((s) => s.featured);
  const [previewLoading, setPreviewLoading] = useState(true);
  useEffect(() => void garasiCommand("read"), []);

  const list = useRef<HTMLElement>(null);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState<string | null>(null);
  const vehicles = (data ? ownedVehicles(data) : []).map((entry) => ({
    ...entry,
    tier: garageTier(entry),
  }));
  const tiers = [...new Set(vehicles.map(({ tier }) => tier))];
  const tier = tiers.find((name) => name === filter);
  const collection = tier ? vehicles.filter((entry) => entry.tier === tier) : vehicles;
  const vehicle = collection.find(({ id }) => id === selectedId) ?? collection[0];
  const query = search?.trim().toLowerCase() ?? "";
  const matches = collection
    .filter((entry) => entry.name.toLowerCase().includes(query))
    .sort((a, b) => tiers.indexOf(a.tier) - tiers.indexOf(b.tier));

  useLayoutEffect(() => {
    const grid = list.current;
    if (!grid || query) return;
    const observer = new ResizeObserver(() => {
      grid.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
    });
    observer.observe(grid);
    return () => observer.disconnect();
  }, [query, tier, vehicle?.id]);

  const loading = data ? !!vehicle && previewLoading : !error;
  const prepare = useGarageWarmup(
    inShowroom || vehicle?.unavailable ? undefined : vehicle,
    !loading,
  );
  const fee =
    vehicle &&
    data?.garasi.repairs?.[vehicle.id === "motor" ? "motor:" + data.garasi.motor?.id : vehicle.id];
  function summon({ id, model }: GarageVehicle) {
    prepare();
    useHud.getState().setSheet(null);
    void summonVehicle(id, "here", model);
  }

  return (
    <div className="garasi-panel">
      <div className="garasi-preview" aria-label="Tampilan garasi">
        {data && (
          <ShowroomVehiclePreview
            variant="garage"
            onLoadingChange={setPreviewLoading}
            model={vehicle?.model ?? null}
            name={vehicle?.name ?? "Garasi kosong"}
            color={vehicle?.color ?? "#59616a"}
            stockColor={vehicle?.stockColor}
            tuning={vehicle?.tuning}
            appearance={vehicle}
            image={vehicle?.image}
          />
        )}
        {loading && (
          <div className="garasi-loader" role="status">
            <span className="sr-only">
              {vehicle ? `Memuat ${vehicle.name}…` : "Memuat garasi…"}
            </span>
          </div>
        )}
      </div>
      <div className="garasi-side">
        <section className="garasi-detail" aria-label="Detail kendaraan" aria-busy={loading}>
          {error && (
            <div className="garasi-load-error">
              <p role="alert">{error}</p>
              <GameButton disabled={busy} onClick={() => void garasiCommand("read")}>
                Muat ulang
              </GameButton>
            </div>
          )}
          {!data && !error ? (
            <GarageDetailSkeleton />
          ) : vehicle ? (
            <>
              <div className="garasi-detail-copy">
                {vehicle.unavailable ? <h3>{vehicle.name}</h3> : <VehicleSpecs vehicle={vehicle} />}
              </div>
              <div className="garasi-manage">
                <div className="garasi-vehicle-actions">
                  <GameButton
                    disabled={busy || inShowroom || !!vehicle.unavailable}
                    onClick={() => summon(vehicle)}
                  >
                    Panggil
                  </GameButton>
                </div>
                <div className="garasi-vehicle-notes">
                  {!!fee && (
                    <p className="garasi-damage">
                      Rusak · Servis di Bengkel Jaya Rp{fee.toLocaleString("id-ID")}
                    </p>
                  )}
                  {vehicle.unavailable ? (
                    <p className="garasi-indoor-hint">{vehicle.unavailable}</p>
                  ) : (
                    inShowroom && (
                      <p className="garasi-indoor-hint">
                        Keluar dari showroom untuk memanggil kendaraan.
                      </p>
                    )
                  )}
                  {vehicle.description && (
                    <p className="garasi-description">{vehicle.description}</p>
                  )}
                </div>
              </div>
            </>
          ) : data ? (
            <div className="garasi-detail-empty">
              <h3>Garasi masih kosong</h3>
              <p>Ketuk + untuk melihat kendaraan di Cung Motor.</p>
            </div>
          ) : null}
        </section>
        <section className="garasi-collection" aria-label="Kendaraanku">
          <div className="garasi-collection-header">
            {search === null ? (
              <h4>Kendaraanku{data && <span>{collection.length}</span>}</h4>
            ) : (
              <div className="garasi-search">
                <input
                  autoFocus
                  type="search"
                  aria-label="Cari kendaraan"
                  placeholder="Cari"
                  value={search}
                  onChange={(event) => {
                    if (list.current) list.current.scrollTop = 0;
                    setSearch(event.target.value);
                  }}
                />
                <GameIconButton label="Hapus pencarian" onClick={() => setSearch(null)}>
                  <X size={16} aria-hidden />
                </GameIconButton>
              </div>
            )}
            {tiers.length > 0 && (
              <label className="garasi-tier-filter" data-active={!!tier}>
                {tier ?? "Semua tier"}
                <ChevronDown size={14} aria-hidden />
                <select
                  aria-label="Filter tier"
                  value={tier ?? ""}
                  onChange={(event) => {
                    setFilter(event.target.value);
                    setSearch(null);
                  }}
                >
                  <option value="">Semua tier ({vehicles.length})</option>
                  {tiers.map((name) => (
                    <option key={name} value={name}>
                      {name} ({vehicles.filter((entry) => entry.tier === name).length})
                    </option>
                  ))}
                </select>
              </label>
            )}
            {vehicles.length > 6 && search === null && (
              <GameIconButton
                className="garasi-open-search"
                label="Cari kendaraan"
                onClick={() => setSearch("")}
              >
                <Search size={18} aria-hidden />
              </GameIconButton>
            )}
            <GameIconButton
              label="Ke Showroom"
              className="garasi-showroom-add"
              onClick={openShowroomDirections}
            >
              <Plus size={23} aria-hidden />
            </GameIconButton>
          </div>
          <nav ref={list} className="garasi-vehicles" aria-label="Kendaraanku">
            {!data && !error && (
              <div className="garasi-skeleton-rail" aria-hidden>
                <span />
                <span />
                <span />
              </div>
            )}
            {query && !matches.length && <p role="status">Kendaraan tidak ditemukan.</p>}
            {matches.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className="garasi-vehicle-choice"
                aria-label={entry.name}
                aria-description={entry.tier}
                aria-pressed={vehicle?.id === entry.id}
                onClick={() => useGarasi.setState({ featured: entry.id })}
              >
                <span className="garasi-vehicle-art" aria-hidden>
                  {entry.image ? (
                    <VehicleThumbnail
                      vehicle={entry}
                      src={entry.image}
                      alt=""
                      width={96}
                      height={50}
                      decoding="async"
                      draggable={false}
                    />
                  ) : (
                    <CarFront size={25} strokeWidth={1.6} />
                  )}
                </span>
                <span className="garasi-vehicle-name">{entry.name}</span>
                <span className="garasi-vehicle-tier">{entry.tier}</span>
              </button>
            ))}
          </nav>
        </section>
      </div>
    </div>
  );
}
