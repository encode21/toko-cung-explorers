import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { FrameRate } from "@/game/engine/quality";

export type GraphicsQuality = "AUTO" | "LOW" | "MEDIUM" | "HIGH";
export type SteeringMode = "wheel" | "analog" | "buttons";
export interface GameSettings {
  graphics: GraphicsQuality;
  frameRate: FrameRate;
  carSteering: SteeringMode;
  bikeSteering: SteeringMode;
  cameraSensitivity: number;
  /** Multiplies the camera while aiming a gun. */
  aimSensitivity: number;
  joystickSensitivity: number;
  uiSize: "compact" | "comfortable";
  hudStyle: "classic" | "modern";
  showQuest: boolean;
  showOtherPetVfx: boolean;
  hiddenKalderaBlades: string[];
  showDrivingShortcuts: boolean;
  cameraShake: boolean;
  motionBlur: boolean;
  diagnostics: boolean;
}
export const useGameSettings = create<
  GameSettings & { update: (patch: Partial<GameSettings>) => void }
>()(
  persist(
    (set) => ({
      graphics: "AUTO",
      frameRate: "AUTO",
      carSteering: "wheel",
      bikeSteering: "analog",
      cameraSensitivity: 1,
      aimSensitivity: 1,
      joystickSensitivity: 1,
      uiSize: "compact",
      hudStyle: "modern",
      showQuest: true,
      showOtherPetVfx: true,
      hiddenKalderaBlades: [],
      showDrivingShortcuts: false,
      cameraShake: true,
      motionBlur: true,
      diagnostics: false,
      update: (patch) => set(patch),
    }),
    { name: "toko-cung-game-settings", version: 1 },
  ),
);

export const useModernHud = () => useGameSettings((s) => s.hudStyle === "modern");
