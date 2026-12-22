import { createSnapshot } from "../warung/data";
import { fishingRequest } from "../fishing/client";
import { worldRequest as fixtureRequest } from "../hud/client";
export { onAccountExpired, WorldApiError } from "../hud/client";

/** Transport only is replaced; movement, collision, progression and UI remain production code. */
export async function worldRequest(operation: string, data: unknown) {
  const qa = window as Window & {
    obbyRequests?: { operation: string; data: unknown }[];
    deliveryEta?: number;
    dropPierSync?: boolean;
    dailyRecap?: unknown;
    kebunTransport?: () => Promise<unknown>;
  };
  (qa.obbyRequests ??= []).push({ operation, data: structuredClone(data) });
  if (operation === "warung" && new URLSearchParams(location.search).has("warung-delivery")) {
    const action = (data as { action?: string })?.action ?? "read";
    if (action === "personas") return { personas: {}, order: [] };
    const snapshot = createSnapshot("waiting");
    snapshot.warung!.id = 37;
    const eta = (qa.deliveryEta ??= Date.now() + 15000);
    snapshot.warung!.truckEta = eta;
    snapshot.warung!.deliveryTrips = [
      {
        id: 37,
        warungId: 37,
        gang: 1,
        house: 1,
        departAt: eta - 150000,
        etaAt: eta,
        returnAt: eta + 135000,
      },
    ];
    if (action === "deliveries") return { deliveryTrips: snapshot.warung!.deliveryTrips };
    return snapshot;
  }
  if (operation === "mobility" && new URLSearchParams(location.search).has("fishing")) {
    if (qa.dropPierSync) {
      qa.dropPierSync = false;
      throw new Error("Position sync interrupted");
    }
    return { vehicles: [], carries: [], flying: false, canFly: false, serverTime: Date.now() };
  }
  if (operation === "kebun" && qa.kebunTransport) return qa.kebunTransport();
  if (operation === "fishing") return fishingRequest(data);
  if (operation === "usaha" && qa.dailyRecap)
    return { catalog: { kosPrice: 0, wartegPrice: 0 }, kas: null, kos: null, warteg: null };
  if (operation === "warung" && qa.dailyRecap) return createSnapshot("management");
  if (operation === "daily-recap" && qa.dailyRecap) return qa.dailyRecap;
  return fixtureRequest(operation, data);
}
