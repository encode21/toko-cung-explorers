import { Quaternion, Vector3 } from "three";
import { VEHICLE_DEFINITIONS, type VehicleSeatDefinition } from "./definitions.ts";
import type { MotorcycleModel } from "./motorcycles";

export type Bike = MotorcycleModel | "viar";
export type RidingContact = {
  model: Bike;
  footDown: number;
  roadRoll?: number;
  lift: number;
  steer: number;
};

// Contact centres in GLB metres (+Z forward). Use the leather surface, not
// the approach anchor. The V4 tank rises sharply ahead of the saddle.
export const motorcycleFit = {
  motorcycle: {
    pivot: 0.4,
    grip: [0.3, 1.19, 0.25],
    seat: [0.966, -0.13],
    peg: [0.172, 0.382, 0.17],
    lean: 0.22,
  },
  scooter: {
    pivot: 0.35,
    grip: [0.24, 1.24, 0.24],
    seat: [0.87, -0.09],
    peg: [0.18, 0.428, 0.16],
    lean: 0.14,
  },
  "sport-bike": {
    pivot: 0.295,
    grip: [0.38, 1.348, 0.22],
    seat: [1.043, -0.18],
    peg: [0.221, 0.456, -0.225],
    lean: 0.43,
  },
  "cung-eclipse": {
    pivot: 0.47,
    grip: [0.325, 0.984, 0.375],
    seat: [0.922, -0.29],
    peg: [0.253, 0.453, -0.328],
    lean: 1.02,
  },
  viar: {
    pivot: 0.75,
    grip: [0.24, 1.21, 0.64],
    seat: [0.85, 0.33],
    peg: [0.28, 0.412, 0.85],
    lean: 0.18,
  },
} as const;

// The front axle is last on both two-wheelers and the cargo trike.
// The steering axis passes through it and the stem at grip height.
export function frontAxle(model: Bike) {
  return VEHICLE_DEFINITIONS[model].wheels.at(-1)!;
}

const axes: Partial<Record<Bike, Vector3>> = {};
export function steerFork(model: Bike, steer: number, out: Quaternion) {
  const [, y, z] = frontAxle(model);
  const fit = motorcycleFit[model];
  const axis = (axes[model] ??= new Vector3(0, fit.grip[1] - y, fit.pivot - z).normalize());
  // With an inclined axis the angle around the fork differs from the
  // heading on the road. Preserve the input heading and the physics path.
  const turn = Math.atan2(-Math.sin(steer), axis.y * Math.cos(steer));
  return out.setFromAxisAngle(axis, turn);
}

const turn = new Quaternion(),
  point = new Vector3(),
  hub = new Vector3();
export function steeringGrips(
  model: Bike,
  steer: number,
  rotation = turn,
): VehicleSeatDefinition["grips"] {
  const {
    grip: [width, y, z],
  } = motorcycleFit[model];
  hub.fromArray(frontAxle(model));
  steerFork(model, steer, rotation);
  return [
    point.set(-width, y, z).sub(hub).applyQuaternion(rotation).add(hub).toArray(),
    point.set(width, y, z).sub(hub).applyQuaternion(rotation).add(hub).toArray(),
  ];
}

// Hysteresis keeps a gently rolling motor from repeatedly lifting its foot.
// Positive and negative speeds must both return the foot to the peg.
export function supportFoot(previous: number, speed: number, dt: number, grounded: boolean) {
  if (!grounded) return 0;
  const pace = Math.abs(speed);
  const down = pace < 0.32 || (pace < 0.8 && previous > 0.5);
  return down ? Math.min(1, previous + dt / 0.29) : Math.max(0, previous - dt / 0.21);
}
