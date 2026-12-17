// Metres in world coordinates. Also read by the Blender park generator.
export const GBK = { x: -368, z: -362, scale: 0.82, rx: 50, rz: 54 } as const;
export const GBK_PARK = { minX: -477, maxX: -241, minZ: -457, maxZ: -281 };
export const GBK_FLAGPOLES = [-7.5, 7.5].flatMap((offset) =>
  [-297, -302, -307].map((z) => [GBK.x + offset, z] as const),
);
export const GBK_GATES = {
  football: { center: [GBK.x, GBK.z], door: [GBK.x, -311] },
  basketball: { center: [-454, -439], door: [-454, -424], size: [32, 24] },
  tennis: { center: [-451, -340], door: [-432, -340], size: [32, 24] },
} as const;

function arena<K extends string>(
  key: K,
  label: string,
  x: number,
  z: number,
  w: number,
  d: number,
  side: number,
  index: number,
  width: number,
  depth: number,
) {
  const door = x + side * (w / 2 + 3);
  const roomZ = index * 300;
  return {
    key,
    id: `venue-${key}` as const,
    label,
    sport: "explore" as const,
    indoor: key !== "madya",
    detail: "Kawasan GBK, Senayan · Masuk gratis untuk berkeliling.",
    position: [door, 0, z] as const,
    returnPoint: [door + side * 2, 0.91, z] as [number, number, number],
    marker: [x, z] as const,
    size: [w, d] as const,
    yaw: (side * Math.PI) / 2,
    x: -3000,
    z: roomZ,
    width,
    depth,
    spawn: [-3000, 0.83, roomZ + depth / 2 - 6] as [number, number, number],
  };
}
// Separate from paid SITES. Slots 0–8 belong to existing ticketed rooms.
export const GBK_ARENAS = [
  arena("istora", "Istora Senayan", -278, -343, 42, 42, -1, 9, 56, 68),
  arena("akuatik", "Stadion Akuatik GBK", -284, -395, 36, 50, -1, 10, 56, 80),
  arena("madya", "Stadion Madya GBK", -449, -386, 42, 54, 1, 11, 74, 110),
] as const;
export type GbkArena = (typeof GBK_ARENAS)[number];

export const GBK_FIELDS = [
  ["panahan", -405, -439, 22, 30],
  ["A", -379, -439, 18, 30],
  ["B", -358, -439, 18, 30],
  ["C", -337, -439, 18, 30],
  ["hoki", -312, -439, 22, 30],
  ["basket", -288, -435, 18, 20],
  ["voli", -254, -395, 14, 24],
  ["softball", -418, -301, 26, 26],
  ["baseball", -295, -300, 34, 30],
] as const;
export const GBK_WALKS = [
  // Gate to gate, with four short spurs to the entrance aprons.
  [-368, -295, 15, 30],
  [-361, -419, 228, 6],
  [-422, -369, 6, 99],
  [-309, -370, 6, 100],
  [-320, -362, 22, 9],
  [-417, -362, 17, 9],
  [-427, -340, 16, 7],
  [-307, -343, 16, 9],
  [-307, -395, 13, 9],
  [-423, -386, 12, 9],
  [-454, -422, 9, 10],
  [-422, -439, 6, 36],
  [-328, -320, 39, 5],
  [-275, -318, 71, 5],
  [-350, -318, 6, 11],
  [-279, -366, 64, 5],
  [-286, -423, 48, 4],
] as const;
