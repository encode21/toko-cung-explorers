import { showSpending } from "@/state/spending";
import { create } from "zustand";
import type { RidePose } from "../vehicles/model";
import { worldMinutes } from "../time/model";
import { trafficVehicles } from "./traffic-runtime";
import type { MobilitySnapshot } from "../mobility/model";
import { useGame } from "@/state/game-store";
import { useWarung } from "../warung/store";
import { useOjek } from "../ojek/store";
import { useUsaha } from "../usaha/store";

const circuits = ["senayan", "scbd"].map((route) => ({ route, id: "jakarta-" + route + "-0" }));
export const usePatrolAlert = create(() => ({ id: "" }));
export function updatePatrolAlert(driver: string) {
  const id = circuits.find((c) => trafficVehicles.get(c.id)?.pursuing === driver)?.id ?? "";
  if (id !== usePatrolAlert.getState().id) usePatrolAlert.setState({ id });
}
export const pursuingCar = () => trafficVehicles.get(usePatrolAlert.getState().id);
export const checkpointOpen = (now: number) =>
  [7, 8, 16, 17].includes(Math.floor(worldMinutes(now) / 60));
let hit: { id: string; vehicle: string; x: number; y: number; z: number; at: number } | undefined;
let ack: string | undefined;
export function witnessContact(id: string, vehicle: string, p: RidePose, at: number) {
  hit = { id, vehicle, x: p.x, y: p.y, z: p.z, at: Math.floor(at) };
}
export function trafficEvidence(now: number) {
  const patrols = circuits.flatMap(({ id, route }) => {
    const p = trafficVehicles.get(id);
    return p ? [{ route, x: p.x, z: p.z }] : [];
  });
  return { patrols, ack, hit: hit && Math.abs(now - hit.at) < 2400 ? hit : undefined };
}
export function receiveTicket(ticket: NonNullable<MobilitySnapshot["traffic"]>["ticket"]) {
  if (!ticket || ack === ticket.id) return;
  ack = ticket.id;
  const { wallet, balance, amount, reason } = ticket;
  const cash = wallet === "cash";
  useWarung.setState(({ data }) =>
    data
      ? {
          data: cash
            ? { ...data, warung: data.warung ? { ...data.warung, cash: balance } : data.warung }
            : { ...data, savings: balance },
        }
      : {},
  );
  useOjek.setState(({ data }) =>
    data ? { data: { ...data, ojek: { ...data.ojek, [wallet]: balance } } } : {},
  );
  if (cash) useUsaha.setState(({ data }) => (data ? { data: { ...data, kas: balance } } : {}));
  const labels = {
    speed: "Melebihi 80 km/j",
    checkpoint: "Menerobos razia",
    pedestrian: "Menabrak pejalan kaki",
  };
  const message = `Tilang · ${labels[reason]}`;
  if (amount > 0) showSpending({ wallet, amount, reason: message });
  else useGame.getState().setToast(message);
}
