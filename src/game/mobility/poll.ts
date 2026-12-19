/** Idle players poll every 3 s: the server drops a mobility connection 8 s after its last read, 20 s in a vehicle. */
export const IDLE_POLL_MS = 3000;
/** Stale authority: 5 s while carrying, a little over the server's 8 s TTL otherwise. */
export const ACTIVE_STALE_MS = 5000;
export const IDLE_STALE_MS = 9000;
const SEAT_TTL_MS = 20000;
const NEAR_VEHICLE_M = 25;

/** A seat lasts as long here as on the server. Dropping it on a short break would eject the whole party. */
export const mobilityStale = (age: number, connected: boolean, active: boolean, seated: boolean) =>
  seated ? age > SEAT_TTL_MS : !connected || age > (active ? ACTIVE_STALE_MS : IDLE_STALE_MS);

type PollState = {
  flying: boolean;
  vehicleLeaving: boolean;
  carries: { carrier: string; passenger: string }[];
  vehicles?: { pose: { x: number; z: number }; occupants: { connectionId: string }[] }[];
};

/** Poll every second only when a vehicle, carry or flight involves this player or a vehicle is close by. */
export function mobilityPollActive(s: PollState, me: string, pos: readonly number[]) {
  if (s.flying || s.vehicleLeaving) return true;
  if (s.carries.some((p) => p.carrier === me || p.passenger === me)) return true;
  return (s.vehicles ?? []).some(
    (v) =>
      v.occupants.some((o) => o.connectionId === me) ||
      Math.hypot(v.pose.x - pos[0]!, v.pose.z - pos[2]!) < NEAR_VEHICLE_M,
  );
}
