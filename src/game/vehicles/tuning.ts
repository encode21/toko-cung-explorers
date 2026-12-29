import { hasMotorcycleBody } from "./motorcycles.ts";
import { tabletGlbUrl, vehicleGlbUrl } from "./glb-url.ts";
import { samePlate, type PlateChoice } from "./license-plate.ts";

export const RIMS = [
  { id: "stock", name: "Velg bawaan" },
  { id: "love", name: "Love" },
  { id: "bbs-ci-r", name: "BBM CI-R" },
  { id: "bbs-rs11", name: "BBM RS11" },
  { id: "work-meister", name: "Wira Wiri Meister S1 3P" },
  { id: "enkei-nt03m", name: "Engkol NT03+M" },
  { id: "work-vs-xx", name: "Wira Wiri VS-XX" },
  { id: "e30-m5", name: "Bemo M5" },
  { id: "mst-fission-718", name: "Masta Fission 718" },
  { id: "mst-faster-gt-715", name: "Masta Faster GT 715" },
  { id: "mst-demon-716", name: "Masta Demon 716" },
  { id: "n40-ck11", name: "Nasib 40 CK11" },
  { id: "bbs-rims", name: "BBM Rims" },
  { id: "advan-gt", name: "Advokat Racing GT" },
  { id: "advan-oni-2", name: "Advokat Racing Oni 2" },
  { id: "enkei-rs05rr", name: "Engkol RS05RR" },
  { id: "enkei-rpf1", name: "Engkol RPF1" },
  { id: "hrs-original", name: "HRD Original" },
  { id: "melber-kreuzspeiche", name: "Meler Palang Silang" },
  { id: "volk-ce28", name: "Volt CE28" },
  { id: "rays-57cr", name: "Rayap 57CR" },
  { id: "spoon-sw388", name: "Spion SW388" },
  { id: "veilside-andrew", name: "Vila Said Andri Evo V" },
  { id: "work-meister-l1", name: "Wira Wiri Meister L1 3P" },
  { id: "hsr-rfg-arb", name: "Hasrat RFG ARB" },
  { id: "work-crag-s1j", name: "Wira Wiri Crag S1J" },
] as const;

export type RimId = (typeof RIMS)[number]["id"];
export const BRAKE_KITS = [
  { id: "stock", name: "Bawaan" },
  { id: "sport", name: "Sport" },
  { id: "brembo", name: "Bromo" },
] as const;
export type BrakeKit = (typeof BRAKE_KITS)[number]["id"];
// Persisted per GT-R. The bits are stable even if the workshop changes its display order.
export const R34_BUMPER_BIT = 16;
export const R34_PARTS = [
  { id: "hood", bit: 1, label: "Kap mesin", variant: "Karbon V-Spek", view: "hood" },
  { id: "spoiler", bit: 2, label: "Spoiler", variant: "Voltes", view: "rear" },
  { id: "skirts", bit: 4, label: "Side skirt", variant: "Karbon", view: "side" },
  { id: "lip", bit: 8, label: "Lip depan", variant: "Splitter karbon", view: "front" },
  {
    id: "bumper",
    bit: R34_BUMPER_BIT,
    label: "Bumper belakang",
    variant: "Panel + knalpot V-Spek",
    view: "rear",
  },
] as const;
// The mask belongs to the vehicle model. Fortune replaces the complete body in one step.
export const RX7_FORTUNE = {
  id: "fortune",
  asset: "mazda-rx7-fortune",
  bit: 1,
  label: "Vila Said Fortuna",
  variant: "Bodi lengkap · Velg tetap",
  view: "car",
  color: "#e75a00",
} as const;
export const GSX_ROBOCAR = {
  id: "robocar",
  asset: "mitsubishi-eclipse-robocar",
  bit: 1,
  label: "Robokar 1995",
  variant: "Bodi lengkap · Velg tetap",
  view: "car",
  color: "#63c622",
} as const;

export const FULL_KITS = {
  "cung-rx7": RX7_FORTUNE,
  "cung-eclipse-gsx": GSX_ROBOCAR,
} as const;
export type FullKitModel = keyof typeof FULL_KITS;
export function fullKitPath(asset: string, format: "glb" | "webp", lite = false) {
  const revision = asset === GSX_ROBOCAR.asset ? "?v=2" : "";
  return `/assets/vehicles/showroom/${asset}${lite ? "-lite" : ""}.${format}${revision}`;
}
export const hasFullKit = (model: string): model is FullKitModel => Object.hasOwn(FULL_KITS, model);
const fullKit = (model: string) => (hasFullKit(model) ? FULL_KITS[model] : undefined);
export const installedKit = (model: string, bit?: number) => {
  const kit = fullKit(model);
  return kit && bit === kit.bit ? kit : undefined;
};
export function bodyPartsFor(model: string) {
  const kit = fullKit(model);
  return kit ? [kit] : model === "sport" ? R34_PARTS : [];
}
export const isRx7Fortune = (model: string, bodyKit?: number) =>
  model === "cung-rx7" && bodyKit === RX7_FORTUNE.bit;
export type BodyView = ReturnType<typeof bodyPartsFor>[number]["view"];
export const brakePath = (id: BrakeKit, format: "glb" | "webp" = "glb", tablet = false) =>
  (tablet && format === "glb" ? tabletGlbUrl : vehicleGlbUrl)(
    `/assets/vehicles/brakes/${id}.${format}`,
  );
export type PaintFinish = "glossy" | "doff";
export type VehicleTuning = PlateChoice & {
  /** Older vehicles use the original glossy material. */
  paintFinish?: PaintFinish;
  bodyKit?: number;
  rim: RimId;
  rimColor: string;
  caliperColor?: string;
  brakeKit?: BrakeKit;
  wheelSizes?: WheelSizes;
  /** Visual chassis offset from factory height, in centimetres. */
  height: number;
};
// Percent changes from factory dimensions. Both axles are sent together,
// including explicit zeroes when restoring a previously customized wheel.
export const WHEEL_LIMITS = {
  wheelSize: [-6, 6],
  rimSize: [-10, 8],
  width: [-12, 18],
} as const;
export type WheelSize = Record<keyof typeof WHEEL_LIMITS, number>;
export type WheelSizes = Record<"front" | "rear", WheelSize>;
export type WheelTarget = keyof WheelSizes | "all";
export const STOCK_SIZE: WheelSize = { wheelSize: 0, rimSize: 0, width: 0 };
const stockSizes: WheelSizes = { front: STOCK_SIZE, rear: STOCK_SIZE };

function boundedSize(value: WheelSize | undefined): WheelSize {
  function read(field: keyof WheelSize) {
    const n = value?.[field];
    const [min, max] = WHEEL_LIMITS[field];
    return typeof n === "number" && Number.isFinite(n)
      ? Math.max(min, Math.min(max, Math.round(n)))
      : 0;
  }
  return { wheelSize: read("wheelSize"), rimSize: read("rimSize"), width: read("width") };
}

export function getWheelSizes(tuning?: VehicleTuning): WheelSizes {
  const sizes = tuning?.wheelSizes;
  return sizes ? { front: boundedSize(sizes.front), rear: boundedSize(sizes.rear) } : stockSizes;
}

export function editWheels(
  sizes: WheelSizes,
  target: WheelTarget,
  patch: Partial<WheelSize>,
): WheelSizes {
  return {
    front: target === "rear" ? sizes.front : boundedSize({ ...sizes.front, ...patch }),
    rear: target === "front" ? sizes.rear : boundedSize({ ...sizes.rear, ...patch }),
  };
}

export function sameWheelSize(a: WheelSize, b: WheelSize) {
  return a.wheelSize === b.wheelSize && a.rimSize === b.rimSize && a.width === b.width;
}
function sameWheels(a: WheelSizes, b: WheelSizes) {
  return sameWheelSize(a.front, b.front) && sameWheelSize(a.rear, b.rear);
}

export const STOCK_TUNING: VehicleTuning = {
  rim: "stock",
  rimColor: "stock",
  caliperColor: "stock",
  height: 0,
};
export const RIM_COLORS = [
  ["stock", "Asli"],
  ["#dfe5ec", "Perak"],
  ["#363940", "Grafit"],
  ["#16181c", "Hitam"],
  ["#bc8749", "Perunggu"],
  ["#efbd58", "Emas"],
  ["#b92932", "Merah"],
  ["#3176c9", "Biru"],
  ["#f4f1e8", "Putih"],
] as const;
export const CALIPER_COLORS = [
  ...RIM_COLORS.filter(([id]) => id !== "stock"),
  ["#ffcc17", "Kuning"],
  ["#a6df29", "Lime"],
] as const;
// Limit drop by wheel arch and undertray clearance.
export const minHeight = (model: string) =>
  model === "cung-velocity" ? -1 : model === "city-car" ? -2 : -4;
export const MAX_HEIGHT = 8;

const supported = new Set([
  "sedan",
  "city-car",
  "sport",
  "cung-m4-csl",
  "cung-supra",
  "cung-nsx",
  "cung-eclipse-gsx",
  "cung-rx7",
  "cung-taycan",
  "cung-mini",
  "cung-velocity",
  "cung-raptor",
  "family-mpv",
  "luxury-van",
  "baja-ev",
  "cung-imperial",
  "pickup",
]);
export const supportsTuning = (model: string) => supported.has(model);
export const supportsRims = (model: string) =>
  supportsTuning(model) || hasMotorcycleBody(model) || model === "truck";
// Public assets are cached as immutable. Keep the model and thumbnail in sync.
export const rimPath = (id: RimId, format: "glb" | "webp" = "glb", tablet = false) =>
  (tablet && format === "glb" ? tabletGlbUrl : vehicleGlbUrl)(
    `/assets/vehicles/rims/${id}.${format}?v=${id === "love" || id === "enkei-rpf1" ? 3 : 2}`,
  );
export const sameTuning = (a: VehicleTuning, b: VehicleTuning) =>
  samePlate(a, b) &&
  (a.paintFinish ?? "glossy") === (b.paintFinish ?? "glossy") &&
  (a.bodyKit ?? 0) === (b.bodyKit ?? 0) &&
  a.rim === b.rim &&
  a.rimColor === b.rimColor &&
  a.height === b.height &&
  sameWheels(getWheelSizes(a), getWheelSizes(b)) &&
  (a.brakeKit ?? "stock") === (b.brakeKit ?? "stock") &&
  (a.caliperColor ?? "stock") === (b.caliperColor ?? "stock");
