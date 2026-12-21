import { create } from "zustand";
import { worldRequest } from "@/services/world/client";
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
  busy: boolean;
  error: string | null;
}

export const useFleet = create<FleetState>(() => ({
  fleet: null,
  boat: null,
  busy: false,
  error: null,
}));

const READS = new Set(["read"]);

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

async function run<T extends { kas: { cash: number | null; savings: number } }>(
  op: "fleet" | "boat",
  action: string,
  extra: Record<string, unknown>,
): Promise<T | null> {
  const quiet = READS.has(action);
  if (!quiet) {
    if (useFleet.getState().busy) return null;
    useFleet.setState({ busy: true, error: null });
  }
  try {
    const data = await worldRequest<T>(op, {
      action,
      ...(quiet || !NEEDS_ID[op].has(action) ? {} : { requestId: createId() }),
      ...extra,
    });
    syncKas(data.kas);
    useFleet.setState(
      op === "fleet"
        ? { fleet: data as unknown as FleetSnapshot }
        : { boat: data as unknown as BoatSnapshot },
    );
    return data;
  } catch (e) {
    if (!quiet)
      useFleet.setState({
        error: e instanceof Error ? e.message : "Armada sementara tidak tersedia.",
      });
    return null;
  } finally {
    if (!quiet) useFleet.setState({ busy: false });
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
