import test from "node:test";
import assert from "node:assert/strict";
import rapier from "@dimforge/rapier3d-compat";
import { interactionGroups } from "@react-three/rapier";
import { homeInteractions } from "../src/game/home/interaction-layout.ts";
import { benchSitPose } from "../src/game/world/street-props.ts";
import { homeItem } from "../src/game/home/design.ts";
import { settleSeat } from "../src/game/player/seat-motion.ts";

test("seated avatars stay still between 40/60 Hz physics steps on home sofas", async () => {
  await rapier.init();
  for (const id of ["sofa", "malam", "chester", "lounge", "piknik"])
    for (const hz of [40, 60]) {
      const world = new rapier.World({ x: 0, y: -20, z: 0 });
      try {
        world.timestep = 1 / hz;
        const p = { itemId: id, id: "one", x: 0, z: 0, rotation: 0, floor: 0 };
        const seat = homeInteractions({ level: 1, placements: [p] }).seats.find(
          (s) => s.id === (id === "sofa" ? "home-sofa-left" : "home-seat-one-0"),
        );
        const [w, d, h] = homeItem(id).size;
        world.createCollider(
          rapier.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(9000, h / 2, 3000),
        );
        const [x, y, z] = seat.standPosition;
        const body = world.createRigidBody(
          rapier.RigidBodyDesc.dynamic()
            .setTranslation(x, y + 0.83, z)
            .setGravityScale(0)
            .lockRotations(),
        );
        const collider = world.createCollider(rapier.ColliderDesc.capsule(0.45, 0.38), body);
        for (const rig of ["base", "explorer"]) {
          const pose = benchSitPose(seat, rig);
          for (let i = 0; i < 2 * hz; i++) {
            settleSeat(body, pose, 1 / hz, true);
            world.step();
            if (i >= hz)
              for (const axis of ["x", "y", "z"])
                assert.equal(body.translation()[axis], Math.fround(pose[axis]), id + " " + axis);
          }
        }
        body.setTranslation({ x, y: y + 0.83, z }, true);
        collider.setCollisionGroups(interactionGroups(1, [0, 2]));
        world.step();
        assert.ok(Math.abs(body.translation().z - z) < 0.001);
      } finally {
        world.free();
      }
    }
});
