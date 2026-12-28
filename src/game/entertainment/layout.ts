import { JAKARTA_BLOCKS } from "../world/jakarta.ts";
import type { Vec3 } from "../world/layout";

// Anchor to a point inside each existing lot. Procedural block IDs change when other streets grow.
function hall<K extends string>(kind: K, x: number, z: number, label: string, detail: string) {
  const block = JAKARTA_BLOCKS.find(
    (b) => Math.abs(b.x - x) < b.w / 2 && Math.abs(b.z - z) < b.d / 2,
  )!;
  const facing = block.front === "north" ? -1 : 1;
  const point = (u: number, v: number): Vec3 => [block.x + facing * u, 0, block.z + facing * v];
  return {
    kind,
    block,
    facing,
    point,
    id: `venue-${kind}` as const,
    label,
    detail,
    marker: [block.x, block.z] as const,
    position: point(0, block.d / 2 + 3.5),
    icon: "plaza" as const,
  };
}

export const ARCADE = hall(
  "arcade",
  -370,
  -7,
  "Cung Arcade",
  "Blok M · Dekati mesin dan kejar bintang selama 20 detik. Gratis.",
);
export const BOWLING = hall(
  "bowling",
  164,
  -451,
  "Cung Bowling",
  "SCBD · Pilih lintasan dan jatuhkan sepuluh pin dalam dua lemparan. Gratis.",
);
export const CINEMA = hall(
  "cinema",
  362,
  -7,
  "Bioskop Cung",
  "Cawang · Duduk di kursi merah untuk menonton Oyen dan Layang-Layang. Gratis.",
);
export const HALLS = [ARCADE, BOWLING, CINEMA];
export type Hall = (typeof HALLS)[number];
export const CEILING = 7.2;

export function hallAt(x: number, y: number, z: number) {
  if (y > CEILING || y < -0.3) return;
  return HALLS.find(({ block: b }) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2);
}

export const CABINETS = [-8, -4, 0, 4, 8].flatMap((x) =>
  [-6, 2].map((z) => ({ x, z, play: ARCADE.point(x, z + 1.45) })),
);
export const LANES = [-5.5, 0, 5.5].map((x) => ({ x, play: BOWLING.point(x, 5.6) }));
export const SCREEN = { x: 0, y: 3.7, z: -12.7, w: 10.4, h: 5.85 };
export const CINEMA_SEATS = [-3, 0, 3, 6].flatMap((z, row) =>
  [-6, -4.8, -3.6, -2.4, 2.4, 3.6, 4.8, 6].map((x, col) => {
    const code = String.fromCharCode(65 + row) + (col + 1);
    const id = "cinema-" + code;
    return {
      id,
      benchId: id,
      label: "Kursi " + code,
      position: CINEMA.point(x, z),
      radius: 1.65,
      yaw: Math.PI,
      seatHeight: 0.49,
    };
  }),
);
