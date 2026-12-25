import { touchControlsAvailable } from "@/hooks/use-touch";

/** A touch device held upright: the world stays behind "Putar HP" until it is rotated. */
export const uprightPhone = () =>
  touchControlsAvailable() && window.matchMedia("(orientation: portrait)").matches;

export const TURNED_FRAME = "world-turned";
/** This page runs inside TurnedWorld's sideways frame, where it always measures landscape. */
export const inTurnedFrame = () =>
  typeof window !== "undefined" && window.parent !== window && window.name === TURNED_FRAME;
/** Fullscreen and rotation belong to the page that holds the sideways frame. */
export const screenDocument = () => (inTurnedFrame() ? window.parent.document : document);

/** Call from a tap. Rejects where fullscreen is unavailable (iPhone, some in-app browsers). */
export async function fullscreenLandscape(root: HTMLElement) {
  await root.requestFullscreen();
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (value: string) => Promise<void>;
  };
  try {
    await orientation?.lock?.("landscape");
  } catch {
    /* Manual rotation remains available. */
  }
}
