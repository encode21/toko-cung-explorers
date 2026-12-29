import { create } from "zustand";
import {
  decodePet,
  isPetLook,
  stageFor,
  type PetData,
  type PetKind,
  type PetLook,
} from "./model.ts";

// Carrying uses the same movement and network state, but never the saddle pose.
export function mountType(kind: PetKind) {
  switch (kind) {
    case "pegasus":
    case "feniks":
    case "celestial":
    case "naga":
    case "naga_merah":
    case "naga_mecha":
      return "air";
    case "kirana":
    case "raptor":
      return "land";
    case "gorila":
      return "carry";
    default:
      return null;
  }
}

export const hasWings = (kind: PetKind) => mountType(kind) === "air";
type TravelPet = Pick<PetData, "adopted" | "egg" | "bond" | "kind">;
export const petTravelMode = (pet: TravelPet) =>
  pet.adopted && !pet.egg && stageFor(pet.bond) === 3 ? mountType(pet.kind) : null;

export function canRidePet(pet: TravelPet) {
  const mode = petTravelMode(pet);
  return mode === "land" || mode === "air";
}

export function petTravelLabel(pet: TravelPet) {
  const mode = petTravelMode(pet);
  return mode === "carry" ? "Digendong" : mode ? "Tunggangi" : null;
}

function mountTypeForLook(look: PetLook) {
  const { kind, stage } = decodePet(look);
  return stage === 3 ? mountType(kind) : null;
}

export const mountLook = (look: unknown) =>
  isPetLook(look) && mountTypeForLook(look) !== null ? look : null;
// Both mounts share the RideBike pose. Only the tour horse has no pet appearance.
export const remoteMount = (look: unknown, inBromo: boolean) =>
  mountLook(look) ?? (inBromo ? "horse" : null);
export const isGorillaCarry = (look: PetLook | null) =>
  isPetLook(look) && mountTypeForLook(look) === "carry";
// For ground companions the network airborne flag means a normal jump.
export const usesJumpPose = (look: PetLook | null) => {
  if (!isPetLook(look)) return false;
  const { kind, stage } = decodePet(look);
  return stage === 3 && (kind === "gorila" || kind === "kirana");
};
export const wingedMount = (look: PetLook | null) =>
  isPetLook(look) && mountTypeForLook(look) === "air";

type Ride = { look: PetLook | null; target: number | null; landing: boolean };
const empty: Ride = { look: null, target: null, landing: false };
export const usePetRide = create<Ride>(() => empty);

export const FLIGHT_PITCH_MIN = -0.78;
const CEILING = 22;
const STEP = 1.25;
export const CLIMB_SPEED = 5.6;
export const DIVE_SPEED = 7.8;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const smooth = (n: number) => {
  const t = clamp(n, 0, 1);
  return t * t * (3 - 2 * t);
};

// Continuous signals are sampled by the camera, mount and wind effect in useFrame.
// Only discrete commands and the end of a manoeuvre need to notify HUD subscribers.
const atRest = {
  vertical: 0,
  jumping: false,
  rush: 0,
  wind: 0,
  steering: false,
  tapPitch: null as number | null,
  liftTime: 0,
};
export const petFlight = { ...atRest };

export function stopRide() {
  Object.assign(petFlight, atRest);
  usePetRide.setState(empty);
}
export function mountPet(look: PetLook) {
  if (!mountLook(look)) return;
  Object.assign(petFlight, atRest);
  usePetRide.setState({ ...empty, look });
}
export function liftPet(y: number, pitch = 0.18) {
  const { look, target, landing } = usePetRide.getState();
  if (!wingedMount(look) || (target === null && y >= CEILING)) return;
  const from = landing || petFlight.steering ? y : Math.max(y, target ?? y);
  petFlight.steering = false;
  petFlight.liftTime = 0.42;
  // Don't treat the view inherited from walking as a climb or dive command.
  petFlight.tapPitch = Math.max(FLIGHT_PITCH_MIN, pitch);
  usePetRide.setState({ target: Math.min(CEILING, from + STEP), landing: false });
}
export function leaveSaddle() {
  const { target } = usePetRide.getState();
  if (target === null) stopRide();
  else usePetRide.setState({ landing: true });
}

type Pilot = {
  /** Camera pitch in radians, positive down. */
  pitch: number;
  forward: number;
  boost: boolean;
  /** Capsule centre when standing on the nearest surface. */
  floorY: number;
  speed: number;
};

export function flightSpeed(y: number, dy: number, grounded: boolean, dt: number, pilot?: Pilot) {
  const { target, landing } = usePetRide.getState();
  if (target === null) return null;
  const flight = petFlight;
  if (landing && grounded) {
    Object.assign(flight, atRest);
    usePetRide.setState({ target: null, landing: false });
    return null;
  }
  flight.liftTime = Math.max(0, flight.liftTime - dt);
  const pitch = Math.max(FLIGHT_PITCH_MIN, pilot?.pitch ?? 0.18);
  if (flight.tapPitch !== null && Math.abs(pitch - flight.tapPitch) > 0.05) flight.tapPitch = null;
  const forward = landing ? 0 : clamp(pilot?.forward ?? 0, 0, 1);
  // The default chase angle and small adjustments around the horizon fly level.
  const tilt =
    flight.tapPitch === null && !flight.liftTime
      ? forward * (smooth((-pitch - 0.07) / 0.57) - smooth((pitch - 0.33) / 0.56))
      : 0;
  const low = Math.min(CEILING, (pilot?.floorY ?? -Infinity) + 0.85);
  let hold = target;
  if (flight.steering && !tilt && !landing) {
    // Coast briefly to a stop at the new altitude, never spring back to the old one.
    hold = clamp(y + dy * 0.1, low, CEILING);
    usePetRide.setState({ target: hold });
  }
  flight.steering = !!tilt;
  const demand = tilt ? tilt * (tilt > 0 ? CLIMB_SPEED : DIVE_SPEED) : (hold - y) * 4;
  const desired = landing ? -3.8 : clamp(demand, (low - y) * 3.5, (CEILING - y) * 4);
  const command = clamp(desired, -DIVE_SPEED, CLIMB_SPEED);
  flight.vertical = clamp(dy + (command - dy) * (1 - Math.exp(-12 * dt)), -DIVE_SPEED, CLIMB_SPEED);
  if (!landing) {
    // Brake before the water or roof. Rapier still owns collisions and touchdown.
    const clearance = Math.min(low, y);
    flight.vertical = clamp(flight.vertical, (clearance - y) * 8, Math.max(0, CEILING - y) * 8);
  }
  const surge = Math.max(pilot?.boost ? forward : 0, smooth((-flight.vertical - 2) / 5) * forward);
  flight.rush += (surge - flight.rush) * (1 - Math.exp(-(surge > flight.rush ? 5 : 3) * dt));
  const wind = landing ? 0 : smooth(((pilot?.speed ?? 0) - 10.2) / 3);
  flight.wind += (wind - flight.wind) * (1 - Math.exp(-8 * dt));
  return flight.vertical;
}

// Keep total travel below the world's 14 m/s allowance even when pitching
// down at full speed with residual horizontal momentum from the previous frame.
export function limitFlightVelocity(walk: { x: number; z: number }, vertical: number) {
  const max = Math.sqrt(Math.max(0, 13.5 ** 2 - vertical ** 2));
  const speed = Math.hypot(walk.x, walk.z);
  if (speed > max) {
    walk.x *= max / speed;
    walk.z *= max / speed;
  }
}
