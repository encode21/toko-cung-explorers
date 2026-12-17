import type { KeyState } from "../player/useKeyboard";
import { isMountainPosition, type WorldLocation, CITY_HELIPAD, MOUNTAIN_HELIPAD } from "./model.ts";
import { playOutside } from "../world/expansion-plan.ts";

export const RENTAL_FEE = 50000;
export type HelicopterLease = {
  from: WorldLocation;
  connectionId?: string;
  expiresAt: number;
  returnFrom?: [number, number, number];
};

export function pilotAt(from: WorldLocation, requestId: string, remaining: number) {
  const pad = from === "city" ? CITY_HELIPAD : MOUNTAIN_HELIPAD;
  const [x, y, z]: readonly [number, number, number] = pad.position;
  return {
    requestId,
    from,
    x,
    y,
    z,
    yaw: 0,
    speed: 0,
    bank: 0,
    pitch: 0,
    yawSpeed: 0,
    cameraYaw: 0,
    climb: 0,
    ground: y,
    liftUntil: Date.now() + 1500,
    deadline: Date.now() + Math.min(600000, remaining),
    landing: false,
    canLand: true,
    safe: [...pad.spawn] as [number, number, number],
  };
}
export type Pilot = ReturnType<typeof pilotAt>;
type Surface = (x: number, z: number) => number;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// The aircraft stays in its loaded world. Sample ahead of the skids before moving
// and leave clearance over uneven ground, the sea, trees and rooftops.
export function fly(
  p: Pilot,
  dt: number,
  keys: KeyState,
  stick: { active: boolean; moveX: number; moveY: number },
  vertical: number,
  locked: boolean,
  height: Surface,
) {
  const blocked = locked || p.landing;
  const turn = blocked ? 0 : stick.active ? stick.moveX : Number(keys.right) - Number(keys.left);
  const throttle = blocked
    ? 0
    : stick.active
      ? -stick.moveY
      : Number(keys.forward) - Number(keys.back);
  const lift = p.landing ? -1 : blocked ? 0 : vertical || Number(keys.jump) - Number(keys.descend);
  const blend = 1 - Math.exp(-dt * 4);
  // The nose points along local +Z. Tilt the rotor into acceleration and
  // counter-pitch under braking, then level the skids close to the ground.
  const target = (throttle > 0 ? 36 : 14) * throttle;
  const airborne = clamp((p.y - p.ground - 0.4) / 4, 0, 1);
  const pitch = clamp(throttle * 0.17 + (target - p.speed) * 0.009, -0.21, 0.29);
  const roll = turn * (0.08 + Math.min(1, Math.abs(p.speed) / 22) * 0.26);
  p.pitch += (pitch * airborne - p.pitch) * blend;
  p.bank += (roll * airborne - p.bank) * blend;
  p.yawSpeed += (turn * 1.37 - p.yawSpeed) * blend;
  p.yaw -= p.yawSpeed * dt;
  p.cameraYaw += (p.yaw - p.cameraYaw) * (1 - Math.exp(-dt * 5));
  p.speed += (target - p.speed) * (1 - Math.exp(-dt * 1.85));
  p.climb += (lift * 12 - p.climb) * blend;
  if (p.landing) p.speed = 0;
  const dx = Math.sin(p.yaw),
    dz = Math.cos(p.yaw);
  const x = p.x + dx * p.speed * dt,
    z = p.z + dz * p.speed * dt;
  const area = p.from === "city" ? playOutside(x, z) < 0 : isMountainPosition(x, z);
  const ahead = Math.sign(p.speed) * 5;
  const obstacle = height(x + dx * ahead, z + dz * ahead);
  if (area && p.y > Math.max(4, obstacle + 3, p.ground + 3) && height(x, z) < p.y - 2) {
    p.x = x;
    p.z = z;
  } else p.speed = 0;
  const floor = height(p.x, p.z);
  p.ground = Math.max(0, floor);
  const exitX = p.x + dz * 3,
    exitZ = p.z - dx * 3;
  const exitFloor = height(exitX, exitZ);
  const ground =
    p.from === "city"
      ? floor >= -0.1 && floor < 1 && playOutside(exitX, exitZ) < 0
      : floor > 0 && isMountainPosition(exitX, exitZ);
  p.canLand =
    ground &&
    Math.abs(exitFloor - floor) < 0.38 &&
    Math.abs(height(p.x - dz * 3, p.z + dx * 3) - floor) < 0.38 &&
    Math.abs(height(p.x - dx * 4, p.z - dz * 4) - floor) < 0.38 &&
    Math.abs(height(p.x + dx * 4, p.z + dz * 4) - floor) < 0.38;
  if (p.canLand) p.safe = [exitX, exitFloor + 0.9, exitZ];
  else p.landing = false;
  const min = p.ground + (p.canLand ? 0 : 3.5);
  const rise = Date.now() < p.liftUntil && !p.landing && !lift ? 5 : p.climb;
  p.y = clamp(p.y + dt * rise, min, 175);
  return p.canLand && (p.landing || lift < 0) && p.y <= floor + 0.08;
}
