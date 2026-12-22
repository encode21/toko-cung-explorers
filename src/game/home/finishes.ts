import { loftPlan } from "./loft-rooms.ts";
import { homeRoom } from "./model.ts";

export type Finish = { wall: string; flooring: string };
export type RoomFinishes = Partial<Record<"loft" | "west" | "east", Finish>>;
export type RoomId = "main" | keyof RoomFinishes;
export type Finishes = Finish & { roomFinishes?: RoomFinishes };
export const roomLabels = {
  main: "Ruang utama",
  loft: "Ruang atas",
  west: "Kamar kiri",
  east: "Kamar kanan",
};

export function areas(level: number) {
  const { w, d, loft } = homeRoom(level);
  const main = { id: "main" as RoomId, x: 0, z: 0, w, d };
  if (!loft) return [main];
  const rooms = loftPlan(level).rooms.map(({ front: [x, z, width] }) => ({
    id: (x < 0 ? "west" : "east") as RoomId,
    x,
    z: (z - d / 2) / 2,
    w: width,
    d: z + d / 2,
  }));
  return [
    main,
    { id: "loft" as RoomId, x: 0, z: (loft.frontZ - d / 2) / 2, w, d: d / 2 + loft.frontZ },
    ...rooms,
  ];
}
export function roomAt(level: number, floor: number, x: number, z: number): RoomId {
  if (!floor || !homeRoom(level).loft) return "main";
  return (
    areas(level)
      .slice(2)
      .find((r) => Math.abs(r.x - x) < r.w / 2 && Math.abs(r.z - z) < r.d / 2)?.id ?? "loft"
  );
}
export function finishOf(s: Finishes, id: RoomId): Finish {
  return (id !== "main" && s.roomFinishes?.[id]) || { wall: s.wall, flooring: s.flooring };
}
export function inUse(s: Finishes & { finishRoom: RoomId }, id: string | null) {
  const current = finishOf(s, s.finishRoom);
  return current.wall === id || current.flooring === id;
}
// Freeze the legacy whole-house finish before changing the ground floor.
export function allFinishes(s: Finishes, level: number) {
  const result: RoomFinishes = {};
  for (const { id } of areas(level)) if (id !== "main") result[id] = finishOf(s, id);
  return result;
}
export function withFinish<T extends Finishes>(
  s: T,
  room: RoomId,
  key: keyof Finish,
  id: string,
): T {
  return room === "main"
    ? { ...s, [key]: id }
    : { ...s, roomFinishes: { ...s.roomFinishes, [room]: { ...finishOf(s, room), [key]: id } } };
}

// Cut at partition centres so surfaces meet under the walls without overlapping.
export function floorPatches(level: number) {
  const { w, d, loft } = homeRoom(level);
  const patches = [{ room: "main" as RoomId, x: 0, y: 0, z: 0, w, d }];
  if (!loft) return patches;
  const { rooms } = loftPlan(level);
  const back = -d / 2,
    front = rooms[0]!.door.z;
  let left = -w / 2,
    right = w / 2;
  function add(room: RoomId, a: number, b: number, c: number, e: number) {
    patches.push({ room, x: (a + b) / 2, y: loft!.y, z: (c + e) / 2, w: b - a, d: e - c });
  }
  for (const room of rooms) {
    const x = room.walls[0]![0];
    if (x < 0) {
      add("west", left, x, back, front);
      left = x;
    } else {
      add("east", x, right, back, front);
      right = x;
    }
  }
  add("loft", left, right, back, front);
  add("loft", -w / 2, w / 2, front, loft.frontZ);
  return patches;
}
