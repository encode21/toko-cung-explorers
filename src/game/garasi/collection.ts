import type { GarasiSnapshot } from "./store";
import { bodyPaintColor } from "./paint.ts";
import { motorZone } from "../showroom/gallery.ts";
import { isShowroomModel, SHOWROOM_EXHIBITS, SHOWROOM_MODELS } from "../showroom/models.ts";
import type { VehicleTuning } from "../vehicles/tuning";
import { vehicleThumbnail } from "../vehicles/thumbnails.ts";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "../vehicles/definitions.ts";
import { MOTORCYCLES, isMotorcycle } from "../vehicles/motorcycles.ts";

export type GarageVehicle = {
  id: string;
  model: VehicleKind;
  name: string;
  category: string;
  color: string;
  stockColor?: string;
  tuning?: VehicleTuning | undefined;
  image?: string | undefined;
  description?: string | undefined;
  unavailable?: string;
};

const motorcycles = Object.keys(MOTORCYCLES).filter(isMotorcycle);

/** Follow the podium in Cung Motor, independently of tuning or race class. */
export function garageTier({ id, model, unavailable }: GarageVehicle) {
  if (id.startsWith("niaga:")) return "Niaga";
  if (isMotorcycle(model)) return "Motor";
  if (unavailable) return "Lainnya";
  const exhibit = SHOWROOM_EXHIBITS.find((item) => item.id === id || item.model === model);
  return (exhibit && motorZone(exhibit.floor, exhibit.stand)) ?? "Mobil biasa";
}

export function ownedMotor({ catalog, garasi }: GarasiSnapshot): GarageVehicle | undefined {
  const motor = garasi.motor;
  if (!motor) return;
  const model = motorcycles.find((m) => MOTORCYCLES[m].id === motor.id) ?? "motorcycle";
  const paint = garasi.owned.find((entry) => entry.kind === "paint" && entry.equipped);
  const stockColor = MOTORCYCLES[model].color;
  return {
    id: "motor",
    model,
    stockColor,
    color: bodyPaintColor(catalog.paint ?? [], paint?.itemId) ?? stockColor,
    tuning: garasi.tuningByVehicle?.["motor"],
    category: "Motor",
    image: vehicleThumbnail(motor.id),
    name: motor.name,
  };
}

export function ownedVehicles(snapshot: GarasiSnapshot): GarageVehicle[] {
  const { catalog, garasi } = snapshot;
  const owns = (kind: "car" | "showroom", id: string) =>
    garasi.owned.some((entry) => entry.kind === kind && entry.itemId === id);
  const motor = ownedMotor(snapshot);
  const finish = (id: string, stockColor: string) => ({
    color: bodyPaintColor(catalog.paint ?? [], garasi.paintByVehicle?.[id]) ?? stockColor,
    stockColor,
    tuning: garasi.tuningByVehicle?.[id],
  });

  return [
    ...(motor ? [motor] : []),
    ...(catalog.car ?? [])
      .filter(({ id }) => owns("car", id))
      .map(({ id, name, model, color, blurb }): GarageVehicle => ({
        id,
        name,
        model: model && Object.hasOwn(VEHICLE_DEFINITIONS, model) ? (model as VehicleKind) : "car",
        ...finish(id, color),
        category: "Mobil",
        image: vehicleThumbnail(id) ?? (model ? vehicleThumbnail(model) : undefined),
        description: blurb,
      })),
    ...(garasi.niaga ?? []).map(({ id, name, model, color, capacity, blurb }): GarageVehicle => ({
      id,
      name,
      model: Object.hasOwn(VEHICLE_DEFINITIONS, model) ? (model as VehicleKind) : "pickup",
      ...finish(id, color),
      image: vehicleThumbnail(model, id),
      category: `Niaga · ${capacity} dus`,
      description: blurb,
    })),
    ...(catalog.showroom ?? [])
      .filter(({ id }) => owns("showroom", id))
      .map(({ id, name, color, blurb }): GarageVehicle => {
        // A newer catalog can reach a still-open session. Keep the real ID in
        // layout saves, but never send a placeholder to the driving simulation.
        if (!isShowroomModel(id)) {
          return {
            id,
            model: "car",
            name: name || "Kendaraan baru",
            category: "Showroom",
            ...finish(id, color || "#777777"),
            unavailable: "Muat ulang game untuk memakai kendaraan ini.",
          };
        }
        const spec = SHOWROOM_MODELS[id];
        return {
          id,
          model: id,
          name: spec.name,
          ...finish(id, spec.color),
          category: spec.category,
          image: vehicleThumbnail(id),
          description: blurb,
        };
      }),
  ];
}

/** Lead with a car when no vehicle has been selected in the collection yet. */
export function exhibition(data: GarasiSnapshot, featured: string | null, slots = Infinity) {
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

export type GarageSlot = GarageVehicle | null;
export const bayNumber = (index: number) => String(index + 1).padStart(2, "0");

// Saved IDs are preferences only. Rebuild the cars, paint and eligibility from the live catalog.
// Empty bays stay where the owner put them. Newly acquired cars fill the first free positions.
export function garageOrder(
  vehicles: GarageVehicle[],
  capacity: number,
  ids: unknown,
): GarageSlot[] {
  const available = new Map(vehicles.map((car) => [car.id, car]));
  const slots = Array<GarageSlot>(Math.max(available.size, capacity)).fill(null);
  if (Array.isArray(ids)) {
    slots.forEach((_, i) => {
      const id = ids[i];
      const car = available.get(id);
      if (!car) return;
      slots[i] = car;
      available.delete(id);
    });
  }
  const rest = available.values();
  return slots.map((car) => car ?? rest.next().value ?? null);
}

/** A tap exchanges exactly two positions. Dragging inserts a row and shifts those in between. */
export function arrangeVehicles(
  slots: GarageSlot[],
  from: number,
  to: number,
  action: "move" | "swap",
) {
  const car = slots[from];
  if (!car || from === to || slots[to] === undefined) return slots;
  const next = slots.slice();
  if (action === "swap") {
    next[from] = slots[to];
    next[to] = car;
  } else {
    next.splice(from, 1);
    next.splice(to, 0, car);
  }
  return next;
}
