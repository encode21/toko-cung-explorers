// GEO-DermagaSitu starts at the edge of the terrace and extends east.
export const pierX = -1993,
  pierY = 276,
  pierLength = 56;
export const pierRows = [8305, 8354, 8427] as const;
export const bankRails = [
  [8318, 8352.45],
  [8355.55, 8390],
] as const;

export function atLakefront(x: number, z: number) {
  return x >= -2006 && x <= pierX + pierLength + 6 && z >= 8297 && z <= 8435;
}

type Box = { p: [number, number, number]; half: [number, number, number] };
const middle = pierX + pierLength / 2;
export const pierFloors: Box[] = pierRows.map((z) => ({
  p: [middle, pierY - 0.1, z],
  half: [pierLength / 2, 0.1, 1.8],
}));
export const pierRails: Box[] = bankRails.map(([start, end]) => ({
  p: [pierX, 276.34, (start + end) / 2],
  half: [0.085, 0.6, (end - start) / 2],
}));
for (const z of pierRows) {
  for (const side of [-1, 1])
    pierRails.push({
      p: [middle, pierY + 0.55, z + side * 1.55],
      half: [pierLength / 2, 0.55, 0.13],
    });
  pierRails.push({ p: [pierX + pierLength, pierY + 0.55, z], half: [0.13, 0.55, 1.55] });
}
