import { PLAYER_VISUAL_DROP, type BenchSpot } from "../world/street-props.ts";
import { HOME_COMPUTER, HOME_DESK_CHAIR, HOME_SOFA } from "./model.ts";
import { loftPathBlocked } from "./loft-rooms.ts";
import type { FurniturePose } from "./interaction-layout.ts";

// Stable IDs are also used by the HUD and the private screen playback controls.
export const HOME_SOFA_SEATS = (["left", "right"] as const).map((side) => ({
  id: `home-sofa-${side}`,
  label: "Sofa kamar",
  benchId: HOME_SOFA.benchId,
  seatHeight: HOME_SOFA.seatHeight,
  radius: 1.65,
}));

export const HOME_COMPUTER_SEAT = {
  id: "home-computer-chair",
  benchId: "home-computer-chair",
  label: "Komputer rumah",
  seatHeight: HOME_DESK_CHAIR.seatHeight,
  radius: 1.55,
};
type HomeSeat = BenchSpot & { kind: "bench" };

/** Both dismount points are reserved by the same clearance rules as the editor. */
export function homeSeats(sofa: FurniturePose, computer: FurniturePose): HomeSeat[] {
  const seats = HOME_SOFA_SEATS.map<HomeSeat>((seat, i) => ({
    ...seat,
    kind: "bench",
    position: sofa.point(i === 0 ? -0.5 : 0.5, 0, 0.04),
    yaw: sofa.yaw,
    standPosition: sofa.access[i]!,
  }));
  seats.push({
    ...HOME_COMPUTER_SEAT,
    kind: "bench",
    position: computer.point(...HOME_COMPUTER.chair),
    yaw: computer.yaw - HOME_COMPUTER.chairYaw,
    standPosition: computer.access[0]!,
  });
  return seats;
}

export function nearbyHomeSeat(
  player: { x: number; y: number; z: number },
  seats: HomeSeat[],
  level: number,
) {
  let closest: BenchSpot | undefined;
  let distance = Infinity;
  for (const seat of seats) {
    const [x, y, z] = seat.position;
    if (Math.abs(player.y - y - PLAYER_VISUAL_DROP) > 1.8) continue;
    const gap = Math.hypot(player.x - x, player.z - z);
    if (gap >= seat.radius || gap >= distance) continue;
    if (y > 0 && loftPathBlocked(level, player.x, player.z, x, z)) continue;
    distance = gap;
    closest = seat;
  }
  return closest;
}
