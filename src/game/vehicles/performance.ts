import type { VehicleKind } from "./definitions";
import type { MotorcycleModel } from "./motorcycles";

// Arcade targets in km/h, initial pull in m/s².
// Keep a 10 km/h reserve for NOS on every car, including the fastest Spider.
function car(
  topKmh: number,
  acceleration: number,
  type: "regular" | "sport" | "electric" = "regular",
) {
  return {
    topKmh,
    nosKmh: topKmh + 10,
    acceleration,
    sport: type === "sport",
    electric: type === "electric",
  };
}
const fleet = {
  "city-car": car(105, 5.1, "electric"), // Air ev
  "family-mpv": car(125, 4.8),
  "luxury-van": car(135, 5.3),
  "cung-raptor": car(142, 6.1),
  "baja-ev": car(148, 6.4), // This garage ID now carries a Mazda 3.
  "cung-imperial": car(155, 6.8),
  sedan: car(170, 8.2, "sport"), // Civic Type R
  sport: car(188, 9.8, "sport"), // GT-R R34
  "cung-m4-csl": car(198, 10.5, "sport"),
  "cung-velocity": car(210, 11.6, "sport"),

  // Utility vehicles and older room models that can still be driven.
  viar: car(64, 3.1),
  bajaj: car(68, 3.3),
  "bromo-jeep": car(86, 5.6),
  jeepney: car(72, 3.4),
  angkot: car(76, 3.6),
  truck: car(82, 3.5),
  van: car(88, 3.9),
  pickup: car(95, 4.2),
  "double-cabin": car(116, 4.9),
  mpv: car(112, 4.4),
  car: car(120, 5.2),
  convertible: car(178, 8.9, "sport"),
} satisfies Record<Exclude<VehicleKind, MotorcycleModel>, ReturnType<typeof car>>;

// The existing two-wheel controller and callers without a model retain their limits.
const standardRide = { ...car(100, 4.5), nosKmh: 115 };
// Dealer variants share a network model. Use the factory finish, never the selected paint.
const longBed = car(60, 2.9);
const pickupBox = car(92, 4);
const woodenTruck = car(85, 3.8);
export function vehiclePerformance(model?: string, stockColor?: string) {
  if (model === "viar" && stockColor === "#2f6fb0") return longBed;
  if (model === "pickup" && stockColor === "#d9dee0") return pickupBox;
  if (model === "truck" && stockColor === "#d6c471") return woodenTruck;
  return model && Object.hasOwn(fleet, model) ? fleet[model as keyof typeof fleet] : standardRide;
}

// Match WorldVehicles: retain the previous room tolerance for older clients,
// but only accept higher speeds up to each model's own NOS limit.
export function rideSpeedLimit(model: string) {
  return Math.max(35, Math.ceil((vehiclePerformance(model).nosKmh / 3.6) * 100) / 100);
}
