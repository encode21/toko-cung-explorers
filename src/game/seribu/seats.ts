import type { BenchSpot } from "../world/street-props.ts";
import { BAR, DECK_Y, LOBBY, SUITE, SUITE_POOL, SX, SZ, VILLAS } from "./model.ts";

const sides = [-1, 1];
const suite = { ...VILLAS.find((v) => v.deluxe)!, yaw: Math.PI / 2 };

// The mesh, seat and dismount share the same local dimensions and rotation.
export const SUITE_SOFAS = {
  spa: [-6.63, -6.42, 1, 3.51, 0],
  entry: [7.96, 1.48, 1, 2.43, 0],
  gallery: [-7.36, 8.26, -1, 2.8, SUITE.upperY],
} as const;
export const SUITE_BENCH = { x: -5.69, z: -2.6 };
export const READING_CHAIRS = sides.map((s) => ({
  x: SUITE_POOL.x + s * 1.23,
  z: -0.58,
  angle: s * 0.51,
  s,
}));
export const HEARTH_Z = SUITE_POOL.start + 0.56;
export const POOL_CUSHIONS = [-2, -1, 0, 1, 2].map((i) => {
  const yaw = -i * 0.45;
  return { x: SUITE_POOL.x - 1.53 * Math.sin(yaw), z: HEARTH_Z - 1.53 * Math.cos(yaw), yaw };
});

function at(b: typeof BAR, x: number, z: number, floor = 0): [number, number, number] {
  const c = Math.cos(b.yaw),
    s = Math.sin(b.yaw);
  return [SX + b.x + c * x + s * z, DECK_Y + floor, SZ + b.z + c * z - s * x];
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

function sofa(
  b: typeof BAR,
  benchId: string,
  label: string,
  x: number,
  z: number,
  dir: number,
  width: number,
  floor: number,
) {
  // Sit toward the front so the knees clear the deep cushion on both avatar rigs.
  const gap = Math.min(0.75, width * 0.205);
  return sides.map((side) => ({
    id: benchId + "-" + side,
    benchId,
    label,
    position: at(b, x + side * gap, z + dir * 0.26, floor),
    // Leave room for the low table and return to the same floor.
    standPosition: at(b, x + side * 1.12, z + dir * 1.13, floor),
    yaw: b.yaw + (dir < 0 ? Math.PI : 0),
    radius: 1.44,
    seatHeight: 0.51,
  }));
}

const lobbySofas = sides.flatMap((s) =>
  sides.flatMap((t) =>
    sofa(LOBBY, ["seribu-lobi", s, t].join("-"), "Sofa lobi", 5.97 * s, t * 5.09, -t, 3.19, 0),
  ),
);
const suiteSofas = [
  ...sofa(suite, "seribu-spa", "Sofa spa", ...SUITE_SOFAS.spa),
  ...sofa(suite, "seribu-entry", "Sofa ruang tamu", ...SUITE_SOFAS.entry),
  ...sofa(suite, "seribu-gallery", "Sofa lantai dua", ...SUITE_SOFAS.gallery),
];

const poolSofa = POOL_CUSHIONS.map(({ x, z, yaw }, i) => ({
  id: "seribu-pool-" + (i + 1),
  benchId: "seribu-pool",
  label: "Sofa tepi kolam",
  position: at(suite, x + 0.18 * Math.sin(yaw), z + 0.18 * Math.cos(yaw)),
  // Exit behind the crescent, clear of the fire pit and water.
  standPosition: at(suite, x - Math.sin(yaw), z - Math.cos(yaw)),
  yaw: suite.yaw + yaw,
  radius: 1.42,
  seatHeight: 0.55,
}));
const reading = READING_CHAIRS.map(({ x, z, angle }, i) => {
  const id = "seribu-read-" + (i + 1);
  return {
    id,
    benchId: id,
    label: "Kursi baca",
    position: at(suite, x - 0.28 * Math.sin(angle), z - 0.28 * Math.cos(angle), SUITE.upperY),
    standPosition: at(suite, x - 1.2 * Math.sin(angle), z - 1.2 * Math.cos(angle), SUITE.upperY),
    yaw: suite.yaw + Math.PI + angle,
    radius: 1.27,
    seatHeight: 0.58,
  };
});
const bench = sides.map((side) => ({
  id: "seribu-bench-" + side,
  benchId: "seribu-bench",
  label: "Bangku kamar",
  position: at(suite, SUITE_BENCH.x, SUITE_BENCH.z + side * 0.41, SUITE.upperY),
  standPosition: at(suite, SUITE_BENCH.x + 0.96, SUITE_BENCH.z + side * 0.41, SUITE.upperY),
  yaw: suite.yaw + Math.PI / 2,
  radius: 1.15,
  seatHeight: 0.56,
}));

export const SERIBU_SEATS: BenchSpot[] = [
  ...stools,
  ...lobbySofas,
  ...suiteSofas,
  ...poolSofa,
  ...reading,
  ...bench,
];
