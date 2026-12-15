import { rect } from "./outdoor-layout.ts";

/**
 * Halte Toko Cung (Transjakarta-style, paid ride) and the JPO (jembatan penyeberangan orang) over
 * 4-lane Jalan Utama (z 13.6–26.4). The deck crosses at x 2.5; stairs run along the sidewalks:
 * south side east of the deck (by Toko Cung), north side west of it, landing beside the halte.
 * Keep HALTE in sync with server config/world-bus.php.
 */
export const JPO = {
  x: 2.5,
  height: 5,
  width: 2,
  /** Deck spans the road from the south stair top to the north stair top. */
  southZ: 12.4,
  northZ: 27.4,
  /** Stair runs along the sidewalk (horizontal length for the full rise). */
  run: 9,
};
// Walk on the shop side of the stairs, clear of the two benches and the bridge posts.
export const SHOP_WALK_Z = JPO.southZ - JPO.width / 2 - 0.5;
export const HALTE = { x: -4.5, z: 29.7, width: 10, depth: 2.4 };
/** Full-size bus berth along the north curb, aligned with the halte boarding area. */
export const HALTE_BUS = { x: -7.8, z: 24.6 };
/** Empty waiting bay, clear of the north stairs and the bench along the back wall. */
export const HALTE_BOARD: [number, number, number] = [HALTE.x + 2.5, 0.83, HALTE.z - 0.1];
/** Clear of the last market stall (x=119, including its crates) and the east ring road. */
export const MARKET_HALTE = { x: 126.5, z: 10.8 };

/** Footprints kept free of trees and street props. */
export const HALTE_JPO_ZONES = [
  rect(MARKET_HALTE.x, MARKET_HALTE.z, 8, 4),
  rect(JPO.x + JPO.run / 2, JPO.southZ, JPO.run + 1, JPO.width + 0.4),
  rect(JPO.x - JPO.run / 2, JPO.northZ, JPO.run + 1, JPO.width + 0.4),
  rect(JPO.x, (JPO.southZ + JPO.northZ) / 2, JPO.width + 0.4, JPO.northZ - JPO.southZ),
  rect(HALTE.x, HALTE.z, HALTE.width + 1, HALTE.depth + 1),
];
