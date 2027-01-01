import {
  CLUB_MAIN_Y as main,
  CLUB_UPPER_Y as upper,
  LOUNGE_SEATS,
  VENUE_FLOOR,
} from "./venue-layout.ts";

// Local metres in night-dance-club.glb, relative to the lower dance floor.
// Use smooth ramps on the treads and a small set of fixed hulls instead of
// letting the capsule or camera collide with the decorative triangle mesh.
type Vec3 = [number, number, number];
export type ClubHull = { position: Vec3; half: Vec3; rotation: Vec3 };
export const STAGE_Y = 0.75;
const hulls: ClubHull[] = [];
function box(
  x: number,
  z: number,
  width: number,
  depth: number,
  bottom: number,
  top: number,
  yaw = 0,
) {
  hulls.push({
    position: [x, (top + bottom) / 2, z],
    half: [width / 2, (top - bottom) / 2, depth / 2],
    rotation: [0, yaw, 0],
  });
}
export const CLUB_STAIRS: { bottom: Vec3; top: Vec3; width: number; count: number }[] = [];
function ramp(
  x: number,
  z: number,
  width: number,
  run: number,
  start: number,
  end: number,
  count: number,
  alongX = false,
) {
  const sign = Math.sign(end - start);
  const dx = alongX ? (sign * run) / 2 : 0;
  const dz = alongX ? 0 : (sign * run) / 2;
  CLUB_STAIRS.push({
    bottom: [x - dx, Math.min(start, end), z - dz],
    top: [x + dx, Math.max(start, end), z + dz],
    width,
    count,
  });
  const angle = Math.atan((end - start) / run);
  hulls.push({
    position: [x, (start + end) / 2 - 0.08 / Math.cos(angle), z],
    half: alongX
      ? [Math.hypot(run, end - start) / 2, 0.08, width / 2]
      : [width / 2, 0.08, Math.hypot(run, end - start) / 2],
    rotation: alongX ? [0, 0, angle] : [-angle, 0, 0],
  });
}

// Pit, performance stage, steps and the rear gallery behind the exit.
box(0, 0, 21.6, 22, -0.4, 0);
box(0, -9, 8.65, 4.35, 0, STAGE_Y);
box(0, -6.2, 7.3, 1.45, 0, STAGE_Y);
box(0, -5.25, 5.25, 3.35, 0, STAGE_Y);
box(0, -3.39, 3.5, 0.38, 0, STAGE_Y);
ramp(0, -2.55, 3.1, 1.6, STAGE_Y, 0, 4);
box(0, -11.28, 21.6, 0.3, 0, upper);
box(0, 15.8, 31.5, 8.8, main - 0.35, main);
box(0, 11.39, 21.6, 0.16, 0, main + 1.35);
box(0, 20.28, 32, 0.3, main, 10.56);
box(0, 1.25, 32, 38, 10.55, 10.85);

// The upper balcony wraps an oval opening. Match the GLB's straight
// sections and four bevels per corner, including the glass guardrail.
const rim = [
  [1.92, 10.79],
  [4.33, 10.31],
  [6.38, 8.94],
  [7.75, 6.89],
  [8.23, 4.47],
] as const;
box(0, 16.55, 31.4, 7.26, upper - 0.34, upper);
box(0, -13.18, 21.6, 9.04, upper - 0.34, upper);
box(0, -17.76, 21.6, 0.24, upper, 10.56);
// The smaller viewing platform above the DJ screen has two side staircases.
const platform = 7.78;
box(0, -13.16, 6.36, 9.04, upper, platform);
box(0, -9.25, 1.88, 0.88, platform, platform + 0.85);
box(0, -8.56, 4.86, 0.32, 3.1, 5.73);
for (const side of [-1, 1]) {
  ramp(
    side * 4.7,
    -16.16,
    3,
    3.2,
    side < 0 ? upper : platform,
    side < 0 ? platform : upper,
    7,
    true,
  );
  box(side * 4.66, -14.59, 3.04, 0.12, upper, platform);
  box(side * 2, -11, 0.9, 0.95, platform, platform + 1.7);
  box(0, 2.13 + side * 10.86, 4, 0.13, upper, upper + 1.34);
  box(side * 8.3, 2.13, 0.14, 9, upper, upper + 1.34);
  box(side * 12, 2.13, 7.56, 21.6, upper - 0.34, upper);
  box(side * 13.28, -9.9, 5, 2.52, upper - 0.34, upper);
  for (const end of [-1, 1]) {
    for (let i = 1; i < rim.length; i++) {
      const [x0, z0] = rim[i - 1]!,
        [x1, z1] = rim[i]!;
      const dx = x1 - x0,
        dz = z1 - z0;
      box(
        (side * (x0 + x1)) / 2,
        2.13 + (end * (z0 + z1)) / 2,
        Math.hypot(dx, dz) + 0.08,
        0.16,
        upper - 0.34,
        upper + 1.34,
        Math.atan2(-end * dz, side * dx),
      );
      box(
        (side * (x0 + x1)) / 2,
        2.13 + (end * (10.79 + z1)) / 2,
        dx,
        10.79 - z1,
        upper - 0.34,
        upper,
      );
    }
  }
  // Main gallery, side rails and stairs leading up from the dance floor.
  box(side * 13.28, 0.16, 5, 22.56, main - 0.34, main);
  box(side * 10.87, -1.6, 0.16, 19.1, 0, main + 1.35);
  box(side * 15.86, 1.2, 0.28, 38, main, 10.56);
  box(side * 14.88, -7.47, 1.38, 3.95, upper, upper + 2.81);
  ramp(side * 9.19, 9.48, 3.04, 3.24, side < 0 ? main : 0, side < 0 ? 0 : main, 7, true);
  box(side * 9.2, 7.9, 3.2, 0.1, 0, main);
  // Switchback: enter from the outer aisle, turn on the landing, return
  // down the inner aisle onto the balcony. Leave both doorways open.
  box(side * 14.45, -11.95, 2.55, 1.72, main - 0.35, main);
  ramp(side * 14.45, -13.94, 2.52, 2.62, main + 1.5, main, 6);
  box(side * 13.23, -16.42, 5.06, 2.56, main + 1.15, main + 1.5);
  ramp(side * 12, -13.12, 2.42, 4.06, main + 1.5, upper, 12);
  box(side * 13.22, -13.15, 0.11, 4.12, main, upper + 0.5);
  box(side * 12, -11.23, 2.4, 0.18, main, upper - 0.13);
  box(side * 10.65, -14.4, 0.24, 6.65, main, 10.56);
  box(side * 13.24, -17.76, 5.1, 0.24, main, 10.56);
  // The low ceiling above the outer flight continues over the landing to the back wall.
  box(side * 14.42, -14.4, 2.56, 6.54, upper - 0.34, upper);
  box(side * 14.48, -11.23, 2.6, 0.2, main + 3, 10.56);
  box(side * 12, -11.23, 2.4, 0.18, upper + 3, 10.56);
  // Booth seating and the round tables along the sunken lounge.
  for (const z of [-7.65, -3.76, 0.29, 4.31]) {
    box(side * 10.2, z, 1.27, 3.1, 0, 1.08);
    box(side * 8.68, z, 0.97, 0.97, 0, 0.57);
  }
  for (const z of [-1.25, 5.66, 12.55]) box(side * 14.17, z, 3.05, 5.72, upper, upper + 1.1);
  for (const z of [-5.72, -0.54, 4.72]) box(side * 11.69, z, 1.28, 4.05, main, main + 1.05);
}
// Bar counters, stools, gallery seating, arcade machines and service walls.
box(3.5, 16.16, 10.78, 0.9, main, main + 1.3);
box(-3.97, 18.03, 0.35, 4.22, main, main + 1.16);
box(12.2, 16.7, 7.1, 6.98, main, upper);
box(-9.4, 19.53, 8.25, 1.55, main, main + 2.81);
for (const x of [-7.3, -1.49, 4.37]) box(x, 12.03, 3.9, 1.31, main, main + 1.05);
box(-0.22, 18.54, 5.2, 3.24, upper, upper + 1.17);
for (const side of [-1, 1]) {
  box(side * 3.23 - 0.24, 19, 1.66, 2.45, upper, upper + 1.17, side * 0.78);
  box(side * 8.5, 19.56, 1.15, 1.38, upper, upper + 2.8);
}
for (const seat of LOUNGE_SEATS) {
  if (seat.style !== "stool") continue;
  const [x, y, z] = seat.position;
  box(x, z, 0.44, 0.44, y - VENUE_FLOOR, y - VENUE_FLOOR + seat.seatHeight);
}

export const CLUB_HULLS: readonly ClubHull[] = hulls;
