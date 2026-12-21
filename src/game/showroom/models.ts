import type { MotorFloor } from "./layout.ts";
import { bikeSpot, carSpot, MOTOR_BAYS, MOTOR_ROUNDS, rotatingStand } from "./gallery.ts";
import { CAR_BLUEPRINTS } from "../vehicles/blueprints.ts";
import { MOTORCYCLES } from "../vehicles/motorcycles.ts";
import type { VehicleKind } from "../vehicles/definitions.ts";

export const SHOWROOM_MODELS = {
  "cung-velocity": { name: "McLaren Spider", category: "Mobil sport", color: "#dc0000" },
  "cung-raptor": { name: "Ford F-150 Raptor", category: "Pikap kabin ganda", color: "#73777c" },
  "cung-m4-csl": { name: "BMW M4 CSL 2023", category: "Mobil sport", color: "#6b7680" },
  "cung-supra": { name: "Toyota Supra MK4 1994", category: "Mobil sport", color: "#b51d28" },
  "cung-nsx": { name: "Honda NSX-R 1992", category: "Mobil sport", color: "#f2f2f2" },
  "cung-eclipse-gsx": {
    name: "Mitsubishi Eclipse GSX 1999",
    category: "Mobil sport",
    color: "#ef1017",
  },
  "cung-rx7": {
    name: "Mazda RX-7 Spirit R Type A 2002",
    category: "Mobil sport",
    color: "#ffc324",
  },
  "cung-taycan": { name: "Taycan", category: "Sedan", color: "#bed6df" },
  "cung-mini": { name: "Cooper S Facelift", category: "Hatchback", color: "#11705b" },
  "cung-imperial": { name: "Rolls-Royce Dawn 2016", category: "Mobil mewah", color: "#4f5c66" },
  "cung-eclipse": { ...MOTORCYCLES["cung-eclipse"], category: "Motor sport" },
} as const;

export type ShowroomModel = keyof typeof SHOWROOM_MODELS;

export function isShowroomModel(id: string): id is ShowroomModel {
  return Object.hasOwn(SHOWROOM_MODELS, id);
}

export const SHOWROOM_EXHIBITS = [
  {
    ...SHOWROOM_MODELS["cung-velocity"],
    id: "cung-velocity",
    model: "cung-velocity",
    kind: "showroom",
    ...carSpot(2, "rear"),
  },
  {
    ...SHOWROOM_MODELS["cung-raptor"],
    id: "cung-raptor",
    model: "cung-raptor",
    kind: "showroom",
    ...carSpot(1, "right"),
  },
  {
    ...SHOWROOM_MODELS["cung-m4-csl"],
    id: "cung-m4-csl",
    model: "cung-m4-csl",
    kind: "showroom",
    ...carSpot(2, "A1"),
  },
  {
    ...SHOWROOM_MODELS["cung-supra"],
    id: "cung-supra",
    model: "cung-supra",
    kind: "showroom",
    ...carSpot(2, "B1"),
  },
  {
    ...SHOWROOM_MODELS["cung-nsx"],
    id: "cung-nsx",
    model: "cung-nsx",
    kind: "showroom",
    ...carSpot(2, "B4"),
  },
  {
    ...SHOWROOM_MODELS["cung-rx7"],
    id: "cung-rx7",
    model: "cung-rx7",
    kind: "showroom",
    ...carSpot(2, "B3"),
  },
  {
    ...SHOWROOM_MODELS["cung-eclipse-gsx"],
    id: "cung-eclipse-gsx",
    model: "cung-eclipse-gsx",
    kind: "showroom",
    ...carSpot(2, "A2"),
  },
  {
    ...SHOWROOM_MODELS["cung-taycan"],
    id: "cung-taycan",
    model: "cung-taycan",
    kind: "showroom",
    ...carSpot(1, "left"),
  },
  {
    ...SHOWROOM_MODELS["cung-mini"],
    id: "cung-mini",
    model: "cung-mini",
    kind: "showroom",
    ...carSpot(1, "A1"),
  },
  {
    ...SHOWROOM_MODELS["cung-imperial"],
    id: "cung-imperial",
    model: "cung-imperial",
    kind: "showroom",
    ...carSpot(1, "rear"),
  },
  ...(["motorcycle", "scooter", "sport-bike", "cung-eclipse"] as const).map((model, index) => ({
    ...MOTORCYCLES[model],
    model,
    kind: model === "cung-eclipse" ? ("showroom" as const) : ("motor" as const),
    category:
      model === "motorcycle"
        ? "Skuter retro"
        : model === "scooter"
          ? "Skuter maxi"
          : model === "sport-bike"
            ? "Motor trail"
            : "Motor sport",
    ...bikeSpot(index),
    ...(model === "cung-eclipse" && { cameraAngle: -0.62 }),
  })),
  {
    id: "kancil",
    model: "city-car",
    kind: "car",
    name: CAR_BLUEPRINTS["city-car"].name,
    category: "Mobil kota",
    color: CAR_BLUEPRINTS["city-car"].color,
    ...carSpot(1, "A2"),
  },
  {
    id: "bima",
    model: "sedan",
    kind: "car",
    name: "Honda Civic Type R",
    category: "Mobil sport",
    color: "#a10000",
    ...carSpot(2, "A3"),
  },
  {
    id: "gtr",
    model: "sport",
    kind: "car",
    name: "GT-R R34",
    category: "Mobil sport",
    color: "#1847b8",
    ...carSpot(2, "B2"),
  },
  {
    id: "sahabat",
    model: "family-mpv",
    kind: "car",
    name: CAR_BLUEPRINTS["family-mpv"].name,
    category: "MPV keluarga",
    color: CAR_BLUEPRINTS["family-mpv"].color,
    ...carSpot(1, "A3"),
  },
  {
    id: "ningrat",
    model: "luxury-van",
    kind: "car",
    name: "Toyota Alphard 2025",
    category: "MPV mewah",
    color: "#f4f3ee",
    ...carSpot(1, "B3"),
  },
  {
    id: "baja-ev",
    model: "baja-ev",
    kind: "car",
    name: CAR_BLUEPRINTS["baja-ev"].name,
    category: "Hatchback",
    color: CAR_BLUEPRINTS["baja-ev"].color,
    ...carSpot(1, "B2"),
  },
] as const satisfies readonly {
  id: string;
  model: VehicleKind;
  kind: "showroom" | "car" | "motor";
  name: string;
  category: string;
  color: string;
  x: number;
  z: number;
  yaw: number;
  cameraAngle: number;
  floor: MotorFloor;
  stand: string;
}[];

export type ShowroomExhibitId = (typeof SHOWROOM_EXHIBITS)[number]["id"];

function floorPlan(floor: MotorFloor) {
  const exhibits = SHOWROOM_EXHIBITS.filter((v) => v.floor === floor);
  const rounds = Object.entries(MOTOR_ROUNDS[floor]).map(([code, stage]) => ({
    ...stage,
    code,
    rotating: rotatingStand(floor, code),
    exhibit: exhibits.find((v) => v.stand === code),
  }));
  const bays = Object.entries(MOTOR_BAYS).map(([code, bay]) => ({ ...bay, code }));
  const occupied = new Set<string>(exhibits.map((v) => v.stand));
  const occupiedBays = bays.filter((bay) => occupied.has(bay.code));
  const vacantBays = bays.filter((bay) => !occupied.has(bay.code));
  const reserves = [...vacantBays, ...rounds.filter((stage) => !stage.exhibit)];
  const fixed = exhibits.filter((v) => !rotatingStand(floor, v.stand));
  return { exhibits, fixed, rounds, occupiedBays, vacantBays, reserves };
}

export const MOTOR_GALLERIES = { 1: floorPlan(1), 2: floorPlan(2) };

export function showroomVehicleImage(model: ShowroomModel) {
  // Public assets are cached as immutable. Keep a replaced model's image separate from its ownership ID.
  if (model === "cung-eclipse") return "/assets/vehicles/showroom/ducati-v4r.webp";
  if (model === "cung-rx7") return "/assets/vehicles/showroom/cung-rx7.webp?v=2";
  const image = model === "cung-velocity" ? "mclaren-spider" : model;
  return `/assets/vehicles/showroom/${image}.webp`;
}

export const regularVehicleImage = (id: string) =>
  ["kancil", "sahabat", "bima", "ningrat", "gtr", "baja-ev"].includes(id)
    ? `/assets/vehicles/garage/${id}.webp${id === "gtr" ? "?v=vspec-3" : ""}`
    : undefined;
