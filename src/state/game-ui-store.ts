import { create } from "zustand";

/** Local input lock; never pauses networking, physics ownership, or session renewal. */
export const useGameUi = create<{
  portrait: boolean;
  panels: number;
  traveling: boolean;
  storeIntro: boolean;
  buildingWalk: boolean;
  storeWalk: boolean;
  homeWalk: boolean;
  warungWalk: boolean;
  clubWalk: boolean;
  showroomWalk: "enter" | "exit" | null;
  showroomIntro: boolean;
}>()(() => ({
  portrait: false,
  panels: 0,
  traveling: false,
  storeIntro: false,
  buildingWalk: false,
  storeWalk: false,
  homeWalk: false,
  warungWalk: false,
  clubWalk: false,
  showroomWalk: null,
  showroomIntro: false,
}));

/** Jalan otomatis melalui pintu bangunan sedang berlangsung. */
export const doorWalkActive = (s = useGameUi.getState()) =>
  s.buildingWalk ||
  s.storeWalk ||
  s.homeWalk ||
  s.warungWalk ||
  s.clubWalk ||
  s.showroomWalk !== null;

export const gameUiBlocked = (allowedPanels = 0) => {
  const s = useGameUi.getState();
  return (
    s.portrait ||
    s.panels > allowedPanels ||
    s.traveling ||
    s.storeIntro ||
    doorWalkActive(s) ||
    s.showroomIntro
  );
};
