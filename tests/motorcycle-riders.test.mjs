import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  AnimationMixer,
  Group,
  MeshBasicMaterial,
  Quaternion,
  Texture,
  Triangle,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { createMotorcyclePose } from "../src/game/avatar/motorcycle-pose.ts";
import { trialScale, createTrialProportions } from "../src/game/avatar/trial-proportions.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import {
  frontAxle,
  motorcycleFit,
  steerFork,
  steeringGrips,
  supportFoot,
} from "../src/game/vehicles/motorcycle-fit.ts";
import { motorcycleAsset } from "../src/game/vehicles/motorcycles.ts";
import { motorcycleParts } from "../src/game/assets/motorcycle-bodies.ts";
import { splitHandlebar } from "../src/game/assets/motorcycle-bars.ts";
import { rideCurvature } from "../src/game/vehicles/model.ts";
import { motorcycleVisual } from "../src/game/vehicles/visual.ts";

async function load(url) {
  const bytes = await readFile(new URL("../public" + url, import.meta.url));
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register((parser) => ({
      name: "skipImages",
      loadTexture: async () => new Texture(),
      loadMaterial: async (index) =>
        new MeshBasicMaterial({ name: parser.json.materials[index].name }),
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
    model + " steers both grips, fork and fender without losing triangles on each LOD",
    async () => {
      for (const lite of [false, true]) {
        const url = motorcycleAsset(model, lite);
        if (lite && url === motorcycleAsset(model, false)) continue;
        const { scene } = await load(url);
        scene.updateMatrixWorld(true);
        const grips = steeringGrips(model, 0).map((p) => new Vector3(...p));
        const gaps = [Infinity, Infinity];
        const hub = new Vector3(...frontAxle(model));
        let forkAtHub = false;
        let fender = false;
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
            for (const v of vertices) {
              if (model === "scooter" || model === "viar") {
                // The vents on the apron and the guard over the headlight attach to the body.
                assert(v.y < 0.8 || v.z < hub.z + 0.08, url + " fixed front trim must not turn");
              }
              if (
                Math.abs(v.y - hub.y) < 0.07 &&
                Math.abs(v.z - hub.z) < 0.09 &&
                Math.abs(v.x) < 0.17
              )
                forkAtHub = true;
              if (
                mesh.material.name.startsWith("Paint.") &&
                v.z > hub.z + 0.13 &&
                Math.abs(v.x) < 0.11 &&
                v.y > hub.y + 0.12 &&
                v.y < 1.08
              )
                fender = true;
            }
            for (const [j, grip] of grips.entries())
              gaps[j] = Math.min(gaps[j], tri.closestPointToPoint(grip, point).distanceTo(grip));
          }
        }
        assert(
          gaps.every((g) => g < 0.025),
          url + " " + gaps,
        );
        assert(forkAtHub, url + " fork must reach the hub");
        assert(fender, url + " mudguard must steer with the tyre");
        const stem = new Vector3(0, fit.grip[1], fit.pivot);
        for (const steer of [-0.4, 0.4]) {
          const rotation = steerFork(model, steer, new Quaternion());
          const axle = new Vector3(1, 0, 0).applyQuaternion(rotation);
          assert(Math.abs(Math.atan2(axle.z, axle.x) - steer) < 1e-6);
          assert(stem.clone().sub(hub).applyQuaternion(rotation).add(hub).distanceTo(stem) < 1e-6);
          const turned = steeringGrips(model, steer);
          for (const [j, grip] of grips.entries()) {
            const expected = grip.clone().sub(hub).applyQuaternion(rotation).add(hub);
            assert(expected.distanceTo(point.fromArray(turned[j])) < 1e-6);
          }
        }
      }
    },
  );
}

test("procedural front calipers follow the fork while the brake discs roll with the wheel", () => {
  for (const model of ["motorcycle", "scooter", "viar"]) {
    const parts = motorcycleParts(model, "#ffffff", false);
    const moving = parts.filter((p) => p.fork);
    assert.equal(moving.length, 1);
    assert.equal(moving[0].wheel, undefined);
    assert(moving[0].p[2] > 0);
    const discs = parts.filter((p) => p.shape === "motoDisc" && p.p[2] > 0);
    assert.equal(discs.length, 2);
    assert(discs.every((p) => p.wheel === VEHICLE_DEFINITIONS[model].wheels.length - 1 && !p.fork));
  }
});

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

test("Oguri's soles stand on the floor of every car, and her hands reach the wheel", async () => {
  const { scene } = await load(sharedAssetUrl("oguri"));
  const anchor = new Group(),
    placement = new Group();
  anchor.add(placement);
  placement.add(scene);
  scene.scale.setScalar(trialScale("oguri"));
  const layer = createMotorcyclePose(scene, "oguri");
  const at = (pattern) => {
    let bone;
    scene.traverse((o) => pattern.test(o.name) && (bone ??= o));
    return bone;
  };
  const hip = at(/^Hip_/),
    hand = at(/^Hand_Attach_R_/);
  const ankles = [at(/^Ankle_L_/), at(/^Ankle_R_/)];
  const rest = ankles[0].quaternion.clone(),
    p = new Vector3();
  for (const [model, { seats }] of Object.entries(VEHICLE_DEFINITIONS)) {
    if (motorcycleFit[model]) continue;
    for (const [index, seat] of seats.entries()) {
      // The origin of the pose is 36 cm below the cushion, with the hips 16 cm above it.
      placement.position.set(0, 0, 0);
      anchor.updateWorldMatrix(true, true);
      placement.position.copy(hip.getWorldPosition(p)).negate();
      placement.position.y += 0.52;
      anchor.updateWorldMatrix(true, true);
      layer.sit(placement, seat, index === 0);
      anchor.updateWorldMatrix(true, true);
      for (const ankle of ankles) {
        const sole = ankle.getWorldPosition(p).y - 0.1324 * scene.scale.x + seat.cushion[1] - 0.36;
        assert(Math.abs(sole - seat.foot[1]) < 0.02, `${model}/${index}: sole ${sole}`);
      }
      if (index === 0) {
        hand.getWorldPosition(p).add(new Vector3(...seat.cushion));
        p.y -= 0.36;
        assert(p.distanceTo(new Vector3(...seat.grips[0])) < 0.05, `${model}: hand misses wheel`);
      }
      layer.restore(placement);
      assert(ankles[0].quaternion.equals(rest));
    }
  }
});
