import { create } from "zustand";
import type { MapDestination } from "@/game/navigation/map-destinations";
import { JAKARTA_DISTRICTS, type JakartaDistrictId } from "./jakarta";

// The city compresses side streets. Aim at their nearest playable junction in world metres.
const corners = {
  "rawa-barat": [-105, -238], // Senopati Baru
  "tegal-parang-utara": [192, -98], // Tegal Parang, east of Mampang
  "mampang-vii": [58, -72], // Mampang Prapatan Dalam, towards Bangka
  "cipete-utara": [-250, 248], // between Fatmawati and Antasari
  "kuningan-timur": [222, -565], // Lingkar Mega Kuningan
} as const;

export type CustomerShop = { name: string; area: JakartaDistrictId | keyof typeof corners | null };
export type Shopfront = {
  block: string;
  sign: [number, number, number];
  yaw: number;
  width: number;
  tile: string;
  partStart: number;
  partEnd: number;
  signStart: number;
};

type Shop = MapDestination & { front: Shopfront; area: CustomerShop["area"] };
export const useCustomerShops = create<{ shops: Shop[] }>(() => ({ shops: [] }));

/** Only standalone ruko with an existing sign and entrance are offered by JakartaBuildings. */
export function placeCustomerShops(customers: CustomerShop[], fronts: Shopfront[]): Shop[] {
  const shops: Shop[] = [];
  for (const { name, area } of customers.slice(0, 5)) {
    const district = JAKARTA_DISTRICTS.find((d) => d.id === area);
    const [cx, cz] = district
      ? [(district.minX + district.maxX) / 2, (district.minZ + district.maxZ) / 2]
      : (corners[area as keyof typeof corners] ?? [0, 0]);
    const available = fronts.filter((f) => !shops.some((s) => s.front === f));
    const local = district ? available.filter((f) => f.block.startsWith(`${area}-`)) : [];
    const distance = (f: Shopfront) => Math.hypot(f.sign[0] - cx, f.sign[2] - cz);
    const candidates = local.length ? local : available;
    const front = candidates.sort((a, b) => distance(a) - distance(b))[0];
    if (!front) break;
    const [x, , z] = front.sign;
    const neighborhood = JAKARTA_DISTRICTS.find((d) => front.block.startsWith(`${d.id}-`));
    shops.push({
      id: `customer-shop-${front.block}`,
      label: name,
      area,
      detail: `Ruko di ${neighborhood?.name ?? "Jakarta"}.`,
      icon: "store",
      marker: [x, z],
      position: [x + Math.sin(front.yaw) * 2, 0, z + Math.cos(front.yaw) * 2],
      front,
    });
  }
  return shops;
}
