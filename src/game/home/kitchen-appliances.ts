import type { AssetPart } from "@/game/assets/parts";
import { cafeMachines } from "./cafe-parts";
import { refrigerators } from "./cooling-parts";
import { ranges } from "./range-parts";

// Positions use the same local coordinates as the model, including for raised appliances.
export type PanelLight = [
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  color: string,
];
export type BurnerLight = [x: number, y: number, z: number, diameter: number, color: string];
export interface KitchenAppliance {
  parts: AssetPart[];
  lights?: PanelLight[];
  burners?: BurnerLight[];
}
export const kitchenAppliances: Record<string, KitchenAppliance> = {
  ...ranges,
  ...refrigerators,
  ...cafeMachines,
};
export const applianceParts = Object.fromEntries(
  Object.entries(kitchenAppliances).map(([id, model]) => [id, model.parts]),
);
