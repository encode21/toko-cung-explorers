import { RingGeometry } from "three";
import type { Puddle } from "../weather/Puddles";
import { HI } from "./bundaran-hi";
import { ASPHALT_Y } from "./semanggi-mesh";

/** The road around the Bundaran HI pool. */
export const hiPuddles: Puddle[] = [
  {
    geometry: new RingGeometry(HI.island, HI.outer, 96).rotateX(-Math.PI / 2),
    position: [HI.x, ASPHALT_Y + 0.007, HI.z],
  },
];
