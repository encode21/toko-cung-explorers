import { create } from "zustand";
import { protectedPower, validDent, type Dent } from "./collision.ts";
import type { RideVehicle } from "./model";

// The shader targets a spawn. The workshop rebinds saved damage to each new spawn.
let pending: Dent | undefined;
export function queueImpact(d: Dent | undefined) {
  pending = d;
}
export function pendingImpact(vehicles: RideVehicle[]) {
  return vehicles.some((v) => v.mine && pending?.id === "ride-" + v.id) ? pending : undefined;
}
export function syncDamage(vehicles: RideVehicle[]) {
  for (const v of vehicles) {
    const id = "ride-" + v.id;
    if (
      pending?.id === id &&
      ((v.damage?.at ?? 0) >= pending.at || (v.repairedAt ?? 0) >= pending.at)
    )
      pending = undefined;
    const visual = useDents.getState()[id];
    if (visual && (v.repairedAt ?? 0) >= visual.at) repairVehicle(id);
    if (v.damage) recordDent(v.damage);
  }
}

export const useDents = create<Record<string, Dent>>(() => ({}));
// Live impacts carry raw force on the wire. Server and traffic snapshots already
// contain the resulting damage, including marks from before the film was fitted.
export function recordImpact(d: Dent, rides: RideVehicle[]) {
  const target = rides.find((v) => d.id === "ride-" + v.id);
  if (d.at <= (target?.repairedAt ?? 0)) return false;
  return recordDent(target?.armor ? { ...d, power: protectedPower(d.power) } : d);
}

export function recordDent(d: Dent) {
  if (!validDent(d)) return false;
  const old = useDents.getState()[d.id];
  if (old && (old.at >= d.at || old.power > d.power)) return false;
  useDents.setState({ [d.id]: d });
  return true;
}
export function repairVehicle(id: string) {
  if (!useDents.getState()[id]) return;
  const next = { ...useDents.getState() };
  delete next[id];
  useDents.setState(next, true);
}
