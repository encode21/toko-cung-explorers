import { BUS_TIMETABLE } from "@/game/world/bus-timetable";
import type { RideVehicle } from "@/game/vehicles/model";
import { worldRequest as request } from "../hud/client";
export { WorldApiError, onAccountExpired } from "../hud/client";

type VenueRequest = Record<string, unknown>;
type VenueWindow = Window & {
  serviceTest?: {
    vehicle: RideVehicle & { stockColor: string };
    owned: string[];
    payments: unknown[][];
    paintOrders: unknown[][];
    tuneOrders: unknown[][];
    failPayment?: boolean;
    failInstall?: boolean;
    stopped?: unknown;
  };
  gateTest?: {
    requests: string[];
    ready?: boolean;
    position?: unknown;
    visit?: unknown;
    ticket?: VenueRequest;
  };
};
const paints = (
  [
    ["merah-cabai", "Merah Cabai", "#c8312c", 15000],
    ["hijau-daun", "Hijau Daun", "#1f8a4c", 15000],
    ["biru-langit", "Biru Langit", "#3b7dd8", 15000],
    ["kuning-kunyit", "Kuning Kunyit", "#e0a92a", 15000],
    ["pink-jambu", "Pink Jambu", "#e07a9a", 20000],
    ["hitam-doff", "Hitam Doff", "#23262a", 25000],
    ["putih", "Putih", "#ffffff", 15000],
  ] as const
).map(([id, name, color, price]) => ({ id, name, color, price }));
export async function worldRequest(action: string, body: VenueRequest) {
  const shop = (window as VenueWindow).serviceTest;
  if (shop && action === "garasi") {
    const id = shop.vehicle.model === "sedan" ? "bima" : "kancil";
    return {
      catalog: {
        car: [
          {
            id,
            name: id === "bima" ? "Honda Civic Type R" : "Wuling Air ev",
            color: shop.vehicle.stockColor,
            model: shop.vehicle.model,
          },
        ],
        paint: paints,
        rgbPaintPrice: 15000,
        jacket: [],
        helmet: [],
      },
      garasi: {
        motor: null,
        hasWarung: true,
        cash: 16035104,
        owned: [
          { kind: "car", itemId: id },
          ...shop.owned.map((itemId: string) => ({ kind: "paint", itemId })),
        ],
        tuningByVehicle: { [id]: shop.vehicle.tuning },
        paintByVehicle: shop.vehicle.paintId ? { [id]: shop.vehicle.paintId } : {},
      },
    };
  }
  if (shop && action === "warung" && body.action === "read") return { warung: { cash: 16035104 } };
  if (shop && action === "mobility" && body.action === "read") {
    shop.stopped = body.vehiclePose;
    if (body.vehiclePose)
      shop.vehicle = { ...shop.vehicle, pose: body.vehiclePose as RideVehicle["pose"] };
    return { vehicles: [shop.vehicle], carries: [], flying: false };
  }
  if (shop && action === "mobility" && body.action === "vehicle-repair") {
    if (shop.failPayment) throw Error("Kas usaha tidak cukup untuk servis.");
    shop.payments.push([body.vehicleId, body.damageAt, body.repairFee]);
    await new Promise((resolve) => setTimeout(resolve, 300));
    shop.vehicle = { ...shop.vehicle, damage: null, repairedAt: 11 };
    return {
      vehicles: [shop.vehicle],
      carries: [],
      flying: false,
    };
  }
  if (shop && action === "mobility" && body.action === "vehicle-paint") {
    if (shop.failPayment) throw Error("Kas usaha tidak cukup untuk cat.");
    const { vehicleId, previousPaintId, paintId, paintFee } = body;
    if (typeof paintId !== "string") throw Error("Cat tidak tersedia.");
    if (previousPaintId !== (shop.vehicle.paintId ?? "stock")) throw Error("Cat berubah.");
    const paint =
      paints.find((item) => item.id === paintId) ??
      (/^rgb-[0-9a-f]{6}$/.test(paintId) &&
      !paints.some((item) => item.color === "#" + paintId.slice(4))
        ? { id: paintId, color: "#" + paintId.slice(4), price: 15000 }
        : undefined);
    if (!paint && paintId !== "stock") throw Error("Cat tidak tersedia.");
    if (paintFee !== (shop.owned.includes(paintId) ? 0 : (paint?.price ?? 0)))
      throw Error("Biaya cat berubah.");
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (paintFee) shop.owned.push(paintId);
    shop.paintOrders.push([vehicleId, previousPaintId, paintId, paintFee]);
    shop.vehicle = {
      ...shop.vehicle,
      color: paint?.color ?? shop.vehicle.stockColor,
      paintId: paint?.id ?? null,
    };
    return { vehicles: [shop.vehicle], carries: [], flying: false };
  }
  if (shop && action === "mobility" && body.action === "vehicle-tune") {
    if (shop.failInstall) throw Error("Modifikasi gagal disimpan.");
    await new Promise((resolve) => setTimeout(resolve, 300));
    shop.tuneOrders.push([body.vehicleId, body.tuning]);
    shop.vehicle = { ...shop.vehicle, tuning: body.tuning as NonNullable<RideVehicle["tuning"]> };
    return { vehicles: [shop.vehicle], carries: [], flying: false };
  }
  const state = (window as VenueWindow).gateTest;
  if (!state) return request(action, body);
  state.requests.push(action);
  if (action === "mobility") {
    if (!state.ready) throw Error("Disconnected");
    state.position = body.position;
    return { vehicles: [], carries: [], flying: false };
  }
  if (action === "flights") {
    if (body.action === "land") return { helicopter: null };
    if (!state.ticket) {
      state.ticket = body;
      throw Error("Konfirmasi belum diterima");
    }
    if (state.ticket.requestId !== body.requestId) throw Error("Duplicate payment");
    return {
      helicopter: {
        from: body.from,
        connectionId: body.connectionId,
        expiresAt: Date.now() + 600000,
      },
      serverTime: Date.now(),
      kas: { cash: 6500, savings: 0 },
    };
  }
  if (action === "bus") {
    if (body.action === "read") return { serverNow: 7000, timetable: BUS_TIMETABLE };
    state.ticket = body;
    return { kas: { cash: 6500, savings: 0 } };
  }
  if (action === "venues") {
    state.visit = { venue: body.venue, visitId: body.requestId, courts: 0 };
    return { visit: state.visit, cash: 16035104, savings: 0 };
  }
  if (action === "join")
    return { channel: body.channel, connectionId: body.connectionId, visit: state.visit };
  throw Error(action);
}
