import type { GarasiSnapshot } from "./store";
import { bodyPaintColor } from "./paint.ts";
import { regularVehicleImage, SHOWROOM_MODELS, showroomVehicleImage } from "../showroom/models.ts";
import { truckThumbnail } from "../vehicles/engkel.ts";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "../vehicles/definitions.ts";
import { MOTORCYCLES, isMotorcycle, motorThumbnail } from "../vehicles/motorcycles.ts";

export type GarageVehicle = {
  id: string;
  model: VehicleKind;
  name: string;
  category: string;
  color: string;
  stockColor?: string;
  image?: string | undefined;
  description?: string | undefined;
};

const motorcycles = Object.keys(MOTORCYCLES).filter(isMotorcycle);

export function ownedVehicles({ catalog, garasi }: GarasiSnapshot): GarageVehicle[] {
  const owns = (kind: "car" | "showroom", id: string) =>
    garasi.owned.some((entry) => entry.kind === kind && entry.itemId === id);
  const motor = garasi.motor;
  const motorModel =
    motorcycles.find((model) => MOTORCYCLES[model].id === motor?.id) ?? "motorcycle";
  const paint = garasi.owned.find((entry) => entry.kind === "paint" && entry.equipped);
  const paintColor = catalog.paint.find((item) => item.id === paint?.itemId)?.color;
  const bodyColor = (id: string, stock: string) =>
    bodyPaintColor(catalog.paint, garasi.paintByVehicle?.[id]) ?? stock;

  return [
    ...(motor
      ? [
          {
            id: "motor",
            model: motorModel,
            color: paintColor ?? MOTORCYCLES[motorModel].color,
            stockColor: MOTORCYCLES[motorModel].color,
            category: "Motor",
            image: motorThumbnail(motor.id),
            name: motor.name,
          },
        ]
      : []),
    ...catalog.car
      .filter(({ id }) => owns("car", id))
      .map(({ id, name, model, color, blurb }): GarageVehicle => ({
        id,
        name,
        model: model && Object.hasOwn(VEHICLE_DEFINITIONS, model) ? (model as VehicleKind) : "car",
        color: bodyColor(id, color),
        stockColor: color,
        category: "Mobil",
        image: regularVehicleImage(id),
        description: blurb,
      })),
    ...(garasi.niaga ?? []).map(({ id, name, model, color, capacity, blurb }): GarageVehicle => ({
      id,
      name,
      model: Object.hasOwn(VEHICLE_DEFINITIONS, model) ? (model as VehicleKind) : "pickup",
      color: bodyColor(id, color),
      stockColor: color,
      image: model === "truck" ? truckThumbnail(id) : undefined,
      category: `Niaga · ${capacity} dus`,
      description: blurb,
    })),
    ...(catalog.showroom ?? [])
      .filter(({ id }) => owns("showroom", id))
      .map(({ id, blurb }) => ({
        id,
        model: id,
        name: SHOWROOM_MODELS[id].name,
        color: bodyColor(id, SHOWROOM_MODELS[id].color),
        stockColor: SHOWROOM_MODELS[id].color,
        category: SHOWROOM_MODELS[id].category,
        image: showroomVehicleImage(id),
        description: blurb,
      })),
  ];
}

/** Lead with a car when no vehicle has been selected in the collection yet. */
export function exhibition(data: GarasiSnapshot, featured: string | null, slots: number) {
  const collection = ownedVehicles(data);
  const start = collection.findIndex((v) => v.id === featured);
  const first =
    start >= 0
      ? start
      : Math.max(
          0,
          collection.findIndex((v) => !isMotorcycle(v.model)),
        );
  return [...collection.slice(first), ...collection.slice(0, first)].slice(0, slots);
}
