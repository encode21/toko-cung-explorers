import { MathUtils, type Camera } from "three";
import { create } from "zustand";
import { CINEMA, SCREEN, STUDIO_X } from "./layout";

export const LOBBY_SECONDS = 2.8;
export const CINEMA_INTRO_SECONDS = LOBBY_SECONDS + 2.8;

// Frame the ticket counter and snack bar, then center the studio entrance.
// Cut to the aisle instead of moving the camera through the dividing wall.
export function applyCinemaIntro(camera: Camera, elapsed: number) {
  const { x, z } = CINEMA.block;
  if (elapsed < LOBBY_SECONDS) {
    const t = MathUtils.smoothstep(elapsed, 0, LOBBY_SECONDS);
    camera.position.set(x - 4.3 * (1 - t), 3.75 - 1.61 * t, z + 10.7 - 3.42 * t);
    camera.lookAt(x + 2.5 * (1 - t), 1.96 + 0.52 * t, z + 4.05 - 2.19 * t);
    return;
  }

  const t = MathUtils.smoothstep(elapsed, LOBBY_SECONDS, CINEMA_INTRO_SECONDS);
  const aisle = x - STUDIO_X;
  camera.position.set(aisle, 3.36 - 0.99 * t, z + 0.95 - 7.74 * t);
  camera.lookAt(aisle, SCREEN.y - 1.35 * (1 - t), z + SCREEN.z);
}

export const useCinemaIntro = create<{ active: boolean }>(() => ({ active: false }));
export function endCinemaIntro() {
  if (useCinemaIntro.getState().active) useCinemaIntro.setState({ active: false });
}

// Each scene mounts its own Player. Restores and direct teleports skip the tour.
export function cinemaArrival(fromDoor: boolean) {
  let waiting = fromDoor,
    start = 0;
  return (time: number, loading: boolean, allowed: boolean) => {
    if (waiting) {
      if (loading) return null;
      waiting = false;
      if (!allowed) return null;
      start = time;
      useCinemaIntro.setState({ active: true });
    }
    if (!useCinemaIntro.getState().active) return null;
    const elapsed = time - start;
    if (!allowed || loading || elapsed >= CINEMA_INTRO_SECONDS || elapsed < 0) {
      endCinemaIntro();
      return null;
    }
    return elapsed;
  };
}
