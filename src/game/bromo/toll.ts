import { bikeModel, type RidePose, type RideVehicle } from "../vehicles/model";

/** Where the car stops for the card reader at Gerbang Tol Cawang, and how long the tap takes. */
export const TOLL_STOP = 673.7;
export const TAP_SECONDS = 1.4;
/** The reader beeps and the bar starts to rise. */
export const TAP_BEEP = 0.75;

export const tollCar = (v: Pick<RideVehicle, "personal" | "model">) =>
  !!v.personal && !bikeModel(v.model) && v.model !== "truck" && v.model !== "viar";

const inLane = (p: RidePose) => Math.abs(p.z - 17) < 3.1 && Math.sin(p.yaw) > 0.7;
export const atReader = (p: RidePose) =>
  inLane(p) && Math.abs(p.x - TOLL_STOP) < 1 && Math.abs(p.speed) < 0.5;

/** Highest speed towards the gate. It brakes the car to a stop beside the reader until it has tapped. */
export function tollLimit(p: RidePose, waited: number) {
  const left = TOLL_STOP - p.x;
  if (!inLane(p) || left > 44 || left < -2 || waited >= TAP_SECONDS) return Infinity;
  return left < 0.1 ? 0 : Math.sqrt(24 * left);
}
