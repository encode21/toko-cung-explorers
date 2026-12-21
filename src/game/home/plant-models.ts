import type { PlantModel } from "./plant-geometry";
import { trees } from "./plant-trees";
import { gardens } from "./plant-garden";
import { pottedPlants } from "./plant-pots";
import { wallPlants } from "./plant-wall";
export const plantModels: Readonly<Record<string, PlantModel>> = {
  ...trees,
  ...gardens,
  ...pottedPlants,
  ...wallPlants,
};
