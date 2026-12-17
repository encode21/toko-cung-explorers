export const RIMS = [
  { id: "stock", name: "Velg bawaan" },
  { id: "bbs-ci-r", name: "BBS CI-R" },
  { id: "bbs-rs11", name: "BBS RS11" },
  { id: "work-meister", name: "Work Meister S1 3P" },
  { id: "enkei-nt03m", name: "Enkei NT03+M" },
] as const;

export type RimId = (typeof RIMS)[number]["id"];
export type VehicleTuning = {
  rim: RimId;
  rimColor: string;
  caliperColor?: string;
  /** Visual chassis offset from factory height, in centimetres. */
  height: number;
};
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
  "cung-velocity",
  "cung-raptor",
  "family-mpv",
  "luxury-van",
  "baja-ev",
  "cung-imperial",
  "pickup",
]);
export const supportsTuning = (model: string) => supported.has(model);
export const rimPath = (id: RimId) => "/assets/vehicles/rims/" + id + ".glb";
export const sameTuning = (a: VehicleTuning, b: VehicleTuning) =>
  a.rim === b.rim &&
  a.rimColor === b.rimColor &&
  a.height === b.height &&
  (a.caliperColor ?? "stock") === (b.caliperColor ?? "stock");
