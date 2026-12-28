import type { BedPose } from "../home/interaction-layout.ts";
import type { RemoteState } from "../../net/net-store.ts";
import { DECK_Y, inSeribu, SUITE, SX, VILLAS } from "./model.ts";

// Local coordinates on the flat sand. The foot of each sunbed points along local −Z.
export const SUNSHADES = [
  { x: -60, z: 16, yaw: 1.14 },
  { x: -54.5, z: 39.5, yaw: 2.38 },
  { x: -38, z: 48.5, yaw: 2.88 },
  { x: -17, z: 49, yaw: -2.98 },
  { x: 26.5, z: 33.5, yaw: -2.44 },
  { x: 41.5, z: 7, yaw: -2.11 },
  { x: 2, z: -26, yaw: 1.34 },
] as const;

export const SUNBEDS = SUNSHADES.flatMap(({ x, z, yaw }) =>
  [-0.82, 0.82].map((offset) => ({
    x: x + Math.cos(yaw) * offset,
    z: z - Math.sin(yaw) * offset,
    yaw,
    side: Math.sign(offset),
  })),
);

// In villa space the glass is just beyond the feet, so stand up on the open side.
export function terraceBeds(width: number) {
  return [-1, 1].map((side) => ({
    x: side * (width / 2 - 1.44),
    z: 1.36 - width / 2,
    side,
  }));
}
export const SPA_BEDS = [4.88, 6.26].map((x) => ({ x, z: -5.57 }));

type Point = [number, number, number];
type Peer = Pick<RemoteState, "anim" | "x" | "y" | "z">;
type Lounger = BedPose & { camera: Point; place: "beach" | "terrace" | "spa" };

function lounger(
  place: Lounger["place"],
  x: number,
  z: number,
  yaw: number,
  outside: number,
): Lounger {
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const point = (u: number, h: number, v: number): Point => [
    x + u * cos + v * sin,
    DECK_Y + h,
    z - u * sin + v * cos,
  ];
  const spa = place === "spa";
  return {
    place,
    label: spa ? "Kursi spa" : "Kursi santai",
    yaw,
    position: point(0, 0, 0),
    point,
    dimensions: {
      halfWidth: spa ? 0.47 : place === "terrace" ? 0.455 : 0.365,
      halfDepth: spa ? 1.065 : place === "terrace" ? 1.03 : 1,
      top: spa ? 0.52 : place === "terrace" ? 0.46 : 0.435,
    },
    access: [spa ? point(0, 0, 1.63) : point(outside * 0.99, 0, 0)],
    // Look from the foot on the beach to keep nearby palm trunks clear of the camera.
    camera: spa
      ? point(-1.58, 2.54, 2.51)
      : place === "beach"
        ? point(outside * 1.46, 2.25, 2.89)
        : point(outside * 2.97, 2.21, 1.04),
  };
}

export const LOUNGERS: Lounger[] = [
  ...SUNBEDS.map(({ x, z, yaw, side }) => lounger("beach", SX + x, z, yaw + Math.PI, -side)),
  ...VILLAS.flatMap((villa) => {
    const dir = villa.x < 24 ? 1 : -1;
    const yaw = (dir * Math.PI) / 2;
    const terrace = terraceBeds(villa.deluxe ? SUITE.span : 9).map(({ x, z, side }) =>
      lounger("terrace", SX + villa.x + dir * z, villa.z - dir * x, yaw + Math.PI, -side),
    );
    if (villa.deluxe)
      for (const { x, z } of SPA_BEDS)
        terrace.push(lounger("spa", SX + villa.x + dir * z, villa.z - dir * x, yaw, 0));
    return terrace;
  }),
];

export function isLounger(bed: BedPose): bed is Lounger {
  return "place" in bed && "camera" in bed;
}

function onCushion({ position: [cx, , cz] }: Lounger, x: number, z: number) {
  return (x - cx) ** 2 + (z - cz) ** 2 < 0.52 ** 2;
}

// Both local and remote players use the network's LieDown pose. Only tilt on these cushions.
export function onLounger(x: number, feetY: number, z: number) {
  return (
    Math.abs(feetY - DECK_Y - 0.41) < 0.23 &&
    inSeribu(x, z) &&
    LOUNGERS.some((spot) => onCushion(spot, x, z))
  );
}

export function nearbyLounger([x, y, z]: Readonly<Point>, peers: Iterable<Peer>) {
  if (!inSeribu(x, z) || y < DECK_Y + 0.47 || y > DECK_Y + 1.54) return;
  let nearest: Lounger | undefined;
  let distance = Infinity;
  let sleepers: Peer[] | undefined;
  for (const spot of LOUNGERS) {
    const dx = x - spot.position[0],
      dz = z - spot.position[2];
    const d = dx * dx + dz * dz;
    if (d > 1.98 ** 2 || d >= distance) continue;
    const along = dx * Math.sin(spot.yaw) + dz * Math.cos(spot.yaw);
    const across = dx * Math.cos(spot.yaw) - dz * Math.sin(spot.yaw);
    if (Math.abs(across) > 1.35 || (spot.place === "terrace" && along > 1.27)) continue;
    sleepers ??= Array.from(peers).filter(
      (p) => p.anim === "LieDown" && Math.abs(p.y - (DECK_Y + 1.3)) < 0.38,
    );
    if (sleepers.some((p) => onCushion(spot, p.x, p.z))) continue;
    nearest = spot;
    distance = d;
  }
  return nearest;
}
