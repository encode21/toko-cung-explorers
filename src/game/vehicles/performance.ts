import type { VehicleKind } from "./definitions";
import type { MotorcycleModel } from "./motorcycles";

// Shared with the reverse gear curve and the multiplayer pose validator (m/s).
export const REVERSE_SPEED = 6;

// Normal top speeds in km/h (Cung Motor references in docs/kecepatan-kendaraan.md).
// Initial pull in m/s² remains tuned for the game.
// Only Sport cars have a 10 km/h reserve for NOS.
function car(
  topKmh: number,
  acceleration: number,
  type: "regular" | "sport" | "electric" = "regular",
) {
  return {
    topKmh,
    nosKmh: topKmh + (type === "sport" ? 10 : 0),
    acceleration,
    sport: type === "sport",
    sportHandling: type === "sport",
    electric: type === "electric",
  };
}
const fleet = {
  "city-car": car(100, 5.1, "electric"), // Air ev
  "family-mpv": car(180, 4.8),
  "luxury-van": car(170, 5.3),
  "cung-raptor": car(174, 6.1),
  "baja-ev": car(199, 6.4), // This garage ID now carries a Mazda 3.
  "cung-imperial": car(250, 6.8),
  "cung-taycan": car(260, 8, "electric"),
  "cung-mini": car(235, 7.1),
  sedan: car(272, 8.2, "sport"), // Civic Type R
  sport: car(249, 9.8, "sport"), // GT-R R34
  "cung-m4-csl": car(307, 10.5, "sport"),
  "cung-supra": car(320, 11.2, "sport"),
  "cung-nsx": car(270, 9.8, "sport"),
  "cung-eclipse-gsx": car(240, 9.1, "sport"),
  "cung-rx7": car(255, 10.4, "sport"),
  "cung-velocity": car(330, 11.6, "sport"),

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

// Standard road configuration. Keep the showroom ID for existing owners.
// Keep the Panigale's handling and stock speed independent of car-only NOS.
const panigale = { ...car(318.4, 10.35), sportHandling: true };
const standardRide = car(100, 4.5);
// Dealer variants share a network model. Use the factory finish, never the selected paint.
const longBed = car(60, 2.9);
const pickupBox = car(92, 4);
const woodenTruck = car(85, 3.8);
export function vehiclePerformance(model?: string, stockColor?: string) {
  if (model === "cung-eclipse") return panigale;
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
