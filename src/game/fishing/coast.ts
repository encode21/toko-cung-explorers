import {
  BEACH_BOUNDS,
  CITY_BEACH_BOUNDS,
  CITY_WATERLINE,
  beachFloorY,
  coastDistance,
} from "../swimming/model.ts";
import { BERTHS, FISHING_DECKS, FISHING_RAILS } from "./pier-layout.ts";
import {
  DECK_Y,
  inSeribu,
  LAGOONS,
  SERIBU_BOATS,
  SERIBU_DECKS,
  seribuFloorY,
  shoreDistance,
  SX,
  SZ,
} from "../seribu/model.ts";
import { useJetSki } from "../seribu/jet-ski-ride.ts";
import { nearSeribuJetSki } from "../seribu/jet-ski-docks.ts";
import { nearSeribuYacht } from "../seribu/yacht-dock.ts";
import { nearMooredSpeedboat } from "../seribu/speedboat-docks.ts";

// The short wooden jetty in SwimmingBeach uses the same standing height as the main dock.
const jetty = { x: -556, z: -27.8, width: 2.2, depth: 7 };
const decks = [...FISHING_DECKS, jetty];
const deckAt = (x: number, z: number, padding = 0) =>
  (inSeribu(x, z) ? SERIBU_DECKS : decks).find(
    (d) => Math.abs(x - d.x) <= d.width / 2 + padding && Math.abs(z - d.z) <= d.depth / 2 + padding,
  );

// Only the eastern pond has a fishing bank. The other ovals form the resort pool.
const [pondX, pondZ, rx, rz] = LAGOONS[3]!;
function onPondBank(x: number, z: number) {
  const dx = x - SX - pondX,
    dz = z - SZ - pondZ;
  return Math.hypot(dx / rx, dz / rz) >= 1 && Math.hypot(dx / (rx + 2), dz / (rz + 2)) <= 1;
}

// Mirrors WorldFishing::onCoast and WorldSeribu::fishingSpot. Never fish under a deck.
export function coastalSpot(p: readonly number[]) {
  const x = p[0]!,
    y = p[1]!,
    z = p[2]!;
  if (inSeribu(x, z)) {
    const d = shoreDistance(x, z);
    if (d < -3.5)
      return onPondBank(x, z) && Math.abs(y - (DECK_Y + 0.83)) < 0.55 ? "Kolam Pancing" : null;
    const deck = deckAt(x, z);
    if (deck) {
      // The wide platforms carry villas. Only fish from the connecting piers.
      if (Math.min(deck.width, deck.depth) > 5 || Math.abs(y - (DECK_Y + 0.83)) >= 0.55)
        return null;
    } else if (d > 1.5 || Math.abs(y - (seribuFloorY(x, z) + 0.83)) >= 0.55) return null;
    return "Kepulauan Seribu";
  }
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
    const distance = inSeribu(x, z) ? shoreDistance : coastDistance;
    return Math.atan2(
      distance(x + 0.2, z) - distance(x - 0.2, z),
      distance(x, z + 0.2) - distance(x, z - 0.2),
    );
  }
  if (inSeribu(x, z)) {
    const dx = x - deck.x,
      dz = z - deck.z;
    if (deck.width / 2 - Math.abs(dx) < deck.depth / 2 - Math.abs(dz))
      return dx < 0 ? -Math.PI / 2 : Math.PI / 2;
    return dz < 0 ? Math.PI : 0;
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

function mooredBoatAt(x: number, z: number) {
  return (
    nearMooredSpeedboat(x, z) ||
    nearSeribuYacht(x, z) ||
    nearSeribuJetSki(x, z, useJetSki.getState().parked) ||
    SERIBU_BOATS.some((b) => Math.abs(x - b.x) < 2.2 && Math.abs(z - b.z) < 5.3)
  );
}

function openWater(x: number, z: number) {
  if (mooredBoatAt(x, z) || deckAt(x, z, 1)) return false;
  if (inSeribu(x, z)) return shoreDistance(x, z) > 1.5;
  return (
    coastDistance(x, z) > CITY_WATERLINE + 1 &&
    !(Math.abs(x + 571) < 2.6 && Math.abs(z + 46) < 9) &&
    !BERTHS.some(
      (b) => Math.abs(x - b.x) < (b.model === "besar" ? 2.7 : 1.8) && Math.abs(z - b.z) < 4.5,
    )
  );
}

// Try the natural direction first. In the narrow channels, angle away from adjacent decks and hulls.
export function coastalCast(x: number, z: number) {
  if (inSeribu(x, z) && onPondBank(x, z))
    return { yaw: Math.atan2(SX + pondX - x, SZ + pondZ - z), distance: 7 };
  const normal = outward(x, z);
  // Aim more precisely through the narrow lanes between the yacht and the speedboats.
  const marina = nearSeribuYacht(x, z, 14);
  const turns = marina ? 64 : 8;
  const spacing = marina ? 0.25 : 1;
  const distances = inSeribu(x, z) ? [7, 8.5, 5.5, 10, 13, 14] : [7, 8.5, 5.5, 10];
  const start = marina && mooredBoatAt(x, z) ? 1 : spacing;
  let fallback = null;
  for (let turn = 0; turn < turns * 2; turn++) {
    const step = Math.ceil(turn / 2) * (turn % 2 ? 1 : -1);
    const yaw = normal + (step * Math.PI) / turns;
    const dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    let i = start;
    for (const distance of distances) {
      if (!openWater(x + dx * distance, z + dz * distance)) continue;
      // At a crowded berth, prefer a clear line between the boats.
      while (i < distance && !mooredBoatAt(x + dx * i, z + dz * i)) i += spacing;
      if (i >= distance) return { yaw, distance };
      fallback ??= { yaw, distance };
    }
  }
  return fallback ?? { yaw: normal, distance: 7 };
}
