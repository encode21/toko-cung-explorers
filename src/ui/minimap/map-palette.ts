/** Shared map colors for the city and Kampung renderers. */
export const MAP_PALETTE = {
  water: "#4aafc4",
  sand: "#efdaad",
  ground: "#adc66f",
  road: "#e8e4da",
  roadLabel: "#624638",
  roadHalo: "#fffdf3",
  walk: "#f4efdd",
  green: "#b3cf9b",
  driveway: "#e4dfd1",
  parking: "#cbd5bf",
  pedestrian: "#f8efd9",
  crosswalk: "#fff9e9",
  store: "#f2d5bc",
  storeLine: "#b78e69",
  warehouse: "#e2d7b5",
  shelf: "#c96859",
  cashier: "#3c8775",
  place: "#5a839c",
  storeMarker: "#b86a4d",
  warehouseMarker: "#a18b4e",
  player: "#345d7a",
  remote: "#53cd13",
  waypoint: "#d69b32",
} as const;

export const DRIVE_PALETTE = {
  ...MAP_PALETTE,
  water: "#123649",
  sand: "#414e51",
  ground: "#20272d",
  road: "#89949b",
  roadLabel: "#f2f6fa",
  roadHalo: "#1b2834dc",
  walk: "#39444c",
  green: "#26493e",
  driveway: "#626f79",
  parking: "#485963",
  pedestrian: "#55646d",
  crosswalk: "#aeb9bf",
  store: "#313c46",
  storeLine: "#46535f",
  warehouse: "#3d505c",
  place: "#354652",
  player: "#ff8643",
  waypoint: "#ffa54d",
  remote: "#54e6ac",
};

/** Detail level and zoom must not change the map theme. */
export function mapPalette(navigation: boolean) {
  return navigation ? DRIVE_PALETTE : MAP_PALETTE;
}
