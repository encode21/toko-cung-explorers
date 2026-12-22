import assert from "node:assert/strict";
import test from "node:test";
import {
  blockedByPlayer,
  floorArea,
  footprint,
  HOME_ITEMS,
  HOME_WALLS,
  isWallItem,
  onWall,
  placementIssue,
  STARTER_LAYOUT,
  suggestPlacement,
  wallHeights,
} from "../src/game/home/design.ts";
import { homeRoom, homeWorld, HOME_SPOTS } from "../src/game/home/model.ts";

const spawn = homeWorld(HOME_SPOTS.spawn);
const floorItem = { id: "f", itemId: "fridge", floor: 0, rotation: 0, x: 6.5, z: 0 };
const mounted = HOME_ITEMS.filter((item) => isWallItem(item.id));

test("every catalog entry has an explicit placement rule, including finishes", () => {
  assert.ok(mounted.length >= 3);
  for (const item of HOME_ITEMS) {
    assert.ok(["floor", "wall", "table", "paint", "flooring"].includes(item.mount), item.id);
    assert.equal(!!item.size, ["floor", "wall", "table"].includes(item.mount), item.id);
    if (item.size) continue;
    assert.equal(suggestPlacement(item.id, 0, 2, [], spawn), null);
    assert.ok(placementIssue({ ...floorItem, itemId: item.id }, 2, []));
  }
  assert.equal(placementIssue(floorItem, 2, []), "");
  for (const extra of [{ wall: "right" }, { height: 0 }, { wall: "right", height: 1 }]) {
    assert.ok(placementIssue({ ...floorItem, ...extra }, 2, []));
  }
  for (const item of mounted) {
    assert.ok(placementIssue({ ...floorItem, itemId: item.id }, 2, []));
    for (const level of [1, 2, 3, 4, 5]) {
      for (const floor of homeRoom(level).loft ? [0, 1] : [0]) {
        const p = suggestPlacement(item.id, floor, level, STARTER_LAYOUT.placements, spawn);
        assert.ok(p.wall);
        assert.equal(p.height, item.mountHeight);
        assert.equal(placementIssue(p, level, STARTER_LAYOUT.placements, spawn), "");
      }
    }
  }
});

test("storage distinguishes fixed shelves from freestanding furniture, including coat racks", () => {
  const storage = HOME_ITEMS.filter((item) => item.section === "storage");
  const shelves = new Set(["bening", "provence", "bengkel", "makrame", "ceruk"]);
  for (const id of [
    ...shelves,
    "gantung",
    "lavender",
    "gastro",
    "pelangi",
    "riascahaya",
    "lokerkuning",
    "wardrobe",
  ])
    assert.ok(
      storage.some((item) => item.id === id),
      id,
    );
  for (const item of storage) {
    const wall = shelves.has(item.id);
    assert.equal(item.mount, wall ? "wall" : "floor", item.id);
    const floorPiece = { ...floorItem, itemId: item.id, x: -2, z: 0 };
    const wallPiece = onWall(item.id, 0, 3, "right", 0, item.mountHeight ?? 1);
    assert.equal(!!placementIssue(floorPiece, 3, []), wall, item.id);
    assert.equal(!!placementIssue(wallPiece, 3, []), !wall, item.id);
  }
  // The spawn point remains clear, but can also be used to stand up from a bench.
  assert.equal(placementIssue({ ...floorItem, itemId: "ombak", x: 0, z: 0 }, 3, []), "");
  const shelf = onWall("provence", 0, 1, "right", 0, 1.2);
  const drawers = { ...floorItem, itemId: "samudra", x: 5.63, rotation: 3 };
  assert.equal(placementIssue(shelf, 1, [drawers]), "");
  assert.ok(placementIssue({ ...shelf, height: 0.9 }, 1, [drawers]));
});

test("wall positions snap along the surface and face into the room on every side", () => {
  for (const { id } of mounted) {
    for (const [rotation, wall] of HOME_WALLS.entries()) {
      const side = rotation % 2 === 1;
      // Wide stage rigs and lanterns need clearance from the slats and the fixed prints.
      const p = onWall(id, 0, 3, wall, wall === "front" ? 0.21 : 3.61, 1.04);
      const [width, depth] = footprint(p);
      assert.equal(p.rotation, rotation);
      assert.equal(p.height, 1);
      assert.equal(side ? p.z : p.x, wall === "front" ? 0.2 : 3.6);
      const edge = side ? Math.abs(p.x) + width / 2 : Math.abs(p.z) + depth / 2;
      assert.ok(Math.abs(edge - (side ? 7.99 : 6.99)) < 1e-6);
      assert.equal(placementIssue(p, 3, []), "", wall);
      const detached = side ? { x: p.x + 0.01 } : { z: p.z + 0.01 };
      for (const change of [
        detached,
        { rotation: (rotation + 2) % 4 },
        { height: undefined },
        { height: Infinity },
        { z: NaN },
        { wall: "ceiling" },
        { floor: 1 },
      ]) {
        assert.ok(placementIssue({ ...p, ...change }, 3, []), wall);
      }
      assert.ok(placementIssue(p, 4, []), "a stale normal cannot be saved after an upgrade");
    }
  }
});

test("the active storey limits height, wall edges and open mezzanine areas", () => {
  for (const level of [1, 2, 3, 4, 5]) {
    for (const floor of homeRoom(level).loft ? [0, 1] : [0]) {
      const { h, w, y } = floorArea(level, floor);
      const p = onWall("painting", floor, level, "back", 4.5, 1.3);
      const { min, max } = wallHeights(p.itemId, level, floor);
      assert.ok(Math.abs(max + footprint(p)[2] + 0.35 - h) < 1e-6);
      assert.ok(y + h <= homeRoom(level).h);
      for (const height of [min, max])
        assert.equal(placementIssue({ ...p, height }, level, []), "");
      for (const height of [min - 0.01, max + 0.01])
        assert.ok(placementIssue({ ...p, height }, level, []));
      assert.ok(placementIssue({ ...p, x: w / 2 - 0.1 }, level, []));
      if (floor) {
        assert.ok(placementIssue(onWall("towel", floor, level, "front", 0, 1), level, []));
        assert.ok(placementIssue(onWall("towel", floor, level, "left", -2.5, 1), level, []));
        assert.equal(placementIssue(onWall("towel", floor, level, "left", -4, 1), level, []), "");
      }
    }
  }
});

test("windows, panels, fixed prints, door, wardrobe, the stair rail stay clear", () => {
  for (const [level, floor, wall, along, height] of [
    [3, 0, "back", -5.6, 2],
    [5, 1, "back", -3.6, 2],
    [4, 1, "back", 0, 1],
    [2, 0, "left", 1.5, 2],
    [2, 0, "left", -2.6, 2],
    [2, 0, "front", 3.6, 1],
    [1, 0, "back", 2.5, 1],
    [4, 0, "right", 1, 2],
  ]) {
    const p = onWall("towel", floor, level, wall, along, height);
    assert.ok(placementIssue(p, level, STARTER_LAYOUT.placements), JSON.stringify(p));
  }
  assert.equal(placementIssue(onWall("towel", 0, 2, "left", 1.5, 1), 2, []), "");
});

test("3D overlap checks work in either order and allow vertically separated items", () => {
  const sink = onWall("sink", 0, 2, "right", 0, 0.5, "s");
  const rack = onWall("towel", 0, 2, "right", 0, 1.1, "t");
  const above = { ...rack, height: 1.9 };
  const corner = onWall("sink", 0, 2, "right", 5.5, 0.5, "a");
  const crossing = onWall("sink", 0, 2, "front", 6.5, 0.5, "b");
  for (const [a, b] of [
    [sink, rack],
    [sink, floorItem],
    [corner, crossing],
  ]) {
    assert.equal(placementIssue(a, 2, []), "");
    assert.equal(placementIssue(b, 2, []), "");
    assert.ok(placementIssue(a, 2, [b]));
    assert.ok(placementIssue(b, 2, [a]));
  }
  assert.equal(placementIssue(above, 2, [sink]), "");
  assert.equal(placementIssue(floorItem, 2, [above]), "");
  assert.equal(placementIssue(sink, 2, [sink]), "", "dragging a placed item ignores its old pose");
});

test("avatar clearance accounts for head height and mezzanine offset", () => {
  const low = onWall("towel", 1, 5, "left", -5, 1.1);
  const player = homeWorld([low.x + 0.25, low.z]);
  assert.equal(blockedByPlayer(low, player, 5), false);
  player[1] += homeRoom(5).loft.y;
  assert.equal(blockedByPlayer(low, player, 5), true);
  assert.ok(placementIssue(low, 5, [], player));
  assert.equal(blockedByPlayer({ ...low, height: 1.8 }, player, 5), false);
});

test("right wall beside the stairs, landing and closed stair side have distinct height ranges",()=>{
  for (const level of [4,5]){
    const check=(floor,wall,z,h)=>placementIssue(onWall("painting",floor,level,wall,z,h),level,[]);
    assert.equal(check(1,"right",-3.5,1.4),"");
    assert.equal(check(0,"right",1,4.8),"");
    assert.equal(check(0,"stairs",-1,1.2),"");
    assert.ok(check(1,"stairs",-3.5,1.2));
    assert.ok(check(0,"stairs",3.4,1.2));
    assert.ok(check(0,"stairs",-2.4,1.2));
  }
  assert.equal(placementIssue(onWall("towel",0,5,"right",0,1.2),5,[]),"");
  assert.ok(placementIssue(onWall("painting",0,3,"stairs",0,1.2),3,[]));
});
