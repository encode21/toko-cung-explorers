import { inBromo, post } from "../bromo/model.ts";
import { restAreas } from "./model.ts";

/** Kartu touring. Same places, radii and amounts as WorldRoadside::stops on the server. */
export const STOP_PAY = 20000;
export const CONVOY_PAY = 10000;
export const BROMO_PAY = 75000;
export const FULL_PAY = 150000;

/** Either branch fills the same box. */
export const tripBoxes = [["mas"], ["tea"], ["lake"], ["pass", "bay"], ["malang"]] as const;
const places = [
  ...restAreas.slice(1).map(({ id, label, center: [x, y, z] }) => ({
    id: id as string,
    label,
    x,
    y,
    z,
    r: id === "malang" ? 85 : 40,
  })),
  { id: "bromo", label: "Bromo", x: post[0], y: post[1], z: post[2], r: 60 },
];
export function tripStopAt([x, y, z]: readonly [number, number, number]) {
  if (z <= 892 && !inBromo(x, z)) return;
  // A little inside the server's circle, so the report arrives from within it.
  return places.find((p) => Math.abs(p.y - y) < 3.5 && Math.hypot(p.x - x, p.z - z) < p.r - 6);
}
export const boxesFilled = (stops: readonly string[]) =>
  tripBoxes.filter((box) => box.some((id) => stops.includes(id))).length;
/** The card starts over at midnight in Jakarta. */
export const tripDay = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
