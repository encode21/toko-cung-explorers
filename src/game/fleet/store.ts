import { create } from "zustand";
import { WorldApiError, worldRequest } from "@/services/world/client";
import { isBoatLimit } from "@/services/world/gateway-http";
import { createId } from "@/lib/id";
import { useWarung } from "@/game/warung/store";

/** Gurita Bisnis Juragan: armada per unit, lowongan lintas channel, mobil sewa NPC, dan melaut. Server-authoritative. */
export interface FleetUnit {
  id: number;
  kind: "motor" | "car" | "boat";
  model: string;
  name: string;
  hiring: boolean;
  busy: boolean;
  capacity: number | null;
  voyage?: { status: "boarding" | "sailing"; room: string; members: number };
  worker?: string | null;
  owner?: string;
  taken?: boolean;
  workerPercent?: number;
}
export interface FleetCareer {
  motorTrips: number;
  carTrips: number;
  rating: number;
  gocarUnlocked: boolean;
  hireUnlocked: boolean;
  next:
    | { kind: "gocar"; have: number; need: number }
    | { kind: "hire"; have: number; need: number; rating: number }
    | null;
}
export interface FleetSnapshot {
  kas: { cash: number | null; savings: number; wallet: "cash" | "savings" };
  career: FleetCareer;
  catalog: {
    motors: { id: string; name: string; price: number }[];
    boats: { id: string; name: string; capacity: number; price: number }[];
  };
  split: { workerPercent: number; ownerPercent: number; rentalDriverPercent: number };
  units: FleetUnit[];
  vacancies: FleetUnit[];
  assignment: {
    id: number;
    kind: "hire" | "rental";
    vehicleClass: "motor" | "car";
    unit: FleetUnit | null;
    owner: string;
    driverPercent: number;
    graceSeconds: number;
  } | null;
  receipts: { amount: number; item: string; at: string }[];
}
export interface BoatPayment {
  value: number;
  sharePercent: number;
  net: number;
  crates: number;
  rare: number;
  role: "owner" | "worker" | "solo";
  ownerCuts?: number;
  contract: { id: string; target: number; met: boolean } | null;
  boat: string;
}
export interface BoatSnapshot {
  kas: { cash: number | null; savings: number };
  boat: {
    rating: number;
    tripsToday: number;
    tripsPerDay: number;
    dock?: { x: number; z: number; radius: number };
    routeSeconds: number;
    haulsPerTrip: number;
    cratePrice: number;
    publicPercent: number;
    workerPercent: number;
    contracts: {
      id: string;
      target: number;
      crate_price: number;
      min_rating: number;
      available: boolean;
    }[];
    trip: {
      id: number;
      unitId?: number | null;
      boat: string;
      room: string;
      status: "boarding" | "sailing";
      capacity: number;
      role: "owner" | "worker" | "solo";
      contract: string | null;
      casts: number;
      crates: number;
      rare: number;
      netOut: boolean;
      biteAt: number | null;
      returnsAt: string | null;
      crew: {
        me?: boolean;
        playerId?: string | null;
        castAt?: number | null;
        name: string;
        role: string;
        contract: string | null;
        casts: number;
        crates: number;
      }[];
    } | null;
    lastPayment: BoatPayment | null;
  };
}

interface FleetState {
  fleet: FleetSnapshot | null;
  boat: BoatSnapshot | null;
  /** Unix milliseconds, local feedback only. Laravel validates each cast. */
  castReadyAt: number;
  /** A transport throttle applies to all boat actions and reads, unlike a net cooldown. */
  boatRetryAt: number;
  busy: boolean;
  error: string | null;
}

export const useFleet = create<FleetState>(() => ({
  fleet: null,
  boat: null,
  castReadyAt: 0,
  boatRetryAt: 0,
  busy: false,
  error: null,
}));

// WorldBoat checks world-juragan.min_seconds_between_casts against the last *haul*.
const CAST_WAIT_MS = 12_000;
const CAST_KEY = "cung.melaut.next-cast";
const pending: Partial<Record<"boat" | "fleet", symbol>> = {};

if (typeof window !== "undefined")
  window.addEventListener("world-account-cleared", () => {
    delete pending.boat;
    delete pending.fleet;
    useFleet.setState(useFleet.getInitialState());
    try {
      sessionStorage.removeItem(CAST_KEY);
    } catch {
      // Private browsing may have disabled storage.
    }
  });

function nextCast({ trip, haulsPerTrip }: BoatSnapshot["boat"], action: string) {
  if (!trip || trip.netOut || !trip.casts || trip.casts >= haulsPerTrip) return 0;
  const { boat, castReadyAt } = useFleet.getState();
  const previous = boat?.boat.trip;
  const sameTrip = previous?.id === trip.id;
  if (sameTrip && previous.casts === trip.casts) return castReadyAt;

  // A poll can confirm a haul if its reply was lost. Do not restart the timer on later polls.
  const now = Date.now();
  const until = action === "haul" || (sameTrip && previous.netOut) ? now + CAST_WAIT_MS : 0;
  try {
    const key = `${trip.id}:${trip.casts}`;
    if (until) sessionStorage.setItem(CAST_KEY, JSON.stringify({ key, until }));
    else {
      const saved = JSON.parse(sessionStorage.getItem(CAST_KEY) ?? "null");
      if (saved?.key === key && saved.until > now && saved.until <= now + CAST_WAIT_MS)
        return Number(saved.until);
    }
  } catch {
    // The in-memory timer still works without session storage.
  }
  return until;
}

function syncKas(kas: { cash: number | null; savings: number }) {
  useWarung.setState((w) =>
    w.data
      ? {
          data: {
            ...w.data,
            savings: kas.savings,
            warung:
              w.data.warung && kas.cash !== null
                ? { ...w.data.warung, cash: kas.cash }
                : w.data.warung,
          },
        }
      : {},
  );
}

async function run<T extends FleetSnapshot | BoatSnapshot>(
  op: "fleet" | "boat",
  action: string,
  extra: Record<string, unknown>,
): Promise<T | null> {
  const quiet = action === "read";
  const { busy, boat, castReadyAt, boatRetryAt } = useFleet.getState();
  if (quiet ? pending[op] : busy) return null;
  if (op === "boat" && Date.now() < boatRetryAt) return null;
  if (op === "boat" && action === "cast" && Date.now() < castReadyAt) return null;
  // An action takes precedence over an earlier heartbeat, especially during the bite window.
  const ticket = (pending[op] = Symbol());
  if (!quiet) useFleet.setState({ busy: true, error: null });
  try {
    const data = await worldRequest<T>(op, {
      action,
      ...(quiet || !NEEDS_ID[op].has(action) ? {} : { requestId: createId() }),
      ...extra,
    });
    if (pending[op] !== ticket) return null;
    syncKas(data.kas);
    if ("boat" in data) {
      // Keep e.g. a contract refusal visible across heartbeats, but never carry errors
      // from the previous trip into the settlement or from a failed load into the dock.
      const resetError =
        !boat ||
        boatRetryAt > 0 ||
        boat.boat.trip?.id !== data.boat.trip?.id ||
        boat.boat.tripsToday > data.boat.tripsToday;
      useFleet.setState({
        boat: data,
        castReadyAt: nextCast(data.boat, action),
        boatRetryAt: 0,
        ...(resetError ? { error: null } : {}),
      });
    } else useFleet.setState({ fleet: data });
    return data;
  } catch (e) {
    if (pending[op] !== ticket) return null;
    if (action === "board" && e instanceof WorldApiError && e.status === 409)
      void fleetCommand("read");
    if (op === "boat" && e instanceof WorldApiError && e.status === 429) {
      if (e.retryAfter || !isBoatLimit(e.message)) {
        useFleet.setState({
          boatRetryAt: Date.now() + (e.retryAfter ?? 5) * 1000,
          error: boat ? null : "Dermaga belum bisa dimuat. Coba lagi sebentar.",
        });
        return null;
      }
      // Game rules do not block the crew heartbeat.
      if (action === "cast") {
        useFleet.setState({ castReadyAt: Date.now() + CAST_WAIT_MS });
        return null;
      }
    }
    if (!quiet || (op === "boat" && !boat))
      useFleet.setState({
        error: e instanceof Error ? e.message : "Armada sementara tidak tersedia.",
      });
    return null;
  } finally {
    if (pending[op] === ticket) {
      delete pending[op];
      if (!quiet) useFleet.setState({ busy: false });
    }
  }
}

const NEEDS_ID = {
  fleet: new Set(["buy_boat", "take_job", "rent_car"]),
  boat: new Set(["board"]),
} as const;

/** Read doubles as the 60 s reconnect heartbeat for an active permit. */
export const fleetCommand = (action: string, extra: Record<string, unknown> = {}) =>
  run<FleetSnapshot>("fleet", action, extra);
export const boatCommand = (action: string, extra: Record<string, unknown> = {}) =>
  run<BoatSnapshot>("boat", action, extra);

/** Crates the server will grant for hauling `offMs` away from the bite (mirrors config haul_windows). */
export function haulGrade(offMs: number): "pas" | "bagus" | "telat" | "lepas" {
  const off = Math.abs(offMs);
  return off <= 600 ? "pas" : off <= 1500 ? "bagus" : off <= 3000 ? "telat" : "lepas";
}
