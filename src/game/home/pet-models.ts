import type { FurnitureBuilder } from "./furniture-mesh.ts";
import { petBeds } from "./pet-beds.ts";
import { petTubs } from "./pet-tubs.ts";
import { petPens } from "./pet-pens.ts";

export const petModels: Readonly<Record<string, FurnitureBuilder>> = {
  ...petBeds,
  ...petTubs,
  ...petPens,
};
