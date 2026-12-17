import type { ClubSnapshot, DanceId } from "./model.ts";
import { VENUE_FLOOR, type ClubSeat } from "./venue-layout.ts";

export type ClubService = "dance" | "cheers";
export const PERFORMERS = [
  {
    id: "luna",
    name: "Luna",
    color: "#552855",
    service: "dance",
    dance: "disco",
    tights: "#2f2230",
    trim: "#ffe575",
  },
  {
    id: "nara",
    name: "Nara",
    color: "#b72243",
    service: "dance",
    dance: "shuffle",
    tights: "#301e28",
    trim: "#ffdfa2",
  },
  {
    id: "kira",
    name: "Kira",
    color: "#195c90",
    service: "dance",
    dance: "salsa",
    tights: "#191729",
    trim: "#d6f7ff",
  },
  {
    id: "sari",
    name: "Sari",
    color: "#30253f",
    service: "cheers",
  },
  {
    id: "mika",
    name: "Mika",
    color: "#c0294a",
    service: "cheers",
  },
  {
    id: "alya",
    name: "Alya",
    color: "#2867b9",
    service: "cheers",
  },
] as const satisfies readonly {
  id: string;
  name: string;
  color: string;
  service: ClubService;
  dance?: DanceId;
  tights?: string;
  trim?: string;
}[];
export type Performer = (typeof PERFORMERS)[number];
export type PerformerId = Performer["id"];

// Keep Mika and the dancers off the floor and out of bookings until their chibi rigs are replaced.
export const CLUB_ROSTER: readonly Performer[] = PERFORMERS.filter(
  (p) => p.service !== "dance" && p.id !== "mika",
);

export interface Booking {
  performer: PerformerId;
  service: ClubService;
  startedAt: number;
  endsAt: number;
  seatId?: string;
}

export function activeBooking(data: ClubSnapshot | null, id: PerformerId, now: number) {
  if (!data) return;
  for (const member of Object.values(data.members)) {
    const b = member.booking;
    if (member.expiresAt > now && b?.performer === id && b.startedAt <= now && now < b.endsAt)
      return b;
  }
  return undefined;
}

// A guest may stand up before the paid session at this seat ends.
export function companionAtSeat(data: ClubSnapshot | null, seatId: string, now: number) {
  if (!data) return false;
  return Object.values(data.members).some(
    ({ booking, expiresAt }) =>
      expiresAt > now && booking?.seatId === seatId && booking.endsAt > now,
  );
}

// The booth has a second cushion. At individual chairs provide a small matching
// stool beside the table so another player's seat and the exit aisle stay free.
export function companionPose(seat: ClubSeat) {
  const [x, y, z] = seat.position;
  const sofa = seat.style === "sofa";
  const stool = seat.style === "stool";
  const rear = seat.id.startsWith("club-rear-");
  const side = sofa
    ? -Math.sign(x)
    : stool
      ? seat.id.startsWith("club-upper-")
        ? Math.sign(x)
        : 1
      : rear
        ? seat.yaw < 0
          ? 1
          : -1
        : Math.sign(x) * Math.sign(Math.cos(seat.yaw));
  const lateral = side * (sofa ? 0.94 : stool ? 0.82 : 0.67);
  const forward = sofa ? 0.13 : stool ? -0.11 : 0.48;
  const height = sofa || stool ? seat.seatHeight : 0.43;
  return {
    x: x + Math.cos(seat.yaw) * lateral + Math.sin(seat.yaw) * forward,
    y: y - VENUE_FLOOR + height,
    z: z - Math.sin(seat.yaw) * lateral + Math.cos(seat.yaw) * forward,
    yaw: seat.yaw - side * (sofa ? 0.58 : stool ? 1.06 : 1.45),
    seatHeight: height,
    stool: sofa ? 0 : height,
  };
}
