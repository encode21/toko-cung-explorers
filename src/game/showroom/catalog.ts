import { ownedVehicles, type GarageVehicle } from "../garasi/collection.ts";
import type { GarasiSnapshot } from "../garasi/store";
import type { OjekSnapshot } from "../ojek/store";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "../vehicles/definitions.ts";
import { vehicleThumbnail } from "../vehicles/thumbnails.ts";
import { SHOWROOM_EXHIBITS } from "./models.ts";
import { isGlbCar } from "../assets/cars/car.ts";

export type PreviewModel = VehicleKind | "bus" | "helicopter";

export type VehicleOffer = {
  id: string;
  kind: "car" | "showroom" | "motor" | "niaga" | "display";
  model: PreviewModel;
  name: string;
  category: string;
  color: string;
  image?: string | undefined;
  item?: { price: number; blurb?: string } | undefined;
  owned: boolean;
  personal?: GarageVehicle;
  blocked?: string | undefined;
  slot?: number | undefined;
  replaces?: string | undefined;
};

function knownModel(model?: string): model is VehicleKind {
  return !!model && Object.hasOwn(VEHICLE_DEFINITIONS, model);
}

export function showroomVehicles(
  quote: GarasiSnapshot | null,
  ojek: OjekSnapshot | null,
): VehicleOffer[] {
  const owns = (kind: "car" | "showroom", id: string) =>
    !!quote?.garasi.owned.some((entry) => entry.kind === kind && entry.itemId === id);
  const current = quote?.garasi.motor;
  const currentTier = ojek?.motors.find((motor) => motor.id === current?.id);
  const vehicles = SHOWROOM_EXHIBITS.map<VehicleOffer>(
    ({ id, kind, model, name, category, color }) => {
      const base = { id, kind, model, name, category, color, image: vehicleThumbnail(model) };
      if (kind === "motor") {
        const motor = quote && ojek?.motors.find((motor) => motor.id === id);
        return {
          ...base,
          name: motor?.name ?? name,
          item: motor
            ? { price: motor.price, blurb: `Ongkos ojek ${motor.fare_percent}%. Tanpa setoran.` }
            : undefined,
          owned: current?.id === id,
          blocked:
            motor && currentTier && motor.price <= currentTier.price
              ? "Tingkat motor ini sudah terlewati."
              : undefined,
          replaces: current?.name,
        };
      }
      return {
        ...base,
        item: quote?.catalog[kind]?.find((item) => item.id === id),
        owned: owns(kind, id),
      };
    },
  );
  for (const car of quote?.catalog.car ?? []) {
    // Cung Motor shows drivable GLB cars only; niaga is sold at Cung Niaga.
    if (vehicles.some((v) => v.id === car.id) || !knownModel(car.model) || !isGlbCar(car.model))
      continue;
    vehicles.push({
      id: car.id,
      kind: "car",
      model: car.model,
      name: car.name,
      color: car.color,
      category: "Mobil",
      image: vehicleThumbnail(car.id) ?? vehicleThumbnail(car.model),
      item: car,
      owned: owns("car", car.id),
    });
  }
  if (quote) {
    const collection = new Map(ownedVehicles(quote).map((vehicle) => [vehicle.id, vehicle]));
    for (const offer of vehicles) {
      if (!offer.owned) continue;
      const personal = collection.get(offer.kind === "motor" ? "motor" : offer.id);
      if (personal?.model === offer.model) offer.personal = personal;
    }
  }
  return vehicles.sort((a, b) => Number(b.owned) - Number(a.owned));
}
