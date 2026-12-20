import type { VehicleOffer } from "@/game/showroom/catalog";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { isMotorcycle } from "@/game/vehicles/motorcycles";
import { vehiclePerformance } from "@/game/vehicles/performance";
import "./vehicle-specs.css";

export function VehicleSpecs({
  vehicle: { model, name, category, stockColor, color },
}: {
  vehicle: Pick<VehicleOffer, "model" | "name" | "category" | "color"> & { stockColor?: string };
}) {
  const road = model !== "bus" && model !== "helicopter";
  const bike = isMotorcycle(model);
  const performance = vehiclePerformance(model, stockColor ?? color);
  const spec = road && (!bike || performance.sport) ? performance : null;
  return (
    <>
      <p className="vehicle-specs-kind">
        {spec?.sport ? (bike ? "Motor" : "Mobil") : category}
        {spec?.electric && " · Listrik"}
        {road && ` · ${VEHICLE_DEFINITIONS[model].seats.length} kursi`}
      </p>
      <h3>{name}</h3>
      {spec && (
        <div className="vehicle-specs">
          <span className={spec.sport ? "vehicle-specs-sport" : undefined}>
            {spec.sport ? "Sport" : "Biasa"}
          </span>
          <span>Maks. {spec.topKmh.toLocaleString("id-ID")} km/j</span>
          {spec.sport && <span>NOS {spec.nosKmh.toLocaleString("id-ID")} km/j</span>}
        </div>
      )}
    </>
  );
}
