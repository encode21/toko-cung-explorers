import { boatClass, voyage, type BoatTrip } from "./voyage";

/** Visual state only. No rewards, bite time or client-supplied world coordinates. */
export type BoatPose = {
  trip: number;
  model: string;
  /** Null while waiting at the berth. */
  end: string | null;
  duration: number;
  seat: number;
  casts: number;
  castAt: number | null;
};

export function crewSeat(trip: BoatTrip, name: string) {
  const seat = trip.crew.findIndex((member) => member.me);
  if (seat >= 0) return seat;
  return Math.max(
    0,
    trip.crew.findIndex((m) => m.name === name && m.role === trip.role),
  );
}

export function validBoat(p: BoatPose | undefined, now: number): p is BoatPose {
  if (
    !p ||
    (p.end !== null && typeof p.end !== "string") ||
    !["umum", "perahu", "sedang", "besar"].includes(p.model)
  )
    return false;
  const remaining = Date.parse(p.end ?? "") - now;
  return (
    Number.isSafeInteger(p.trip) &&
    p.trip > 0 &&
    Number.isInteger(p.seat) &&
    p.seat >= 0 &&
    p.seat < boatClass(p.model).level &&
    Number.isInteger(p.casts) &&
    p.casts >= 0 &&
    Number.isFinite(p.duration) &&
    p.duration > 0 &&
    p.duration <= 3600 &&
    (p.end === null
      ? p.casts === 0 && p.castAt === null
      : remaining > 0 && remaining <= p.duration * 1000 + 5000) &&
    (p.castAt === null ||
      (Number.isSafeInteger(p.castAt) &&
        p.castAt <= now + 5000 &&
        p.castAt > now - p.duration * 1000))
  );
}

/** Parallel fishing lanes fan out only once clear of the jetty. */
export function boatPosition(p: BoatPose, now: number) {
  return voyage(p.end, p.duration, now, p);
}
