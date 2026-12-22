import {
  BEACH_BOUNDS,
  CITY_BEACH_BOUNDS,
  CITY_WATERLINE,
  beachFloorY,
  coastDistance,
} from "../swimming/model.ts";
import { BERTHS, FISHING_DECKS, FISHING_RAILS } from "./pier-layout.ts";

// The short wooden jetty in SwimmingBeach uses the same standing height as the main dock.
const jetty = { x: -556, z: -27.8, width: 2.2, depth: 7 };
const decks = [...FISHING_DECKS, jetty];
const deckAt = (x: number, z: number, padding = 0) =>
  decks.find(
    (d) => Math.abs(x - d.x) <= d.width / 2 + padding && Math.abs(z - d.z) <= d.depth / 2 + padding,
  );

// Keep in sync with WorldFishing::onCoast. Never treat the sea under a deck as a fishing spot.
export function coastalSpot(p: readonly number[]) {
  const x = p[0]!,
    y = p[1]!,
    z = p[2]!;
  if (
    x < BEACH_BOUNDS.minX ||
    x > BEACH_BOUNDS.maxX ||
    z < BEACH_BOUNDS.minZ ||
    z > BEACH_BOUNDS.maxZ
  )
    return null;
  const deck = deckAt(x, z);
  if (deck) {
    const edge = Math.min(
      deck.width / 2 - Math.abs(x - deck.x),
      deck.depth / 2 - Math.abs(z - deck.z),
    );
    if (edge > 2.4 || x > -541.5 || Math.abs(y - 1.03) >= 0.55) return null;
    return deck === jetty ? "Pantai Cung" : "Dermaga Cung";
  }
  // The inland seam where the headland joins the city has distance zero too.
  if (
    x >= CITY_BEACH_BOUNDS.maxX - 1 &&
    z > CITY_BEACH_BOUNDS.minZ + 1 &&
    z < CITY_BEACH_BOUNDS.maxZ - 1
  )
    return null;
  const d = coastDistance(x, z);
  if (d < -1 || d > 4.7 || Math.abs(y - (beachFloorY(x, z) + 0.83)) >= 0.55) return null;
  return "Pantai Cung";
}

function outward(x: number, z: number) {
  const deck = deckAt(x, z);
  if (deck === jetty) return Math.PI;
  if (!deck) {
    // The gradient follows the rounded corners and points diagonally out of sheltered coves.
    return Math.atan2(
      coastDistance(x + 0.2, z) - coastDistance(x - 0.2, z),
      coastDistance(x, z + 0.2) - coastDistance(x, z - 0.2),
    );
  }
  let closest = Infinity,
    yaw = Math.PI;
  for (const [ax, az, bx, bz] of FISHING_RAILS) {
    const dx = Math.max(Math.min(ax, bx) - x, 0, x - Math.max(ax, bx));
    const dz = Math.max(Math.min(az, bz) - z, 0, z - Math.max(az, bz));
    const dist = dx * dx + dz * dz;
    if (dist <= closest) {
      closest = dist;
      yaw = ax === bx ? (ax < deck.x ? -Math.PI / 2 : Math.PI / 2) : az < deck.z ? Math.PI : 0;
    }
  }
  return yaw;
}

function openWater(x: number, z: number) {
  return (
    coastDistance(x, z) > CITY_WATERLINE + 1 &&
    !deckAt(x, z, 1) &&
    !(Math.abs(x + 571) < 2.6 && Math.abs(z + 46) < 9) &&
    !BERTHS.some(
      (b) => Math.abs(x - b.x) < (b.model === "besar" ? 2.7 : 1.8) && Math.abs(z - b.z) < 4.5,
    )
  );
}

// Try the natural direction first. In the narrow channels, angle away from adjacent decks and hulls.
const angles = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8];
export function coastalCast(x: number, z: number) {
  const normal = outward(x, z);
  for (const step of angles) {
    const yaw = normal + (step * Math.PI) / 8;
    const dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    for (const distance of [7, 8.5, 5.5, 10]) {
      if (openWater(x + dx * distance, z + dz * distance)) return { yaw, distance };
    }
  }
  return { yaw: normal, distance: 7 };
}
