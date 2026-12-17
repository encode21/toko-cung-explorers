import { MOTORCYCLES } from "../vehicles/motorcycles.ts";
import type { VehicleKind } from "../vehicles/definitions.ts";

export const SHOWROOM_MODELS = {
  "cung-velocity": { name: "McLaren 600LT", category: "Mobil sport", color: "#75d922" },
  "cung-imperial": { name: "Imperial GT", category: "Mobil mewah", color: "#202126" },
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
    x: -2.75,
    z: -3.3,
    yaw: 0.32,
    cameraAngle: -0.77,
  },
  {
    ...SHOWROOM_MODELS["cung-imperial"],
    id: "cung-imperial",
    model: "cung-imperial",
    kind: "showroom",
    x: 2.75,
    z: -3.3,
    yaw: -0.32,
    cameraAngle: 0.48,
  },
  ...(["motorcycle", "scooter", "sport-bike", "cung-eclipse"] as const).map((model, index) => ({
    ...MOTORCYCLES[model],
    model,
    kind: model === "cung-eclipse" ? ("showroom" as const) : ("motor" as const),
    category:
      model === "motorcycle" ? "Skuter retro" : model === "scooter" ? "Skuter maxi" : "Motor sport",
    x: 10.7,
    z: 1.92 + index * 1.32,
    yaw: -1.42,
    cameraAngle: -0.48,
  })),
  {
    id: "kancil",
    model: "city-car",
    kind: "car",
    name: "Kancil Kota",
    category: "Mobil kota",
    color: "#d2483a",
    x: -10.7,
    z: -4.8,
    yaw: 0.58,
    cameraAngle: 0.27,
  },
  {
    id: "bima",
    model: "sedan",
    kind: "car",
    name: "Bima Sedan Sport",
    category: "Mobil sport",
    color: "#1f2c47",
    x: -10.7,
    z: 3.9,
    yaw: 0.58,
    cameraAngle: 0.27,
  },
  {
    id: "gtr",
    model: "sport",
    kind: "car",
    name: "GT-R R34",
    category: "Mobil sport",
    color: "#1847b8",
    x: 10.7,
    z: -4.8,
    yaw: -0.52,
    cameraAngle: -0.28,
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
}[];

export type ShowroomExhibitId = (typeof SHOWROOM_EXHIBITS)[number]["id"];

export const showroomVehicleImage = (model: ShowroomModel) =>
  `/assets/vehicles/showroom/${model}.webp`;

export const regularVehicleImage = (id: string) =>
  ["kancil", "sahabat", "bima", "ningrat", "gtr", "baja-ev"].includes(id)
    ? `/assets/vehicles/garage/${id}.webp`
    : undefined;
