import test from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { Euler, Quaternion } from "three";
import {
  BAR,
  DECK_Y,
  LOBBY,
  SERIBU_DECK_PANELS,
  SUITE,
  SUITE_POOL,
  SX,
  SZ,
  VILLAS,
  seribuFloorY,
  suitePoolWater,
} from "../src/game/seribu/model.ts";
import { SERIBU_SEATS, HEARTH_Z } from "../src/game/seribu/seats.ts";
import { resortModel } from "../src/game/seribu/resort-model.ts";
import { benchSeatClaims, availableBenchSeat } from "../src/game/world/bench-occupancy.ts";
import { benchSitPose, PLAYER_VISUAL_DROP } from "../src/game/world/street-props.ts";

const suite = VILLAS.find((v) => v.deluxe);

test("Sofa dan bangku Seribu bisa dipilih dari titik berdiri di lantai masing-masing", () => {
  assert.equal(SERIBU_SEATS.length, 28);
  assert.equal(new Set(SERIBU_SEATS.map((s) => s.id)).size, 28);
  assert.equal(SERIBU_SEATS.filter((s) => s.position[1] === DECK_Y + SUITE.upperY).length, 6);
  for (const seat of SERIBU_SEATS) {
    const [x, y, z] = seat.standPosition;
    const d = (s) => Math.hypot(s.position[0] - x, s.position[2] - z);
    const nearby = SERIBU_SEATS.filter(
      (s) => Math.abs(s.position[1] - y) <= 1.8 && d(s) < s.radius,
    ).sort((a, b) => d(a) - d(b));
    assert.equal(nearby[0], seat, seat.id);
    for (const rig of ["base", "explorer"]) {
      const p = benchSitPose(seat, rig);
      assert.ok(
        Math.abs(
          p.y - PLAYER_VISUAL_DROP + (rig === "base" ? 0.36 : 0.22) - (y + seat.seatHeight),
        ) < 0.001,
      );
      if (seat.benchId === "seribu-pool") {
        const fx = SX + suite.x + HEARTH_Z,
          fz = SZ + suite.z - SUITE_POOL.x;
        assert.ok(Math.abs(Math.sin(p.yaw) * (fz - p.z) - Math.cos(p.yaw) * (fx - p.x)) < 0.001);
        assert.ok((fx - p.x) * Math.sin(p.yaw) + (fz - p.z) * Math.cos(p.yaw) > 1.2);
        assert.ok(Math.hypot(x - fx, z - fz) > 2.4);
      }
    }
  }
});

test("Satu bantal untuk satu pemain, termasuk kelima posisi di sofa kolam", () => {
  for (const seat of SERIBU_SEATS) {
    const group = SERIBU_SEATS.filter((s) => s.benchId === seat.benchId);
    if (seat.benchId === "seribu-pool") assert.equal(group.length, 5);
    const peers = [];
    for (let i = 0; i < group.length; i++) {
      const available = availableBenchSeat(seat, benchSeatClaims(peers));
      assert.equal(available.benchId, seat.benchId);
      assert.ok(!peers.some((p) => p.seatId === available.id));
      peers.push({ id: "guest" + i, seatId: available.id });
    }
    assert.equal(availableBenchSeat(seat, benchSeatClaims(peers)), undefined, seat.id);
  }
});

await R.init();
test("Kapsul pemain tetap di lantai yang sama saat berdiri, bebas dari sofa, meja, lampu dan kolam", (t) => {
  const world = new R.World({ x: 0, y: -20, z: 0 });
  t.after(() => world.free());
  function room(kind, placement) {
    const model = resortModel(kind);
    const body = world.createRigidBody(
      R.RigidBodyDesc.fixed()
        .setTranslation(SX + placement.x, DECK_Y, SZ + placement.z)
        .setRotation(new Quaternion().setFromEuler(new Euler(0, placement.yaw, 0))),
    );
    if (model.ramp) world.createCollider(R.ColliderDesc.convexHull(model.ramp), body);
    const blocks = model.landing ? [...model.blocks, model.landing] : model.blocks;
    for (const { position, args, rotation } of blocks) {
      const block = R.ColliderDesc.cuboid(...args).setTranslation(...position);
      if (rotation) block.setRotation(new Quaternion().setFromEuler(new Euler(...rotation)));
      world.createCollider(block, body);
    }
    if (kind !== "deluxe")
      world.createCollider(R.ColliderDesc.cuboid(12, 0.13, 10).setTranslation(0, -0.13, 0), body);
  }
  room("bar", BAR);
  room("lobby", LOBBY);
  room("deluxe", { ...suite, yaw: Math.PI / 2 });
  for (const d of SERIBU_DECK_PANELS)
    world.createCollider(
      R.ColliderDesc.cuboid(d.width / 2, 0.13, d.depth / 2).setTranslation(d.x, DECK_Y - 0.13, d.z),
    );
  const player = world.createRigidBody(
    R.RigidBodyDesc.dynamic().lockRotations().setCanSleep(false),
  );
  world.createCollider(R.ColliderDesc.capsule(0.45, 0.38), player);
  for (const seat of SERIBU_SEATS) {
    const [x, y, z] = seat.standPosition;
    if (y === DECK_Y) {
      assert.ok(!suitePoolWater(x, z));
      if (seat.id.startsWith("seribu-bar") || seat.id.startsWith("seribu-lobi"))
        assert.equal(seribuFloorY(x, z), y);
    }
    player.setTranslation({ x, y: y + PLAYER_VISUAL_DROP + 0.03, z }, true);
    player.setLinvel({ x: 0, y: 0, z: 0 }, true);
    for (let i = 0; i < 25; i++) world.step();
    const p = player.translation();
    assert.ok(Math.hypot(x - p.x, y + PLAYER_VISUAL_DROP - p.y, z - p.z) < 0.01, seat.id);
  }
});
