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
import { mobilityNow } from "../mobility/store";
import { playWarungSfx } from "../audio/sfx";
import { passedGate } from "./pursuit";
import { heldAt, STOP } from "./police-stop";

export const PATROL_IDS = ["jakarta-senayan-0", "jakarta-scbd-0"];
/** Milliseconds for the traffic host to answer. */
export const PURSUIT_WAIT = 4000;
const circuits = ["senayan", "scbd"].map((route) => ({ route, id: "jakarta-" + route + "-0" }));
export const usePatrolAlert = create(() => ({ id: "", busted: false }));
export function updatePatrolAlert(driver: string) {
  const id = circuits.find((c) => trafficVehicles.get(c.id)?.pursuing === driver)?.id ?? "";
  if (id !== usePatrolAlert.getState().id) usePatrolAlert.setState({ id });
  const held = busted();
  if (held === usePatrolAlert.getState().busted) return;
  usePatrolAlert.setState({ busted: held });
  if (held) playWarungSfx("thief");
}
export const pursuingCar = () => trafficVehicles.get(usePatrolAlert.getState().id);
/** The local driver is held in the car until the officer has finished. */
export const busted = () => heldAt(pursuingCar()?.stoppedAt, mobilityNow());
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
  return {
    patrols,
    ack,
    papers: usePolice.getState().papers,
    hit: hit && Math.abs(now - hit.at) < 2400 ? hit : undefined,
  };
}
type Ticket = NonNullable<NonNullable<MobilitySnapshot["traffic"]>["ticket"]>;
const REASONS = {
  speed: "Melebihi 80 km/j",
  checkpoint: "Menerobos razia",
  pedestrian: "Menabrak pejalan kaki",
  patrol: "Menabrak mobil polisi",
};
/** `ticket` is already paid on the server. It stays here until the officer has told the driver. */
export const usePolice = create<{
  ticket: Ticket | null;
  line: string;
  atWindow: boolean;
  papers: boolean;
}>(() => ({ ticket: null, line: "", atWindow: false, papers: false }));

/** A free patrol car that can reach the driver, or the checkpoint's while the razia is open. */
export function ticketPatrol() {
  const [x, , z] = useGame.getState().playerPos;
  return PATROL_IDS.find((id) => {
    const car = trafficVehicles.get(id);
    return (
      car &&
      !car.pursuing &&
      (Math.hypot(car.x - x, car.z - z) <= 60 ||
        (checkpointOpen(mobilityNow()) && passedGate(id, { x, z })))
    );
  });
}

export function ticketLine(age: number, mine: boolean) {
  const { ticket } = usePolice.getState();
  if (!mine) return "Selamat bertugas. Tertib berkendara, ya.";
  // The notice clears the ticket, so remember which conversation this is.
  if (age < STOP.fine) told = ticket ?? null;
  if (!told)
    return age < STOP.fine
      ? "Permisi. Tadi mobil patroli kami tersenggol."
      : "Kali ini saya beri peringatan. Hati-hati, ya.";
  return age < STOP.fine
    ? `Permisi. Pelanggaran: ${REASONS[told.reason].toLowerCase()}.`
    : `Dendanya Rp${told.amount.toLocaleString("id-ID")}. Hati-hati, ya.`;
}
let told: Ticket | null = null;

/** Show the money leaving. */
export function settleTicket(id = usePolice.getState().ticket?.id) {
  const { ticket } = usePolice.getState();
  if (!ticket || ticket.id !== id) return;
  usePolice.setState({ ticket: null });
  const reason = `Tilang · ${REASONS[ticket.reason]}`;
  if (ticket.amount > 0) {
    showSpending({ wallet: ticket.wallet, amount: ticket.amount, reason, fine: true });
    playWarungSfx("cash");
  } else useGame.getState().setToast(reason);
}

export function receiveTicket(ticket: Ticket | null) {
  if (!ticket || ack === ticket.id) return;
  ack = ticket.id;
  const { wallet, balance } = ticket;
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
  settleTicket(); // An earlier fine whose officer never arrived.
  usePolice.setState({ ticket });
  if (!pursuingCar() && !ticketPatrol()) settleTicket();
  // A driver who keeps fleeing, or leaves the city, still sees what was paid.
  else window.setTimeout(() => settleTicket(ticket.id), 60000);
}
