import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AnimationMixer, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  createExplorerRig,
  EXPLORER_SCALE,
  EXPLORER_URL,
} from "../src/game/avatar/explorer-rig.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { createRideClips } from "../src/game/avatar/ride-clips.ts";
import { createRidePose } from "../src/game/avatar/ride-pose.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { isMotorcycle } from "../src/game/vehicles/motorcycles.ts";
import { pillionHold } from "../src/game/vehicles/boarding.ts";
import { boardingPose, rideAnimation } from "../src/game/vehicles/model.ts";

async function load(explorer) {
  const url = explorer ? EXPLORER_URL : "/assets/characters/base-avatar-v2.glb";
  const bytes = await readFile(new URL("../public" + url, import.meta.url));
  const { scene, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
  if (explorer) {
    const rig = createExplorerRig(scene, animations);
    rig.apply(DEFAULT_EXPLORER);
    return rig;
  }
  const mixer = new AnimationMixer(scene);
  const clips = [...animations, ...createRideClips(animations.find((c) => c.name === "Sit"))];
  return { scene, mixer, actions: new Map(clips.map((c) => [c.name, mixer.clipAction(c)])) };
}

for (const explorer of [true, false]) {
  test((explorer ? "Explorer" : "V2") + " lowers only the supporting leg at a stop", async () => {
    const rig = await load(explorer);
    const { scene, mixer, actions } = rig;
    const layer = createRidePose(scene, explorer ? EXPLORER_SCALE : 1);
    actions.get("RideBike").reset().play();
    mixer.update(0.25);
    const feet = ["LeftFoot", "RightFoot"].map((n) => scene.getObjectByName(n));
    const sample = (model, footDown) => {
      layer.apply({
        ...VEHICLE_DEFINITIONS[model].seats[0],
        bank: -0.095,
        bike: { model, footDown, steer: 0, lift: 0 },
      });
      const boots = feet.map((f) => f.getWorldPosition(new Vector3())).sort((a, b) => a.x - b.x);
      layer.restore();
      return boots;
    };
    for (const model of ["motorcycle", "scooter", "sport-bike", "cung-eclipse"]) {
      const up = sample(model, 0);
      const down = sample(model, 1);
      assert(down[1].y < up[1].y - 0.075, model);
      assert(down[0].distanceTo(up[0]) < 1e-5);
      assert(sample(model, 0)[1].distanceTo(up[1]) < 1e-5);
    }
    rig.dispose?.();
  });

  test((explorer ? "Explorer" : "V2") + " keeps both shoes inside every car", async () => {
    const rig = await load(explorer);
    const { scene, mixer, actions } = rig;
    const scale = explorer ? EXPLORER_SCALE : 1;
    const layer = createRidePose(scene, scale);
    const point = new Vector3();
    for (const age of explorer ? ["adult", "child"] : ["legacy"]) {
      rig.apply?.({ ...DEFAULT_EXPLORER, age });
      for (const [model, spec] of Object.entries(VEHICLE_DEFINITIONS)) {
        if (isMotorcycle(model)) continue;
        for (const [i, seat] of spec.seats.entries()) {
          const name = i === 0 ? "RideDrive" : "RidePassenger";
          mixer.stopAllAction();
          actions.get(name).reset().play();
          mixer.update(0.25);
          rig.updateProportions?.(name);
          layer.apply(seat, undefined, i === 0);
          scene.updateMatrixWorld(true);
          let bottom = Infinity;
          scene.traverseVisible((mesh) => {
            if (!mesh.isMesh) return;
            if (
              explorer
                ? mesh.parent.userData.wardrobeSlot !== "footwear"
                : mesh.name !== "BodySoles"
            )
              return;
            const positions = mesh.geometry.attributes.position;
            if (mesh.isSkinnedMesh) mesh.skeleton.update();
            for (let j = 0; j < positions.count; j++) {
              point.fromBufferAttribute(positions, j);
              if (mesh.isSkinnedMesh) mesh.applyBoneTransform(j, point);
              bottom = Math.min(bottom, point.applyMatrix4(mesh.matrixWorld).y * scale);
            }
          });
          const sole = seat.cushion[1] - 0.36 + bottom;
          assert(
            Number.isFinite(sole) && sole >= seat.foot[1],
            `${model}/${age}/${i}: sole ${sole} below ${seat.foot[1]}`,
          );
          layer.restore();
        }
      }
    }
    rig.dispose?.();
  });

  test(
    (explorer ? "Explorer" : "V2") + " moves with a leaning bike, hands on the bars",
    async () => {
      const { scene, mixer, actions } = await load(explorer);
      const layer = createRidePose(scene, explorer ? EXPLORER_SCALE : 1);
      const at = (name) =>
        scene
          .getObjectByName(name)
          .getWorldPosition(new Vector3())
          .multiplyScalar(explorer ? EXPLORER_SCALE : 1);
      const bones = [];
      scene.traverse((o) => bones.push(o));
      const state = () =>
        bones.flatMap((o) => [...o.quaternion.toArray(), ...o.position.toArray()]);
      for (const [model, inward] of [
        ["cung-eclipse", 1],
        ["sport-bike", -1],
      ]) {
        const seat = VEHICLE_DEFINITIONS[model].seats[0];
        mixer.stopAllAction();
        actions.get("RideBike").reset().play();
        mixer.update(0.25);
        const rest = state();
        const pose = (bank) => {
          layer.apply({ ...seat, bank });
          scene.updateMatrixWorld(true);
          const hands = ["Left", "Right"].map((side) => at(side + (explorer ? "Wrist" : "Hand")));
          const result = { head: at("Head"), feet: [at("LeftFoot"), at("RightFoot")], hands };
          layer.restore();
          state().forEach((value, i) => assert(Math.abs(value - rest[i]) < 1e-9));
          return result;
        };
        const pillion = [-0.6, 0.6].map((bank) => {
          layer.apply({ ...VEHICLE_DEFINITIONS[model].seats[1], bank, hold: 1 });
          scene.updateMatrixWorld(true);
          const head = at("Head").x;
          layer.restore();
          return head;
        });
        assert((pillion[0] - pillion[1]) * inward > 0.02, model + " pillion");
        const straight = pose(0);
        for (const bank of [-0.6, 0.6]) {
          const leaning = pose(bank);
          // Positive bank tips towards the rider's -X side.
          assert((leaning.head.x - straight.head.x) * -Math.sign(bank) * inward > 0.02, model);
          for (const i of [0, 1]) {
            const slip = leaning.feet[i].distanceTo(straight.feet[i]);
            // Explorer's hips tilt with the torso, so each boot may follow by a few centimetres.
            assert(slip < (explorer ? 0.05 : 0.01), `${model} boots ${slip}`);
            assert(leaning.hands[i].distanceTo(straight.hands[i]) < 0.04, model + " hands");
          }
        }
      }
    },
  );

  test((explorer ? "Explorer" : "V2") + " pillion holds the rider without a cut", async () => {
    const { scene, mixer, actions } = await load(explorer);
    const scale = explorer ? EXPLORER_SCALE : 1;
    const layer = createRidePose(scene, scale);
    for (const model of ["motorcycle", "scooter", "sport-bike", "cung-eclipse"]) {
      const [rider, seat] = VEHICLE_DEFINITIONS[model].seats;
      mixer.stopAllAction();
      actions.get("RideBike").reset().play();
      mixer.update(0.25);
      const hands = (...args) => {
        if (args[0]) layer.apply(...args);
        scene.updateMatrixWorld(true);
        const at = ["Left", "Right"].map((side) =>
          scene
            .getObjectByName(side + (explorer ? "Wrist" : "Hand"))
            .getWorldPosition(new Vector3())
            .multiplyScalar(scale),
        );
        layer.restore();
        return at;
      };
      const held = hands({ ...seat, bank: 0, hold: 1 });
      for (const hand of held) {
        // The rig's hand reaches a few centimetres past its wrist, to the back of the rider.
        const behind = rider.cushion[2] - (seat.cushion[2] + hand.z);
        assert(behind > 0.05 && behind < 0.42, `${model} ${behind}`);
        assert(Math.abs(hand.x) < 0.3, `${model} ${hand.x}`);
      }
      const v = {
        id: "v",
        model,
        pose: { x: 0, y: 0, z: 0, yaw: 0, speed: 0 },
        occupants: [
          { seat: 0, connectionId: "rider", status: "active" },
          {
            seat: 1,
            connectionId: "pillion",
            status: "active",
            transition: {
              phase: "entering",
              startedAt: 0,
              durationMs: 1000,
              from: seat.door,
              to: seat.door,
            },
          },
        ],
      };
      const last = boardingPose(v, v.occupants[1], 999);
      hands(last.seat, last).forEach((hand, i) =>
        assert(hand.distanceTo(held[i]) < 0.02, `${model} cut ${hand.distanceTo(held[i])}`),
      );
      assert.equal(pillionHold(v, v.occupants[0], 0), undefined);
      v.occupants.shift();
      assert.equal(pillionHold(v, v.occupants[0], 0), 0, "nobody to hold");
    }
  });

  if (explorer)
    test("Explorer's palms close on every motorcycle's bars", async () => {
      const { scene, mixer, actions } = await load(true);
      const layer = createRidePose(scene, EXPLORER_SCALE);
      for (const model of ["motorcycle", "scooter", "sport-bike", "cung-eclipse"]) {
        const seat = VEHICLE_DEFINITIONS[model].seats[0];
        mixer.stopAllAction();
        actions.get("RideBike").reset().play();
        mixer.update(0.25);
        for (const bank of [-0.6, 0, 0.6]) {
          layer.apply({ ...seat, bank });
          scene.updateMatrixWorld(true);
          for (const side of ["Left", "Right"]) {
            const palm = scene
              .getObjectByName(side + "Wrist")
              .localToWorld(new Vector3(0, -0.075, 0))
              .multiplyScalar(EXPLORER_SCALE);
            const grip = seat.grips[palm.x < 0 ? 0 : 1];
            const gap = palm.distanceTo(
              new Vector3(
                grip[0] - seat.cushion[0],
                grip[1] - seat.cushion[1] + 0.36,
                grip[2] - seat.cushion[2],
              ),
            );
            assert(gap < 0.025, `${model} ${bank} ${side} ${gap}`);
          }
          layer.restore();
        }
      }
    });

  test(
    (explorer ? "Explorer" : "V2") +
      " boards cars and swings a leg over the saddle without a pose cut",
    async () => {
      const rig = await load(explorer);
      const { scene, mixer, actions } = rig;
      const scale = explorer ? EXPLORER_SCALE : 1;
      const layer = createRidePose(scene, scale);
      const names = explorer ? ["Left", "Right"] : ["Right", "Left"];
      const bone = (name) => scene.getObjectByName(name);
      const hands = names.map((s) => bone(s + (explorer ? "Wrist" : "Hand")));
      const feet = names.map((s) => bone(s + "Foot"));
      const head = bone("Head");
      const positions = () =>
        [...hands, ...feet, head].map((b) =>
          b.getWorldPosition(new Vector3()).multiplyScalar(scale),
        );
      for (const [model, index] of [
        ["sedan", 0],
        ["cung-supra", 0],
        ["cung-supra", 1],
        ["family-mpv", 0],
        ["luxury-van", 2],
        ["cung-eclipse", 0],
        ["scooter", 1],
      ]) {
        const seat = VEHICLE_DEFINITIONS[model].seats[index];
        const outer = seat.door[0] > 0 ? 1 : 0;
        const inner = 1 - outer;
        for (const phase of ["entering", "exiting"]) {
          const transition = {
            phase,
            startedAt: 0,
            durationMs: 2000,
            from: seat.door,
            to: seat.door,
          };
          const person = { seat: index, connectionId: "driver", status: "active", transition };
          const car = {
            model,
            id: "car",
            occupants: [person],
            pose: { x: 0, y: 0, z: 0, yaw: 0, speed: 0 },
          };
          mixer.stopAllAction();
          let last, previous;
          for (let now = 0; now <= 2000; now += 10) {
            const name = rideAnimation(car, "driver", now);
            const next = actions.get(name);
            if (previous !== next) {
              next.reset().play();
              if (previous) next.crossFadeFrom(previous, 0.28, false);
              previous = next;
            }
            mixer.update(0.01);
            rig.updateProportions?.(name);
            const sample = boardingPose(car, person, now);
            const before = positions();
            layer.apply(seat, sample);
            const current = positions();
            if (last)
              current.forEach((point, i) =>
                assert(
                  point.distanceTo(last[i]) < 0.12,
                  model + " " + phase + ": limb " + i + " snapped at " + now,
                ),
              );
            last = current;
            const p = Math.round(sample.progress * 100);
            if (p === 10 && !seat.slide && !sample.bikeGrips) {
              const handle = new Vector3(...sample.handle);
              assert(current[inner].distanceTo(handle) < 0.12, model + " wrist reaches the latch");
              assert(
                current[inner].distanceTo(handle) < before[inner].distanceTo(handle),
                "reaches toward the latch",
              );
            }
            if (p === 39) {
              assert(current[inner + 2].y > current[outer + 2].y + 0.12, "inside foot leads");
            }
            if (p === 51 && !sample.bikeGrips) assert(current[4].y < 1.2, "head clears the roof");
            if (sample.progress === 1 && index === 0) {
              hands.forEach((_, i) => {
                const grip = new Vector3(...seat.grips[i]).sub(new Vector3(...seat.cushion));
                grip.y += 0.36;
                assert(current[i].distanceTo(grip) < 0.1, "hands settle on wheel");
              });
            }
            layer.restore();
            if (p === 48 || p === 89)
              assert.deepEqual(
                positions(),
                before,
                "restores every mixed joint before the next tick",
              );
          }
        }
      }
      rig.dispose?.();
    },
  );
}
