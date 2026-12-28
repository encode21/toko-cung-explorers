import type { DiveMode } from "../swimming/model";
import { create } from "zustand";

interface ControlState {
  playerReady: boolean;
  dive: DiveMode;
  jumpQueued: boolean;
  brakeHeld: boolean;
  setBrakeHeld: (held: boolean) => void;
  setPlayerReady: (ready: boolean) => void;
  queueJump: () => void;
  consumeJump: () => boolean;
}

/** Status kontrol yang dibagi antara pemain 3D dan kontrol sentuh DOM. */
export const useControls = create<ControlState>((set, get) => ({
  playerReady: false,
  dive: null,
  jumpQueued: false,
  brakeHeld: false,
  setBrakeHeld: (brakeHeld) => set({ brakeHeld }),
  setPlayerReady: (playerReady) => set({ playerReady, dive: null }),
  queueJump: () => set({ jumpQueued: true }),
  consumeJump: () => {
    if (!get().jumpQueued) return false;
    set({ jumpQueued: false });
    return true;
  },
}));
