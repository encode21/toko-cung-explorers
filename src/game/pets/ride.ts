import { create } from "zustand";
import {
  decodePet,
  isPetLook,
  stageFor,
  type PetData,
  type PetKind,
  type PetLook,
} from "./model.ts";
export const adultPet = (pet: Pick<PetData, "adopted" | "egg" | "bond">) =>
  pet.adopted && !pet.egg && stageFor(pet.bond) === 3;
export const hasWings = (kind: PetKind) =>
  kind === "feniks" ||
  kind === "naga" ||
  kind === "naga_merah" ||
  kind === "naga_mecha" ||
  kind === "pegasus";
export const mountLook = (look: unknown) =>
  isPetLook(look) && decodePet(look).stage === 3 ? look : null;
type Ride = { look: PetLook | null; target: number | null; landing: boolean };
const empty: Ride = { look: null, target: null, landing: false };
export const usePetRide = create<Ride>(() => empty);
export const stopRide = () => usePetRide.setState(empty);
export function mountPet(look: PetLook) {
  if (mountLook(look)) usePetRide.setState({ ...empty, look });
}
export function liftPet(y: number) {
  const { look, target } = usePetRide.getState();
  if (!look || !hasWings(decodePet(look).kind)) return;
  usePetRide.setState({ target: Math.min(22, Math.max(y, target ?? y) + 5), landing: false });
}
export function leaveSaddle() {
  const { target } = usePetRide.getState();
  if (target === null) stopRide();
  else usePetRide.setState({ landing: true });
}
export function flightSpeed(y: number, dy: number, grounded: boolean, dt: number) {
  const { target, landing } = usePetRide.getState();
  if (target === null) return null;
  if (landing && grounded) {
    usePetRide.setState({ target: null, landing: false });
    return null;
  }
  const desired = landing ? -3.8 : Math.max(-4, Math.min(4.8, (target - y) * 3));
  return dy + (desired - dy) * (1 - Math.exp(-10 * dt));
}
