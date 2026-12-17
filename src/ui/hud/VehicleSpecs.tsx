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
  const spec = road && !isMotorcycle(model) ? vehiclePerformance(model, stockColor ?? color) : null;
  return (
    <>
      <p className="vehicle-specs-kind">
        {spec?.sport ? "Mobil" : category}
        {spec?.electric && " · Listrik"}
        {road && ` · ${VEHICLE_DEFINITIONS[model].seats.length} kursi`}
      </p>
      <h3>{name}</h3>
      {spec && (
        <div className="vehicle-specs">
          <span className={spec.sport ? "vehicle-specs-sport" : undefined}>
            {spec.sport ? "Sport" : "Biasa"}
          </span>
          <span>Maks. {spec.topKmh} km/j</span>
          <span>NOS {spec.nosKmh} km/j</span>
        </div>
      )}
    </>
  );
}
