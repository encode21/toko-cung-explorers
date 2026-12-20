// Metres along the finish straight (+X) and towards the southern coast (+Z).
export const MANDALIKA_VIEW = { far: 4400, fogNear: 1250, fogFar: 3350 };
export const MX = -5000;
export const MZ = 5000;
export const PIER_X = -648;
export const SEA_Y = -1.2;
// West end of the paddock. The shutter faces the pit lane (+Z).
export const PIT_WORKSHOP = {
  id: "workshop-mandalika",
  label: "Bengkel Jaya Mandalika",
  kind: "workshop",
  x: MX - 214,
  z: MZ - 31.5,
  width: 10.6,
  depth: 7,
  height: 6.4,
  rotation: 0,
  color: "#d2ded6",
} as const;
export const PIT_BAY = {
  id: "bengkel-jaya-mandalika",
  lotId: PIT_WORKSHOP.id,
  label: PIT_WORKSHOP.label,
  position: [PIT_WORKSHOP.x, 0, PIT_WORKSHOP.z + PIT_WORKSHOP.depth / 2 + 3.5],
} as const;
export const MANDALIKA_DOCK = {
  boarding: [MX + PIER_X - 1, 0, MZ + 196],
  spawn: [MX + PIER_X, 0.88, MZ + 193],
} as const;

export function inMandalika(x: number, z: number) {
  return Math.abs(x - MX) < 1600 && z > MZ - 760 && z < MZ + 1890;
}

export const GRID = { west: -3200, north: -2560, step: 8, cols: 801, rows: 721 };
let grid: Int16Array | undefined;
export function setCoastalGrid(data: Int16Array | undefined) {
  grid = data;
}

// Match the SW–NE diagonal used by PlaneGeometry and Rapier.
function sample(x: number, z: number, channel: 0 | 1) {
  if (!grid) return 0;
  const u = (x - MX - GRID.west) / GRID.step,
    v = (z - MZ - GRID.north) / GRID.step;
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j;
  const k = 2 * (j * GRID.cols + i) + channel,
    row = 2 * GRID.cols;
  return a + b <= 1
    ? grid[k]! * (1 - a - b) + grid[k + 2]! * a + grid[k + row]! * b
    : grid[k + row + 2]! * (a + b - 1) + grid[k + 2]! * (1 - b) + grid[k + row]! * (1 - a);
}
export function offshore(x: number, z: number) {
  return sample(x, z, 1) / 10;
}
export function onCircuitLand(x: number, z: number) {
  return (
    !!grid &&
    inMandalika(x, z) &&
    sample(x, z, 0) === 0 &&
    Math.abs(x - MX) < 1450 &&
    z > MZ - 630 &&
    z < MZ + 1750
  );
}
