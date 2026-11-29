/** Idle players poll every 3 s: the server drops a mobility connection 8 s after its last read. */
export const IDLE_POLL_MS = 3000;
/** Stale authority: 5 s while riding/carrying, a little over the server's 8 s TTL otherwise. */
export const ACTIVE_STALE_MS = 5000;
export const IDLE_STALE_MS = 9000;
const NEAR_VEHICLE_M = 25;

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
