import type { BenchSpot } from "../world/street-props.ts";
import { BAR, DECK_Y, LOBBY, SX } from "./model.ts";

// Convert the local stool and sofa anchors from resort-model to world space.
function at(b: typeof BAR, x: number, z: number): [number, number, number] {
  const c = Math.cos(b.yaw),
    s = Math.sin(b.yaw);
  return [SX + b.x + c * x + s * z, DECK_Y, b.z + c * z - s * x];
}

const stools = [-2, -1, 0, 1, 2].map((i) => {
  const id = "seribu-bar-" + (i + 3);
  const x = 1.22 * i;
  return {
    id,
    benchId: id,
    label: "Kursi Bar Pantai",
    position: at(BAR, x, 1.63),
    standPosition: at(BAR, x, 2.7),
    yaw: BAR.yaw + Math.PI,
    radius: 1.18,
    seatHeight: 0.83,
  };
});

const sides = [-1, 1];
const sofas = sides.flatMap((s) =>
  sides.flatMap((t) => {
    const center = 5.97 * s;
    const benchId = ["seribu-lobi", s, t].join("-");
    return sides.map((side) => ({
      id: benchId + "-" + side,
      benchId,
      label: "Sofa lobi",
      position: at(LOBBY, center + side * 0.65, t * 5.03),
      // Stand beside the coffee table.
      standPosition: at(LOBBY, center + side * 1.12, t * 3.68),
      yaw: LOBBY.yaw + (t === 1 ? Math.PI : 0),
      radius: 1.24,
      seatHeight: 0.51,
    }));
  }),
);

export const SERIBU_SEATS: BenchSpot[] = [...stools, ...sofas];
