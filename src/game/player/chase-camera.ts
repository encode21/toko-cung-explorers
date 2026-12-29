import type { Vector3 } from "three";
import {
  RIDE_MODELS,
  VEHICLE_DEFINITIONS,
  type VehicleDefinition,
} from "../vehicles/definitions.ts";
import { hasCabin, bikeModel, type RideModel } from "../vehicles/model.ts";

export const CHASE_PITCH = 0.13;

type CarSize = VehicleDefinition["size"];

// Aim at shoulder height, leaving the rear tire clear of the camera and horn.
const bikeSizes = new Map<RideModel, CarSize>();
for (const model of RIDE_MODELS) {
  if (!bikeModel(model)) continue;
  const { size, seats } = VEHICLE_DEFINITIONS[model];
  bikeSizes.set(model, [size[0], seats[0]!.cushion[1] + 0.39, size[2]]);
}

// Showroom GLBs don't all have a procedural blueprint. The cargo truck needs the wide view.
export function chaseCarSize(model: RideModel) {
  if (bikeModel(model)) return bikeSizes.get(model);
  return model !== "truck" && hasCabin(model) ? VEHICLE_DEFINITIONS[model].size : undefined;
}

/** Cull driver detail only in the elevated rear chase view of an enclosed cab. */
export function rearCabView(
  model: RideModel,
  eye: Vector3,
  pose: { x: number; y: number; z: number; yaw: number },
) {
  if (
    !hasCabin(model) ||
    model === "convertible" ||
    model === "cung-velocity" ||
    model === "jeepney" ||
    model === "bromo-jeep"
  )
    return false;
  const [, height, length] = VEHICLE_DEFINITIONS[model].size;
  const x = pose.x - eye.x,
    z = pose.z - eye.z;
  const behind = x * Math.sin(pose.yaw) + z * Math.cos(pose.yaw);
  return (
    eye.y > pose.y + height + 0.45 && behind > length && behind * behind > 0.91 * (x * x + z * z)
  );
}

/** Start focus at the centre of the vehicle on the road. Reuse the player's scratch vectors. */
export function setChaseView(
  eye: Vector3,
  focus: Vector3,
  car: CarSize | undefined,
  yaw: number,
  pitch: number,
  zoom: number,
  aspect: number,
  rearYaw: number,
  slope = 0,
  viewportHeight = 500,
) {
  let distance = 11 * zoom;
  let orbit = Math.max(0, pitch);
  if (car) {
    const [width, height, length] = car;
    // Measure from the bumper. Reserve room for the controls on 4:3 screens
    // and for the long side of the car when the player orbits around it.
    const offset = yaw - rearYaw;
    const span = Math.max(width * 2.45, width + length * 0.75 * Math.abs(Math.sin(offset)));
    const gap = Math.max(3.25, height * 2.15, span / Math.max(1, aspect));
    distance = zoom < 1 ? length / 2 + gap * (1 + (zoom - 1) * 0.16) : (length / 2 + gap) * zoom;

    // Pull back and lower the aim when looking down to keep the bumper in frame.
    const tilt = Math.max(0, orbit - CHASE_PITCH);
    distance += tilt;
    focus.y += height * (1 - tilt * 0.7);

    // On climbs, the rising tail would otherwise sit too close to the lens.
    const grade = Math.max(-0.35, Math.min(0.35, slope)) * Math.cos(offset);
    orbit += grade;
    distance += Math.max(0, -grade) * height;
  } else {
    focus.y += 2.3;
  }
  const radius = distance * Math.cos(orbit);
  eye.set(
    focus.x + Math.sin(yaw) * radius,
    focus.y + (car ? 0 : 0.5) + distance * Math.sin(orbit),
    focus.z + Math.cos(yaw) * radius,
  );
  // The two 44px touch targets take a larger share of short screens. Tilt
  // the aim a little below the roof, keeping the same eye position.
  if (car && viewportHeight < 500)
    focus.y -= distance * Math.min(0.045, (500 - viewportHeight) * 0.00025);
}
