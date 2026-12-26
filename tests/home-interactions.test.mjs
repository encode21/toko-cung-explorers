import test from "node:test";
import assert from "node:assert/strict";
import { BUILTINS, STARTER_LAYOUT, HOME_ITEMS, placementIssue } from "../src/game/home/design.ts";
import { HOME_ORIGIN, HOME_BED, HOME_SCREENS, homeRoom } from "../src/game/home/model.ts";
import { homeDistance, homeInteractions, nearbyBed } from "../src/game/home/interaction-layout.ts";
import { nearbyHomeSeat } from "../src/game/home/seats.ts";
import { createHomeBedMotion } from "../src/game/home/bed-motion.ts";
import { benchSitPose, PLAYER_VISUAL_DROP } from "../src/game/world/street-props.ts";

const level = 5;
const upstairs = homeRoom(level).loft.y;
const [ox, , oz] = HOME_ORIGIN;
const starter = homeInteractions({ ...STARTER_LAYOUT, level });
const point = ([x, y, z]) => ({ x, y, z });
const standing = ([x, y, z]) => [x, y + PLAYER_VISUAL_DROP, z];
function check(actual, expected) {
  for (let i = 0; i < 3; i++)
    assert.ok(Math.abs(actual[i] - expected[i]) < 1e-7, `${actual} != ${expected}`);
}

function moved(itemId, rotation) {
  const placements = STARTER_LAYOUT.placements.map((p) =>
    p.itemId === itemId ? { ...p, rotation, x: 2, z: -6, floor: 1 } : p,
  );
  const movedItem = placements.find((p) => p.itemId === itemId);
  assert.equal(placementIssue(movedItem, level, placements), "");
  return { level, placements };
}

test("all four rotations carry the chair, sofa seats, exits and monitor prompt upstairs", () => {
  // Expected local +Z directions in room coordinates.
  for (const [turn, [fx, fz]] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ].entries()) {
    const at = (x, z, h = 0) => [ox + 2 + x * fz + z * fx, upstairs + h, oz - 6 - x * fx + z * fz];
    const sofa = homeInteractions(moved("sofa", turn));
    const pc = homeInteractions(moved("computer", turn));
    for (const [i, sign] of [-1, 1].entries()) {
      const seat = sofa.seats[i];
      check(seat.position, at(sign * 0.5, 0.04));
      check(seat.standPosition, at(sign * 1.62, 0.55));
      check([Math.sin(seat.yaw), 0, Math.cos(seat.yaw)], [fx, 0, fz]);
      assert.equal(nearbyHomeSeat(point(standing(seat.standPosition)), sofa.seats, level), seat);
    }
    const chair = pc.seats.find((s) => s.id === "home-computer-chair");
    check(chair.position, at(0.14, 0.45));
    check(chair.standPosition, at(0.14, 1.45));
    check([Math.sin(chair.yaw), 0, Math.cos(chair.yaw)], [-fx, 0, -fz]);
    const monitor = HOME_SCREENS.computer;
    check(
      pc.monitor,
      at(
        monitor.center[0],
        monitor.center[2] - 0.45,
        monitor.center[1] + monitor.height / 2 + 0.23,
      ),
    );
    assert.equal(nearbyHomeSeat(point(standing(chair.standPosition)), pc.seats, level), chair);
    assert.equal(
      nearbyHomeSeat(point(standing([chair.position[0], 0, chair.position[2]])), pc.seats, level),
      undefined,
    );
    for (const rig of ["explorer", "base"]) {
      const pose = benchSitPose(chair, rig);
      assert.equal(nearbyHomeSeat(pose, pc.seats, level), chair);
      assert.ok(pose.y > upstairs + PLAYER_VISUAL_DROP);
    }
  }
});

test("the sleeper lies towards the pillow and wakes at a reserved exit after turning the bed", () => {
  const { bed } = homeInteractions(moved("bed", 1));
  check(bed.position, [ox + 2, upstairs, oz - 6]);
  assert.equal(homeDistance(standing(starter.bed.position), bed.position, level), Infinity);
  for (const [x, z] of [
    [2, -4.5],
    [2, -7.5],
    [3.6, -6],
  ]) {
    const motion = createHomeBedMotion(
      { x: ox + x, y: upstairs + PLAYER_VISUAL_DROP, z: oz + z },
      bed,
    );
    const pose = motion.update(6);
    assert.equal(pose.lying && pose.ready, true);
    assert.equal(pose.yaw, Math.PI / 2);
    assert.ok(homeDistance(Object.values(pose.position), bed.position, level) < 0.13);
    check(Object.values(pose.position), [
      ox + 2.12,
      upstairs + PLAYER_VISUAL_DROP + HOME_BED.top + 0.01,
      oz - 6,
    ]);
    check(Object.values(motion.floorEdge), [ox + 3.55, upstairs + PLAYER_VISUAL_DROP, oz - 6]);
  }
});

test("changing floors separates the TV from the sofa, and a new layout refreshes the camera once", () => {
  const state = moved("tv", 2);
  const first = homeInteractions(state);
  assert.equal(first.tvOnSofaFloor, false);
  assert.equal(first.tvView, null);
  assert.equal(homeInteractions({ ...state }).seats[0], first.seats[0]);
  check(first.tv, [ox + 2, upstairs, oz - 6.85]);
  const paired = homeInteractions({
    level,
    placements: state.placements.map((p) =>
      p.itemId === "sofa" ? { ...p, floor: 1, rotation: 0, x: 1, z: -8.5 } : p,
    ),
  });
  assert.equal(paired.tvOnSofaFloor, true);
  assert.notEqual(paired.seats[0], first.seats[0]);
  check(paired.tvView.focus, [ox + 1, upstairs, oz - 8.1]);
  const angle = Math.atan2(-1, -2.1 + HOME_SCREENS.tv.center[2]);
  assert.ok(Math.abs(paired.tvView.yaw - angle) < 1e-7);
  assert.equal(starter.tvView.yaw, Math.PI / 2);
});

test("a pre-upgrade layout resolves all default private interactions", () => {
  const legacy = homeInteractions({
    level: 1,
    placements: STARTER_LAYOUT.placements.filter((p) => !BUILTINS.includes(p)),
  });
  assert.deepEqual(legacy.seats, starter.seats);
  assert.deepEqual(legacy.wardrobe, starter.wardrobe);
  assert.deepEqual(legacy.bed.position, starter.bed.position);
  assert.deepEqual(legacy.tv, starter.tv);
});

test("an upstairs partition blocks bed, chair and TV interactions across rooms", () => {
  const bed = [ox - 6.9, upstairs, oz - 6.8];
  const otherSide = [ox - 5.1, upstairs + PLAYER_VISUAL_DROP, oz - 6.8];
  assert.equal(homeDistance(otherSide, bed, 4), Infinity);
  assert.ok(homeDistance(standing(bed), bed, 4) < 0.001);
  const seat = { ...starter.seats[0], position: [ox - 6.25, upstairs, oz - 6.8] };
  assert.equal(nearbyHomeSeat(point(otherSide), [seat], 4), undefined);
  assert.equal(nearbyHomeSeat(point(standing(bed)), [seat], 4), seat);
  const split = homeInteractions({
    level: 5,
    placements: BUILTINS.map((p) => {
      if (p.itemId === "sofa") return { ...p, floor: 1, x: 3.4, z: -7.6, rotation: 1 };
      if (p.itemId === "tv") return { ...p, floor: 1, x: 7.8, z: -7.6, rotation: 3 };
      return p;
    }),
  });
  assert.equal(split.tvView, null);
  assert.equal(split.tvOnSofaFloor, false);
});

test("new wardrobe actions follow the front of each unit on either storey", () => {
  const dressers = HOME_ITEMS.filter((item) => item.dressing);
  assert.ok(dressers.some((i) => i.id === "lavender"));
  for (const item of dressers) {
    for (const floor of [0, 1])
      for (const rotation of [0, 1, 2, 3]) {
        const placed = { id: "dresser", itemId: item.id, x: 0, z: -7, floor, rotation };
        const { dressingSpots } = homeInteractions({ level, placements: [placed] });
        assert.equal(dressingSpots.length, 1);
        assert.equal(dressingSpots[0].label, item.label);
        const front = item.access[0][1],
          yaw = (rotation * Math.PI) / 2;
        const spot = dressingSpots[0].position;
        check(spot, [
          ox + front * Math.sin(yaw),
          floor ? upstairs : 0,
          oz - 7 + front * Math.cos(yaw),
        ]);
        assert.equal(homeDistance(standing(spot), spot, level), 0);
        assert.equal(
          homeDistance(
            [spot[0], (floor ? 0 : upstairs) + PLAYER_VISUAL_DROP, spot[2]],
            spot,
            level,
          ),
          Infinity,
        );
      }
  }
});

test("each catalog seat follows the placement, its rotation, level and exit", () => {
  for (const item of HOME_ITEMS.filter((i) => i.seats)) {
    for (const floor of [0, 1])
      for (const rotation of [0, 1, 2, 3]) {
        const placed = {
          id: "sample",
          itemId: item.id,
          floor,
          x: floor ? 0 : -2,
          z: floor ? -7 : 0,
          rotation,
        };
        assert.equal(placementIssue(placed, level, []), "", item.id);
        const seats = homeInteractions({ level, placements: [placed] }).seats.slice(3);
        assert.equal(seats.length, item.seats.length, item.id);
        assert.equal(new Set(seats.map((s) => s.id)).size, seats.length);
        const yaw = (rotation * Math.PI) / 2;
        for (const [i, seat] of seats.entries()) {
          const x = item.seats[i],
            z = item.seatZ?.[i] ?? 0.04,
            y = floor ? upstairs : 0;
          check(seat.position, [
            ox + placed.x + x * Math.cos(yaw) + z * Math.sin(yaw),
            y,
            oz + placed.z - x * Math.sin(yaw) + z * Math.cos(yaw),
          ]);
          assert.equal(seat.seatHeight, item.seatHeight);
          assert.equal(nearbyHomeSeat(point(standing(seat.standPosition)), seats, level), seat);
        }
      }
  }
});
test("new sofa exits stay clear and a blocked legacy chair is preserved but cannot trap the player", () => {
  const piece = { id: "one", itemId: "ratih", floor: 0, x: -2, z: 0, rotation: 0 };
  const vase = { ...piece, id: "two", itemId: "vase", z: 1 };
  assert.equal(placementIssue(piece, level, []), "");
  assert.match(placementIssue(vase, level, [piece]), /menggunakan perabot/);
  assert.match(placementIssue(piece, level, [vase]), /menggunakan perabot/);
  const old = { ...piece, itemId: "lounge" };
  assert.equal(placementIssue(old, level, [vase]), "");
  assert.equal(homeInteractions({ level, placements: [old, vase] }).seats.length, 3);
  assert.equal(homeInteractions({ level, placements: [old] }).seats.length, 4);
});

test("all 34 shop beds support sleep and a clear exit at every orientation on both floors", () => {
  const models = HOME_ITEMS.filter((i) => i.section === "bedroom" && !i.builtin);
  assert.equal(models.length, 34);
  for (const item of models) {
    assert.ok(item.sleepHeight > 0 && item.price > 0 && item.mount === "floor", item.id);
    for (const floor of [0, 1])
      for (const rotation of [0, 1, 2, 3]) {
        const placed = { id: "new", itemId: item.id, rotation, floor, x: 0, z: floor ? -6 : 5 };
        const layout = { level, placements: [...BUILTINS, placed] };
        assert.equal(placementIssue(placed, level, layout.placements), "", item.id);
        const bed = homeInteractions(layout).beds[1];
        const start = standing(bed.access[0]);
        assert.equal(nearbyBed(layout, start)?.bed, bed, item.id);
        assert.equal(nearbyBed(layout, start, true), undefined);
        const motion = createHomeBedMotion(point(start), bed);
        const pose = motion.update(10);
        assert.ok(pose.ready && pose.lying);
        assert.equal(pose.yaw, bed.yaw);
        check(Object.values(pose.position), standing(bed.point(0, item.sleepHeight + 0.01, 0.12)));
        check(Object.values(motion.floorEdge), start);
        assert.ok(homeDistance(Object.values(pose.position), bed.position, level) < 0.13);
      }
  }
});
