import type { OutdoorPart } from "./OutdoorBatch";
import { JPO } from "./halte-jpo.ts";
import { ROAD_STYLE } from "./road-surfaces.ts";

type Point = OutdoorPart["p"];
const { x, southZ, northZ, height: h, width, run } = JPO;
const half = width / 2;
export const deckZ = (northZ + southZ) / 2;
export const deckLen = northZ - southZ + width;
export const railLen = deckLen - width;
export const flights = [
  { dir: 1, z: southZ, fromX: x + half },
  { dir: -1, z: northZ, fromX: x - half },
] as const;
export const stairRise = h - ROAD_STYLE.sidewalkY;

// Mampang's painted steel, with a lighter rolled lip and a deep red underside.
const red = "#ca3c38",
  lip = "#df5846",
  oxide = "#912b32",
  shade = "#602633",
  zinc = "#c5bca7",
  yellow = "#f2c247";
const rails = [
  [0.13, 0.085, oxide],
  [0.34, 0.054, red],
  [0.55, 0.054, red],
  [0.76, 0.054, red],
  [0.94, 0.054, red],
  [1.12, 0.103, lip],
] as const;
export const bridgeParts: OutdoorPart[] = [];
export const pillars: OutdoorPart[] = [];
export const roundParts: OutdoorPart[] = [];
export const lampHeads: OutdoorPart[] = [];
export const lampPools: OutdoorPart[] = [];
// Leave room for the trailing camera on the downhill side of the player.
export const roofHeight = 3.4;
const box = (p: Point, s: Point, color: string, rz = 0) => bridgeParts.push({ p, s, color, rz });

// All transverse members and both flights lie in vertical XY planes.
function beam(a: Point, b: Point, thickness: number, depth: number, color: string) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  box(
    [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]],
    [Math.hypot(dx, dy) + 0.035, thickness, depth],
    color,
    Math.atan2(dy, dx),
  );
}

export const steps = 26;
function stairs({ dir, z, fromX }: (typeof flights)[number]) {
  const point = (t: number, dy: number, offset = 0): Point => [
    fromX + dir * t * run,
    h - t * stairRise + dy,
    z + offset,
  ];
  const along = (y: number, offset: number, thickness: number, depth: number, color: string) =>
    beam(point(0, y, offset), point(1, y, offset), thickness, depth, color);

  along(-0.205, 0, 0.32, width, oxide);
  const tread = run / steps,
    rise = stairRise / steps;
  for (let i = 0; i < steps; i++) {
    box(point((i + 0.5) / steps, -0.075), [tread, rise + 0.15, width - 0.16], "#897f76");
    box(point((i + 1) / steps, rise - 0.008), [0.038, 0.032, width - 0.24], "#f7d969");
  }

  // Keep the eaves inside the gap to the shelter on the north sidewalk.
  along(roofHeight, 0, 0.105, width + 0.11, zinc);
  for (const side of [-1, 1]) {
    // Raised seams on the sloped sheet, set back from the rolled edge.
    along(roofHeight + 0.065, (side * width) / 6, 0.032, 0.047, "#a79b85");
    const edge = side * (half - 0.055);
    along(-0.145, edge, 0.27, 0.145, red);
    along(-0.31, edge, 0.07, 0.18, shade);
    along(-0.01, edge, 0.064, 0.16, lip);
    along(roofHeight - 0.115, edge, 0.135, 0.13, oxide);
    along(roofHeight - 0.04, side * (half + 0.036), 0.115, 0.066, red);
    for (const [y, size, color] of rails) along(y, edge, size, size, color);
    for (let i = 1; i <= 8; i++) {
      const height = i % 2 ? 1.18 : roofHeight;
      box(point(i / 8, height / 2 - 0.04, edge), [0.094, height, 0.094], red);
    }
  }
  for (let i = 1; i <= 4; i++) {
    box(point(i / 4, roofHeight - 0.14), [0.11, 0.13, width], oxide);
    if (i === 4) box(point(1, roofHeight - 0.065), [0.115, 0.155, width + 0.12], red);
    if (i % 2)
      lampHeads.push({
        p: point(i / 4, roofHeight - 0.24),
        s: [0.19, 0.08, 0.88],
        color: "#ffe8bb",
      });
  }
}

// Red I-girders flank the deck, leaving the yellow guide strip visible at both turns.
box([x, h - 0.17, deckZ], [width, 0.3, deckLen], shade);
box([x, h - 0.025, deckZ], [width, 0.05, deckLen], "#91877e");
box([x, h + 0.008, deckZ], [0.23, 0.016, railLen], yellow);
for (const flight of flights) {
  const { dir, z } = flight;
  for (const side of [-1, 1]) {
    const px = x + side * (half - 0.2);
    pillars.push({ p: [px, (h - 0.32) / 2, z], s: [0.35, h - 0.32, 0.35], color: red });
    box([px, 0.24, z], [0.44, 0.34, 0.44], "#7f7571");
    roundParts.push(
      { p: [px, 0.45, z], s: [0.42, 0.1, 0.42], color: oxide },
      { p: [px, 0.54, z], s: [0.36, 0.08, 0.36], color: yellow },
    );
    for (const sign of [-1, 1]) {
      bridgeParts.push({
        p: [px, h - 0.75, z + sign * 0.42],
        s: [0.21, 0.19, 0.98],
        color: oxide,
        rx: -sign * 0.65,
      });
    }
    box([px, h - 0.54, z], [0.42, 0.34, 0.52], red);
  }
  box([x, h - 0.415, z], [width + 0.06, 0.19, 1.05], oxide);
  box([x + (dir * half) / 2, h + 0.009, z], [half, 0.018, 0.23], yellow);
  box([x, h + 0.015, z], [0.45, 0.03, 0.45], "#f7d969");
  stairs(flight);
}
roundParts.push(...pillars);

// The horizontal rails return around the landings, leaving the two stair mouths open.
for (const side of [-1, 1]) {
  const px = x + side * half,
    mid = deckZ + side * half,
    end = deckZ + side * (deckLen / 2 - 0.055);
  box([px, h - 0.23, deckZ], [0.13, 0.39, deckLen], red);
  box([px, h - 0.05, deckZ], [0.21, 0.084, deckLen], lip);
  box([px, h - 0.43, deckZ], [0.22, 0.09, deckLen], oxide);
  box([x, h - 0.23, end], [width, 0.4, 0.14], red);
  for (const [y, size, color] of rails) {
    box([px, h + y, mid], [size, size, railLen], color);
    box([x, h + y, end], [width, size, size], color);
  }
  box([x, h + 0.56, end], [0.08, 1.12, 0.08], red);
  box([px, h + 0.56, end - side * (half - 0.055)], [0.08, 1.12, 0.08], red);
  box([px, h + roofHeight - 0.18, deckZ], [0.13, 0.16, deckLen], oxide);
  box([px + side * 0.15, h + roofHeight - 0.06, deckZ], [0.082, 0.17, deckLen + 0.25], red);
}

// Shallow folded metal canopy. The high centre clears the camera and the hanging lights.
const roofY = h + roofHeight;
box([x, roofY + 0.18, deckZ], [0.88, 0.1, deckLen + 0.26], zinc);
for (const side of [-1, 1]) {
  beam(
    [x + side * 0.43, roofY + 0.18, deckZ],
    [x + side * 0.9, roofY + 0.11, deckZ],
    0.1,
    deckLen + 0.26,
    zinc,
  );
  beam(
    [x + side * 0.9, roofY + 0.11, deckZ],
    [x + side * 1.2, roofY - 0.01, deckZ],
    0.1,
    deckLen + 0.26,
    zinc,
  );
}

// Four equal bays between stair mouths, plus a short return at each landing.
const span = railLen - width;
const bayLength = span / 4;
export const nameplate = { y: 0.67, z: deckZ, width: 3.6 };
export const warning = { y: 1.86, z: deckZ - bayLength, width: 1.93 };
for (const offset of [
  -deckLen / 2 + 0.055,
  -span / 2,
  -bayLength,
  0,
  bayLength,
  span / 2,
  deckLen / 2 - 0.055,
]) {
  const z = deckZ + offset;
  box([x, h - 0.36, z], [width, 0.13, 0.19], oxide);
  box([x, roofY - 0.115, z], [width + 0.26, 0.14, 0.14], red);
  box([x, roofY + 0.04, z], [1.62, 0.19, 0.11], oxide);
  for (const side of [-1, 1]) {
    const px = x + side * half;
    box([px, h + roofHeight / 2 - 0.06, z], [0.115, roofHeight, 0.115], red);
    beam([px, roofY - 0.57, z], [px - side * 0.46, roofY - 0.11, z], 0.085, 0.105, oxide);
    // Bolted splice plates on the outer faces of the girders.
    box([px + side * 0.074, h - 0.236, z], [0.04, 0.32, 0.26], oxide);
    for (const dy of [-0.084, 0.084]) {
      roundParts.push({
        p: [px + side * 0.1, h - 0.236 + dy, z],
        s: [0.064, 0.034, 0.064],
        color: "#ed9971",
        rz: Math.PI / 2,
      });
    }
  }
  if (Math.abs(offset) <= span / 2) {
    lampHeads.push({ p: [x, roofY - 0.22, z], s: [0.92, 0.08, 0.18], color: "#ffe8bb" });
    lampPools.push({ p: [x, h + 0.035, z], s: [width, 1, 4], color: "#ffe3ac" });
  }
}
for (const side of [-1, 1]) {
  const px = x + side * half;
  for (const bay of [-1.5, -0.5, 0.5, 1.5])
    box([px, h + 0.56, deckZ + bay * bayLength], [0.08, 1.12, 0.08], red);
  // Galvanised backs and mounting straps keep the opposite sign face out of view.
  for (const [sign, height] of [
    [nameplate, 0.86],
    [warning, 0.63],
  ] as const) {
    const y = h + sign.y;
    box([px + side * 0.08, y, sign.z], [0.05, height, sign.width], "#817970");
    for (const dy of [-0.18, 0.18])
      box([px + side * 0.04, y + dy, sign.z], [0.04, 0.05, sign.width - 0.18], oxide);
  }
}
