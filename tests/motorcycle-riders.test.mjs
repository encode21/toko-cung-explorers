import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AnimationMixer, Group, MeshBasicMaterial, Texture, Triangle, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { createMotorcyclePose } from "../src/game/avatar/motorcycle-pose.ts";
import { trialScale, createTrialProportions } from "../src/game/avatar/trial-proportions.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { motorcycleFit, steeringGrips, supportFoot } from "../src/game/vehicles/motorcycle-fit.ts";
import { motorcycleAsset } from "../src/game/vehicles/motorcycles.ts";
import { splitHandlebar } from "../src/game/assets/motorcycle-bars.ts";
import { rideCurvature } from "../src/game/vehicles/model.ts";
import { motorcycleVisual } from "../src/game/vehicles/visual.ts";

async function load(url) {
  const bytes = await readFile(new URL("../public" + url, import.meta.url));
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register(() => ({
      name: "skipImages",
      loadTexture: async () => new Texture(),
      loadMaterial: async () => new MeshBasicMaterial(),
    }))
    .parseAsync(new Uint8Array(bytes).buffer, "");
}

test("the support foot eases down at rest, stays stable while creeping and lifts in either direction", () => {
  for (const hz of [30, 60, 120]) {
    let foot = 0;
    for (let i = 0; i < hz / 3; i++) foot = supportFoot(foot, 0, 1 / hz, true);
    assert.equal(foot, 1);
    assert.equal(supportFoot(foot, 0.5, 1 / hz, true), 1);
    assert.equal(supportFoot(foot, 0, 1 / hz, false), 0);
    for (const speed of [-2, 2]) {
      let up = supportFoot(foot, speed, 1 / hz, true);
      assert(up > 0 && up < 1);
      for (let i = 0; i < hz / 4; i++) up = supportFoot(up, speed, 1 / hz, true);
      assert.equal(up, 0);
      assert.equal(supportFoot(up, -0.5, 1 / hz, true), 0);
    }
  }
});

for (const [model, fit] of Object.entries(motorcycleFit)) {
  test(
    model + " keeps both grips on moving triangles and preserves every source index on each LOD",
    async () => {
      for (const lite of [false, true]) {
        const url = motorcycleAsset(model, lite);
        if (lite && url === motorcycleAsset(model, false)) continue;
        const { scene } = await load(url);
        scene.updateMatrixWorld(true);
        const grips = steeringGrips(model, 0).map((p) => new Vector3(...p));
        const gaps = [Infinity, Infinity];
        const tri = new Triangle(),
          point = new Vector3();
        const vertices = [tri.a, tri.b, tri.c];
        for (const mesh of scene.children) {
          if (!mesh.isMesh) continue;
          const { body, bars } = splitHandlebar(mesh, model, lite);
          if (!bars) continue;
          const source = mesh.geometry;
          assert.equal(bars.index.count + (body?.index.count ?? 0), source.index.count);
          assert.equal(bars.attributes.position, source.attributes.position);
          assert.equal(splitHandlebar(mesh, model, lite).bars, bars);
          for (let i = 0; i < bars.index.count; i += 3) {
            for (const [k, v] of vertices.entries())
              v.fromBufferAttribute(bars.attributes.position, bars.index.getX(i + k)).applyMatrix4(
                mesh.matrixWorld,
              );
            for (const [j, grip] of grips.entries())
              gaps[j] = Math.min(gaps[j], tri.closestPointToPoint(grip, point).distanceTo(grip));
          }
        }
        assert(
          gaps.every((g) => g < 0.025),
          url + " " + gaps,
        );
        const pivot = new Vector3(0, 0, fit.pivot);
        for (const steer of [-0.4, 0.4]) {
          const turned = steeringGrips(model, steer);
          for (const [j, grip] of grips.entries()) {
            const expected = grip
              .clone()
              .sub(pivot)
              .applyAxisAngle(new Vector3(0, 1, 0), -steer)
              .add(pivot);
            assert(expected.distanceTo(point.fromArray(turned[j])) < 1e-6);
          }
        }
      }
    },
  );
}

for (const id of ["aether", "oguri"]) {
  test(
    id + " reaches both moving grips, plants only the left sole and releases the skeleton",
    async () => {
      const { scene, animations } = await load(sharedAssetUrl(id));
      const oguri = id === "oguri";
      const layer = createMotorcyclePose(scene, id),
        shape = createTrialProportions(scene, id);
      const mixer = new AnimationMixer(scene);
      const bike = new Group(),
        anchor = new Group(),
        placement = new Group();
      bike.add(anchor);
      anchor.add(placement);
      placement.add(scene);
      const body = scene.getObjectByName(oguri ? "Object_710" : "Object_7");
      const hands = (
        oguri ? ["Hand_Attach_R_0349", "Hand_Attach_L_0312"] : ["AetherGripR", "AetherGripL"]
      ).map((n) => scene.getObjectByName(n));
      const pt = new Vector3();
      const shoe = [];
      const { skinIndex } = body.geometry.attributes;
      for (let i = 0; i < skinIndex.count; i++) {
        if (/Ankle|Foot|Toe/.test(body.skeleton.bones[skinIndex.getX(i)].name)) shoe.push(i);
      }
      assert(shoe.length);
      for (const model of Object.keys(motorcycleFit)) {
        const { seats, wheels } = VEHICLE_DEFINITIONS[model];
        const seat = seats[0];
        const two = model !== "viar";
        const span = wheels.at(-1)[2] - wheels[0][2];
        const lock = Math.atan(rideCurvature(1, 0, two) * span);
        const phase = two ? "RideBike" : "RideDrive";
        mixer.stopAllAction();
        mixer.clipAction(animations.find((c) => c.name === phase)).play();
        mixer.update(0.2);
        anchor.position.set(...seat.cushion);
        anchor.position.y -= 0.36;
        for (const age of ["adult", "child"])
          for (const build of ["regular", "slim", "heavy", "muscular"]) {
            const look = { age, build };
            scene.scale.setScalar(trialScale(id, look));
            shape.apply(look, phase);
            placement.position.set(0, shape.seatOffset(phase), 0);
            const initial = placement.position.clone();
            const before = body.skeleton.bones.map((b) => [
              b.position.clone(),
              b.quaternion.clone(),
            ]);
            for (const footDown of two ? [0, 0.5, 1] : [0]) {
              const { roll, lift, pitch } = two
                ? motorcycleVisual(model, -footDown * 0.095, span)
                : { roll: 0, lift: 0, pitch: 0 };
              bike.rotation.set(pitch, 0.52, roll, "YXZ");
              bike.position.set(15, lift, -21);
              for (const steer of [-lock, 0, lock]) {
                const label = [model, age, build, footDown, steer].join(" ");
                const grips = steeringGrips(model, steer);
                layer.apply(placement, {
                  ...seat,
                  bank: roll,
                  grips,
                  bike: { model, footDown, lift, steer },
                });
                bike.updateMatrixWorld(true);
                for (const [i, hand] of hands.entries()) {
                  const distance = bike
                    .worldToLocal(hand.getWorldPosition(pt))
                    .distanceTo(new Vector3(...grips[i]));
                  assert(distance < 0.012, label + " hand " + i + " " + distance);
                }
                if (steer === 0 && build === "regular" && footDown !== 0.5) {
                  body.skeleton.update();
                  const soles = [Infinity, Infinity];
                  for (const i of shoe) {
                    body.getVertexPosition(i, pt).applyMatrix4(body.matrixWorld);
                    const y = pt.y;
                    const side = bike.worldToLocal(pt).x > 0 ? 0 : 1;
                    soles[side] = Math.min(soles[side], y);
                  }
                  assert(
                    footDown ? Math.abs(soles[0]) < 0.015 : soles[0] > 0.28,
                    label + " left " + soles[0],
                  );
                  assert(soles[1] > 0.28 && soles[1] < 0.6, label + " right " + soles[1]);
                }
                layer.restore(placement);
                assert(placement.position.equals(initial));
                for (const [i, bone] of body.skeleton.bones.entries()) {
                  assert(
                    bone.position.equals(before[i][0]) && bone.quaternion.equals(before[i][1]),
                    label + " " + bone.name,
                  );
                }
              }
            }
            shape.restore();
          }
      }
    },
  );
}
