import { LEVEL } from "./layout.ts";

// Front of the desk points along Z. Keep the line on the aisle side of each island.
export const REGISTERS = {
  sports: { x: -11.52, y: 0, z: -7.99, front: 1, avatar: "npc-store-staff", color: "#22315a" },
  everyday: { x: 11.52, y: 0, z: -7.99, front: 1, avatar: "npc-cashier", color: "#81563f" },
  salon: { x: -11.52, y: LEVEL, z: 9.85, front: -1, avatar: "npc-hijab-b", color: "#b76480" },
  workwear: { x: 11.52, y: LEVEL, z: -11.94, front: 1, avatar: "npc-owner", color: "#243850" },
  accessories: {
    x: 11.52,
    y: LEVEL,
    z: 11.94,
    front: -1,
    avatar: "npc-nakama-packing",
    color: "#a83069",
  },
  jewelry: { x: 7.66, y: LEVEL, z: -19.54, front: 1, avatar: "npc-air-left", color: "#835335" },
  cafe: { x: -10.6, y: 0, z: 17.35, front: -1, avatar: "npc-ci-lia", color: "#513736" },
} as const;
export type Shop = keyof typeof REGISTERS;
export function linePosition(shop: Shop, place: number) {
  const { x, y, z, front } = REGISTERS[shop];
  // The café line runs along its long counter, clear of the chairs.
  if (shop === "cafe") return { x: -11.45 - 1.25 * place, y, z: 15.77 };
  return { x: x - Math.sign(x) * 0.61, y, z: z + front * (0.99 + place * 1.23) };
}
