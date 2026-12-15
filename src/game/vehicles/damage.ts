import { create } from "zustand";
import { validDent, type Dent } from "./collision";

// Damage belongs to a spawn, never to its model, paint, seat or driver.
export const useDents = create<Record<string, Dent>>(() => ({}));
export function recordDent(d: Dent) {
  if (!validDent(d)) return;
  const old = useDents.getState()[d.id];
  if (old && (old.at >= d.at || old.power > d.power)) return;
  useDents.setState({ [d.id]: d });
}
export function repairVehicle(id: string) {
  if (!useDents.getState()[id]) return;
  const next = { ...useDents.getState() };
  delete next[id];
  useDents.setState(next, true);
}
