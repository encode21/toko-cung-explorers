import { PLAYER_VISUAL_DROP, type BenchSpot } from "../world/street-props";
import { elevation } from "./model";
import { rentals } from "./places";

export const ORANGE_TENT = "#ef852c";
export const TENT_PRICE = 50000;
export const CAMP_SLOTS = ["bed", "left", "right"] as const;
export type CampSlot = (typeof CAMP_SLOTS)[number];
export type CampSite = { x: number; z: number; yaw: number; color: string };
export type PlayerCamp = CampSite & {
  id: string;
  mine: boolean;
  occupied: CampSlot[];
  grill?: Satay | null;
  using: CampSlot | null;
  closingAt: number | null;
};
export type Camping = {
  free: string;
  rented: string[];
  list: PlayerCamp[];
  wallet: { cash: number | null; savings: number } | null;
};

export function tentOptions({ free, rented }: Pick<Camping, "free" | "rented">) {
  const colors = free === ORANGE_TENT ? [{ name: "Oranye", paint: free }, ...rentals] : rentals;
  return colors.map(({ paint, name }) => ({
    paint,
    name,
    price: paint === free || rented.includes(paint) ? 0 : TENT_PRICE,
  }));
}

export function campPoint(site: CampSite, side: number, front: number): [number, number, number] {
  const c = Math.cos(site.yaw),
    s = Math.sin(site.yaw);
  const x = site.x + side * c + front * s,
    z = site.z - side * s + front * c;
  return [x, elevation(x, z), z];
}

export function campSeat(camp: PlayerCamp, slot: CampSlot): BenchSpot {
  const side = slot === "bed" ? 0 : slot === "left" ? -1 : 1;
  return {
    id: "camp-" + camp.id + "-" + slot,
    label: side ? "Kursi kemah" : "Alas tidur",
    position: campPoint(camp, side * 1.6, side ? 4.25 : 0),
    yaw: camp.yaw + ((side === 1 ? -1 : 1) * Math.PI) / 2,
    radius: side ? 1.75 : 2.8,
    seatHeight: side ? 0.48 : 0.235,
    standPosition: campPoint(camp, side * 2.6, side ? 4.25 : 2.82),
  };
}

// Bottom of the trousers / back in the exported Sit and LieDown clips, in metres.
// The mattress is part of the rigid tent model, so it uses the tent's floor height.
const contact = {
  adult: { seat: 0.165, back: 0.25 },
  child: { seat: 0.16, back: 0.215 },
  base: { seat: 0.227, back: 0.065 },
};
export function campRestPose(seat: BenchSpot, slot: CampSlot, rig: keyof typeof contact) {
  const lying = slot === "bed";
  const [x, y, z] = seat.position;
  const { yaw } = seat;
  // Leave room behind the hips for the chair back and in front for the boots.
  const forward = lying ? -0.17 : 0.17;
  const across = lying ? -0.3 : 0;
  return {
    x: x + forward * Math.sin(yaw) + across * Math.cos(yaw),
    y: y + PLAYER_VISUAL_DROP + seat.seatHeight! - (lying ? contact[rig].back : contact[rig].seat),
    z: z + forward * Math.cos(yaw) - across * Math.sin(yaw),
    yaw,
  };
}

export const GRILL = { side: -2.23, front: 2.49, height: 0.68 };
export type Satay = { cook: string; started: number; flipped: boolean };
export function satayStage(skewers: Satay | null, now: number) {
  if (!skewers) return "idle";
  const age = now - skewers.started;
  if (age >= 9500) return "burnt";
  if (age < 2300) return "cooking";
  return skewers.flipped ? "serve" : "flip";
}

export function grillStep(grill: Satay | null, player: string, now: number) {
  if (grill && grill.cook !== player) return null;
  const stage = satayStage(grill, now);
  return stage === "idle" ? "start" : stage;
}

// Bend a walk around the same side of the camp in both directions. Keep the
// shared walking clock so talking, turning around and reconnecting still agree.
export function avoidCamps(
  at: { x: number; z: number; yaw: number },
  camps: CampSite[] | undefined,
  walking: boolean,
) {
  if (!camps?.length) return;
  const radius = 5.5,
    reach = 2.25 * radius;
  const s = Math.sin(at.yaw),
    c = Math.cos(at.yaw);
  if (walking)
    for (const camp of camps) {
      const dx = at.x - camp.x,
        dz = at.z - camp.z;
      const along = dx * s + dz * c,
        side = dx * c - dz * s;
      if (Math.abs(along) >= reach || Math.abs(side) >= radius) continue;
      const sign =
        Math.abs(side) < 0.001
          ? Math.abs(c) > 0.5
            ? Math.sign(c)
            : Math.sign(s)
          : Math.sign(side);
      const angle = (Math.PI * along) / reach;
      const shift = (sign * radius - side) / 2;
      at.x += c * shift * (1 + Math.cos(angle));
      at.z -= s * shift * (1 + Math.cos(angle));
      at.yaw -= Math.atan((shift * Math.sin(angle) * Math.PI) / reach);
    }
  // Camps are at least 11 m apart. A stationary visitor or a bend between two
  // adjacent sites can always move to the nearest edge without entering another.
  for (const camp of camps) {
    const dx = at.x - camp.x,
      dz = at.z - camp.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    const d = Math.sqrt(d2);
    at.x = camp.x + (d ? dx / d : c) * radius;
    at.z = camp.z + (d ? dz / d : -s) * radius;
  }
}
