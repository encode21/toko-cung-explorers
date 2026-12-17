import type { AssetPart } from "../assets/parts";
import type { Vec3 } from "../world/layout";

const graphite = "#26323c";
const steel = "#c7d2d5";
const red = "#d84435";
const amber = "#ff922b";
const disc = { shape: "cylinder", rx: Math.PI / 2 } as const;

export function workshopEquipment(front: number): AssetPart[] {
  const parts: AssetPart[] = [];
  const add = (p: Vec3, s: Vec3, color: string, extra: Partial<AssetPart> = {}) =>
    parts.push({ p, s, color, shape: "box", finish: "metal", ...extra });
  const z = front - 1.05;

  // Wheel display behind the left window. Each shelf carries a matching pair.
  for (const x of [-4.79, -2.91]) add([x, 1.65, z], [0.08, 3.1, 0.44], graphite);
  for (const h of [0.48, 1.37, 2.26, 3.15]) {
    add([-3.85, h, z], [1.89, 0.08, 0.49], graphite);
    add([-3.85, h, z + 0.25], [1.87, 0.038, 0.02], amber);
  }
  for (const x of [-4.3, -3.4]) {
    for (const [row, y] of [0.925, 1.815, 2.705].entries()) {
      add([x, y, z], [0.81, 0.34, 0.81], "#191f24", {
        shape: "showroomTire",
        finish: "rubber",
        rx: Math.PI / 2,
      });
      add([x, y, z + 0.11], [0.51, 0.04, 0.51], graphite, disc);
      add([x, y, z + 0.15], [0.53, 0.53, 0.14], steel, { shape: "rim" });
      const spokes = 5 + row;
      for (let i = 0; i < spokes; i++) {
        const a = (i * 2 * Math.PI) / spokes;
        add(
          [x + Math.cos(a) * 0.14, y + Math.sin(a) * 0.14, z + 0.15],
          [0.23, 0.046, 0.028],
          row === 1 ? amber : steel,
          { rz: a },
        );
      }
      add([x, y, z + 0.17], [0.12, 0.05, 0.12], row === 1 ? steel : red, disc);
    }
  }

  // Wheeled tool chest, hanging combination wrenches and oil cans.
  const chest = 3.85;
  for (const x of [3.12, 4.58]) {
    for (const dz of [-0.25, 0.25]) add([x, 0.19, z + dz], [0.19, 0.09, 0.19], graphite, disc);
  }
  add([chest, 0.8, z], [1.82, 1.04, 0.71], red);
  for (let i = 0; i < 5; i++) {
    const y = 0.55 + 0.17 * i;
    add([chest, y, z + 0.36], [1.64, 0.067, 0.03], graphite);
    add([chest, y + 0.02, z + 0.39], [1.52, 0.035, 0.06], steel);
  }
  add([chest, 1.36, z], [1.94, 0.09, 0.8], graphite);
  add([chest, 2.24, z - 0.33], [1.84, 1.68, 0.08], "#43515d");
  add([chest, 3.08, z - 0.27], [1.94, 0.09, 0.24], red);
  for (const y of [2.01, 2.39, 2.77]) add([chest, y, z - 0.28], [1.82, 0.052, 0.03], graphite);
  for (let i = 0; i < 6; i++) {
    const x = 3.17 + i * 0.27;
    const length = 0.82 - i * 0.065;
    add([x, 2.78, z - 0.23], [0.17, 0.17, 0.15], steel, { shape: "ring" });
    add([x, 2.73 - length / 2, z - 0.23], [0.058, length, 0.04], steel);
    for (const side of [-1, 1]) {
      add([x + side * 0.054, 2.71 - length, z - 0.23], [0.046, 0.15, 0.04], steel, {
        rz: side * 0.4,
      });
    }
  }
  for (const [i, color] of [amber, red, steel].entries()) {
    const x = 3.96 + i * 0.27;
    add([x, 1.6, z], [0.22, 0.39, 0.2], color, { shape: "bevel" });
    add([x + 0.046, 1.825, z], [0.105, 0.065, 0.105], graphite, { shape: "cylinder" });
    add([x, 1.59, z + 0.102], [0.16, 0.15, 0.01], graphite);
  }

  // Lift arms fold along the posts to leave the full drive-through path clear.
  add([0, 3.67, -0.5], [4.12, 0.22, 0.28], red);
  add([0, 3.52, -0.5], [3.55, 0.064, 0.07], amber);
  for (const side of [-1, 1]) {
    const x = 1.9 * side;
    add([x, 0.15, -0.5], [0.48, 0.108, 0.72], graphite);
    add([x, 1.88, -0.5], [0.3, 3.36, 0.35], red);
    add([x, 1.88, -0.32], [0.13, 3.26, 0.025], graphite);
    add([x, 1.95, -0.295], [0.052, 3.1, 0.032], steel);
    add([x, 0.55, -0.5], [0.36, 0.65, 0.46], graphite);
    for (const h of [0.53, 0.72]) add([x, h, -0.26], [0.35, 0.08, 0.03], amber);
    add([x, 0.29, -0.5], [0.24, 0.15, 2.42], amber);
    for (const end of [-1.62, 0.62]) {
      add([x, 0.4, end], [0.24, 0.09, 0.24], graphite, { shape: "cylinder" });
    }
  }
  return parts;
}
