import type { Vec3 } from "../world/layout";
import type { BlueprintShape } from "./blueprint-geometry";
import type { MotorcycleShape } from "./motorcycle-geometry";
import type { ShowroomCarShape } from "./showroom-car-geometry";
export type Finish =
  | "paint"
  | "autoPaint"
  | "brushedSteel"
  | "autoGlass"
  | "metal"
  | "glass"
  | "window"
  | "cardboard"
  | "plastic"
  | "wood"
  | "exposedBrick"
  | "terrazzo"
  | "rubber"
  | "concrete"
  | "fabric";
export type Shape =
  | BlueprintShape
  | MotorcycleShape
  | ShowroomCarShape
  | "bevel"
  | "coach"
  | "box"
  | "cylinder"
  | "cone"
  | "basin"
  | "taper"
  | "ring"
  | "rim"
  | "dome"
  | "sphere"
  | "hood"
  | "arch"
  | "sideWindow"
  | "mpvPanel"
  | "mpvHood"
  | "mpvRoof"
  | "mpvFrontWindow"
  | "truckCab"
  | "showroomTire";
export interface AssetPart {
  p: Vec3;
  s: Vec3;
  color: string;
  shape?: Shape;
  finish?: Finish;
  rx?: number;
  ry?: number;
  rz?: number;
}
