import { PLAYER_VISUAL_DROP } from "../world/street-props.ts";
import {
  BUILTINS,
  footprint,
  floorArea,
  homeAccess,
  homeItem,
  freeSeatExit,
  type Placement,
} from "./design.ts";
import { HOME_BED, HOME_ORIGIN, HOME_COMPUTER, HOME_SCREENS } from "./model.ts";
import { homeSeats } from "./seats.ts";
import { loftPathBlocked } from "./loft-rooms.ts";
import { areas, roomAt } from "./finishes.ts";

type Point = [number, number, number];
type Layout = { placements: readonly Placement[]; level: number };
type Builtin = "sofa" | "computer" | "tv" | "bed" | "wardrobe";

/** Match Three's Y rotation. The mesh, approach areas and seat heights all start at floor level. */
function furniturePose({ placements, level }: Layout, id: Builtin) {
  const p =
    placements.find((entry) => entry.itemId === id) ??
    BUILTINS.find((entry) => entry.itemId === id)!;
  return placementPose(p, level);
}

export function placementPose(p: Placement, level: number) {
  const yaw = ((p.rotation === 3 ? -1 : p.rotation) * Math.PI) / 2;
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const x = HOME_ORIGIN[0] + p.x,
    y = HOME_ORIGIN[1] + floorArea(level, p.floor).y,
    z = HOME_ORIGIN[2] + p.z;
  return {
    yaw,
    position: [x, y, z] as Point,
    point(dx: number, dy: number, dz: number): Point {
      return [x + dx * cos + dz * sin, y + dy, z - dx * sin + dz * cos];
    },
    access: homeAccess(p).map<Point>(([ax, az]) => [HOME_ORIGIN[0] + ax, y, HOME_ORIGIN[2] + az]),
  };
}
/** Existing switches start off. Lighted stands start on, so only a change is stored. */
export function deviceOn(switches: ReadonlySet<string>, id: string, defaultOn = false) {
  return switches.has(id) !== defaultOn;
}

/** Lamps behind one switch per room. Rooms without a lamp have no switch. */
export function lightRooms({ placements, level }: Layout) {
  const lamps = placements.filter((p) => {
    const device = homeItem(p.itemId)?.device;
    return device === "lamp" || device === "bedside";
  });
  return areas(level)
    .map(({ id }) => ({
      id,
      lamps: lamps.filter((p) => roomAt(level, p.floor, p.x, p.z) === id).map((p) => p.id),
    }))
    .filter((room) => room.lamps.length);
}
export type FurniturePose = ReturnType<typeof furniturePose>;

/** The player pose is at the capsule centre, whereas all furniture origins are on the floor. */
export function homeDistance(pos: readonly number[], [x, y, z]: Point, level: number) {
  if (Math.abs(pos[1]! - y - PLAYER_VISUAL_DROP) >= 1.8) return Infinity;
  if (y > 0 && loftPathBlocked(level, pos[0]!, pos[2]!, x, z)) return Infinity;
  return Math.hypot(pos[0]! - x, pos[2]! - z);
}

/** Large stands are switched from any point along the outer edge, even after a quarter turn. */
export function deviceDistance(
  pos: readonly number[],
  device: ReturnType<typeof homeInteractions>["devices"][number],
  level: number,
) {
  if (!device.extent) return homeDistance(pos, device.position, level);
  const [x, y, z] = device.position;
  const [w, d] = device.extent;
  const nearest = (v: number, center: number, size: number) =>
    Math.max(center - size / 2, Math.min(v, center + size / 2));
  return homeDistance(pos, [nearest(pos[0]!, x, w), y, nearest(pos[2]!, z, d)], level);
}

function roomSeats(layout: Layout, sofa: FurniturePose, computer: FurniturePose) {
  const seats = homeSeats(sofa, computer);
  for (const p of layout.placements) {
    const item = homeItem(p.itemId);
    if (!item?.seats || !item.seatHeight) continue;
    const pose = placementPose(p, layout.level);
    const benchId = "home-seat-" + p.id;
    for (const [i, x] of item.seats.entries()) {
      const exit = pose.access[i] ?? pose.point(x, 0, item.size![1]! / 2 + 0.47);
      if (!pose.access[i] && !freeSeatExit(exit, p.floor, layout.level, layout.placements))
        continue;
      seats.push({
        kind: "bench",
        id: benchId + "-" + i,
        benchId,
        label: item.label,
        seatHeight: item.seatHeight,
        position: pose.point(x, 0, item.seatZ?.[i] ?? 0.04),
        standPosition: exit,
        // Picnic benches face the table on both sides.
        yaw: pose.yaw + ((item.seatZ?.[i] ?? 0) > 0 ? Math.PI : 0),
        radius: 1.35,
      });
    }
  }
  return seats;
}

function interactionLayout(layout: Layout) {
  const normallyLit = new Set<string>();
  const bed = { ...furniturePose(layout, "bed"), label: "Kasur", dimensions: HOME_BED };
  const beds = [bed];
  for (const p of layout.placements) {
    const item = homeItem(p.itemId);
    if (!item?.sleepHeight || !item.size) continue;
    beds.push({
      ...placementPose(p, layout.level),
      label: item.label,
      dimensions: {
        halfWidth: item.size[0]! / 2,
        halfDepth: item.size[1]! / 2,
        top: item.sleepHeight,
      },
    });
  }
  const wardrobe = furniturePose(layout, "wardrobe");
  const sofa = furniturePose(layout, "sofa");
  const computer = furniturePose(layout, "computer");
  const tv = furniturePose(layout, "tv");
  const [dx, dy, dz] = HOME_COMPUTER.desk;
  const {
    center: [mx, my, mz],
    height,
  } = HOME_SCREENS.computer;
  const monitor = computer.point(dx + mx, dy + my + height / 2 + 0.23, dz + mz);
  // Keep an over-the-shoulder view from the sofa. Only turn the camera toward the
  // screen if the front face is visible from this floor.
  const focus = sofa.point(0, 0, 0.4);
  const screen = tv.point(...HOME_SCREENS.tv.center);
  const sx = focus[0] - screen[0],
    sz = focus[2] - screen[2];
  const sameFloor = tv.position[1] === sofa.position[1];
  const clear =
    sameFloor &&
    (!sofa.position[1] || !loftPathBlocked(layout.level, focus[0], focus[2], screen[0], screen[2]));
  const visible = clear && sx * Math.sin(tv.yaw) + sz * Math.cos(tv.yaw) > 0;
  return {
    bed,
    beds,
    wardrobe: wardrobe.access[0]!,
    dressingSpots: layout.placements.flatMap((p) => {
      const item = homeItem(p.itemId);
      if (!item?.dressing) return [];
      const position = placementPose(p, layout.level).access[0];
      return position ? [{ position, label: item.label }] : [];
    }),
    monitor,
    seats: roomSeats(layout, sofa, computer),
    normallyLit,
    devices: layout.placements.flatMap((p) => {
      const item = homeItem(p.itemId);
      if (!item?.device) return [];
      const pose = placementPose(p, layout.level);
      // Reach a high lamp at its front edge, even when it hangs over a cabinet.
      const position =
        p.wall && item.device === "lamp" ? pose.point(0, 0, item.size![1]! / 2) : pose.position;
      if (item.stand) normallyLit.add(p.id);
      const extent = item.stand ? footprint(p) : undefined;
      return [
        {
          id: p.id,
          device: item.device,
          label: item.label,
          position,
          extent,
          defaultOn: !!item.stand,
        },
      ];
    }),
    tv: tv.point(0, 0, 0.85),
    tvOnSofaFloor: clear,
    tvView: visible ? { focus, yaw: Math.atan2(sx, sz) } : null,
  };
}

// Identity is significant: Player resets the camera only on arrival at a different seat.
const layouts = new WeakMap<
  Layout["placements"],
  { level: number; layout: ReturnType<typeof interactionLayout> }
>();
export function homeInteractions(state: Layout) {
  const cached = layouts.get(state.placements);
  if (cached?.level === state.level) return cached.layout;
  const layout = interactionLayout(state);
  layouts.set(state.placements, { level: state.level, layout });
  return layout;
}

export type BedPose = ReturnType<typeof homeInteractions>["bed"];

export function nearbyBed(layout: Layout, pos: readonly number[], prolog = false) {
  const { beds, bed } = homeInteractions(layout);
  let closest: { bed: BedPose; distance: number } | undefined;
  for (const candidate of prolog ? [bed] : beds) {
    const distance = homeDistance(pos, candidate.position, layout.level);
    if (distance <= 2.2 && (!closest || distance < closest.distance))
      closest = { bed: candidate, distance };
  }
  return closest;
}
