import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MeshStandardMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { guardianRig } from "../src/game/arena/guardian-rig.ts";
import { DT, riseTicks } from "../relay/arena-world.mjs";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({
  name: "geometryOnly",
  loadMaterial: async () => new MeshStandardMaterial(),
}));
const point = new Vector3();
for (const [species, name] of [
  "genderuwo",
  "buto-ijo",
  "raksasa-kaldera",
  "resi-embun",
  "batara-gerhana",
].entries()) {
  const type = species >= 3 ? species - 2 : species;
  test(name + " plants a foot and keeps the striking hand attached during windup", async () => {
    const bytes = readFileSync(new URL("../public/assets/arena/" + name + ".glb", import.meta.url));
    const { scene } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    );
    const rig = guardianRig(scene, species);
    const body = rig.model.getObjectByName(["Hide", "Jade", "Basalt"][type]);
    assert.equal(body.skeleton.bones.length, species === 4 ? 19 : 18);
    const hand = rig.model.getObjectByName("HandL");
    const fingers = [];
    rig.model.updateMatrixWorld(true);
    const wrist = hand.getWorldPosition(new Vector3());
    for (let i = 0; i < body.geometry.attributes.position.count; i++) {
      body.getVertexPosition(i, point);
      if (
        point.x > [0.56, 0.79, 0.81][type] &&
        point.y < 1.12 &&
        point.y > [0.9, 0.78, 0.52][type] &&
        point.z > 0.13
      )
        fingers.push({ i, radius: point.distanceTo(wrist) });
    }
    assert.ok(fingers.length > 10);
    const mob = {
      x: 0,
      z: 0,
      hp: 100,
      down: 0,
      speed: 4.6,
      vx: 0,
      vz: -4.6,
      yaw: 0,
      wind: 0,
      windMax: 0.8,
      swing: 0,
      flash: 0,
      turn: 1,
      pose: ["claw", "throw", "fissure"][type],
    };
    const rising = guardianRig(scene, species);
    const boss = species !== 0;
    const total = riseTicks(boss);
    const height = (name) => rising.model.getObjectByName(name).getWorldPosition(point).y;
    for (let i = 0; i <= total; i++) {
      rising.pose({ ...mob, speed: 0, vz: 0, yaw: Math.PI, boss, rise: total - i }, DT, 1);
      rising.model.updateMatrixWorld(true);
      if (i === Math.round(total * 0.2)) {
        assert.ok(height("HandR") > 0.1 && height("HandL") < -0.4);
        assert.ok(height("Head") < -0.4);
      }
      if (i === Math.round(total * 0.48)) {
        assert.ok(height("HandR") > 0 && height("HandL") > 0 && height("Head") < 0);
      }
    }
    assert.ok(height("Head") > 1 && rising.model.position.y === 0);
    rising.dispose();
    for (const hz of [30, 60, 120]) {
      for (let i = 0; i < hz; i++) {
        rig.pose(mob, 1 / hz, 1);
        rig.model.updateMatrixWorld(true);
        const feet = ["FootL", "FootR"].map(
          (n) => rig.model.getObjectByName(n).getWorldPosition(point).y,
        );
        assert.ok(Math.abs(Math.min(...feet) - 0.2214) < 0.035);
      }
    }
    const idle = hand.getWorldPosition(new Vector3());
    for (let i = 0; i < (type === 1 ? 5 : 9); i++) {
      const packet = { ...mob, speed: 0, vz: 0, wind: 0.8 - i / 15 };
      for (let k = 0; k < 4; k++) rig.pose(packet, 1 / 60, 1);
    }
    rig.model.updateMatrixWorld(true);
    const raised = hand.getWorldPosition(new Vector3());
    // The crouching claw sweeps sideways, the other two wind up overhead.
    assert.ok(raised.y > idle.y + (type === 0 ? 0.8 : 1));
    for (const { i, radius } of fingers) {
      body.getVertexPosition(i, point);
      assert.ok(point.distanceTo(raised) <= radius + 0.065, "fingertip detached from wrist");
    }
    assert.equal(scene.getObjectByName("HandL").rotation.x, 0);
    if (type === 2) {
      // The raised fist must reach the floor within one snapshot of the impact cue.
      for (const pose of ["slam", "fissure"]) {
        const boss = { ...mob, speed: 0, vz: 0, pose, windMax: pose === "slam" ? 0.92 : 1.12 };
        for (let i = 14; i >= 0; i--) {
          const packet = { ...boss, wind: i / 15, swing: i ? 0 : 0.42 };
          for (let k = 0; k < 4; k++) rig.pose(packet, 1 / 60, 1.58);
        }
        rig.model.updateMatrixWorld(true);
        const y = Math.min(...fingers.map(({ i }) => body.getVertexPosition(i, point).y));
        assert.ok(y > -0.12 && y < 0.22, `${pose} fingertip at ${y}`);
      }
    }
    // Repeated server snapshots of a single hit must not restart the reaction.
    for (const hz of [30, 60, 120]) {
      const rest = { ...mob, speed: 0, vz: 0, yaw: Math.PI, boss: type !== 0 };
      rig.pose(rest, 1 / hz, 1);
      const hurt = { ...rest, hp: 82, flash: 0.12, recoilYaw: Math.PI / 2 };
      let peak = 0;
      for (let frame = 0; frame < hz / 2; frame++) {
        rig.pose({ ...hurt }, 1 / hz, 1);
        peak = Math.max(peak, rig.model.position.x);
        assert.ok(rig.model.position.y >= 0 && rig.model.position.y < 0.15);
      }
      assert.ok(peak > 0.18 && peak < 0.36);
      assert.ok(rig.model.position.length() < 0.001);
    }
    const reduced = guardianRig(scene, species, true);
    reduced.pose(mob, 1 / 60, 1);
    reduced.pose({ ...mob, hp: 70, flash: 0.12, recoilYaw: 0 }, 1 / 60, 1);
    assert.equal(reduced.model.position.length(), 0);
    reduced.dispose();
    rig.dispose();
  });
}
