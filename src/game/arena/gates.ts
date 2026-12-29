/** The base grounds: boulevard, inner gate and yard, north of Jl. MT Haryono,
 * on a stretch without LRT columns or bus platforms. */
export const CAWANG_BASE = { x: 292, gateZ: -48, minX: 277, maxX: 307, minZ: -98.2, maxZ: 13.6 };
export const gates = [
  {
    key: "gun",
    label: "Markas Cawang",
    yaw: 0,
    position: [298, 0, -46] as [number, number, number],
  },
  {
    key: "sword",
    label: "Gua Kaldera",
    yaw: Math.PI,
    position: [-4900, 635, -6400] as [number, number, number],
  },
] as const;
export type Gate = (typeof gates)[number];
export const arenaGate = (key?: string) => gates.find((g) => g.key === key);
export function returnPoint(gate: Gate): [number, number, number] {
  const [x, y, z] = gate.position;
  return [x, y + 0.83, z];
}
