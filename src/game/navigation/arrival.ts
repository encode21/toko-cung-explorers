/** On foot this is inside the destination ring; on a dock or pavement it cannot be missed. */
const RADIUS = 3;
// These end with their own step, not by being near: a handover, a passenger, a debt, going in to sleep.
const OWN_ENDING = /^(prolog|convoy|ojek|home|delivery|kulakan|festival|warung)-/;

/** A chosen place needs no arrows once the player stands there. */
export function hasArrived(
  waypoint: string | null,
  goal: readonly number[],
  player: readonly number[],
) {
  return (
    !!waypoint &&
    !OWN_ENDING.test(waypoint) &&
    Math.hypot(player[0]! - goal[0]!, player[2]! - goal[2]!) <= RADIUS &&
    // Riding a train over the entrance is not arriving.
    Math.abs(player[1]! - goal[1]!) < 4
  );
}
