import { AIRPORT_ENTRY } from "../airport/model";
import { PET_DESTINATION } from "@/game/pets/layout";
import { MALL_STOP } from "@/game/mall/layout";
import { ALL_SITES } from "../venues/layout";
import { HALLS } from "../entertainment/layout";
import { SPEEDBOAT_DOCKS } from "@/game/seribu/speedboat-docks";
import { useCommunity } from "@/game/social/community";
import { KADES_LOCAL } from "@/game/npc/quest-marker";
import { prologDestination } from "@/game/prolog/guidance";
import { porch } from "@/game/prolog/pulang/steps";
import { useGang, cityShopTarget } from "@/game/gang/store";
import { gangText, homeAddress } from "@/game/gang/model";
import { shopPosition } from "@/game/kebun/model";
import { CITY_HELIPAD, YACHT_DOCKS } from "@/game/mountain/model";
import { EXPANSION_DESTINATIONS } from "../world/expansion-plan";
import { VENUE_DESTINATIONS } from "@/game/club/venue-layout";
import { BEACH_DESTINATION } from "@/game/swimming/model";
import { BOAT_STOPS } from "@/game/fishing/pier-layout";
import { FISHING_DESTINATION } from "@/game/fishing/model";
import {
  SHOWROOM_ENTRY,
  SHOWROOM_CITY_RETURN,
  SHOWROOM_LOT,
  SHOWROOM_NAME,
  SHOWROOM_WAYPOINT,
  NIAGA_LOT,
  NIAGA_NAME,
  NIAGA_VENUE,
  NIAGA_WAYPOINT,
} from "@/game/showroom/layout";
import { CASHIER_APPROACH, SHELVES, type ShelfId } from "@/game/world/layout";
import { BUILDING_LOTS } from "@/game/world/outdoor-layout";
import { PLACES } from "@/game/world/places";
import { useCustomerShops } from "@/game/world/customer-shops";
import { debtorSpot, PICKUP_SPOT } from "@/game/warung/model";
import { useWarung } from "@/game/warung/store";
import { deliveryGuide } from "@/game/delivery/guide";
import { trackedSelfOrder } from "@/game/delivery/store";
import { ojekTarget } from "@/game/ojek/store";
import { USAHA_LOTS, usahaOpen } from "@/game/usaha/model";
import { WARUNG_LOTS, lotFront } from "@/game/warung/lots";

import { BRT_STOPS, brtStop, type BrtId } from "../world/transjakarta";
import type { LrtId } from "../world/lrt";
import { LRT_STATIONS, lrtEntrance } from "../world/lrt-layout";
export type MapIconKind =
  | "store"
  | "warehouse"
  | "truck"
  | "music"
  | "basket"
  | "cashier"
  | "helipad"
  | "market"
  | "plaza"
  | "stadium"
  | "basketball"
  | "racket"
  | "workshop"
  | "monas"
  | "mosque"
  | "cathedral"
  | "gate"
  | "mrt"
  | "bus"
  | "park"
  | "parking"
  | "fishing"
  | "beach"
  | "quest";
export type WaypointId =
  | typeof MALL_STOP.id
  | (typeof HALLS)[number]["id"]
  | BrtId
  | LrtId
  | ShelfId
  | (typeof EXPANSION_DESTINATIONS)[number]["id"]
  | `convoy-${number}`
  | "festival-kades"
  | "venue-yacht"
  | "venue-speedboat"
  | "venue-helicopter"
  | "venue-club"
  | typeof SHOWROOM_WAYPOINT
  | typeof PET_DESTINATION.id
  | typeof NIAGA_WAYPOINT
  | "venue-concert"
  | "venue-nelayan"
  | "venue-fishing"
  | "venue-beach"
  | "prolog-koko"
  | "prolog-motor"
  | "prolog-gate"
  | "prolog-restock"
  | "prolog-restock-kiosk"
  | "prolog-serve"
  | "prolog-ojek"
  | "prolog-home-window"
  | "prolog-home-box"
  | "prolog-home-exit"
  | "prolog-home-shop"
  | "prolog-home-benni"
  | "prolog-home-romlah"
  | "prolog-home-kosim"
  | "prolog-home-door"
  | "prolog-home-mouth"
  | "map-store"
  | "map-warehouse"
  | "map-cashier"
  | `map-place-${string}`
  | `customer-shop-${string}`
  | `warung-debt-${number}`
  | "warung-thief"
  | "ojek-pickup"
  | "ojek-dropoff"
  | "kulakan-pickup"
  | "garasi-parkir"
  | "usaha-warung"
  | "usaha-warteg"
  | "usaha-kos"
  | "gang-gate"
  | "home-rest"
  | "gang-kebun"
  | "gang-city-shop"
  | "delivery-target";
export interface MapDestination {
  id: WaypointId;
  label: string;
  detail: string;
  icon: MapIconKind;
  position: readonly [number, number, number];
  /** Position of the building icon, distinct from its accessible entrance. */
  marker?: readonly [number, number];
  interior?: boolean;
}

const CITY_LANDMARK_ICONS = {
  "venue-market": "market",
  "venue-square": "plaza",
  "venue-park": "park",
  "bengkel-jaya": "workshop",
  "bengkel-jaya-selatan": "workshop",
  "venue-mampang": "plaza",
  "venue-blok-m": "plaza",
  "venue-pancoran": "plaza",
  "venue-touring": "gate",
  "venue-bromo": "plaza",
  "venue-airport": "gate",
  "venue-gun": "gate",
  "venue-cawang": "plaza",
  "venue-ragunan": "park",
  "venue-gbk": "stadium",
  "venue-istora": "stadium",
  "venue-madya": "stadium",
  "venue-akuatik": "stadium",
  "venue-republic": "racket",
  "venue-kemang": "racket",
  "venue-sva": "racket",
  "venue-fork": "racket",
  "venue-station": "racket",
  "venue-tennis": "racket",
  "venue-basketball": "basketball",

  "venue-scbd": "plaza",
  "venue-semanggi": "plaza",
  "venue-kuningan": "plaza",
  "venue-monas": "monas",
  "venue-bundaran-hi": "plaza",
  "venue-mosque": "mosque",
  "venue-cathedral": "cathedral",
  "venue-city-hall": "quest",
} as const satisfies Record<(typeof EXPANSION_DESTINATIONS)[number]["id"], MapIconKind>;

/** One registry for map details, ground arrows and the destination beacon. */
export const MAP_DESTINATIONS: MapDestination[] = [
  {
    id: "venue-helicopter",
    label: "Helipad Kota",
    detail: "Cung Air · Gratis ke Gunung Cung atau sewa EC 135 seharga Rp50.000 untuk 10 menit.",
    icon: "helipad",
    position: CITY_HELIPAD.boarding,
    marker: [CITY_HELIPAD.position[0], CITY_HELIPAD.position[2]],
  },
  {
    id: "venue-yacht",
    label: "Dermaga Cung",
    detail: "Yacht gratis ke Sirkuit Mandalika atau Gunung Cung.",
    icon: "beach",
    position: YACHT_DOCKS.city.boarding,
  },
  {
    id: "venue-speedboat",
    label: "Speedboat Kepulauan Seribu",
    detail: "Gratis dari sisi selatan Dermaga Cung. Dekati speedboat untuk menyeberang.",
    icon: "beach",
    position: SPEEDBOAT_DOCKS.city.boarding,
  },
  ...BRT_STOPS.map((s): MapDestination => ({
    id: s.id,
    label: s.name,
    icon: "bus",
    position: s.board,
    detail:
      "TransJakarta · Koridor " +
      s.line +
      ". Dekati peron untuk melihat jadwal dan memilih tujuan.",
  })),
  ...LRT_STATIONS.map((plan): MapDestination => ({
    id: plan.stop.id,
    label: plan.stop.name,
    icon: "mrt",
    position: lrtEntrance(plan),
    marker: [plan.stop.x, plan.stop.z],
    detail:
      "LRT layang keliling Jakarta · Rp5.000 sekali jalan. Naik tangga atau lift dari trotoar ke concourse, lalu ke peron." +
      (plan.stop.halte
        ? ` Transit: ${brtStop(plan.stop.halte).name}${plan.stop.linked ? " lewat jembatan" : " (jalan kaki)"}.`
        : ""),
  })),
  MALL_STOP,
  ...HALLS,
  ...EXPANSION_DESTINATIONS.map((v): MapDestination => ({ ...v, icon: CITY_LANDMARK_ICONS[v.id] })),
  {
    id: "garasi-parkir",
    label: "Parkiran Taman Pantai",
    detail: "Kendaraan pribadimu parkir di sini. Dekati lalu tekan Naik.",
    icon: "parking",
    position: [80, 0, 103], // Approach aisle beside the personal-vehicle bays.
  },
  {
    id: "map-store",
    label: "Toko Cung",
    detail:
      "Belanja kebutuhan harian dan temui warga di Toko Cung. Masuk melalui pintu depan toko.",
    icon: "store",
    position: [0, 0, 4],
    marker: [0, -5],
  },
  {
    id: "map-warehouse",
    label: "Gudang",
    detail: "Area stok, packing, dan bongkar muat Toko Cung. Akses melalui pintu belakang gudang.",
    icon: "warehouse",
    position: [0, 0, -24],
    marker: [0, -18],
  },
  {
    id: "map-cashier",
    label: "Kasir",
    detail: "Selesaikan belanjamu di kasir setelah memilih barang dari rak toko.",
    icon: "cashier",
    position: CASHIER_APPROACH,
    interior: true,
  },
  ...(["warteg", "kos"] as const).filter(usahaOpen).map((kind): MapDestination => {
    const lot = USAHA_LOTS[kind];
    const [x, z] = lotFront(lot);
    return {
      id: `usaha-${kind}`,
      label: kind === "warteg" ? "Warteg" : "Kos-kosan",
      detail:
        kind === "warteg"
          ? "Ruko warteg yang bisa dibeli pakai Kas usaha. Masuk lewat pintu depan."
          : "Rumah kos yang bisa dibeli pakai Kas usaha. Masuk lewat pintu depan.",
      icon: "store",
      position: [x, 0, z],
      marker: [lot.x, lot.z],
    };
  }),
  {
    id: SHOWROOM_WAYPOINT,
    label: SHOWROOM_NAME,
    detail: "Showroom kendaraan di samping Cung Underground.",
    icon: "store",
    position: SHOWROOM_ENTRY.marker,
    marker: [SHOWROOM_LOT.x, SHOWROOM_LOT.z],
  },
  {
    id: NIAGA_WAYPOINT,
    label: NIAGA_NAME,
    detail: "Dealer Viral, Pickup & Truk Engkel di sebelah Cung Motor.",
    icon: "truck",
    position: NIAGA_VENUE.entry.marker,
    marker: [NIAGA_LOT.x, NIAGA_LOT.z],
  },
  {
    ...PET_DESTINATION,
    detail: "Temukan teman baru di sebelah Toko Cung.",
    icon: "store",
    marker: [-18, 5],
  },
  ...VENUE_DESTINATIONS.map((v): MapDestination => ({ ...v, icon: "music" })),
  {
    id: FISHING_DESTINATION.id,
    label: FISHING_DESTINATION.label,
    detail: FISHING_DESTINATION.detail,
    icon: "fishing",
    position: FISHING_DESTINATION.position,
  },
  {
    id: BEACH_DESTINATION.id,
    label: BEACH_DESTINATION.label,
    detail: BEACH_DESTINATION.detail,
    icon: "beach",
    position: BEACH_DESTINATION.position,
  },
  ...SHELVES.map((s): MapDestination => ({
    ...s,
    icon: "basket",
    detail: "Temukan produk di rak ini, lalu lanjutkan belanjamu ke kasir.",
    interior: true,
  })),
  ...PLACES.filter((p) => p.id !== "pasar").map((p): MapDestination => {
    const lot = BUILDING_LOTS.find((building) => building.x === p.c[0] && building.z === p.c[1]);
    const [x, z] = lot ? lotFront(lot, 1.5) : [p.c[0], p.c[1] - 5];
    return {
      id: `map-place-${p.id}`,
      label: p.name,
      detail:
        p.tone === "courier"
          ? "Drop point ekspedisi di lingkungan Toko Cung."
          : p.tone === "civic"
            ? p.subtitle
            : "Mitra pemasok di lingkungan Toko Cung.",
      icon: p.tone === "courier" ? "truck" : "store",
      marker: p.c,
      position: [x, 0, z],
    };
  }),
];

/** Public approaches only. Markers can be inside a building or directly on a shelf. */
export function cityMapSpawn({
  id,
  position,
}: {
  id: string;
  position: MapDestination["position"];
}): MapDestination["position"] {
  if (id === "venue-helicopter") return CITY_HELIPAD.spawn;
  if (id === "venue-yacht") return YACHT_DOCKS.city.spawn;
  if (id === "venue-speedboat") return SPEEDBOAT_DOCKS.city.spawn;
  if (id === SHOWROOM_WAYPOINT) return SHOWROOM_CITY_RETURN;
  if (id === NIAGA_WAYPOINT) return NIAGA_VENUE.cityReturn;
  if (id === "venue-airport") return AIRPORT_ENTRY;
  if (id === "venue-bromo") return [668, 0.83, 9];
  const entrance =
    ALL_SITES.find((s) => s.id === id)?.returnPoint ?? HALLS.find((h) => h.id === id)?.cityReturn;
  if (entrance) return entrance;
  const [x, y, z] = position;
  const shelf = SHELVES.find((s) => s.id === id);
  if (shelf) return [x + Math.cos(shelf.rotationY) * 1.35, 0.83, z];
  return [x, y < 0.83 ? y + 0.83 : y, z];
}

export function mapDestination(id: string | null | undefined): MapDestination | undefined {
  if (id?.startsWith("customer-shop-"))
    return useCustomerShops.getState().shops.find((shop) => shop.id === id);
  if (id === "venue-nelayan")
    return {
      id,
      label: "Dermaga Nelayan",
      detail: "Pilih kapal untuk melaut",
      icon: "fishing",
      position: BOAT_STOPS[0]!,
    };
  if (
    id === "prolog-gate" ||
    id === "prolog-restock" ||
    id === "prolog-serve" ||
    id === "prolog-ojek"
  ) {
    const source = {
      "prolog-gate": "gang-gate",
      "prolog-restock": "map-store",
      "prolog-serve": "usaha-warung",
      "prolog-ojek": "ojek-pickup",
    } as const;
    const target = mapDestination(source[id]);
    return target && { ...target, id };
  }
  if (id?.startsWith("prolog-")) return prologDestination(id);
  const gang = useGang.getState().data;
  if (id?.startsWith("convoy-")) {
    const gate = Number(id.slice(7));
    const target = useCommunity.getState().ride?.route[gate];
    if (target)
      return {
        id: `convoy-${gate}`,
        label: target[0],
        detail: "Konvoi",
        icon: "gate",
        position: [target[1], 0, target[2]],
      };
  }
  if (gang && id === "festival-kades") {
    const [x, , z] = gang.layout.origin;
    return {
      id,
      label: "Pak Kades",
      detail: "Acara kampung",
      icon: "quest",
      position: [x + KADES_LOCAL[0], 0, z + KADES_LOCAL[2]],
    };
  }
  if (gang && id === "gang-kebun" && useGang.getState().inside === gang.gang) {
    const [x, , z] = shopPosition(gang.layout);
    return {
      id,
      label: "Toko Benih & Panen",
      detail: "Di seberang halte Kampung. Beli benih atau jual hasil kebun.",
      icon: "market",
      position: [x, 0, z],
      marker: [x, z],
    };
  }
  if (id === "home-rest") {
    // City: the kampung gate. Inside the own kampung: the front door.
    const door = useGang.getState().inside ? porch() : null;
    const gate = mapDestination("gang-gate");
    return (
      gate && {
        ...gate,
        id,
        label: "Rumah",
        detail: "Tidur di kasurmu supaya energi pulih.",
        ...(door && { position: [door[0], 0, door[2]], marker: [door[0], door[2]] }),
      }
    );
  }
  if (gang && id === "gang-gate")
    return {
      id,
      label: gang.text["gate"]!,
      detail: `${homeAddress(gang)} · Dari Toko Cung, ke kiri lalu ke selatan lewat Jl. Kampung. Pilih gang di papan sebelah barat gapura.`,
      icon: "gate",
      position: [gang.layout.gate.x - 6.2, 0, gang.layout.gate.z - 1.8],
      marker: [gang.layout.gate.x, gang.layout.gate.z],
    };
  if (gang && id === "gang-city-shop") {
    const target = cityShopTarget();
    if (target)
      return {
        id,
        label: gang.text["navigate_city_shop"]!,
        detail: gangText(gang, "city_shop", { lot: (useGang.getState().cityLot ?? 0) + 1 }),
        icon: "store",
        position: [target[0], 0, target[1]],
      };
  }
  if (id === "kulakan-pickup")
    return {
      id,
      label: "Ambil dus",
      detail: "Dus kulakan bawa sendiri menunggu di driveway timur Toko Cung, sebelah tangga JPO.",
      icon: "truck",
      position: [PICKUP_SPOT[0], 0, PICKUP_SPOT[1]],
      marker: PICKUP_SPOT,
    };
  if (id === "ojek-pickup" || id === "ojek-dropoff") {
    const spot = ojekTarget();
    if (spot) {
      return {
        id,
        label: `🛵 ${spot.name}`,
        detail:
          id === "ojek-pickup" ? "Jemput penumpang ojek di sini." : "Antar penumpang ojek ke sini.",
        icon: "quest",
        position: [spot.x, 0, spot.z],
        marker: [spot.x, spot.z],
      };
    }
  }
  if (id === "usaha-warung") {
    const { data, lots } = useWarung.getState();
    const index =
      lots.find((l) => l.id === data?.warung?.id)?.lot ??
      data?.lotMarket?.find((offer) => offer.mine)?.lot;
    const lot = index === undefined ? undefined : WARUNG_LOTS[index];
    if (lot) {
      const [x, z] = lotFront(lot);
      return {
        id,
        label: "Warungku",
        detail: "Warung milikmu. Masuk lewat pintu depan.",
        icon: "store",
        position: [x, 0, z],
        marker: [lot.x, lot.z],
      };
    }
  }
  if (id === "warung-thief") {
    const thief = useWarung.getState().thief;
    if (thief) {
      return {
        id: "warung-thief",
        label: `🚨 ${thief.name}`,
        detail: "Kejar dan tabrak pencuri sebelum kabur membawa Kas & stok warungmu!",
        icon: "quest",
        position: [thief.x, 0, thief.z],
        marker: [thief.x, thief.z],
      };
    }
  }
  if (id?.startsWith("warung-debt-")) {
    const debtId = Number(id.slice("warung-debt-".length));
    if (Number.isFinite(debtId)) {
      const spot = debtorSpot(debtId);
      return {
        id: id as WaypointId,
        label: "Penghutang Warung",
        detail: `Temui penghutang di ${spot.area} untuk menagih utang langsung.`,
        icon: "quest",
        position: [spot.x, 0, spot.z],
        marker: [spot.x, spot.z],
      };
    }
  }
  if (id === "delivery-target") {
    const target = trackedSelfOrder();
    const stop = deliveryGuide();
    if (target && stop) {
      const carrying = target.status === "IN_TRANSIT";
      return {
        id: "delivery-target",
        label: stop.via
          ? stop.hint
          : carrying
            ? `Antar ke ${target.npcName}`
            : `Ambil paket ${target.npcName}`,
        detail: stop.hint,
        icon: "truck",
        position: stop.position,
        marker: [stop.position[0], stop.position[2]],
      };
    }
  }
  return MAP_DESTINATIONS.find((p) => p.id === id);
}
