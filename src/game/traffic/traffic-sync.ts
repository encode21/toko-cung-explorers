/** One elected connected/visible peer owns traffic. Followers never simulate on missing data. */
import { syncFalls, useFalls, restoreFixtures } from "../world/roadside";
import { patrolBumps } from "./pursuit";
import { trafficVehicles } from "./traffic-runtime";
import { useGame } from "@/state/game-store";
import { remoteStates } from "@/net/useWorldChannel";
import { useDents, recordDent, repairVehicle } from "../vehicles/damage";
import { useMobility, mobilityNow } from "../mobility/store";
import { useOps } from "@/state/ops-store";
import { createId } from "@/lib/id";
import { useNet } from "@/net/net-store";
import { getActiveChannel, playerId } from "@/net/useWorldChannel";
import { LOW_QUALITY } from "@/game/engine/quality";
import { busDriver } from "@/game/world/bus-sync";
import {
  VEHICLE_IDS,
  validTrafficSnapshot,
  reconcileProgress,
  type TrafficSnap,
  type TrafficVehicleSnap,
  type FleetClock,
} from "./traffic-protocol";
export type { TrafficSnap } from "./traffic-protocol";
export const trafficDistances = new Map<string, Omit<TrafficVehicleSnap, "id">>();
export const fleetClocks = new Map<string, FleetClock>();
// Leave room for one missed 280 ms phone broadcast. Never coast through a long outage.
const COAST_MS = 650;
let transitMs = 0;
function snapshotAge() {
  return Math.max(0, performance.now() - receivedAt);
}
export function fleetHandoff(id: string) {
  const bus = latest?.buses?.find((b) => b.id === id);
  if (!bus) return;
  const age = snapshotAge();
  return {
    time: bus.time + (transitMs + Math.min(age, COAST_MS)) * bus.pace,
    pace: age >= COAST_MS ? 0 : bus.pace,
  };
}
let latest: TrafficSnap | null = null;
let lastDamageSync = -Infinity;
let receivedAt = 0,
  lastPublishAt = 0,
  sequence = 0;
let owner: string | null = null,
  epoch = "";
let signature = "";
const retired = new Set<string>();
/** Quiet vs busy publish gaps (ms). Wider on phones to cut JSON + radio cost. */
const PUBLISH_QUIET_MS = LOW_QUALITY ? 280 : 125;
const PUBLISH_BUSY_MS = LOW_QUALITY ? 120 : 40;
export function trafficAuthority() {
  const net = useNet.getState();
  const elected = net.connected
    ? (net.roster
        .filter((r) => r.available !== false)
        .sort(
          (a, b) =>
            Number(b.id === busDriver()) - Number(a.id === busDriver()) ||
            (a.joinedAt ?? 0) - (b.joinedAt ?? 0) ||
            a.id.localeCompare(b.id),
        )[0]?.id ?? null)
    : null;
  if (elected !== owner) {
    if (latest) retired.add(latest.epoch);
    owner = elected;
    sequence = 0;
    signature = "";
    lastPublishAt = 0;
    epoch = elected === playerId ? createId() : "";
    if (elected === playerId && latest)
      useOps.setState({
        truck: latest.truck,
        packingBusy: latest.packingBusy ?? false,
      });
  }
  return elected;
}
export function isTrafficHost() {
  return trafficAuthority() === playerId;
}
export function resetTrafficSync() {
  useFalls.setState({ byId: new Map() });
  latest = null;
  lastDamageSync = -Infinity;
  owner = null;
  receivedAt = 0;
  transitMs = 0;
  lastPublishAt = 0;
  sequence = 0;
  epoch = "";
  signature = "";
  retired.clear();
  trafficDistances.clear();
  fleetClocks.clear();
  patrolBumps.clear();
}
export function handleTrafficSnap(snap: TrafficSnap) {
  if (
    !validTrafficSnapshot(snap) ||
    snap.host !== trafficAuthority() ||
    snap.host === playerId ||
    retired.has(snap.epoch)
  )
    return;
  if (latest?.epoch === snap.epoch && snap.seq <= latest.seq) return;
  if (latest && latest.epoch !== snap.epoch) retired.add(latest.epoch);
  latest = snap;
  for (const v of snap.vehicles) if (!v.active && v.state !== "SPAWNING") repairVehicle(v.id);
  // Periodic recovery for late joiners, including parked cars with no driver pose stream.
  if (snap.fallen) syncFalls(snap.fallen, mobilityNow());
  if (snap.dents) {
    const rides = useMobility.getState().vehicles ?? [];
    for (const d of snap.dents)
      if (
        d.at <= mobilityNow() + 5000 &&
        (snap.vehicles.some((v) => v.id === d.id && v.active) ||
          rides.some((v) => `ride-${v.id}` === d.id))
      )
        recordDent(d);
  }
  receivedAt = performance.now();
  transitMs = Math.max(0, Math.min(350, mobilityNow() - snap.at));
  useOps.setState({
    truck: snap.truck,
    packingBusy: snap.packingBusy ?? false,
  });
}
export function getSyncedVehicle(id: string) {
  if (isTrafficHost() || !latest || latest.host !== owner) return null;
  const v = latest.vehicles.find((v) => v.id === id);
  if (!v) return null;
  const age = snapshotAge();
  const travel = (transitMs + Math.min(age, COAST_MS)) / 1000;
  return {
    ...v,
    distance: v.distance + (v.state === "MOVING" && !v.pursuit ? v.speed * travel : 0),
    speed: age >= COAST_MS ? 0 : v.speed,
  };
}
/** Handoff adopts the previous owner's most recent state, including active/route state. */
export function getTrafficHandoff(id: string) {
  return latest?.vehicles.find((v) => v.id === id) ?? null;
}
/** The relay closes a socket on messages over 32 KB; full-precision numbers could reach that. */
const short = (n: number) => Math.round(n * 1000) / 1000;
export function maybePublishTraffic(nowMs: number, force = false) {
  if (!isTrafficHost()) return;
  const channel = getActiveChannel();
  if (!channel) return;
  const vehicles = [...trafficDistances].map(([id, v]) => ({
    id,
    ...v,
    distance: short(v.distance),
    speed: short(v.speed),
  }));
  if (!VEHICLE_IDS.every((id) => trafficDistances.has(id))) return;
  const nextSignature = JSON.stringify([
    useOps.getState().truck,
    vehicles.map((v) => [v.id, v.active, v.state, v.routeId, v.pursuit?.driver]),
  ]);
  if (
    !force &&
    nowMs - lastPublishAt < (nextSignature === signature ? PUBLISH_QUIET_MS : PUBLISH_BUSY_MS)
  )
    return;
  signature = nextSignature;
  lastPublishAt = nowMs;
  const payload: TrafficSnap = {
    host: playerId,
    epoch,
    seq: ++sequence,
    at: mobilityNow(),
    truck: useOps.getState().truck,
    vehicles,
    buses: [...fleetClocks.values()],
    packingBusy: useOps.getState().packingBusy,
  };
  if (nowMs - lastDamageSync >= 1000) {
    lastDamageSync = nowMs;
    payload.dents = Object.values(useDents.getState()).map((d) => ({
      ...d,
      x: short(d.x),
      z: short(d.z),
      power: short(d.power),
    }));
    payload.fallen = restoreFixtures(mobilityNow(), (p) => {
      const [x, , z] = useGame.getState().playerPos;
      if (Math.hypot(x - p.x, z - p.z) < 12) return true;
      for (const v of remoteStates.values()) if (Math.hypot(v.x - p.x, v.z - p.z) < 12) return true;
      for (const v of trafficVehicles.values())
        if (Math.hypot(v.x - p.x, v.z - p.z) < 8) return true;
      return false;
    });
  }
  latest = payload;
  void channel.send({ type: "broadcast", event: "traffic", payload });
}
export const followDistance = reconcileProgress;
if (import.meta.env.DEV && typeof window !== "undefined")
  Object.assign(window, {
    trafficDebug: () => ({
      connected: useNet.getState().connected,
      room: useNet.getState().room,
      connectionError: useNet.getState().connectionError,
      players: useNet.getState().roster.length,
      owner: trafficAuthority(),
      host: isTrafficHost(),
      epoch,
      sequence,
      receivedAt,
      snapshot: latest,
      entities: [...trafficDistances],
    }),
  });
