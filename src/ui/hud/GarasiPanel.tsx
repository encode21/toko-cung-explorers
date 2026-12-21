import { useEffect, useState } from "react";
import { CarFront, Plus } from "lucide-react";
import { garasiCommand, summonVehicle, useGarasi } from "@/game/garasi/store";
import { ownedVehicles, type GarageVehicle } from "@/game/garasi/collection";
import { isShowroomRoom } from "@/game/showroom/layout";
import { openShowroomDirections } from "@/game/showroom/navigation";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameButton, GameIconButton } from "@/ui/game-ui/GamePanel";
import { ShowroomVehiclePreview } from "./ShowroomVehiclePreview";
import { VehicleThumbnail } from "./VehicleThumbnail";
import { VehicleSpecs } from "./VehicleSpecs";
import { useHorizontalRail } from "./use-horizontal-rail";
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

  const vehicles = data ? ownedVehicles(data) : [];
  const vehicle = vehicles.find(({ id }) => id === selectedId) ?? vehicles[0];

  const rail = useHorizontalRail<HTMLElement>(vehicle?.id);

  const loading = data ? !!vehicle && previewLoading : !error;
  const fee =
    vehicle &&
    data?.garasi.repairs?.[vehicle.id === "motor" ? "motor:" + data.garasi.motor?.id : vehicle.id];
  function summon({ id, model }: GarageVehicle) {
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
          {loading ? (
            <GarageDetailSkeleton />
          ) : vehicle ? (
            <>
              <div className="garasi-detail-copy">
                {vehicle.unavailable ? <h3>{vehicle.name}</h3> : <VehicleSpecs vehicle={vehicle} />}
                {!!fee && (
                  <p className="garasi-damage">
                    Rusak · Servis di Bengkel Jaya Rp{fee.toLocaleString("id-ID")}
                  </p>
                )}
                {vehicle.description && <p className="garasi-description">{vehicle.description}</p>}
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
                {vehicle.unavailable ? (
                  <p className="garasi-indoor-hint">{vehicle.unavailable}</p>
                ) : (
                  inShowroom && (
                    <p className="garasi-indoor-hint">
                      Keluar dari showroom untuk memanggil kendaraan.
                    </p>
                  )
                )}
              </div>
            </>
          ) : data ? (
            <div className="garasi-detail-empty">
              <h3>Garasi masih kosong</h3>
              <p>Ketuk + untuk melihat kendaraan di Cung Motor.</p>
            </div>
          ) : null}
        </section>
        <section className="garasi-collection" aria-labelledby="garasi-mine-title">
          <h4 id="garasi-mine-title">Kendaraanku</h4>
          <div className="garasi-rail">
            <nav className="garasi-vehicles" aria-label="Kendaraanku" {...rail}>
              {!data && !error && (
                <div className="garasi-skeleton-rail" aria-hidden>
                  <span />
                  <span />
                  <span />
                </div>
              )}
              {vehicles.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="garasi-vehicle-choice"
                  aria-label={entry.name}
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
                </button>
              ))}
            </nav>
            <GameIconButton
              label="Ke Showroom"
              className="garasi-showroom-add"
              onClick={openShowroomDirections}
            >
              <Plus size={23} aria-hidden />
            </GameIconButton>
          </div>
        </section>
      </div>
    </div>
  );
}
