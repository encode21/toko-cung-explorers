import { ENGKEL_YELLOW, engkelStock } from "../vehicles/engkel.ts";
import { dealerSlot } from "../delivery/model.ts";
import { ownedVehicles, type GarageVehicle } from "../garasi/collection.ts";
import type { GarasiSnapshot } from "../garasi/store";
import type { OjekSnapshot } from "../ojek/store";
import type { WarungSnapshot } from "../warung/model";
import { CAR_BLUEPRINTS } from "../vehicles/blueprints.ts";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "../vehicles/definitions.ts";
import { vehicleThumbnail } from "../vehicles/thumbnails.ts";
import { SHOWROOM_EXHIBITS } from "./models.ts";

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

// Public fleet models can be previewed even when no server catalog offers them for sale.
const FLEET_PREVIEWS = {
  "family-mpv": [CAR_BLUEPRINTS["family-mpv"].name, CAR_BLUEPRINTS["family-mpv"].color, "sahabat"],
  "luxury-van": ["Toyota Alphard 2025", "#f4f3ee", "ningrat"],
  "baja-ev": [CAR_BLUEPRINTS["baja-ev"].name, CAR_BLUEPRINTS["baja-ev"].color, "baja-ev"],
  car: [CAR_BLUEPRINTS.car.name, "#547faa"],
  mpv: [CAR_BLUEPRINTS.mpv.name, "#eeeae4"],
  convertible: [CAR_BLUEPRINTS.convertible.name, "#d7604b"],
  "double-cabin": [CAR_BLUEPRINTS["double-cabin"].name, "#c1c5c8"],
  angkot: [CAR_BLUEPRINTS.angkot.name, "#ffffff"],
  bajaj: ["Bajaj", "#dc702c"],
  "bromo-jeep": ["Jip Bromo", "#df5526"],
  jeepney: ["Jeepney", "#cd4932"],
  van: ["Van pengantaran", "#b93e45"],
  viar: ["Viar", "#e6a817"],
  pickup: [CAR_BLUEPRINTS.pickup.name, "#f4f1ea"],
  truck: ["Truk Engkel", ENGKEL_YELLOW],
} as const satisfies Partial<Record<VehicleKind, [string, string, string?]>>;

function knownModel(model?: string): model is VehicleKind {
  return !!model && Object.hasOwn(VEHICLE_DEFINITIONS, model);
}

export function showroomVehicles(
  quote: GarasiSnapshot | null,
  ojek: OjekSnapshot | null,
  warung: WarungSnapshot | null,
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
    if (vehicles.some((v) => v.id === car.id) || !knownModel(car.model)) continue;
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
  const delivery = quote ? warung?.delivery : null;
  for (const item of delivery?.dealerCatalog ?? []) {
    const model = item.category === "engkel" ? "truck" : item.category;
    const slot = dealerSlot(item, delivery?.vehicles ?? []);
    const id = `niaga:${item.id}`;
    vehicles.push({
      id,
      kind: "niaga",
      model,
      name: item.name,
      color: model === "truck" ? engkelStock(item.id) : (item.color ?? FLEET_PREVIEWS[model][1]),
      category: `Niaga · ${item.capacity} dus`,
      image: vehicleThumbnail(model, item.id),
      item: { price: item.price, blurb: item.description },
      owned: !!quote?.garasi.niaga?.some((owned) => owned.id === id),
      blocked:
        (warung?.warung?.level ?? 0) < item.minLevel
          ? `Butuh warung level ${item.minLevel}.`
          : !slot
            ? "Belum ada slot armada yang tersedia."
            : undefined,
      slot: slot?.id,
      replaces: slot?.label,
    });
  }
  for (const [model, [name, color, carId]] of Object.entries(FLEET_PREVIEWS)) {
    if (!knownModel(model) || vehicles.some((v) => v.model === model)) continue;
    vehicles.push({
      id: `display:${model}`,
      kind: "display",
      model,
      color,
      name,
      category: carId ? "Mobil" : "Armada kota",
      image: vehicleThumbnail(model),
      owned: false,
    });
  }
  for (const [model, name, color] of [
    ["bus", "Bus TransCung", "#0879dc"],
    ["helicopter", "Helikopter", "#d9473f"],
  ] as const) {
    vehicles.push({
      id: `display:${model}`,
      kind: "display",
      model,
      color,
      name,
      category: "Transportasi umum",
      image: vehicleThumbnail(model),
      owned: false,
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
