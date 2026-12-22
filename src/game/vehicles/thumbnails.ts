import {
  isShowroomModel,
  regularVehicleImage,
  SHOWROOM_EXHIBITS,
  showroomVehicleImage,
} from "../showroom/models.ts";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "./definitions.ts";
import {
  getWheelSizes,
  sameTuning,
  STOCK_TUNING,
  supportsRims,
  type VehicleTuning,
} from "./tuning.ts";
import { truckThumbnail } from "./engkel.ts";
import { motorThumbnail } from "./motorcycles.ts";

declare const __VEHICLE_THUMBNAIL_REVISIONS__: Record<string, string>;

// Some screens have only a model, others have an ownership ID or a dealer
// variant. Resolve all of them to the same stock art, including legacy IDs.
function catalogImage(modelOrId: string, variant?: string) {
  if (modelOrId === "truck") return truckThumbnail(variant ?? "");
  const exhibit = SHOWROOM_EXHIBITS.find(
    (item) => item.id === modelOrId || item.model === modelOrId,
  );
  if (exhibit && isShowroomModel(exhibit.id)) return showroomVehicleImage(exhibit.id);
  if (exhibit?.kind === "motor") return motorThumbnail(exhibit.id);
  if (exhibit) return regularVehicleImage(exhibit.id);
  if (
    modelOrId === "bus" ||
    modelOrId === "helicopter" ||
    Object.hasOwn(VEHICLE_DEFINITIONS, modelOrId)
  ) {
    return `/assets/vehicles/fleet/${modelOrId}.webp`;
  }
  return undefined;
}

export function vehicleThumbnail(modelOrId: string, variant?: string) {
  const url = catalogImage(modelOrId, variant);
  // Standalone Node tools use the source paths without the Vite build manifest.
  if (!url || typeof __VEHICLE_THUMBNAIL_REVISIONS__ === "undefined") return url;
  const revision = __VEHICLE_THUMBNAIL_REVISIONS__[url.split("?", 1)[0]!];
  return revision ? url + (url.includes("?") ? "&" : "?") + "rev=" + revision : url;
}

/** Only saved finishes belong here. Workshop drafts are for the interactive preview. */
export type VehicleAppearance = {
  model: VehicleKind;
  color: string;
  stockColor?: string | undefined;
  tuning?: VehicleTuning | null | undefined;
};

export function thumbnailKey({ model, color, stockColor, tuning }: VehicleAppearance) {
  // Car Meet sends the registered paint but omits the dealer colour.
  const stock = stockColor ?? SHOWROOM_EXHIBITS.find((item) => item.model === model)?.color;
  const mods = tuning && supportsRims(model) ? tuning : STOCK_TUNING;
  if (!color || (stock?.toLowerCase() === color.toLowerCase() && sameTuning(mods, STOCK_TUNING)))
    return undefined;
  // Fixed order and normalized defaults keep garage and mobility snapshots interchangeable.
  return JSON.stringify([
    model,
    stock?.toLowerCase(),
    color.toLowerCase(),
    mods.paintFinish ?? "glossy",
    mods.rim,
    mods.rimColor.toLowerCase(),
    mods.brakeKit ?? "stock",
    (mods.caliperColor ?? "stock").toLowerCase(),
    mods.bodyKit ?? 0,
    mods.plateText || "",
    mods.plateText ? (mods.plateTheme ?? "jakarta") : "",
    !!mods.plateText && !!mods.plateRearOnly,
    mods.height,
    getWheelSizes(mods),
  ]);
}
