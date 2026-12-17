import test from "node:test";
import assert from "node:assert/strict";
import RAPIER from "@dimforge/rapier3d-compat";
import { Euler, Quaternion } from "three";
import { DEFAULT_CLUB_TARGETS } from "../src/game/club/defaults.ts";
import { clubDoorLayout } from "../src/game/club/door-layout.ts";
import { CLUB_HULLS, STAGE_Y } from "../src/game/club/interior-layout.ts";
import {
  atBar,
  canDrink,
  CONCERT_SEATS,
  CLUB_MAIN_Y,
  CLUB_UPPER_Y,
  LOUNGE_SEATS,
  VENUE_FLOOR,
} from "../src/game/club/venue-layout.ts";
import {
  activeBooking,
  CLUB_ROSTER,
  companionAtSeat,
  companionPose,
  PERFORMERS,
} from "../src/game/club/performers.ts";
import { WALK_SPEED, WORLD_GRAVITY } from "../src/game/player/movement.ts";

await RAPIER.init();
const spawn = DEFAULT_CLUB_TARGETS.find((t) => t.type === "CLUB_SPAWN").position;
const exit = clubDoorLayout(DEFAULT_CLUB_TARGETS.find((t) => t.tags.includes("club-exit")));
const feet = 0.83;
const main = VENUE_FLOOR + CLUB_MAIN_Y;
const upper = VENUE_FLOOR + CLUB_UPPER_Y;

function club(t) {
  const world = new RAPIER.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
  t.after(() => world.free());
  const room = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(0, VENUE_FLOOR, 0),
  );
  for (const { position, half, rotation } of CLUB_HULLS) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(...half)
        .setTranslation(...position)
        .setRotation(new Quaternion().setFromEuler(new Euler(...rotation))),
      room,
    );
  }
  world.step();
  return world;
}

test("all club seats have a clear, supported dismount and only stools dismount at the bar", (t) => {
  const world = club(t);
  const capsule = new RAPIER.Capsule(0.45, 0.38);
  assert.equal(new Set(LOUNGE_SEATS.map((seat) => seat.id)).size, 40);
  for (const seat of LOUNGE_SEATS) {
    const [sx, sy, sz] = seat.position;
    const [x, floor, z] = seat.standPosition ?? [
      sx + Math.sin(seat.yaw) * seat.standDistance,
      sy,
      sz + Math.cos(seat.yaw) * seat.standDistance,
    ];
    assert.ok(Math.hypot(x - sx, z - sz) < seat.radius, seat.id);
    const y = floor + feet;
    // Start just above contact so a supporting floor doesn't count as an obstruction.
    const hit = world.castShape(
      { x, y: y + 0.05, z },
      new Quaternion(),
      { x: 0, y: -1, z: 0 },
      capsule,
      0,
      0.1,
      true,
    );
    assert.ok(hit && Math.abs(hit.time_of_impact - 0.05) < 0.01, seat.id);
    assert.equal(atBar([x, y, z]), seat.style === "stool", seat.id);
    assert.equal(atBar([x, VENUE_FLOOR + feet, z]), false, seat.id);
  }
});

// Match Player's capsule and horizontal velocity control, leaving vertical movement to Rapier.
function walker(t, hz) {
  const world = club(t);
  world.timestep = 1 / hz;
  const player = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawn.x, spawn.y + feet, spawn.z)
      .lockRotations()
      .setCcdEnabled(true)
      .setCanSleep(false),
  );
  world.createCollider(RAPIER.ColliderDesc.capsule(0.45, 0.38), player);
  return (x, floor, z) => {
    for (let step = 0; step < 10 * hz; step++) {
      const p = player.translation();
      const distance = Math.hypot(x - p.x, z - p.z);
      if (distance < 0.06 && Math.abs(p.y - feet - floor) < 0.08) return [p.x, p.y, p.z];
      const speed = Math.min(WALK_SPEED / distance, hz);
      player.setLinvel({ x: (x - p.x) * speed, y: player.linvel().y, z: (z - p.z) * speed }, true);
      world.step();
    }
    assert.fail(`Could not reach ${[x, floor, z]} from ${JSON.stringify(player.translation())}`);
  };
}

test("the stage ramp, dance floor and open exit are reachable from spawn", (t) => {
  const walk = walker(t, 60);
  walk(0, VENUE_FLOOR + STAGE_Y, -4.8);
  walk(0, VENUE_FLOOR, 0);
  walk(...exit.marker);
  walk(...exit.walkTo);
});

test("the gallery leads around the lounge tables to the main bar", (t) => {
  const walk = walker(t, 60);
  walk(-6.5, VENUE_FLOOR, 9.48);
  walk(-13, main, 9.48);
  walk(-13, main, 14.24);
  assert.ok(atBar(walk(-0.49, main, 14.24)));
});

test("all paired armchairs are reachable from the side and rear aisles", (t) => {
  const walk = walker(t, 30);
  const visitRow = (prefix) => {
    const row = LOUNGE_SEATS.filter((seat) => seat.id.startsWith(prefix));
    assert.equal(row.length, 6);
    for (const seat of row) {
      const [x, , z] = walk(...seat.standPosition);
      assert.ok(Math.hypot(x - seat.position[0], z - seat.position[2]) < seat.radius, seat.id);
    }
  };
  walk(-6.5, VENUE_FLOOR, 9.48);
  walk(-13, main, 9.48);
  visitRow("club-gallery-left-");
  walk(-13, main, 13.2);
  visitRow("club-rear-");
  walk(7.2, main, 12.5);
  walk(13, main, 12.5);
  visitRow("club-gallery-right-");
});

test("the camera cannot pass through the low ceiling above either balcony landing", (t) => {
  const world = club(t);
  for (const side of [-1, 1]) {
    const origin = { x: side * 14.45, y: main + 1.5 + feet, z: -16.4 };
    const ray = new RAPIER.Ray(origin, { x: 0, y: 1, z: 0 });
    const hit = world.castRay(ray, 3, true);
    assert.ok(hit && Math.abs(origin.y + hit.timeOfImpact - (upper - 0.34)) < 0.01);
  }
});

for (const side of [-1, 1]) {
  test(`side ${side} stairs connect the pit, gallery and upstairs bar both ways`, (t) => {
    const walk = walker(t, 30);
    const path = [
      [side * 6.5, VENUE_FLOOR, 9.48],
      [side * 14.45, main, 9.48],
      [side * 14.45, main + 1.5, -16.4],
      [side * 12, main + 1.5, -16.4],
      [side * 12, upper, -9.5],
      [side * 10.5, upper, -9.5],
      [side * 10.5, upper, 16.5],
    ];
    for (const point of path) walk(...point);
    assert.ok(atBar(walk(side * 4.7, upper, 16.5)));
    for (const point of path.reverse()) walk(...point);
  });
}

test("drinks and companion positions cover the club seats and exclude concert seats", () => {
  for (const seat of LOUNGE_SEATS) {
    const {
      id,
      position: [x, y, z],
    } = seat;
    const seated = { sitting: true, sittingBenchId: id, playerPos: [x, y + 0.83, z] };
    assert.equal(canDrink(seated), true, id);
    assert.equal(canDrink({ ...seated, sitting: false }), atBar(seated.playerPos), id);
    const guest = companionPose(seat);
    const spacing = Math.hypot(guest.x - x, guest.z - z);
    assert.ok(spacing > 0.76 && spacing < 1.1, id);
    assert.ok(Math.abs(guest.y + VENUE_FLOOR - y - seat.seatHeight) < 0.1, id);
  }
  for (const seat of CONCERT_SEATS)
    assert.equal(
      canDrink({ sitting: true, sittingBenchId: seat.id, playerPos: seat.position }),
      false,
    );
});

test("only Sari and Alya are in the club while the other chibi performers are paused", () => {
  assert.deepEqual(
    CLUB_ROSTER.map((p) => p.id),
    ["sari", "alya"],
  );
});

test("a booking is visible only during an active member's paid time", () => {
  assert.equal(new Set(PERFORMERS.map((p) => p.id)).size, 6);
  const booking = { performer: "luna", service: "dance", startedAt: 100, endsAt: 60100 };
  const member = { booking, expiresAt: 70000 };
  const data = { members: { me: member } };
  assert.equal(activeBooking(data, "luna", 99), undefined);
  assert.equal(activeBooking(data, "luna", 100), booking);
  assert.equal(activeBooking(data, "kira", 100), undefined);
  assert.equal(activeBooking(data, "luna", 60100), undefined);
  member.expiresAt = 300;
  assert.equal(activeBooking(data, "luna", 500), undefined);
});

test("a companion reserves the booked seat until the session or membership expires", () => {
  const seatId = LOUNGE_SEATS[0].id;
  const booking = { performer: "mika", service: "cheers", seatId, startedAt: 100, endsAt: 60100 };
  const member = { booking, expiresAt: 70000 };
  const data = { members: { other: member } };
  assert.equal(companionAtSeat(data, seatId, 500), true);
  assert.equal(companionAtSeat(data, LOUNGE_SEATS[1].id, 500), false);
  assert.equal(companionAtSeat(data, seatId, booking.endsAt), false);
  member.expiresAt = 400;
  assert.equal(companionAtSeat(data, seatId, 500), false);
});
