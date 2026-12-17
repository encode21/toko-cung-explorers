// The two forecourts face each other across Jl. Katedral. City Hall faces Jl. Pahlawan.
export const MOSQUE_SITE = {
  x: 6,
  z: -1496,
  width: 22,
  depth: 24,
  height: 30.5,
  rotation: Math.PI / 2,
};
export const CATHEDRAL = {
  x: 51,
  z: -1502,
  rotation: -Math.PI / 2,
  width: 15,
  depth: 22,
  height: 31,
};
export const CITY_HALL = {
  x: 18,
  z: -1441.25,
  rotation: Math.PI,
  width: 22,
  depth: 14,
  height: 28.25,
};

function terrace(minX: number, maxX: number, minZ: number, maxZ: number) {
  return {
    bounds: { minX, maxX, minZ, maxZ },
    position: [(minX + maxX) / 2, -0.04, (minZ + maxZ) / 2] as [number, number, number],
    size: [maxX - minX, 0.2, maxZ - minZ] as [number, number, number],
    top: 0.06,
  };
}
export const MOSQUE_TERRACE = terrace(-9.6, 23.05, -1512, -1480);
export const CATHEDRAL_TERRACE = terrace(32.95, 65, -1517, -1487);
export const CITY_HALL_TERRACE = terrace(5, 31, -1455.05, -1431.25);
export const CIVIC_TERRACES = [MOSQUE_TERRACE, CATHEDRAL_TERRACE, CITY_HALL_TERRACE];
export const MAYOR_POSITION: [number, number, number] = [
  CITY_HALL.x,
  CITY_HALL_TERRACE.top,
  CITY_HALL.z - 11,
];
export const COASTAL_PARKING = { minX: 76.5, maxX: 90.8, minZ: 89, maxZ: 115 };
export const PARKING_BAYS = [92, 96, 100, 104, 108, 112].map((z) => ({ x: 87.3, z }));
