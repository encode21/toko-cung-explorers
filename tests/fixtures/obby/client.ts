import { createSnapshot } from "../warung/data";
import { fishingRequest } from "../fishing/client";
import { worldRequest as fixtureRequest } from "../hud/client";
export { onAccountExpired, WorldApiError } from "../hud/client";

const pet = {
  enabled: true,
  guest: false,
  adopted: false,
  name: "Oyen",
  trust: 0,
  trustDays: 3,
  bond: 0,
  fedToday: false,
  strokedToday: false,
  nextDayAt: new Date(Date.now() + 86400000).toISOString(),
  foodPrice: 1500,
  spot: [10.4, 3.4],
  kas: { cash: null, savings: 5000 },
};
/** Every feed counts as a new day, so one browser run can adopt the cat. */
function petRequest(d: { action: string; name?: string }) {
  if (d.action === "feed") {
    if (pet.adopted)
      Object.assign(pet, { bond: 100, fedToday: true, kas: { cash: null, savings: 3500 } });
    else if (++pet.trust === 3) pet.adopted = true;
  } else if (d.action === "stroke") pet.strokedToday = true;
  else if (d.action === "name") pet.name = d.name!;
  const levels = [
    { bond: 30, reward: "trick", label: "Trik berguling" },
    { bond: 100, reward: "collar", label: "Kalung lonceng" },
    { bond: 220, reward: "scarf", label: "Syal merah" },
    { bond: 400, reward: "badge", label: "Lencana Sahabat Oyen" },
  ].map((l) => ({ ...l, reached: pet.bond >= l.bond }));
  return structuredClone({ ...pet, levels });
}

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
  const warungDelivery = new URLSearchParams(location.search).has("warung-delivery");
  if (operation === "warung" && warungDelivery) {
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
  if (operation === "pets") return petRequest(data as { action: string; name?: string });
  if (operation === "kebun" && qa.kebunTransport) return qa.kebunTransport();
  if (operation === "fishing") return fishingRequest(data);
  if (operation === "usaha" && (qa.dailyRecap || warungDelivery))
    return { catalog: { kosPrice: 0, wartegPrice: 0 }, kas: null, kos: null, warteg: null };
  if (operation === "warung" && qa.dailyRecap) return createSnapshot("management");
  if (operation === "daily-recap" && qa.dailyRecap) return qa.dailyRecap;
  return fixtureRequest(operation, data);
}
