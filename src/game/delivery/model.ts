export type DeliveryVehicleType = "motor" | "viar" | "truk";

export interface DeliveryFleetRules {
  motor: number;
  viar: number;
  truk: number;
  max_couriers: number;
  require_truck_courier: boolean;
  max_orders_per_trip: number;
  max_active_orders: number;
  areas: string[];
}

export interface DeliveryVehicle {
  id: number;
  type: DeliveryVehicleType;
  slot: number;
  label: string;
  ownership: "rented" | "owned";
  variant: string | null;
  setoranPercent: number;
  status: "IDLE" | "BUSY" | "BROKEN";
  condition: number;
  tripsTotal: number;
  capacity: number;
}

export interface DealerCatalogItem {
  id: string;
  category: "viar" | "pickup" | "engkel";
  color?: string;
  slotType: DeliveryVehicleType;
  name: string;
  price: number;
  capacity: number;
  minLevel: number;
  rainProof: boolean;
  description: string;
}

/** Slot yang diganti saat beli: utamakan yang masih sewa, lalu milik dengan varian lain. */
export function dealerSlot(item: DealerCatalogItem, vehicles: DeliveryVehicle[]) {
  const slots = vehicles.filter((v) => v.type === item.slotType && v.status !== "BUSY");
  return (
    slots.find((v) => v.ownership === "rented") ?? slots.find((v) => v.variant !== item.id) ?? null
  );
}

export interface DeliveryCourier {
  id: number;
  name: string;
  role: "kurir" | "supir_truk" | "admin";
  status: "IDLE" | "DELIVERING" | "SICK";
  mood: number;
  dailySalary: number;
  commissionPercent: number;
  tripsToday: number;
  lastPaidDay: string | null;
}

export interface DeliveryOrderItem {
  itemId: string;
  name: string;
  qty: number;
  price: number;
}

export interface DeliveryGimmick {
  key: string;
  label: string;
  text: string;
  ratingDelta: number;
  delaySeconds: number;
  damageVehicle: number;
}

export interface DeliveryOrder {
  id: number;
  npcName: string;
  npcKey: string | null;
  area: "kampung" | "kota";
  addressLabel: string;
  pos: [number, number, number];
  items: DeliveryOrderItem[];
  boxes: number;
  goodsTotal: number;
  ongkir: number;
  status:
    "PENDING" | "PREPARED" | "DISPATCHED" | "IN_TRANSIT" | "COMPLETED" | "CANCELLED" | "EXPIRED";
  vehicleId: number | null;
  vehicleType: DeliveryVehicleType | "personal" | null;
  courierId: number | null;
  assignedSelf: boolean;
  stowed?: boolean;
  gimmick: DeliveryGimmick | null;
  etaAt: string | null;
  createdAt: string;
}

export interface DeliveryChat {
  id: number;
  npcName: string;
  npcKey: string | null;
  area: "kampung" | "kota";
  addressLabel: string;
  pos: [number, number, number];
  message: string;
  items: DeliveryOrderItem[];
  boxes: number;
  goodsTotal: number;
  ongkir: number;
  expiresAt: string;
}

export interface DeliverySnapshot {
  enabled: boolean;
  unlocked: boolean;
  rules: DeliveryFleetRules;
  adminTerms?: { hireFee: number; dailySalary: number; commissionPercent: number };
  dealerCatalog?: DealerCatalogItem[];
  personalCarCapacity?: number;
  vehicles: DeliveryVehicle[];
  couriers: DeliveryCourier[];
  /** Hari gaji server (Asia/Jakarta); kurir dengan lastPaidDay berbeda belum digaji. */
  payDay?: string;
  /** The idle courier the admin sends next; the admin never drives. */
  adminCourierId?: number | null;
  orders: DeliveryOrder[];
  chats: DeliveryChat[];
  rating: {
    count: number;
    average: number;
    recent: { id: number; stars: number; comment: string | null }[];
  };
  economy: {
    income: number;
    opex: number;
    setoranKoko?: number;
    net: number;
  };
}

/** The server offers one shared boot for cars owned by the player, outside the hire fleet. */
export function personalCar(delivery: DeliverySnapshot) {
  const capacity = delivery.personalCarCapacity;
  return capacity
    ? { id: "personal" as const, label: "Mobil pribadi", capacity, setoranPercent: 0 }
    : undefined;
}

export function tripVehicleId(order: DeliveryOrder) {
  return order.vehicleType === "personal" ? "personal" : order.vehicleId;
}

export function adminDelivery(delivery: DeliverySnapshot) {
  const admin = delivery.couriers.find((c) => c.role === "admin");
  const offer =
    admin && delivery.orders.find((o) => o.status === "PREPARED" && o.courierId === admin.id);
  return { admin, offer };
}

/** The trip the admin asks to start: the courier they picked, the cheapest idle ride that fits, and the cost. */
export function adminTrip(delivery: DeliverySnapshot) {
  const { admin, offer } = adminDelivery(delivery);
  if (!admin || !offer) return undefined;
  const ride = delivery.vehicles
    .filter((v) => v.status === "IDLE" && v.type !== "truk" && v.capacity >= offer.boxes)
    .sort((a, b) => a.setoranPercent - b.setoranPercent || a.capacity - b.capacity)[0];
  const courier = delivery.couriers.find((c) => c.id === delivery.adminCourierId);
  const share = (percent: number) => Math.floor((offer.ongkir * percent) / 100);
  return {
    admin,
    offer,
    ride,
    courier,
    commission: share(courier?.commissionPercent ?? 0),
    rent: share(ride?.setoranPercent ?? 0),
    /** Why the parcel cannot leave yet, or null when it can. */
    waiting:
      admin.status !== "IDLE"
        ? "Admin sedang berhalangan."
        : !delivery.couriers.some((c) => c.role !== "admin")
          ? "Belum ada kurir. Rekrut kurir dulu, atau antar sendiri."
          : !courier
            ? "Menunggu kurir yang siap."
            : !ride
              ? "Menunggu motor atau Viar yang muat."
              : null,
  };
}

/** A pending admin request has one thread across the inbox and CungChat. */
export function adminRequest(delivery: DeliverySnapshot | null | undefined) {
  const offer = delivery?.orders.find((o) => o.status === "PREPARED" && o.courierId);
  const courier = delivery?.couriers.find((c) => c.id === delivery.adminCourierId);
  return offer
    ? {
        id: `admin-${offer.id}`,
        name: delivery?.couriers.find((c) => c.id === offer.courierId)?.name ?? "Admin pesanan",
        preview: `${offer.boxes} dus untuk ${offer.npcName} sudah siap. ${courier ? `Boleh ${courier.name} berangkat?` : "Belum ada kurir yang siap."}`,
        at: offer.createdAt,
      }
    : null;
}

export function deliverySecondsLeft(iso: string | null | undefined, now = Date.now()): number {
  if (!iso) return 0;
  const ms = Date.parse(iso) - now;
  return Number.isFinite(ms) ? Math.max(0, Math.ceil(ms / 1000)) : 0;
}
