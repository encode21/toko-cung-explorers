import { create } from "zustand";

/** Local input lock; never pauses networking, physics ownership, or session renewal. */
export const useGameUi = create<{
  portrait: boolean;
  panels: number;
  traveling: boolean;
  storeIntro: boolean;
  storeWalk: boolean;
  warungWalk: boolean;
  clubWalk: boolean;
  showroomWalk: "enter" | "exit" | null;
  showroomIntro: boolean;
}>()(() => ({
  portrait: false,
  panels: 0,
  traveling: false,
  storeIntro: false,
  storeWalk: false,
  warungWalk: false,
  clubWalk: false,
  showroomWalk: null,
  showroomIntro: false,
}));

/** Jalan otomatis lewat pintu beranimasi (Toko Cung, warung, club, dealer) sedang berjalan. */
export const doorWalkActive = () => {
  const s = useGameUi.getState();
  return s.storeWalk || s.warungWalk || s.clubWalk || s.showroomWalk !== null;
};
export const gameUiBlocked = (allowedPanels = 0) => {
  const s = useGameUi.getState();
  return (
    s.portrait ||
    s.panels > allowedPanels ||
    s.traveling ||
    s.storeIntro ||
    s.storeWalk ||
    s.warungWalk ||
    s.clubWalk ||
    s.showroomWalk !== null ||
    s.showroomIntro
  );
};
