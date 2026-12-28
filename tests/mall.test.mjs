import { test } from "node:test";
import assert from "node:assert/strict";
import { HAIR_STYLES } from "../src/identity/avatar.ts";
import { WARDROBE } from "../src/identity/wardrobe.ts";
import { JAKARTA_BLOCKS, JAKARTA_SIDEWALKS } from "../src/game/world/jakarta.ts";
import { BENCH_SEATS } from "../src/game/world/street-props.ts";
import { contains } from "../src/game/world/outdoor-layout.ts";
import { REGISTERS, linePosition } from "../src/game/mall/registers.ts";
import { SHOPPERS, shopperPose, cashierAction } from "../src/game/mall/shopping-routes.ts";
import { architecture } from "../src/game/mall/architecture.ts";
import {
  CAFE_SEATS,
  ESCALATORS,
  LEVEL,
  LOWER,
  UPPER,
  MALL,
  MALL_STOP,
  displays,
  escalatorAt,
  inMall,
  mallPoint,
  nearestDisplay,
} from "../src/game/mall/layout.ts";

const obstacles = [...architecture.walls, ...architecture.barriers];
function canStand(x, y, z) {
  return !obstacles.some(
    ({ p, s, rx }) =>
      !rx &&
      Math.abs(x - p[0]) < s[0] / 2 + 0.32 &&
      Math.abs(z - p[2]) < s[2] / 2 + 0.32 &&
      p[1] + s[1] / 2 > y + 0.1 &&
      p[1] - s[1] / 2 < y + 1.75,
  );
}

test("the Blok M mall replaces a street lot with a clear route from the map pin", () => {
  const [x, , z] = MALL_STOP.position;
  assert.ok(JAKARTA_SIDEWALKS.some((b) => contains(b, { x, z })));
  assert.equal(
    JAKARTA_BLOCKS.filter((b) => b.x === MALL.x && b.z === MALL.z && b.kind === "mall").length,
    1,
  );
  assert.equal(inMall(...MALL_STOP.position), false);
  assert.equal(inMall(...mallPoint(0, LEVEL + 0.83, 17)), true);
  assert.equal(inMall(...mallPoint(0, MALL.h + 0.83, 0)), false);
  for (let v = 5; v <= z - MALL.z; v += 0.1) assert.ok(canStand(0, 0, v));
  for (const seat of CAFE_SEATS) {
    assert.ok(BENCH_SEATS.includes(seat));
    const [x, y, z] = seat.standPosition;
    assert.ok(canStand(x - MALL.x, y, z - MALL.z), seat.id);
  }
});

test("each escalator only carries riders on the slope and both ends have clear landings", () => {
  for (const e of ESCALATORS) {
    const { x, side } = e;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const z = side * (LOWER + t * (UPPER - LOWER));
      assert.equal(escalatorAt(...mallPoint(x, t * LEVEL, z)), e);
      assert.equal(escalatorAt(...mallPoint(x, t * LEVEL + 1.1, z)), undefined);
      assert.equal(escalatorAt(...mallPoint(x + 1.5, t * LEVEL, z)), undefined);
    }
    assert.equal(escalatorAt(...mallPoint(x, 0, 11 * side)), undefined);
    assert.ok(canStand(x, LEVEL, side * (UPPER + 0.6)));
    assert.ok(canStand(x, 0, side * (LOWER - 0.6)));
  }
});

test("all shop displays have a reachable prompt for a real wardrobe item or chibi hairstyle", () => {
  assert.equal(new Set(displays.map((d) => d.id)).size, displays.length);
  for (const style of HAIR_STYLES.filter((h) => h.id !== "cap")) {
    assert.ok(
      displays.some((d) => d.id === "hair:" + style.id),
      style.id,
    );
  }
  for (const { id, x, y, z, yaw } of displays) {
    if (!id.startsWith("hair:"))
      assert.ok(
        WARDROBE.some((item) => item.id === id && item.slot !== "set"),
        id,
      );
    const u = x + 1.15 * Math.sin(yaw),
      v = z + 1.15 * Math.cos(yaw);
    assert.ok(canStand(u, y, v), id);
    assert.equal(nearestDisplay(...mallPoint(u, y + 0.83, v))?.id, id);
    assert.notEqual(nearestDisplay(...mallPoint(u, LEVEL - y + 0.83, v))?.id, id);
  }
});

test("shoppers browse before checking out, ride the escalators and stay clear of the displays", () => {
  const floors = new Set(),
    riders = new Set();
  for (const trip of SHOPPERS) {
    const actions = trip.legs.map((l) => l.action);
    assert.ok(actions.includes("Checkout"));
    if (!actions.includes("Drink")) {
      assert.ok(
        actions.indexOf("PickItem") >= 0 &&
          actions.indexOf("PickItem") < actions.indexOf("Checkout"),
      );
      assert.ok(trip.legs.some((l) => l.bag && l.action === "Walk"));
    }
    for (const leg of trip.legs) {
      assert.ok(leg.seconds > 0);
      if (leg.from.wait) {
        for (const axis of ["x", "y", "z"]) assert.equal(leg.from[axis], leg.to[axis], leg.action);
      }
      if (leg.action === "PickItem") {
        const { x, y, z } = leg.from;
        assert.ok(nearestDisplay(...mallPoint(x, y + 0.83, z)));
        floors.add(y);
      }
      if (leg.from.y !== leg.to.y) {
        const { x, y, z } = shopperPose(
          trip,
          trip.duration - trip.offset + leg.start + leg.seconds / 2,
        );
        const belt = escalatorAt(...mallPoint(x, y, z));
        assert.equal(belt?.up, leg.to.y > leg.from.y);
        riders.add(belt.up);
      }
    }
    for (let t = 0; t < trip.duration; t += 0.1) {
      const { x, y, z } = shopperPose(trip, t);
      if (y === 0 || y === LEVEL) assert.ok(canStand(x, y, z), trip.avatar);
      else assert.ok(escalatorAt(...mallPoint(x, y, z)), trip.avatar);
    }
  }
  assert.deepEqual(floors, new Set([0, LEVEL]));
  assert.equal(riders.size, 2);
});

test("each cashier serves one shopper at a time and hands over bags only after payment", () => {
  for (const shop of Object.keys(REGISTERS)) {
    const visitors = SHOPPERS.filter((trip) => trip.shop === shop);
    assert.ok(visitors.length >= 2, shop);
    for (const [i, trip] of visitors.entries()) {
      const start =
        trip.duration - trip.offset + trip.legs.find((leg) => leg.action === "Talk").start;
      for (const [delay, action, clerk] of [
        [0.5, "Talk", "Talk"],
        [2, "UsePhone", "Checkout"],
        [4, "Checkout", "PickItem"],
      ]) {
        const { x, y, z, action: current, bag } = shopperPose(trip, start + delay);
        assert.deepEqual({ x, y, z }, linePosition(shop, 0));
        assert.equal(current, action);
        assert.equal(cashierAction(shop, start + delay), clerk);
        assert.equal(bag, false);
      }
      assert.equal(shopperPose(trip, start + 4.8).bag, shop !== "cafe");
      assert.equal(cashierAction(shop, start + 4.8), "Idle");
      for (let j = i + 1; j < visitors.length; j++) {
        const { x, y, z, action } = shopperPose(visitors[j], start + 4);
        assert.equal(action, "Idle");
        assert.deepEqual({ x, y, z }, linePosition(shop, j - i));
      }
      if (visitors[i + 1]) assert.equal(shopperPose(visitors[i + 1], start + 5.8).action, "Talk");
    }
    for (let t = 0; t < visitors[0].duration; t += 0.1) {
      const paying = visitors.filter((trip) =>
        ["Talk", "UsePhone", "Checkout"].includes(shopperPose(trip, t).action),
      );
      assert.ok(paying.length <= 1, shop);
    }
  }
});

test("mall shoppers do not cross through each other during a visit", () => {
  for (let t = 0; t < 90; t += 0.2) {
    const crowd = SHOPPERS.map((s) => shopperPose(s, t));
    crowd.forEach((p, i) => {
      for (let j = 0; j < i; j++) {
        const q = crowd[j];
        assert.ok(
          Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) > 0.75,
          SHOPPERS[i].avatar + " / " + SHOPPERS[j].avatar,
        );
      }
    });
  }
});
