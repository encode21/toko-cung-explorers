import type { VehicleSeatDefinition } from "./definitions";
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

export function steeringGrips(model: Bike, steer: number): VehicleSeatDefinition["grips"] {
  const {
    pivot,
    grip: [width, y, z],
  } = motorcycleFit[model];
  // Match the negative Y rotation on the front wheel and steering stem.
  const c = Math.cos(steer),
    s = Math.sin(steer),
    offset = z - pivot;
  return [
    [-width * c - offset * s, y, pivot + offset * c - width * s],
    [width * c - offset * s, y, pivot + offset * c + width * s],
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
