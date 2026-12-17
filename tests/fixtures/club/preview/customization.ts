import { create } from "zustand";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { DEFAULT_MIKA_FOOTWEAR, type CompanionAppearance } from "@/game/club/companion-appearance";

export type CustomLook = CompanionAppearance;
export type Subject = "male" | "female" | "mika";

const original: CustomLook = {
  build: DEFAULT_EXPLORER.build,
  hair: null,
  skin: null,
  top: null,
};
const defaults = {
  male: original,
  female: original,
  mika: { ...original, footwear: DEFAULT_MIKA_FOOTWEAR },
};

// Local drafts only. Never write preview choices to the signed-in profile.
export const useCustomization = create<
  Record<Subject, CustomLook> & {
    update: (target: Subject, change: Partial<CustomLook>) => void;
    reset: (target: Subject) => void;
  }
>((set) => ({
  ...defaults,
  update: (target, change) => set((state) => ({ [target]: { ...state[target], ...change } })),
  reset: (target) => set({ [target]: defaults[target] }),
}));
