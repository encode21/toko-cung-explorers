import { BUS_TIMETABLE } from "@/game/world/bus-timetable";
import { worldRequest as request } from "../hud/client";
export { WorldApiError, onAccountExpired } from "../hud/client";
export async function worldRequest(action: string, body: any) {
  const shop = (window as any).serviceTest;
  if (shop && action === "mobility" && body.action === "vehicle-repair") {
    shop.payments.push([body.vehicleId, body.damageAt, body.repairFee]);
    return {
      vehicles: [{ ...shop.vehicle, damage: null, repairedAt: 11 }],
      carries: [],
      flying: false,
    };
  }
  const state = (window as any).gateTest;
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
