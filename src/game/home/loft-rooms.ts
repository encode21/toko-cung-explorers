import catalog from "./decor.json" with { type: "json" };
import { HOME_ORIGIN, homeRoom } from "./model.ts";

export type LoftWall = `${"west" | "east"}-${"back" | "left" | "front" | "right"}`;
export type LoftFace = {
  wall: LoftWall;
  rotation: number;
  plane: number;
  min: number;
  max: number;
  lampX?: number;
};

type Vec3 = [number, number, number];
type Rect = [x: number, z: number, width: number, depth: number];
const { frontZ, wallDepth, doorWidth, doorHeight, doorClearance, corridor, rooms } =
  catalog.loftRooms;

// Each corner uses the existing side and back of the house. The new front faces +Z.
// Keep the opening independent of the casing so a door can be hung at either jamb.
function plan(level: number) {
  const { w, d, h, loft } = homeRoom(level);
  const reserved: Rect[] = [[8.8, -3.4, 2.4, 2], corridor as Rect];
  const faces: LoftFace[] = [];
  const partitions = rooms
    .filter((r) => r.minLevel <= level)
    .map(({ sideX, doorX }) => {
      const outerX = (Math.sign(sideX) * w) / 2;
      const edgeX = sideX - (Math.sign(sideX) * wallDepth) / 2;
      const left = Math.min(outerX, edgeX);
      const right = Math.max(outerX, edgeX);
      const back = -d / 2;
      const end = frontZ - wallDepth / 2;
      const side: Rect = [sideX, (end + back) / 2, wallDepth, end - back];
      const front: Rect = [(left + right) / 2, frontZ, right - left, wallDepth];
      const door = { x: doorX, z: frontZ, width: doorWidth, height: doorHeight };
      const jambL = doorX - doorWidth / 2;
      const jambR = doorX + doorWidth / 2;
      const walls: Rect[] = [
        side,
        [(left + jambL) / 2, frontZ, jambL - left, wallDepth],
        [(right + jambR) / 2, frontZ, right - jambR, wallDepth],
      ];
      // Each partition has two usable faces. The doorway and its approaches stay reserved.
      const wing = sideX < 0 ? "west" : "east";
      const half = wallDepth / 2;
      faces.push(
        { wall: `${wing}-left`, rotation: 1, plane: sideX + half, min: back, max: end },
        { wall: `${wing}-right`, rotation: 3, plane: sideX - half, min: back, max: end },
        {
          wall: `${wing}-back`,
          rotation: 0,
          plane: frontZ + half,
          min: left,
          max: right,
          lampX: doorX + Math.sign(doorX) * (doorWidth / 2 + 0.54),
        },
        { wall: `${wing}-front`, rotation: 2, plane: frontZ - half, min: left, max: right },
      );
      const threshold: Rect = [doorX, frontZ, doorClearance[0]!, doorClearance[1]!];
      reserved.push(side, front, threshold);
      return { door, walls, front, threshold };
    });
  const y = loft?.y ?? 0;
  const height = h - y;
  const colliders = partitions.flatMap(({ walls, door }) => {
    function block([x, z, width, depth]: Rect, bottom = 0) {
      const position: Vec3 = [x, (height + bottom) / 2, z];
      const args: Vec3 = [width / 2, (height - bottom) / 2, depth / 2];
      return { position, args };
    }
    return [
      ...walls.map((wall) => block(wall)),
      block([door.x, door.z, door.width, wallDepth], door.height),
    ];
  });
  return { y, height, rooms: partitions, faces, colliders, reserved: loft ? reserved : [] };
}

// Immutable geometry is shared by rendering, collisions, the editor and interaction checks.
const plans = [plan(1), plan(4), plan(5)];
export function loftPlan(level: number) {
  return plans[level >= 5 ? 2 : level >= 4 ? 1 : 0]!;
}

export function insideLoftWall(level: number, position: readonly number[]) {
  const { y, colliders } = loftPlan(level);
  if (!colliders.length || position[1]! < y) return false;
  const x = position[0]! - HOME_ORIGIN[0];
  const z = position[2]! - HOME_ORIGIN[2];
  const radius = 0.36; // Allow Rapier contact tolerance at a resting wall.
  return colliders.some(
    ({ position: [cx, cy, cz], args: [halfW, halfH, halfD] }) =>
      Math.abs(position[1]! - y - cy) < halfH + 0.83 &&
      Math.hypot(Math.max(0, Math.abs(x - cx) - halfW), Math.max(0, Math.abs(z - cz) - halfD)) <
        radius,
  );
}

/** Test the horizontal line of sight against solid walls, leaving doorways clear. */
export function loftPathBlocked(level: number, x: number, z: number, toX: number, toZ: number) {
  const dx = toX - x;
  const dz = toZ - z;
  const midX = (x + toX) / 2 - HOME_ORIGIN[0];
  const midZ = (z + toZ) / 2 - HOME_ORIGIN[2];
  for (const { walls } of loftPlan(level).rooms) {
    for (const [cx, cz, w, d] of walls) {
      // Separating axes of the wall rectangle and the segment's normal.
      const ax = cx - midX,
        az = cz - midZ;
      if (2 * Math.abs(ax) > w + Math.abs(dx) || 2 * Math.abs(az) > d + Math.abs(dz)) continue;
      if (2 * Math.abs(ax * dz - az * dx) <= w * Math.abs(dz) + d * Math.abs(dx)) return true;
    }
  }
  return false;
}
