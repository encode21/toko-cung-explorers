import type { BedPose } from "../home/interaction-layout.ts";
import type { RemoteState } from "../../net/net-store.ts";
import { DECK_Y, SUITE, SX, SZ, VILLAS, inSeribu } from "./model.ts";

// Mattress centers in villa coordinates. The headboards face local -X.
const standard = [{ x: -2.46, y: 0, z: 0.48 }] as const;
const suite = [
  { x: -8.45, y: 0, z: 4.35 },
  { x: -8.45, y: SUITE.upperY, z: -2.6 },
] as const;

export function resortBeds(deluxe: boolean) {
  return deluxe ? suite : standard;
}

type Point = [number, number, number];
const dimensions = { halfWidth: 1.08, halfDepth: 1.12, top: 0.79 };
const pillowOffset = 0.48;
export const RESORT_BEDS = VILLAS.flatMap((villa) => {
  // Each villa is turned a quarter turn towards its walkway.
  const side = villa.x < 24 ? 1 : -1;
  return resortBeds(villa.deluxe).map(({ x, y, z }) => {
    const cx = SX + villa.x + side * z;
    const cy = DECK_Y + y;
    const cz = SZ + villa.z - side * x;
    const yaw = side > 0 ? Math.PI : 0;
    const label = villa.deluxe ? (y ? "Suite Senja · Lt. 2" : "Suite Senja · Lt. 1") : "Vila Laut";
    const pillows = [-pillowOffset, pillowOffset].map((offset): BedPose => {
      const point = (across: number, up: number, along: number): Point => [
        cx - side * (offset + across),
        cy + up,
        cz - side * along,
      ];
      return {
        label,
        yaw,
        dimensions,
        point,
        position: point(0, 0, 0),
        // Keep the wake-up position clear of the nightstands on both sides.
        access: [point(0, 0, dimensions.halfDepth + 0.56)],
      };
    });
    return { cx, cy, cz, side, pillows };
  });
});

type Peer = Pick<RemoteState, "anim" | "x" | "y" | "z">;

function onPillow(peer: Peer, bed: BedPose) {
  const [x, y, z] = bed.position;
  return (
    peer.anim === "LieDown" &&
    Math.abs(peer.y - y - dimensions.top - 0.84) < 0.38 &&
    Math.abs(peer.z - z) < 0.75 &&
    Math.abs(peer.x - x) < 0.53
  );
}
export function restingInVilla(peer: Peer) {
  return (
    peer.anim === "LieDown" &&
    inSeribu(peer.x, peer.z) &&
    RESORT_BEDS.some(({ pillows }) => pillows.some((bed) => onPillow(peer, bed)))
  );
}

export function nearbyResortBed([x, y, z]: Readonly<Point>, peers: Iterable<Peer>) {
  if (!inSeribu(x, z)) return undefined;
  for (const { cx, cy, cz, side, pillows } of RESORT_BEDS) {
    const dx = x - cx,
      dz = z - cz;
    if (Math.abs(y - (cy + 0.83)) > 0.94 || side * dz > 1.04 || Math.hypot(dx, dz) > 2.26) continue;
    // A double bed has a spot for each pillow. Prefer the side the player approached.
    const sleeping = Array.from(peers);
    const first = side * dx > 0 ? 0 : 1;
    return [pillows[first]!, pillows[1 - first]!].find(
      (bed) => !sleeping.some((p) => onPillow(p, bed)),
    );
  }
  return undefined;
}
