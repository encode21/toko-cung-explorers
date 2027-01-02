import { CAFE_SEATS } from "../mall/layout.ts";
import { CINEMA_SEATS, FOYER_SEATS } from "../entertainment/layout.ts";
import { TOURING_BENCHES } from "../touring/benches.ts";
import { LAUNCH_SEATS } from "../touring/launch.ts";
import { GBK_BENCHES } from "./gbk-trees.ts";
import { PARK_BENCHES } from "./pocket-parks.ts";
import { VISITOR_PARKING } from "./jakarta.ts";
import { VENUE_BENCHES } from "../venues/seats.ts";
import { HALTE_JPO_ZONES } from "./halte-jpo.ts";
import { LOUNGE_SEATS, CONCERT_SEATS } from "../club/venue-layout.ts";
import type { Vec3 } from "./layout";
import {
  BUILDING_LOTS,
  buildingBounds,
  ROADS,
  DRIVEWAYS,
  PARKING,
  contains,
} from "./outdoor-layout.ts";

/** Top of the horizontal wooden seat slats. */
export const BENCH_SEAT_Y = 0.51;
/** Titik duduk di ruang lokal bangku (papan, sedikit maju dari sandaran). */
export const BENCH_SEAT_LOCAL = { x: 0, z: 0.02 };
/**
 * Offset pantat Sit di atas avatar-root. Clip Sit menurunkan hips ke ~0.32;
 * kontak duduk sedikit di bawah hips.
 */
export const SIT_CONTACT_LOCAL_Y = 0.36;
/** Offset visual avatar di bawah pusat capsule pemain. */
export const PLAYER_VISUAL_DROP = 0.83;

/** Bangku duduk di trotoar — posisi seat + rotasi menghadap. */
export interface BenchSpot {
  id: string;
  label: string;
  /** Titik acuan bangku (dunia). */
  position: Vec3;
  /** Yaw bangku (0 = menghadap +Z). */
  yaw: number;
  radius: number;
  seatHeight?: number;
  standDistance?: number;
  /** Floor-level dismount anchor when the space directly in front is occupied. */
  standPosition?: Vec3;
  /** Physical two-person bench containing this individual seat. */
  benchId?: string;
}

/** Pose rigid-body agar pantat Sit mendarat di papan bangku. */
export function benchSitPose(bench: BenchSpot, rig: "base" | "explorer" = "base") {
  // The Explorer Sit clip has a lower hip contact than the collectible/base rig.
  // Fit it to the new city slats without changing existing venue or mountain seats.
  const fitExplorer = Boolean(bench.benchId) && rig === "explorer";
  const lx = BENCH_SEAT_LOCAL.x;
  const lz = BENCH_SEAT_LOCAL.z + (fitExplorer ? 0.04 : 0);
  const contactY = SIT_CONTACT_LOCAL_Y - (fitExplorer ? 0.14 : 0);
  const c = Math.cos(bench.yaw);
  const s = Math.sin(bench.yaw);
  return {
    x: bench.position[0] + lx * c + lz * s,
    y: bench.position[1] + (bench.seatHeight ?? BENCH_SEAT_Y) - contactY + PLAYER_VISUAL_DROP,
    z: bench.position[2] - lx * s + lz * c,
    yaw: bench.yaw,
  };
}

/** World heights that a seated body fits itself to. */
export const surfaceOf = ({ position: [, y], seatHeight = BENCH_SEAT_Y }: BenchSpot) => ({
  top: y + seatHeight,
  floor: y,
});

export const CITY_BENCHES: BenchSpot[] = [
  {
    id: "bench-front-left",
    label: "Bangku depan toko",
    position: [-4.2, 0, 12.2],
    yaw: Math.PI,
    radius: 1.8,
  },
  {
    id: "bench-front-right",
    label: "Bangku depan toko",
    position: [4.2, 0, 12.2],
    yaw: Math.PI,
    radius: 1.8,
  },
  ...[88, 124].flatMap((x) =>
    [70, 104].map((z): BenchSpot => ({
      id: `bench-park-${x}-${z}`,
      label: "Bangku taman",
      position: [x === 88 && z === 104 ? 94 : x, 0, z],
      yaw: Math.PI,
      radius: 1.7,
    })),
  ),
];

/** Physical furniture centers used by scenery, ground shadows and clearance checks. */
// The club furniture has one player anchor and room for a companion. Claim it while sipping.
const clubSeats = LOUNGE_SEATS.map((seat) => ({ ...seat, benchId: seat.id }));
export const BENCHES: BenchSpot[] = [...clubSeats, ...CONCERT_SEATS, ...CITY_BENCHES];

/** Each shared bench has two independent interaction anchors. Existing seat IDs stay valid. */
export const BENCH_SEATS: BenchSpot[] = [
  ...CINEMA_SEATS,
  ...FOYER_SEATS,
  ...CAFE_SEATS,
  ...clubSeats,
  ...CONCERT_SEATS,
  ...LAUNCH_SEATS,
  ...[
    ...CITY_BENCHES,
    ...PARK_BENCHES,
    ...VENUE_BENCHES,
    ...GBK_BENCHES,
    ...TOURING_BENCHES,
  ].flatMap((bench) =>
    [-0.48, 0.48].map((offset, index): BenchSpot => ({
      ...bench,
      id: index === 0 ? bench.id : `${bench.id}-2`,
      benchId: bench.id,
      position: [
        bench.position[0] + Math.cos(bench.yaw) * offset,
        bench.position[1],
        bench.position[2] - Math.sin(bench.yaw) * offset,
      ],
    })),
  ),
];

/**
 * Pohon hanya di luar ROADS / DRIVEWAYS / PARKING.
 * Driveway delivery = rect(13, 15.3, 24, 4.6) → jangan taruh pohon di x≈1–25, z≈13–17.6.
 */
const treeCandidates: { x: number; z: number; scale: number; seed: number }[] = [
  // Apron depan toko — barat (luar jalur delivery)
  { x: -20, z: 12.6, scale: 1, seed: 0 },
  { x: -13, z: 12.4, scale: 0.92, seed: 1 },
  { x: -16, z: 11.8, scale: 0.8, seed: 2 },
  // Trotoar utara Jalan Utama 4 lajur (z 26.4–28.4); halte + tangga JPO ada di x −9…7.
  { x: -16, z: 27.6, scale: 0.95, seed: 5 },
  { x: 9, z: 27.6, scale: 0.88, seed: 0 },
  { x: 16, z: 27.6, scale: 1.05, seed: 1 },
  ...[-54, -42, 34, 46, 57].flatMap((x, i) =>
    [-1, 1].map((side) => ({
      // Shift the former Principal tree to the edge of the mosque forecourt.
      x: x === 34 && side === 1 ? 29 : x,
      // Keep the western advertisement's approach clear of the nearest canopy.
      z: 20 + side * 7.6 + (x === -42 && side === 1 ? 1.8 : 0),
      scale: 0.9 + (i % 3) * 0.07,
      seed: 10 + i,
    })),
  ),
  ...[-48, -37, -22, -7, 5, 35, 48].flatMap((z, i) =>
    [-1, 1].map((side) => ({
      // Set this tree back into the verge, away from the Kampung ad's sightline.
      x: -30 + side * 4.85 - (z === -7 && side === -1 ? 1.8 : 0),
      // Keep the opposite canopy out of the chase camera as it faces Bengkel Jaya.
      z: z === -22 && side === -1 ? -24.1 : z,
      scale: 0.85 + (i % 3) * 0.08,
      seed: 20 + i,
    })),
  ),
  ...[83, 110, 123].map((x, i) => ({ x, z: 27.6, scale: 1, seed: 30 + i })),
];
const treeExclusions = [
  ...ROADS,
  ...DRIVEWAYS,
  ...PARKING,
  ...VISITOR_PARKING.map(({ access }) => access),
  ...HALTE_JPO_ZONES,
  ...BUILDING_LOTS.map((lot) => buildingBounds(lot)),
];
export const TREE_SPOTS = treeCandidates.filter(
  (tree) => !treeExclusions.some((zone) => contains(zone, tree, -0.3)),
);
