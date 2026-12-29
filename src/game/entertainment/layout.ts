import { JAKARTA_BLOCKS, SIDEWALK_Y } from "../world/jakarta.ts";
import type { Vec3 } from "../world/layout";

// Anchor to a point inside each existing lot. Procedural block IDs change when other streets grow.
function hall<K extends string>(kind: K, x: number, z: number, label: string, detail: string) {
  const block = JAKARTA_BLOCKS.find(
    (b) => Math.abs(b.x - x) < b.w / 2 && Math.abs(b.z - z) < b.d / 2,
  )!;
  const facing = block.front === "north" ? -1 : 1;
  const point = (u: number, v: number): Vec3 => [block.x + facing * u, 0, block.z + facing * v];
  const front = (offset: number): Vec3 => [
    block.x,
    0.85,
    block.z + facing * (block.d / 2 + offset),
  ];
  return {
    kind,
    entryMarker: front(1.25),
    entryWalkTo: front(0.43),
    exitMarker: front(-1.5),
    exitWalkTo: front(-0.73),
    roomSpawn: front(-4.25),
    cityReturn: [block.x, 0.83 + SIDEWALK_Y, block.z + facing * (block.d / 2 + 3.5)] as Vec3,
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
  "Cawang · Lewati lobi, masuk Studio 01 atau 02 dan duduk di kursi merah. Oyen dan Layang-Layang diputar gratis.",
);
export const HALLS = [ARCADE, BOWLING, CINEMA];
export type Hall = (typeof HALLS)[number];
export const CEILING = 7.2;

export function hallAt(x: number, y: number, z: number) {
  if (y > CEILING || y < -0.3) return;
  return HALLS.find(({ block: b }) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2);
}

// Keep returns and saved sidewalk positions at the door even when they are between navigation nodes.
export function hallSidewalkAt(x: number, y: number, z: number) {
  if (y < 0 || y > 2.5) return;
  return HALLS.find(({ cityReturn, facing }) => {
    const along = (z - cityReturn[2]) * facing;
    return Math.abs(x - cityReturn[0]) < 3 && along >= -1 && along <= 3;
  });
}

export const CABINETS = [-8, -4, 0, 4, 8].flatMap((x) =>
  [-6, 2].map((z) => ({ x, z, play: ARCADE.point(x, z + 1.45) })),
);
export const LANES = [-5.5, 0, 5.5].map((x) => ({ x, play: BOWLING.point(x, 5.6) }));
// Local X runs across the lobby. Z decreases from the marquee towards the screens.
export const STUDIOS = [-1, 1] as const;
export const STUDIO_X = 6.12;
export const STUDIO_DOORS = [0.02, -11.62] as const;
export const PARTITION_X = 2.54;
export const DOOR_WIDTH = 2.14;
export const SCREEN = { y: 3.35, z: -13.18, w: 6.3, h: (6.3 * 9) / 16 };
export const ROWS = [-8.18, -6.05, -3.92, -1.79];

// Keep the original A1–D8 multiplayer IDs. Seats 1–4 are in 01, 5–8 in 02.
export const CINEMA_SEATS = ROWS.flatMap((z, row) =>
  STUDIOS.flatMap((side) =>
    [-2.4, -1.23, 1.23, 2.4].map((offset, col) => {
      const code = String.fromCharCode(65 + row) + (col + (side < 0 ? 1 : 5));
      const id = "cinema-" + code;
      return {
        id,
        benchId: id,
        label: "Kursi " + code,
        position: CINEMA.point(side * STUDIO_X + offset, z),
        radius: 1.4,
        yaw: Math.PI,
        seatHeight: 0.51 + row * 0.095,
        side,
      };
    }),
  ),
);

/** Start at eye level facing this studio's screen, then allow free look from the seat. */
export function cinemaSeatView(seat: { position: Vec3; seatHeight?: number }) {
  const [x, , seatZ] = seat.position;
  const y = 1.82 + (seat.seatHeight ?? 0.51) - 0.51;
  const z = seatZ - 0.55;
  const dx = x - (CINEMA.block.x + Math.sign(x - CINEMA.block.x) * STUDIO_X);
  const dz = z - (CINEMA.block.z + SCREEN.z);
  return { x, y, z, yaw: Math.atan2(dx, dz), pitch: Math.atan2(y - SCREEN.y, Math.hypot(dx, dz)) };
}

export const FOYER_SEATS = STUDIOS.flatMap((side) => {
  const seat = (id: string, x: number, z: number, yaw: number, standX: number) => ({
    id,
    benchId: id,
    label: "Kursi tunggu",
    position: CINEMA.point(x, z),
    yaw,
    seatHeight: 0.49,
    radius: 1.14,
    standPosition: CINEMA.point(standX, z),
  });
  return [
    ...[6.41, 7.72, 9.03].map((z, i) =>
      seat(
        `foyer-table-${side}-${i}`,
        -6.71 + side * 1.12,
        z,
        (-side * Math.PI) / 2,
        -6.71 + side * 2.15,
      ),
    ),
    ...[-4.18, -5.44, -7.72, -8.98].map((z, i) =>
      seat(`foyer-hall-${side}-${i}`, side * 2.02, z, (-side * Math.PI) / 2, side * 1.02),
    ),
  ];
});
