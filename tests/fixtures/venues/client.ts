import { BUS_TIMETABLE } from "@/game/world/bus-timetable";
import type { RideVehicle } from "@/game/vehicles/model";
import { worldRequest as request } from "../hud/client";
export { WorldApiError, onAccountExpired } from "../hud/client";

type VenueRequest = Record<string, unknown>;
export type VenueWindow = Window & {
  serviceTest?: {
    vehicle: RideVehicle & { stockColor: string };
    cash: number;
    owned: string[];
    payments: unknown[][];
    armorOrders: unknown[][];
    paintOrders: unknown[][];
    tuneOrders: unknown[][];
    bodyKitFees: number[];
    failPayment?: boolean;
    failInstall?: boolean;
    holdConfirmation?: boolean;
    confirm?: () => void;
    stopped?: unknown;
    shutter?: number;
    dented?: boolean;
    phase?: string;
    pose?: RideVehicle["pose"] | undefined;
    depth?: number;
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
    ["hitam-doff", "Hitam", "#23262a", 25000],
    ["putih", "Putih", "#ffffff", 15000],
  ] as const
).map(([id, name, color, price]) => ({ id, name, color, price }));
// Keep an in-flight write pending until the browser has exercised the exit shortcut.
async function waitForConfirmation(shop: NonNullable<VenueWindow["serviceTest"]>) {
  if (!shop.holdConfirmation) return;
  shop.holdConfirmation = false;
  await new Promise<void>((resolve) => {
    shop.confirm = resolve;
  });
  delete shop.confirm;
}

export async function worldRequest(action: string, body: VenueRequest) {
  const shop = (window as VenueWindow).serviceTest;
  if (shop && action === "garasi") {
    const rx7 = shop.vehicle.model === "cung-rx7";
    const id = rx7 ? "cung-rx7" : shop.vehicle.model === "sedan" ? "bima" : "kancil";
    return {
      catalog: {
        car: [
          {
            id,
            name: rx7 ? "Masdar Rotari 2002" : id === "bima" ? "Handuk Sipil R" : "Waduh EV",
            color: shop.vehicle.stockColor,
            model: shop.vehicle.model,
          },
        ],
        paint: paints,
        rgbPaintPrice: 15000,
        bodyKitPrices: { "cung-rx7:1": 500000 },
        jacket: [],
        helmet: [],
      },
      garasi: {
        motor: null,
        hasWarung: true,
        cash: shop.cash,
        owned: [
          { kind: "car", itemId: id },
          ...shop.owned.map((itemId: string) => ({ kind: "paint", itemId })),
          ...(shop.bodyKitFees.includes(500000) ? [{ kind: "bodykit", itemId: "cung-rx7:1" }] : []),
        ],
        tuningByVehicle: { [id]: shop.vehicle.tuning },
        paintByVehicle: shop.vehicle.paintId ? { [id]: shop.vehicle.paintId } : {},
      },
    };
  }
  if (shop && action === "warung" && body.action === "read") return { warung: { cash: shop.cash } };
  if (shop && action === "mobility" && body.action === "read") {
    shop.stopped = body.vehiclePose;
    if (body.vehiclePose)
      shop.vehicle = { ...shop.vehicle, pose: body.vehiclePose as RideVehicle["pose"] };
    return { vehicles: [shop.vehicle], carries: [], flying: false };
  }
  if (shop && action === "mobility" && body.action === "vehicle-repair") {
    if (shop.failPayment) throw Error("Kas usaha tidak cukup untuk servis.");
    shop.payments.push([body.vehicleId, body.damageAt, body.repairFee]);
    await waitForConfirmation(shop);
    shop.cash -= shop.vehicle.damage!.fee;
    shop.vehicle = { ...shop.vehicle, damage: null, repairedAt: 11 };
    return {
      vehicles: [shop.vehicle],
      carries: [],
      flying: false,
    };
  }
  if (shop && action === "mobility" && body.action === "vehicle-armor") {
    const { vehicleId, armorFee } = body;
    const { armorPrice } = shop.vehicle;
    if (!armorPrice || vehicleId !== shop.vehicle.id || armorFee !== armorPrice)
      throw Error("Biaya armor berubah.");
    if (shop.failPayment || shop.cash < armorPrice)
      throw Error("Kas usaha tidak cukup untuk armor.");
    await waitForConfirmation(shop);
    shop.armorOrders.push([vehicleId, armorFee]);
    if (!shop.vehicle.armor) shop.cash -= armorPrice;
    shop.vehicle = { ...shop.vehicle, armor: true };
    return { vehicles: [shop.vehicle], carries: [], flying: false };
  }
  if (shop && action === "mobility" && body.action === "vehicle-paint") {
    if (shop.failPayment) throw Error("Kas usaha tidak cukup untuk cat.");
    const { vehicleId, previousPaintId, paintId, paintFee } = body;
    const { paintFinish, previousPaintFinish } = body;
    if (shop.vehicle.paintFinishSupported) {
      if (previousPaintFinish !== (shop.vehicle.tuning?.paintFinish ?? "glossy"))
        throw Error("Finishing cat berubah.");
      if (paintFinish !== "glossy" && paintFinish !== "doff")
        throw Error("Finishing cat tidak tersedia.");
    } else if (paintFinish !== undefined || previousPaintFinish !== undefined) {
      throw Error("Server belum mendukung finishing cat.");
    }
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
    await waitForConfirmation(shop);
    if (paintFee) {
      shop.owned.push(paintId);
      shop.cash -= paintFee;
    }
    shop.paintOrders.push([vehicleId, previousPaintId, paintId, paintFee]);
    shop.vehicle = {
      ...shop.vehicle,
      color: paint?.color ?? shop.vehicle.stockColor,
      paintId: paint?.id ?? null,
    };
    if (shop.vehicle.tuning && shop.vehicle.paintFinishSupported) {
      const tuning = { ...shop.vehicle.tuning };
      if (paintFinish === "doff") tuning.paintFinish = "doff";
      else delete tuning.paintFinish;
      shop.vehicle.tuning = tuning;
    }
    return { vehicles: [shop.vehicle], carries: [], flying: false };
  }
  if (shop && action === "mobility" && body.action === "vehicle-tune") {
    if (shop.failInstall) throw Error("Modifikasi gagal disimpan.");
    const tuning = { ...(body.tuning as NonNullable<RideVehicle["tuning"]>) };
    if (!shop.vehicle.plateSupported && (tuning.plateText != null || tuning.plateTheme != null))
      throw Error("Server belum mendukung plat nomor.");
    // An omitted plate preserves the saved one. Reset is an explicit empty string,
    // and the server returns stock tuning without either plate field.
    if (tuning.plateText === "") {
      delete tuning.plateText;
      delete tuning.plateTheme;
      delete tuning.plateRearOnly;
    } else if (
      tuning.plateText === undefined &&
      shop.vehicle.tuning?.plateText &&
      shop.vehicle.tuning.plateTheme
    ) {
      tuning.plateText = shop.vehicle.tuning.plateText;
      tuning.plateTheme = shop.vehicle.tuning.plateTheme;
      if (shop.vehicle.tuning.plateRearOnly) tuning.plateRearOnly = true;
    }
    await waitForConfirmation(shop);
    if (typeof body.bodyKitFee === "number") {
      shop.bodyKitFees.push(body.bodyKitFee);
      shop.cash -= body.bodyKitFee;
    }
    shop.tuneOrders.push([body.vehicleId, body.tuning]);
    shop.vehicle = { ...shop.vehicle, tuning };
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
