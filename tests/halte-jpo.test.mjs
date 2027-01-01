import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as THREE from "three";
import { OBB } from "three/addons/math/OBB.js";
import RAPIER from "@dimforge/rapier3d-compat";
import * as footbridge from "../src/game/world/shop-footbridge.ts";
import * as layout from "../src/game/world/halte-jpo.ts";
import {
  contains,
  intersects,
  PEDESTRIAN,
  ROADS,
  SIDEWALKS,
} from "../src/game/world/outdoor-layout.ts";
import { ROAD_STYLE, SHOP_FRONT_RAMP } from "../src/game/world/road-surfaces.ts";
import { beachFloorY } from "../src/game/swimming/model.ts";
import { WALK_SPEED, WORLD_GRAVITY } from "../src/game/player/movement.ts";

// Use the authored component's geometry/colliders, not a second copy of the JPO layout.
const jsx = (type, props) => ({ type, props });
const exports = {};
const source = readFileSync(new URL("../src/game/world/HalteJpo.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
new Function("require", "exports", compiled)((name) => {
  if (name.endsWith("jsx-runtime")) return { jsx, jsxs: jsx };
  if (name === "@react-three/rapier") return { RigidBody: "body", CuboidCollider: "collider" };
  if (name === "@/game/gang/Halte") return { Halte: () => null };
  if (name === "./BusModel") return { BusModel: () => null };
  if (name === "../player/StairFlight") return { StairFlight: () => null };
  if (name === "./Plang") return { Plang: () => null };
  // Batched boxes become plain box meshes, so the rail/opening checks still see every part.
  if (name === "./OutdoorBatch")
    return {
      OutdoorBatch: ({ items }) =>
        items.map((it) =>
          jsx("mesh", {
            position: it.p,
            rotation: [it.rx ?? 0, it.ry ?? 0, it.rz ?? 0],
            children: jsx("boxGeometry", { args: it.s }),
          }),
        ),
    };
  if (name === "./shop-footbridge") return footbridge;
  if (name === "./RoadsideProps") return { LampGlow: () => null };
  if (name === "./halte-jpo") return layout;
  if (name === "./bus-ride") return { useBusRide: (select) => select({ riding: false }) };
  throw new Error(`Unexpected import: ${name}`);
}, exports);

function build(world) {
  const boxes = [];
  function visit(node, parent = new THREE.Matrix4()) {
    if (!node) return;
    if (Array.isArray(node)) return node.forEach((child) => visit(child, parent));
    if (typeof node.type === "function") return visit(node.type(node.props), parent);
    const p = node.props ?? {};
    const transform = new THREE.Object3D();
    transform.position.fromArray(p.position ?? [0, 0, 0]);
    transform.rotation.set(...(p.rotation ?? [0, p["rotation-y"] ?? 0, p["rotation-z"] ?? 0]));
    transform.updateMatrix();
    const matrix = parent.clone().multiply(transform.matrix);
    if (node.type === "collider") {
      const position = new THREE.Vector3(),
        rotation = new THREE.Quaternion();
      matrix.decompose(position, rotation, new THREE.Vector3());
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(...p.args)
          .setTranslation(position.x, position.y, position.z)
          .setRotation(rotation),
      );
    }
    if (node.type === "boxGeometry") {
      const half = new THREE.Vector3(...p.args).multiplyScalar(0.5);
      // A world-aligned box around a sloped roof would fill the entire stair opening.
      boxes.push(new OBB(new THREE.Vector3(), half).applyMatrix4(matrix));
    }
    visit(p.children, matrix);
  }
  visit(exports.HalteJpo());
  return boxes;
}

await RAPIER.init();
const { JPO } = layout;
test("the gap between the JPO posts in front of Toko Cung is walkable", (t) => {
  const world = new RAPIER.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
  t.after(() => world.free());
  build(world);
  world.step();
  const cross = (x, dir) =>
    world.castShape(
      { x, y: 0.87, z: JPO.southZ - 2 * dir },
      { x: 0, y: 0, z: 0, w: 1 },
      { x: 0, y: 0, z: dir },
      new RAPIER.Capsule(0.45, 0.38),
      0,
      4,
      true,
    );
  for (const dir of [-1, 1]) {
    assert.equal(cross(JPO.x, dir), null, "clear path from the shop to the street and back");
    assert.ok(cross(JPO.x + dir * 0.8, dir), "visible posts stay solid");
    const pedestrian = world.castShape(
      { x: 1.5 - dir * 10.5, y: 0.93, z: layout.SHOP_WALK_Z },
      { x: 0, y: 0, z: 0, w: 1 },
      { x: dir, y: 0, z: 0 },
      new RAPIER.Capsule(0.42, 0.34),
      0,
      21,
      true,
    );
    assert.equal(pedestrian, null, "the pedestrian passes in front of the stairs and posts");
  }
});

test("slow joystick movement from Toko Cung crosses the sidewalk without jumping", (t) => {
  const world = new RAPIER.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
  t.after(() => world.free());
  build(world);
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(20, 0.1, 20).setTranslation(0, beachFloorY(0, 10) - 0.1, 10),
  );
  const { vertices, indices } = SHOP_FRONT_RAMP;
  world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices));
  // Include the exposed edge of the actual sidewalk on both sides of the JPO.
  for (const x of [0, JPO.x]) {
    const { minX, maxX, minZ, maxZ } = SIDEWALKS.find((b) => contains(b, { x, z: JPO.southZ }));
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(
        new Float32Array([minX, 0, minZ, minX, 0, maxZ, maxX, 0, maxZ, maxX, 0, minZ]),
        new Uint32Array([0, 1, 2, 0, 2, 3]),
      ).setTranslation(0, ROAD_STYLE.sidewalkY, 0),
    );
    for (const hz of [30, 60]) {
      world.timestep = 1 / hz;
      const player = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x, 0.83, 9.2)
          .lockRotations()
          .setCcdEnabled(true),
      );
      world.createCollider(RAPIER.ColliderDesc.capsule(0.45, 0.38), player);
      for (let step = 0; step < 8 * hz && player.translation().z < JPO.southZ; step++) {
        player.setLinvel({ x: 0, y: player.linvel().y, z: 0.8 }, true);
        world.step();
      }
      const p = player.translation();
      assert.ok(p.z >= JPO.southZ, `stuck at x=${x}, z=${p.z} at ${hz} Hz`);
      assert.ok(Math.abs(p.y - ROAD_STYLE.sidewalkY - 0.83) < 0.03, "standing on the sidewalk");
      world.removeRigidBody(player);
    }
  }
});

test("JPO end rails stop the player while all four lanes remain clear underneath", (t) => {
  const world = new RAPIER.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
  t.after(() => world.free());
  build(world);
  world.step();
  const rotation = { x: 0, y: 0, z: 0, w: 1 };
  for (const [z, dir] of [
    [JPO.southZ, -1],
    [JPO.northZ, 1],
  ]) {
    assert.ok(
      world.castShape(
        { x: JPO.x, y: JPO.height + 0.86, z },
        rotation,
        { x: 0, y: 0, z: dir },
        new RAPIER.Capsule(0.45, 0.38),
        0,
        JPO.width,
        true,
      ),
      "short end of landing is guarded",
    );
  }
  const road = ROADS.find((r) => r.id === "utama");
  assert.equal(
    world.intersectionWithShape(
      { x: JPO.x, y: 2.1, z: (road.minZ + road.maxZ) / 2 },
      rotation,
      new RAPIER.Cuboid(1.4, 2, (road.maxZ - road.minZ) / 2 - 0.05),
    ),
    null,
    "no supports in the road",
  );
  const path = PEDESTRIAN.find((zone) => zone.id === "entry-walk");
  assert.ok(!intersects(path, road), "shop paving stops before the road");
});

test("JPO canopy shields the camera along the deck and both flights without reducing headroom", (t) => {
  const world = new RAPIER.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
  t.after(() => world.free());
  const boxes = build(world);
  world.step();
  const check = (x, floor, z) => {
    const ray = new RAPIER.Ray({ x, y: floor + 0.1, z }, { x: 0, y: 1, z: 0 });
    const hit = world.castRay(ray, footbridge.roofHeight, true);
    assert.ok(hit && hit.timeOfImpact > 2.45, `canopy at ${x}, ${z} clears the player`);
    const surface = new THREE.Vector3(x, floor + 0.1 + hit.timeOfImpact, z);
    assert.ok(
      boxes.some((box) => box.clampPoint(surface, new THREE.Vector3()).distanceTo(surface) < 0.35),
      "camera barrier follows the visible canopy",
    );
  };
  for (const { fromX, dir, z } of footbridge.flights) {
    for (const fraction of [0.1, 0.5, 0.9]) {
      const x = fromX + dir * JPO.run * fraction;
      const floor = JPO.height - footbridge.stairRise * fraction;
      check(x, floor, z);
      // Player sweeps a 0.18 m ball from shoulder height. Less than 1.8 m after
      // collision bias would swing the camera around to face downhill on ascent.
      const obstruction = world.castShape(
        { x, y: floor + 1.45, z },
        { x: 0, y: 0, z: 0, w: 1 },
        { x: dir * Math.cos(0.18), y: Math.sin(0.18), z: 0 },
        new RAPIER.Ball(0.18),
        0,
        1.8 + 0.28,
        true,
      );
      assert.equal(obstruction, null, "uphill view keeps the camera behind the player");
    }
  }
  for (const z of [JPO.southZ, footbridge.deckZ, JPO.northZ]) check(JPO.x, JPO.height, z);
});

for (const reverse of [false, true]) {
  test(`JPO stairs and deck are walkable ${reverse ? "north to south" : "south to north"}`, () => {
    const world = new RAPIER.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
    try {
      const boxes = build(world);
      for (const side of [-1, 1]) {
        const rail = new THREE.Vector3(
          JPO.x + (side * JPO.width) / 2,
          JPO.height + 0.55,
          (JPO.southZ + JPO.northZ) / 2,
        );
        assert.ok(
          boxes.some((box) => box.containsPoint(rail)),
          "deck side rails remain in place",
        );
      }
      for (const [side, z] of [
        [1, JPO.southZ],
        [-1, JPO.northZ],
      ]) {
        const opening = new THREE.Vector3(JPO.x + (side * JPO.width) / 2, JPO.height + 0.55, z);
        assert.equal(
          boxes.some((box) => box.containsPoint(opening)),
          false,
          "no wall across stair opening",
        );
      }
      world.createCollider(RAPIER.ColliderDesc.cuboid(50, 0.1, 50).setTranslation(0, -0.1, 0));
      const path = [
        [JPO.x + JPO.width / 2 + JPO.run + 1, JPO.southZ],
        [JPO.x, JPO.southZ],
        [JPO.x, JPO.northZ],
        [JPO.x - JPO.width / 2 - JPO.run - 1, JPO.northZ],
      ];
      if (reverse) path.reverse();
      const player = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(path[0][0], 0.83, path[0][1])
          .lockRotations()
          .setCanSleep(false),
      );
      world.createCollider(RAPIER.ColliderDesc.capsule(0.45, 0.38), player);
      for (const [index, [x, z]] of path.slice(1).entries()) {
        let reached = false;
        for (let step = 0; step < 900; step++) {
          const p = player.translation();
          const distance = Math.hypot(x - p.x, z - p.z);
          if (distance < 0.12) {
            reached = true;
            break;
          }
          player.setLinvel(
            {
              x: ((x - p.x) / distance) * WALK_SPEED,
              y: player.linvel().y,
              z: ((z - p.z) / distance) * WALK_SPEED,
            },
            true,
          );
          world.step();
        }
        assert.ok(reached, `walk to ${x}, ${z}: ${JSON.stringify(player.translation())}`);
        if (index < 2) assert.ok(player.translation().y > JPO.height + 0.7, "standing on deck");
      }
      assert.ok(player.translation().y < 1, "back on the sidewalk after descent");
    } finally {
      world.free();
    }
  });
}

test("bus boarding marker fits the empty shelter bay, away from stair traffic", () => {
  const [x, , z] = layout.HALTE_BOARD;
  assert(z - 0.9 > JPO.northZ + JPO.width / 2, "entry radius clears the entire stair corridor");
  assert(x - 0.9 > layout.HALTE.x - 1, "clear of bench");
  assert(z + 0.85 < layout.HALTE.z + layout.HALTE.depth / 2 - 0.1, "clear of back wall");
});
