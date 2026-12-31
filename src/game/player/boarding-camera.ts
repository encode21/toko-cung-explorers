import { MathUtils, Vector3 } from "three";
import { boardingAccess, boardingSide, ease, transitionProgress } from "../vehicles/boarding.ts";
import { isMotorcycle } from "../vehicles/motorcycles.ts";
import type { RidePose, RideSeat, RideVehicle } from "../vehicles/model.ts";

const { lerp } = MathUtils;
const shortest = (to: number, from: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * Keep the same orbit across network snapshots. Blend its direction and boom
 * separately: a straight line between opposite views cuts through the cabin.
 * The player applies the normal wall sweep to this shot before rendering it.
 */
export class BoardingCamera {
  private id = "";
  private start = -Infinity;
  private phase = "";
  private readonly from = new Vector3();
  private azimuth = 0;
  private distance = 0;
  private height = 0;

  reset() {
    this.start = -Infinity;
  }

  update(
    vehicle: RideVehicle,
    seat: RideSeat | undefined,
    pose: RidePose,
    now: number,
    eye: Vector3,
    focus: Vector3,
    chaseEye: Vector3,
    chaseFocus: Vector3,
    aspect = 16 / 9,
  ) {
    const door = boardingAccess(vehicle, seat);
    if (!door || !seat?.transition) {
      this.reset();
      return false;
    }
    const t = seat.transition;
    const side = boardingSide(pose, t, door);
    const bike = isMotorcycle(vehicle.model);
    const rearHinge = (door.hingeAxis?.[1] ?? 1) < 0;
    const baseYaw = pose.yaw + Math.PI - side * (bike ? 1.14 : rearHinge ? 1.95 : 0.61);
    if (this.id !== vehicle.id || this.start !== t.startedAt || this.phase !== t.phase) {
      this.id = vehicle.id;
      this.start = t.startedAt;
      this.phase = t.phase;
      this.from.copy(focus);
      // Choose one orbit direction. Re-solving as the shoulder moves can
      // flip the camera to the other side when starting opposite the door.
      this.azimuth = baseYaw + shortest(Math.atan2(eye.x - focus.x, eye.z - focus.z), baseYaw);
      this.distance = Math.hypot(eye.x - focus.x, eye.z - focus.z);
      this.height = eye.y - focus.y;
    }

    const exiting = t.phase === "exiting";
    const u = transitionProgress(seat, now);
    const intoShot = ease(0, exiting ? 0.59 : 0.42, u);
    const sit = ease(0.3, 0.78, exiting ? 1 - u : u);
    const pullBack = exiting ? 0 : ease(0.68, 1, u);
    const release = exiting ? ease(0.7, 1, u) : 0;
    const cos = Math.cos(pose.yaw),
      sin = Math.sin(pose.yaw);
    const aimX = bike ? side * 0.32 * (1 - sit) : door.door[0] - side * (0.19 + 0.43 * sit);
    const aimZ = bike ? door.cushion[2] : door.door[2] - 0.18 + 0.13 * sit;
    const aimY = Math.max(0.9, door.cushion[1] + (bike ? 0.17 : 0.32)) + 0.12 * release;
    focus.set(
      lerp(this.from.x, pose.x + cos * aimX + sin * aimZ, intoShot),
      lerp(this.from.y, pose.y + aimY, intoShot),
      lerp(this.from.z, pose.z - sin * aimX + cos * aimZ, intoShot),
    );

    const doorYaw = baseYaw - (rearHinge ? 0 : side * (sit * 0.24 - release * 0.19));
    const framing = MathUtils.clamp(1.12 / Math.max(0.1, aspect), 1, 1.65);
    let yaw = lerp(this.azimuth, doorYaw, intoShot);
    let boom = lerp(this.distance, (3.16 + 0.32 * sit + 0.88 * release) * framing, intoShot);
    let height = lerp(this.height, 0.79 + 0.22 * sit + 0.25 * release, intoShot);
    if (pullBack > 0) {
      const chaseYaw = Math.atan2(chaseEye.x - chaseFocus.x, chaseEye.z - chaseFocus.z);
      const range = Math.hypot(chaseEye.x - chaseFocus.x, chaseEye.z - chaseFocus.z);
      yaw += shortest(chaseYaw, yaw) * pullBack;
      boom = lerp(boom, range, pullBack);
      height = lerp(height, chaseEye.y - chaseFocus.y, pullBack);
      focus.lerp(chaseFocus, pullBack);
    }
    eye.set(focus.x + Math.sin(yaw) * boom, focus.y + height, focus.z + Math.cos(yaw) * boom);
    return true;
  }
}
