import type { PrologData, PrologStep } from "../prolog/types.ts";

/** Rumah (F5): one private interior per client, off-grid like the warung (3000) and gang (6000) scenes. */
export const HOME_ORIGIN: [number, number, number] = [9000, 0, 3000];
export const ENTRY_RING_RADIUS = 0.9;
export const HOME_BED = { halfWidth: 1, halfDepth: 1.1, top: 0.6 };
export const HOME_WARDROBE = {
  width: 1.72,
  depth: 0.79,
  height: 2.56,
};
export const HOME_SOFA = {
  benchId: "home-sofa",
  seatHeight: 0.575,
};
export const HOME_COMPUTER = {
  desk: [0, 0, -0.45] as [number, number, number],
  chair: [0.14, 0, 0.45] as [number, number, number],
  chairYaw: Math.PI,
};
export const HOME_DESK_CHAIR = {
  seatHeight: 0.574,
};
type ScreenFrame = { center: [number, number, number]; width: number; height: number };
/** Both the bezels and the pictures are positioned in furniture-local coordinates. */
export const HOME_SCREENS: Record<"tv" | "computer", ScreenFrame> = {
  tv: { center: [0, 1.019, -0.085], width: 1.69, height: 0.88 },
  computer: { center: [0.23, 1.271, -0.224], width: 1.17, height: 0.478 },
};
type Spot = [number, number];
// Keep the stairs and the deck edge fixed between the two larger houses, so an
// upgrade leaves the route upstairs and all existing upper placements intact.
const LOFT = { y: 4.5, frontZ: -2.4, stairsX: 8.8, stairsWidth: 2.1, bottomZ: 5.2 };
export type HomeLoft = typeof LOFT;
const ROOMS = [
  { w: 12, d: 10, h: 4.5, loft: null },
  { w: 14, d: 12, h: 5.1, loft: null },
  { w: 16, d: 14, h: 5.8, loft: null },
  { w: 20, d: 17, h: 8.6, loft: LOFT },
  { w: 24, d: 20, h: 10, loft: LOFT },
].map((room) => ({
  ...room,
  window: [-3.6, -room.d / 2 + 0.6] as Spot,
  door: [3.6, room.d / 2 - 0.6] as Spot,
}));
export type HomeRoom = (typeof ROOMS)[number];
export function homeRoom(level: number): HomeRoom {
  return ROOMS[Math.min(ROOMS.length, Math.max(1, Math.floor(level))) - 1] ?? ROOMS[0]!;
}
export const HOME_ROOM = homeRoom(1);
/** Local positions (x, z) inside the room; the door wall is at +z. */
export const HOME_SPOTS = {
  spawn: [1.2, 1.6] as Spot,
  window: HOME_ROOM.window,
  box: [4.6, -3.6] as Spot,
  door: HOME_ROOM.door,
};
const BEFORE_HOME_EXIT = new Set<PrologStep>(["wake", "window", "box", "path", "phone"]);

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
  const [x, y, z] = homeWorld(spot);
  return Math.abs(p[1]! - y) < 1.8 && Math.hypot(p[0]! - x, p[2]! - z) <= radius;
}
/** During resume a saved upstairs position may arrive before the room upgrade. */
export function insideHomeBounds([x, y, z]: readonly number[], room: HomeRoom) {
  return (
    Math.abs(x! - HOME_ORIGIN[0]) < room.w / 2 &&
    Math.abs(z! - HOME_ORIGIN[2]) < room.d / 2 &&
    y! > 0 &&
    y! < room.h
  );
}
