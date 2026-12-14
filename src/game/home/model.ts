import type { PrologData, PrologStep } from "../prolog/types.ts";

/** Rumah (F5): one private interior per client, off-grid like the warung (3000) and gang (6000) scenes. */
export const HOME_ORIGIN: [number, number, number] = [9000, 0, 3000];
export const HOME_ROOM = { w: 12, d: 10, h: 4.5 };
export const HOME_BED = { halfWidth: 1, halfDepth: 1.1, top: 0.6 };
export const HOME_WARDROBE = {
  position: [2.61, 0, -4.53] as [number, number, number],
  width: 1.72,
  depth: 0.79,
  height: 2.56,
};
export const HOME_SOFA = {
  benchId: "home-sofa",
  position: [-3.27, 0, 0.72] as [number, number, number],
  yaw: -Math.PI / 2,
  seatHeight: 0.575,
};
export const HOME_DESK_CHAIR = {
  position: [-4.57, 0, -2.86] as [number, number, number],
  yaw: -Math.PI / 2,
  seatHeight: 0.574,
};
type ScreenFrame = { center: [number, number, number]; width: number; height: number };
/** Both the bezels and the pictures are positioned in furniture-local coordinates. */
export const HOME_SCREENS: Record<"tv" | "computer", ScreenFrame> = {
  tv: { center: [0, 1.019, -0.085], width: 1.69, height: 0.88 },
  computer: { center: [0.23, 1.271, -0.224], width: 1.17, height: 0.478 },
};
type Spot = [number, number];
/** Local positions (x, z) inside the room; the door wall is at +z. */
export const HOME_SPOTS = {
  spawn: [1.2, 1.6] as Spot,
  window: [-3.6, -4.4] as Spot,
  box: [4.6, -3.6] as Spot,
  bed: [0.2, -3.4] as Spot,
  wardrobe: [
    HOME_WARDROBE.position[0],
    HOME_WARDROBE.position[2] + HOME_WARDROBE.depth / 2 + 0.35,
  ] as Spot,
  door: [3.6, 4.4] as Spot,
};
const BEFORE_HOME_EXIT = new Set<PrologStep>(["wake", "window", "box", "phone"]);

export function canLeaveHome(prolog: Pick<PrologData, "version" | "step" | "completedAt"> | null) {
  return prolog?.version !== 2 || !!prolog.completedAt || !BEFORE_HOME_EXIT.has(prolog.step);
}

export function homeWorld([x, z]: Spot): [number, number, number] {
  return [HOME_ORIGIN[0] + x, 0.83, HOME_ORIGIN[2] + z];
}
export function isHomeRoom(x: number, z: number) {
  return Math.abs(x - HOME_ORIGIN[0]) < 20 && Math.abs(z - HOME_ORIGIN[2]) < 20;
}
export function nearHomeSpot(p: readonly number[], spot: Spot, radius = 1.8) {
  const [x, , z] = homeWorld(spot);
  return Math.hypot(p[0]! - x, p[2]! - z) <= radius;
}
