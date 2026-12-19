import { create } from "zustand";
import type { KeyState } from "../player/useKeyboard";

export const LOCK_DEGREES = 105;
const idle = { steer: 0, gas: false, brake: false };
type Pedals = typeof idle;
type CarControls = Pedals & {
  /** Only the local driver's running car owns the ignition. */
  vehicleId: string | null;
  setSteer: (steer: number) => void;
  setGas: (gas: boolean) => void;
  setBrake: (brake: boolean) => void;
  release: () => void;
};

export const useCarControls = create<CarControls>((set, get) => ({
  ...idle,
  vehicleId: null,
  setSteer: (value) =>
    set({ steer: Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0 }),
  setGas: (gas) => set({ gas: gas && get().vehicleId !== null }),
  setBrake: (brake) => set({ brake }),
  release: () => {
    const { gas, brake, steer } = get();
    if (gas || brake || steer) set(idle);
  },
}));

export function setCarIgnition(vehicleId: string | null) {
  useCarControls.setState({ ...idle, vehicleId });
}

/** A short pause at rest lets a tap stop the car without accidentally backing up.
 * S retains its keyboard behavior. Space and opposing pedals only brake. */
export function carDriveInput(
  touch: Pedals,
  keys: Pick<KeyState, "forward" | "back" | "left" | "right" | "yawLeft" | "yawRight" | "jump">,
  speed: number,
  engineOn: boolean,
  reverse: { held: number },
  dt: number,
) {
  const forward = touch.gas || keys.forward;
  const back = touch.brake || keys.back;
  const steer =
    touch.steer || Number(keys.right || keys.yawRight) - Number(keys.left || keys.yawLeft);
  const stop = keys.jump || (forward && back);
  reverse.held = engineOn && !stop && touch.brake && speed === 0 ? reverse.held + dt : 0;
  const reversing = back && (keys.back || speed < 0 || reverse.held >= 0.35);
  const brake = stop || (back && (!engineOn || speed > 0 || !reversing)) || (forward && speed < 0);
  const throttle = engineOn && !brake ? Number(forward) - Number(reversing) : 0;
  return { throttle, steer, brake };
}
