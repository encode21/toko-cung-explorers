/** The gangway overlaps the western shore by 0.4 m. */
export const FISHING_DECKS = [
  { x: -544.8, z: -47, width: 10.4, depth: 3.6 },
  { x: -559, z: -47, width: 18, depth: 14 },
  { x: -564, z: -61, width: 4.8, depth: 14 },
  { x: -552, z: -61, width: 4.8, depth: 14 },
];
/** Endpoints of rope rails; openings join the walkway, plaza and fishing fingers. */
export const FISHING_RAILS: [number, number, number, number][] = [
  [-541.5, -45.2, -550, -45.2],
  [-541.5, -48.8, -550, -48.8],
  [-568, -40, -550, -40],
  [-568, -40, -568, -54],
  [-550, -40, -550, -45.2],
  [-550, -48.8, -550, -54],
  [-568, -54, -566.4, -54],
  [-561.6, -54, -554.4, -54],
  [-566.4, -54, -566.4, -68],
  [-561.6, -54, -561.6, -68],
  [-554.4, -54, -554.4, -68],
  [-549.6, -54, -549.6, -68],
  [-566.4, -68, -561.6, -68],
  [-554.4, -68, -549.6, -68],
];

/** Boarding stays on the planks, clear of the rod spot at the tip of the west pier. */
export const BOAT_STOPS: [number, number, number][] = [
  [-564, 0.2, -61.4],
  [-552, 0.2, -61.4],
  [-559, 0.2, -52.2],
];

export const BERTHS = [
  { model: "umum", x: -560.1, z: -62.4, post: -561.6, height: 0.85 },
  { model: "perahu", x: -547.9, z: -62.4, post: -549.6, height: 0.85 },
  { model: "sedang", x: -556.5, z: -61.5, post: -554.4, height: 1.12 },
  { model: "besar", x: -569.3, z: -61.8, post: -566.4, height: 1.23 },
];
