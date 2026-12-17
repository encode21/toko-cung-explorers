// Both Cung Niaga variants travel as "truck". The original dealer colour
// identifies the cargo bed even after a player repaints the body.
export const ENGKEL_YELLOW = "#ffac05";
const BAK_STOCK = "#d6c471";

const woodenBed = (variant: string | null | undefined) =>
  variant === "engkel_bak" || variant === "niaga:engkel_bak";

export const engkelStock = (variant: string | null | undefined) =>
  woodenBed(variant) ? BAK_STOCK : ENGKEL_YELLOW;

export const isWoodenTruck = (model: string, color: string) =>
  model === "truck" && color.toLowerCase() === BAK_STOCK;

export const truckThumbnail = (variant: string) =>
  woodenBed(variant)
    ? "/assets/vehicles/fleet/engkel-bak.webp"
    : "/assets/vehicles/fleet/truck.webp";
