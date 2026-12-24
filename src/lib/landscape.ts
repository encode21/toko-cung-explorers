import { touchControlsAvailable } from "@/hooks/use-touch";

/** A touch device held upright: the world stays behind "Putar HP" until it is rotated. */
export const uprightPhone = () =>
  touchControlsAvailable() && window.matchMedia("(orientation: portrait)").matches;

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
