import type { RidePose } from "../vehicles/model.ts";
import type { GangData, GangHouse } from "../gang/model.ts";
import { GARAGE_X, houseLevel, yardPosition } from "../kebun/model.ts";

export const BAY_FRONT = 5;
export const BAY_WIDTH = 4.6;
export const SHUTTER_HEIGHT = 3.54;
export function hasGarage(house: GangHouse) {
  return !!(house.mine || house.ownerId) && houseLevel(house) >= 3;
}

export function bayPlan(level: number) {
  const back = level >= 4 ? -11.9 : -5.75;
  return {
    level,
    back,
    depth: BAY_FRONT - back,
    center: (BAY_FRONT + back) / 2,
    roof: level === 5 ? 4.42 : level === 4 ? 4.22 : 4.05,
    // Stripes and light strips on the exterior approach. The room has its own parking plan.
    spaces: level >= 4 ? [-0.28, -7.82] : [-1],
  };
}

export function bayX(number: number) {
  return (number % 2 ? -1 : 1) * GARAGE_X;
}

/** Local +Z points out to the street on either side of the lane. */
export function homeBay(data: GangData) {
  if (data.gang !== data.home.gang) return null;
  const home = data.houses.find((h) => h.mine && h.number === data.home.number);
  if (!home || !hasGarage(home)) return null;
  const [x, , z] = yardPosition(data, bayX(home.number), 0);
  return { x, z, sign: home.number % 2 ? 1 : -1, ...bayPlan(houseLevel(home)) };
}
export type Bay = NonNullable<ReturnType<typeof homeBay>>;

export function inBay(bay: Bay, x: number, z: number, approach = 0) {
  const local = (x - bay.x) * bay.sign;
  return Math.abs(z - bay.z) < BAY_WIDTH / 2 && local >= bay.back && local <= BAY_FRONT + approach;
}

/** The action is available on the apron. Walking through only triggers past the jamb. */
export function atGarageDoor(
  bay: Bay,
  [x, y, z]: readonly [number, number, number],
  manual: boolean,
) {
  const distance = (x - bay.x) * bay.sign - BAY_FRONT;
  return (
    y >= 0.35 &&
    y <= 1.65 &&
    distance >= -2.55 &&
    distance <= (manual ? 2.25 : -0.16) &&
    Math.abs(z - bay.z) <= (manual ? BAY_WIDTH / 2 : 1.75)
  );
}

/** Use the chassis, not the offset seat. Either end of a car can enter the shutter. */
export function atGarageDriveIn(bay: Bay, gang: number, pose: RidePose) {
  const distance = (pose.x - bay.x) * bay.sign - BAY_FRONT;
  const along = Math.sin(pose.yaw) * bay.sign;
  return (
    pose.gang === gang &&
    Math.abs(pose.y) <= 0.6 &&
    distance >= -2.55 &&
    distance <= 0.55 &&
    Math.abs(pose.z - bay.z) <= 1.65 &&
    Math.abs(along) >= 0.65 &&
    along * pose.speed <= 0
  );
}

export function shouldOpen(bay: Bay, x: number, y: number, z: number, open: boolean) {
  if (y < -1 || y > bay.roof) return false;
  const local = (x - bay.x) * bay.sign;
  const margin = open ? 0.65 : 0;
  const lateral = Math.abs(z - bay.z);
  if (local < BAY_FRONT) return inBay(bay, x, z);
  return local <= BAY_FRONT + 5 + margin && lateral < 3.15 + margin;
}

/** Keep the whole shutter clear while a real vehicle is inside or straddles the threshold. */
export function occupiesBay(
  bay: Bay,
  x: number,
  z: number,
  yaw: number,
  width: number,
  length: number,
) {
  const local = (x - bay.x) * bay.sign;
  // Ignore traffic and vehicles on other lots before doing the rotation math.
  if (
    local < bay.back - length ||
    local > BAY_FRONT + length + 0.6 ||
    Math.abs(z - bay.z) > BAY_WIDTH / 2 + length
  )
    return false;
  const c = Math.abs(Math.cos(yaw)),
    s = Math.abs(Math.sin(yaw));
  const reach = (c * width + s * length) / 2;
  return (
    local + reach > bay.back &&
    local - reach < BAY_FRONT + 0.6 &&
    Math.abs(z - bay.z) < (BAY_WIDTH + s * width + c * length) / 2
  );
}
