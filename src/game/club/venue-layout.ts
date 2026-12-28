/** Indoor club and open-air concert share the existing music session. */
export const VENUE_FLOOR = -14;
export const CONCERT_CENTER = 41;
export const VENUE_ENTRANCE = [22, 0, 30.6] as const;
export const VENUE_DESTINATIONS = [
  {
    id: "venue-club",
    label: "Cung Underground",
    position: VENUE_ENTRANCE,
    detail: "DJ, dance floor & lounge",
  },
  {
    id: "venue-concert",
    label: "Cung Live · Arena konser",
    position: [41, 0, 10],
    detail: "Panggung terbuka · layar, bangku & pasar kuliner",
  },
] as const;
export type VenueId = (typeof VENUE_DESTINATIONS)[number]["id"];
// Both levels are measured from the sunken dance floor of the club model.
export const CLUB_MAIN_Y = 1.69;
export const CLUB_UPPER_Y = 6.05;
const mainFloor = VENUE_FLOOR + CLUB_MAIN_Y;
const upperFloor = VENUE_FLOOR + CLUB_UPPER_Y;
export interface ClubSeat {
  id: string;
  label: string;
  position: [number, number, number];
  yaw: number;
  radius: number;
  style: "sofa" | "stool" | "chair";
  seatHeight: number;
  standDistance?: number;
  standPosition?: [number, number, number];
}
export const LOUNGE_SEATS: ClubSeat[] = [
  // Sit off-centre so the avatar's legs and stand-up path clear each round table.
  ...[-1, 1].flatMap((side) =>
    [-7.65, -3.76, 0.29, 4.31].map((z, i): ClubSeat => ({
      id: `club-seat-${side}-${i}`,
      label: "Sofa lounge",
      position: [side * 9.98, VENUE_FLOOR, z + 0.76],
      yaw: (-side * Math.PI) / 2,
      radius: 1.4,
      style: "sofa",
      seatHeight: 0.39,
      standPosition: [side * 8.85, VENUE_FLOOR, z + 1.32],
    })),
  ),
  // The paired armchairs face each other across a table. Stand into the aisle
  // on the open side of the group, away from the glass rail around the pit.
  ...[-1, 1].flatMap((side) =>
    [-7.27, -4.26, -1.98, 0.79, 3.29, 6.06].map((z, i): ClubSeat => ({
      id: `club-gallery-${side < 0 ? "left" : "right"}-${i}`,
      label: "Kursi lounge",
      position: [side * 11.71, mainFloor, z],
      yaw: i % 2 ? Math.PI : 0.07,
      radius: 1.27,
      style: "chair",
      seatHeight: 0.36,
      standPosition: [side * 12.89, mainFloor, z],
    })),
  ),
  ...[-8.43, -6.08, -2.66, -0.31, 3.04, 5.7].map((x, i): ClubSeat => ({
    id: `club-rear-${i}`,
    label: "Kursi lounge",
    position: [x, mainFloor, 12],
    yaw: i % 2 ? -Math.PI / 2 : 1.42,
    radius: 1.35,
    style: "chair",
    seatHeight: 0.36,
    standPosition: [x, mainFloor, 13.2],
  })),
  ...[-0.49, 1.8, 4.06, 6.21].map((x, i): ClubSeat => ({
    id: `club-bar-${i}`,
    label: "Kursi mini bar",
    position: [x, mainFloor, 15.29],
    yaw: 0,
    radius: 1.2,
    style: "stool",
    seatHeight: 0.89,
    standDistance: -1.05,
  })),
  // The four upstairs stools follow the curved counter.
  ...(
    [
      [-4.15, 17.45, 0.94],
      [-2.96, 16.2, 0.43],
      [2.6, 16.36, -0.46],
      [4.02, 17.82, -0.83],
    ] as const
  ).map(([x, z, yaw], i): ClubSeat => ({
    id: `club-upper-${i}`,
    label: "Kursi bar balkon",
    position: [x, upperFloor, z],
    yaw,
    radius: 1.2,
    style: "stool",
    seatHeight: 0.85,
    standDistance: -1.05,
  })),
  // Each U-shaped booth has an open aisle between the table and the curtains.
  ...[-1, 1].flatMap((side, row) =>
    [-1.25, 5.66, 12.55].map((z, i): ClubSeat => ({
      id: `club-upper-sofa-${row * 3 + i}`,
      label: "Sofa balkon",
      position: [side * 13.48, upperFloor, z - 2.06],
      yaw: 0,
      radius: 2.7,
      style: "sofa",
      seatHeight: 0.45,
      standPosition: [side * 11.65, upperFloor, z - 0.2],
    })),
  ),
];
// A shallow fan leaves the sightline and the queue in front of each stall open.
// The first seat of each pair keeps its historical id.
export const CONCERT_BENCHES = [-1, 1].flatMap((side) =>
  [3.65, 6.35, 9.05].map((z, i) => {
    const offset = side * (6.65 + 0.74 * i);
    return {
      id: `concert-seat-${side}-${i}`,
      x: CONCERT_CENTER + offset,
      z,
      yaw: Math.atan2(-offset, -8.35 - z),
    };
  }),
);
export const CONCERT_SEATS = CONCERT_BENCHES.flatMap(({ id, x, z, yaw }) =>
  [-0.52, 0.52].map((dx, i) => ({
    id: i ? id + "-2" : id,
    benchId: id,
    label: "Bangku arena konser",
    position: [x + dx * Math.cos(yaw), 0, z - dx * Math.sin(yaw)] as [number, number, number],
    yaw,
    radius: 1.5,
    seatHeight: 0.55,
  })),
);
const clubSeats = new Map(LOUNGE_SEATS.map((seat) => [seat.id, seat]));
export function clubSeatById(id?: string | null) {
  return id ? clubSeats.get(id) : undefined;
}
export function isClubSeat(id: string | null | undefined): id is string {
  return !!clubSeatById(id);
}

export function canDrink(game: {
  sitting: boolean;
  sittingBenchId: string | null;
  playerPos: readonly number[];
}) {
  return game.sitting ? isClubSeat(game.sittingBenchId) : atBar(game.playerPos);
}

export function atBar(position: readonly number[]) {
  const x = position[0]!,
    floor = position[1]! - 0.83,
    z = position[2]!;
  if (Math.abs(floor - mainFloor) < 1) return x >= -1.9 && x <= 8.6 && z >= 13.7 && z <= 15.85;
  if (Math.abs(floor - upperFloor) >= 1) return false;
  const distance = Math.hypot(x + 0.25, z - 20.15);
  return distance >= 4.2 && distance <= 6.2;
}
export function inConcert(x: number) {
  return x >= 27 && x <= 55;
}

export function atConcert(p: readonly number[]) {
  return inConcert(p[0]!) && p[1]! > -2 && p[2]! >= -14 && p[2]! <= 12;
}
