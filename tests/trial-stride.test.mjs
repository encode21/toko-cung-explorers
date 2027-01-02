import {
  createRunStop,
  MIN_RUN_METRES,
  STOP_SECONDS,
  STOP_RELEASE,
} from "../src/game/avatar/run-stop.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { createActionBlend } from "../src/game/avatar/action-blend.ts";
import { createTrialGround } from "../src/game/avatar/trial-ground.ts";
import { createStrideCycle } from "../src/game/avatar/stride-cycle.ts";
import {
  AnimationClip,
  Object3D,
  AnimationMixer,
  LoopOnce,
  MeshBasicMaterial,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { createTrialOutfit } from "../src/game/avatar/trial-outfit.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { createTrialProportions, trialScale } from "../src/game/avatar/trial-proportions.ts";
import { jumpLead } from "../src/game/avatar/trial-jump.ts";
import {
  RUN_METRES,
  strideRate,
  trialStride,
  trialJump,
  WALK_METRES,
} from "../src/game/avatar/trial-stride.ts";
import { WALK_SPEED, RUN_SPEED } from "../src/game/player/movement.ts";

async function load(model, hair) {
  const bytes = await readFile(new URL("../public" + sharedAssetUrl(model, hair), import.meta.url));
  return new GLTFLoader()
    .register(() => ({ name: "SkipImages", loadMaterial: async () => new MeshBasicMaterial() }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), "");
}

const outfitBytes = await readFile(
  new URL("../public/assets/characters/chibi-v4.glb", import.meta.url),
);
const { scene: wardrobe } = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register(() => ({ name: "SkipImages", loadMaterial: async () => new MeshBasicMaterial() }))
  .parseAsync(
    outfitBytes.buffer.slice(outfitBytes.byteOffset, outfitBytes.byteOffset + outfitBytes.length),
    "",
  );

const gaits = [
  ["Walk", 1.6, true],
  ["Walk", WALK_SPEED, false],
  ["Run", RUN_SPEED, false],
];

for (const model of ["aether", "oguri"]) {
  test(model + " retains the source clips and loops continuously on every fitted rig", async () => {
    for (const hair of [undefined, "salon-illuga", "salon-aether-short"]) {
      const { scene, animations } = await load(model, hair);
      for (const source of animations) {
        if (source.name !== "Walk" && source.name !== "Run") {
          assert.equal(trialStride(scene, model, source), source);
          continue;
        }
        const original = source.clone();
        for (const fit of ["wardrobe", "costume", "wide"]) {
          const clip = trialStride(scene, model, source, undefined, fit);
          assert.equal(clip, trialStride(scene, model, source, undefined, fit));
          assert.notEqual(clip, source);
          assert.equal(clip.name, source.name);
          assert.equal(clip.duration, source.duration);
          assert.ok(clip.validate());
          assert.deepEqual(
            clip.tracks.map((t) => t.name),
            source.tracks.map((t) => t.name),
          );
          for (const [i, track] of clip.tracks.entries()) {
            if (track === source.tracks[i]) continue;
            assert.ok(track.values.every(Number.isFinite));
            const n = track.getValueSize();
            assert.deepEqual(track.values.slice(0, n), track.values.slice(-n));
          }
        }
        assert.deepEqual(source.tracks, original.tracks);
      }
    }
  });

  for (const fit of ["wardrobe", "costume"])
    test(
      model + " " + fit + " alternates planted boots, swings opposite arms and leans into the run",
      async () => {
        const { scene, animations } = await load(model);
        const actor = clone(scene);
        const shape = createTrialProportions(actor, model);
        const oguri = model === "oguri";
        if (fit === "wardrobe")
          createTrialOutfit(
            actor,
            model,
            wardrobe,
            {
              ...DEFAULT_EXPLORER,
              gender: oguri ? "female" : "male",
              top: "gloomy-hoodie",
              bottom: "gloomy-jeans",
              footwear: "gloomy-shoes",
            },
            scene,
          );
        const body = actor.getObjectByName(
          fit === "wardrobe" ? "SharedOutfit" : oguri ? "Object_710" : "Object_7",
        );
        const nodes = new Map();
        actor.traverse((node) =>
          nodes.set(node.name.replace(/^mixamorig/, "").replace(/_0\d+$/, ""), node),
        );
        const pos = (name) => nodes.get(name).getWorldPosition(new Vector3());
        actor.scale.setScalar(trialScale(model));
        actor.updateMatrixWorld(true);
        const soles = [[], []];
        const point = new Vector3();
        for (let i = 0; i < body.geometry.attributes.position.count; i++) {
          body.getVertexPosition(i, point).applyMatrix4(body.matrixWorld);
          if (fit === "wardrobe") {
            const joint = body.skeleton.bones[body.geometry.attributes.skinIndex.getX(i)].name;
            if (/LeftFoot_|Ankle_(?:offset_)?L_/.test(joint)) soles[0].push(i);
            if (/RightFoot_|Ankle_(?:offset_)?R_/.test(joint)) soles[1].push(i);
          } else if (point.y < 0.2) soles[point.x > 0 ? 0 : 1].push(i);
        }
        assert.ok(soles.every((indices) => indices.length > 15));
        const mixer = new AnimationMixer(actor);
        for (const [name, speed, short] of gaits) {
          const source = animations.find((c) => c.name === name);
          const clip = trialStride(scene, model, source, short ? "Stroll" : undefined, fit);
          const action = mixer.clipAction(clip).play();
          for (const age of ["adult", "child"]) {
            const look = { age, build: "regular" };
            const scale = trialScale(model, look);
            const hz = strideRate(clip, speed, scale / trialScale(model), short) / clip.duration;
            assert.ok(hz >= 1 && hz < 2.25);
            actor.scale.setScalar(scale);
            const frames = 60;
            let flight = 0;
            const widths = [],
              hipY = [],
              flexions = [[], []];
            let high = 0;
            const slip = [0, 0],
              previous = [null, null];
            for (let i = 0; i < frames; i++) {
              shape.restore();
              action.time = (clip.duration * i) / frames;
              mixer.update(0);
              shape.apply(look, name);
              actor.updateMatrixWorld(true);
              const width =
                pos(oguri ? "Wrist_L" : "LeftHand").x - pos(oguri ? "Wrist_R" : "RightHand").x;
              widths.push((width * trialScale(model)) / scale);
              const hip = pos(oguri ? "Hip" : "Hips"),
                neck = pos("Neck");
              const lean = (Math.atan2(neck.z - hip.z, neck.y - hip.y) * 180) / Math.PI;
              assert.ok(
                name === "Run" ? lean > 7 && lean < 12 : lean > 2 && lean < 4,
                "lean " + lean,
              );
              hipY.push(hip.y);
              for (const [index, side] of ["Left", "Right"].entries()) {
                const upper = pos(oguri ? "Arm_" + side[0] : side + "Arm");
                const elbow = pos(oguri ? "Elbow_" + side[0] : side + "ForeArm");
                const wrist = pos(oguri ? "Wrist_" + side[0] : side + "Hand");
                const flex = (elbow.clone().sub(upper).angleTo(wrist.sub(elbow)) * 180) / Math.PI;
                flexions[index].push(flex);
              }
              if (i === 0 || i === frames / 2) {
                const wrist = pos(oguri ? "Wrist_L" : "LeftHand");
                const shoulder = pos(oguri ? "Arm_L" : "LeftArm");
                assert.equal(wrist.z < shoulder.z, i === 0);
                if (name === "Run") {
                  const rear = i === 0 ? wrist : pos(oguri ? "Wrist_R" : "RightHand");
                  const front = i === 0 ? pos(oguri ? "Wrist_R" : "RightHand") : wrist;
                  const ratio = trialScale(model) / scale;
                  const behind = (hip.z - rear.z) * ratio;
                  const ahead = (front.z - hip.z) * ratio;
                  assert.ok(behind > 0.08 && behind < 0.18, "rear wrist clears the hip " + behind);
                  assert.ok(ahead > 0.28 && ahead < 0.42, "front hand beside the ribs " + ahead);
                }
              }
              const heights = soles.map((indices, side) => {
                let min = Infinity,
                  vertex = -1;
                for (const j of indices) {
                  body.getVertexPosition(j, point).applyMatrix4(body.matrixWorld);
                  if (point.y < min) {
                    min = point.y;
                    vertex = j;
                  }
                }
                // Follow the same material point between frames, even during heel roll.
                const last = previous[side];
                if (last && min < 0.006) {
                  body.getVertexPosition(last.vertex, point).applyMatrix4(body.matrixWorld);
                  slip[side] += Math.abs(point.z - last.z + speed / (hz * frames));
                }
                previous[side] =
                  min < 0.006
                    ? {
                        vertex,
                        z: body.getVertexPosition(vertex, point).applyMatrix4(body.matrixWorld).z,
                      }
                    : null;
                assert.ok(min > -0.001, "boot below floor " + min);
                if (i === (side * frames) / 2 + 6) assert.ok(min < 0.006, "missed stance");
                return min;
              });
              high = Math.max(high, ...heights);
              if (Math.min(...heights) > 0.01) flight++;
            }
            const sprint = name === "Run";
            const height = (1.8471 * scale) / trialScale(model);
            const excursion = (Math.max(...hipY) - Math.min(...hipY)) / height;
            assert.ok(
              sprint
                ? excursion >= 0.04 && excursion <= 0.06
                : excursion >= 0.02 && excursion <= 0.03,
            );
            assert.ok(sprint ? high / height > 0.2 : high / height < 0.05);
            const peaks = hipY.filter(
              (y, i) => y > hipY[(i + frames - 1) % frames] && y >= hipY[(i + 1) % frames],
            );
            assert.equal(peaks.length, 2);
            for (const [index, elbows] of flexions.entries()) {
              const back = elbows[(index * frames) / 2],
                front = elbows[((1 - index) * frames) / 2];
              assert.ok(
                sprint ? back >= 20 && back <= 45 : back >= 8 && back <= 18,
                "rear elbow " + back,
              );
              assert.ok(
                sprint ? front >= 65 && front <= 90 : front >= 20 && front <= 35,
                "front elbow " + front,
              );
            }
            if (fit === "wardrobe") {
              assert.ok(
                Math.min(...widths) > (sprint ? 0.28 : 0.44) && Math.max(...widths) < 0.59,
                "wrist width " + [Math.min(...widths), Math.max(...widths)],
              );
              if (sprint)
                assert.ok(
                  Math.max(...widths) - Math.min(...widths) > 0.07,
                  "hands turn in on the forward swing",
                );
            }
            assert.ok(
              slip.every((m) => m < 0.04),
              "excessive boot slide " + slip,
            );
            assert.ok(name === "Run" ? flight >= 15 : flight === 0, "unexpected flight " + flight);
          }
          action.stop();
        }
      },
    );
}

// Integrate horizontal movement at different render rates. The reported
// speed alone cannot distinguish actual travel from running against a wall.
function runner(fps, phase = 0) {
  const stop = createRunStop();
  const position = { x: 0, z: 0 };
  const dt = 1 / fps;
  const tick = (speed = 0, travel = speed * dt, axis = "z") => {
    position[axis] += travel;
    return stop.update(dt, position, speed > 5, speed, phase);
  };
  tick();
  return {
    tick,
    reset: stop.reset,
    run(metres, axis = "z") {
      const frames = Math.ceil(metres / (RUN_SPEED * dt));
      for (let i = 0; i < frames; i++)
        assert.equal(tick(RUN_SPEED, metres / frames, axis), undefined);
    },
  };
}

test("a short run fades directly to idle, even after repeated starts or blocked movement", () => {
  assert.equal(MIN_RUN_METRES, 10);
  for (const fps of [20, 30, 60, 120]) {
    const { tick, run, reset } = runner(fps);
    for (const distance of [3, 4, 5, MIN_RUN_METRES - 0.01]) {
      run(distance);
      assert.equal(tick(), undefined);
    }
    for (let i = 0; i < fps * 3; i++) tick(RUN_SPEED, 0);
    assert.equal(tick(), undefined);
    run(12);
    tick(RUN_SPEED, 20); // Teleport
    assert.equal(tick(), undefined);
    run(12);
    reset(); // Jump, mount or hidden remote
    assert.equal(tick(), undefined);
    run(12);
    for (let i = 0; i < fps / 2; i++) tick(WALK_SPEED);
    assert.equal(tick(), undefined);
  }
});

test("a continuous run can turn corners, brake once on the leading foot and resume immediately", () => {
  for (const fps of [20, 30, 60, 120]) {
    for (const [phase, side] of [
      [0, "StopLeft"],
      [0.45, "StopRight"],
      [0.86, "StopLeft"],
    ]) {
      const { tick, run } = runner(fps, phase);
      run(5, "x");
      run(5, "z");
      // Network speed can lag behind the last movement for a quarter second.
      for (let i = 0; i < Math.floor(0.25 * fps); i++) assert.equal(tick(2, 0), undefined);
      assert.equal(tick(), side);
      let frames = 1;
      while (frames < fps && tick() === side) frames++;
      assert.ok(Math.abs(frames / fps - (STOP_SECONDS - STOP_RELEASE)) <= 1 / fps);
      assert.equal(tick(), undefined);
      for (const speed of [1.1, RUN_SPEED]) {
        run(12);
        assert.equal(tick(), side);
        assert.equal(tick(speed), undefined);
        assert.equal(tick(), undefined);
      }
    }
  }
});

for (const model of ["aether", "oguri"]) {
  test(model + " brakes on either lead leg, bends and recovers without root motion", async () => {
    const { scene, animations } = await load(model);
    const walk = animations.find((c) => c.name === "Walk");
    const actor = clone(scene);
    actor.scale.setScalar(trialScale(model));
    const nodes = new Map();
    actor.traverse((o) => nodes.set(o.name.replace(/^mixamorig/, "").replace(/_0\d+$/, ""), o));
    const mixer = new AnimationMixer(actor);
    const oguri = model === "oguri";
    const pos = (name) => nodes.get(name).getWorldPosition(new Vector3());
    for (const side of ["StopLeft", "StopRight"]) {
      const clip = trialStride(scene, model, walk, side, "wardrobe");
      assert.equal(clip.name, side);
      assert.ok(clip.validate());
      const action = mixer.clipAction(clip).setLoop(LoopOnce, 1).play();
      action.clampWhenFinished = true;
      const sample = (phase) => {
        action.time = clip.duration * phase;
        mixer.update(0);
        actor.updateMatrixWorld(true);
        return {
          hip: pos(oguri ? "Hip" : "Hips"),
          left: pos(oguri ? "Ankle_L" : "LeftFoot"),
          right: pos(oguri ? "Ankle_R" : "RightFoot"),
          hand: pos(oguri ? "Wrist_L" : "LeftHand"),
        };
      };
      const start = sample(0),
        low = sample(0.3),
        settled = sample(0.999);
      assert.equal(low.left.z > low.right.z, side === "StopLeft");
      const drop = start.hip.y - low.hip.y;
      const rise = settled.hip.y - low.hip.y;
      const retreat = start.hip.z - low.hip.z;
      assert.ok(drop > 0.02 && drop < 0.045, "absorb the step without squatting");
      assert.ok(rise > 0.09 && rise < 0.13);
      assert.ok(retreat > 0.03 && retreat < 0.055 && low.hand.z > low.hip.z + 0.12);
      let previous = low.hip.y;
      for (let frame = 12; frame <= 36; frame++) {
        const height = sample(frame / 36).hip.y;
        assert.ok(height >= previous && height - previous < 0.008, "smooth recovery");
        previous = height;
      }
      assert.ok(Math.abs(settled.left.y - settled.right.y) < 0.005);
      assert.ok(actor.position.length() < 1e-6);
      action.stop();
    }
  });
}

test("jumping from either half stride preserves the leading leg, or hops in place", () => {
  for (const cycle of [0, 0.13, 0.28, 0.49]) {
    assert.equal(jumpLead(cycle, 0), 0);
    assert.equal(jumpLead(cycle, RUN_SPEED), -jumpLead(cycle + 0.5, RUN_SPEED));
  }
  assert.equal(jumpLead(0.25, RUN_SPEED), -1);
  assert.equal(jumpLead(0.75, RUN_SPEED), 1);
});

for (const model of ["aether", "oguri"]) {
  test(
    model + " lifts the leading knee, folds the rear heel and meets the next running step",
    async () => {
      const { scene, animations } = await load(model);
      const clips = new Map(animations.map((clip) => [clip.name, clip]));
      const actor = clone(scene);
      actor.scale.setScalar(trialScale(model));
      const mixer = new AnimationMixer(actor);
      const nodes = new Map();
      actor.traverse((node) =>
        nodes.set(node.name.replace(/^mixamorig/, "").replace(/_0\d+$/, ""), node),
      );
      const oguri = model === "oguri";
      const pos = (name) => nodes.get(name).getWorldPosition(new Vector3());
      const originalJump = clips.get("Jump").clone();
      const originalFall = clips.get("JumpFall").clone();
      const sample = (clip, t, lead) => {
        const action = mixer.clipAction(clip).setLoop(LoopOnce, 1).play();
        action.clampWhenFinished = true;
        action.time = t * clip.duration;
        mixer.update(0);
        const limb = (left, a, o) =>
          pos(oguri ? o + (left ? "_L" : "_R") : (left ? "Left" : "Right") + a);
        const pose = {
          hip: pos(oguri ? "Hip" : "Hips"),
          knee: limb(lead > 0, "Leg", "Knee"),
          foot: limb(lead > 0, "Foot", "Ankle"),
          rear: limb(lead < 0, "Foot", "Ankle"),
          hand: limb(lead > 0, "Hand", "Wrist"),
          opposite: limb(lead < 0, "Hand", "Wrist"),
        };
        action.stop();
        return pose;
      };
      for (const fit of ["costume", "wardrobe", "wide"]) {
        const run = trialStride(scene, model, clips.get("Run"), undefined, fit);
        for (const lead of [1, -1]) {
          const motion = (name) => trialJump(scene, model, clips.get(name), lead, fit);
          const jump = motion("Jump");
          const fall = motion("JumpFall");
          assert.equal(jump, motion("Jump"));
          assert.equal(fall, motion("JumpFall"));
          assert.ok(jump.validate() && fall.validate());
          const push = sample(jump, 0, lead);
          const up = sample(jump, 0.5, lead);
          const peak = sample(jump, 1, lead);
          const startFall = sample(fall, 0, lead);
          const down = sample(fall, 0.65, lead);
          const contact = sample(fall, 1, lead);
          const strideStart = lead > 0 ? 0 : 0.5;
          const step = sample(run, strideStart, lead);
          const compress = sample(run, strideStart + 0.08, lead);
          assert.ok(up.hip.y >= push.hip.y && up.knee.y > push.knee.y + 0.12);
          assert.ok(peak.knee.y > peak.hip.y - 0.05 && peak.knee.z > peak.hip.z + 0.35);
          assert.ok(peak.rear.y > up.rear.y + 0.05 && peak.rear.z < peak.hip.z - 0.3);
          assert.ok(peak.hand.z < peak.hip.z - 0.12 && peak.opposite.z > peak.hip.z + 0.3);
          assert.ok(down.foot.y < peak.foot.y && down.foot.z > peak.foot.z);
          assert.ok(contact.foot.y < 0.18 && contact.rear.y > 0.5);
          for (const joint of Object.keys(peak)) {
            assert.ok(peak[joint].distanceTo(startFall[joint]) < 0.001, joint + " at apex");
            assert.ok(contact[joint].distanceTo(step[joint]) < 0.055, joint + " at heel strike");
          }
          assert.ok(compress.hip.y < step.hip.y && compress.foot.z < step.foot.z);
        }
      }
      const still = sample(trialJump(scene, model, clips.get("JumpFall"), 0), 1, 1);
      assert.ok(Math.abs(still.foot.z - still.rear.z) < 0.025);
      assert.ok(still.foot.y < 0.18 && still.rear.y < 0.18);
      assert.deepEqual(clips.get("Jump").tracks, originalJump.tracks);
      assert.deepEqual(clips.get("JumpFall").tracks, originalFall.tracks);
    },
  );
}

test("gait fades keep heel strikes in phase at 30 and 60 Hz, including reversals", () => {
  for (const fps of [30, 60]) {
    const dt = 1 / fps;
    const clips = new Map(
      [
        ["Stroll", 1],
        ["Walk", 1],
        ["Run", 0.56],
      ].map(([key, duration]) => [key, new AnimationClip(key, duration, [])]),
    );
    const mixer = new AnimationMixer(new Object3D());
    const blend = createActionBlend();
    const step = createStrideCycle(mixer, clips);
    const active = (key) => mixer.clipAction(clips.get(key));
    const cycle = (action) => action.time / action.getClip().duration;
    step.prepare(dt, "Idle");
    assert.ok(step.prepare(dt, "Walk", "Idle"));
    assert.ok(step.offset() > 0 && step.offset() < 0.25, "first step leads with the right foot");
    let previous = "Idle",
      phase = step.offset();
    for (const [key, speed, seconds] of [
      ["Stroll", 1.2, 0.16],
      ["Walk", 2.64, 0.52],
      ["Run", 7.4, 0.16],
      ["Walk", 3.6, 0.1],
      ["Run", 7.4, 1.1],
      ["Walk", 2.64, 1.3],
    ]) {
      const next = active(key);
      blend.to(next, 0.3, phase * next.getClip().duration, false, true);
      for (let n = 0; n < seconds * fps; n++) {
        step.prepare(dt, key, previous);
        previous = key;
        blend.update(dt);
        step.sync(next, speed, 1);
        mixer.update(dt);
        const delta = (cycle(next) - phase + 1) % 1;
        assert.ok(
          delta > 0 && delta <= 2.28 * dt + 1e-6,
          "forward phase, no paused frame or skipped foot",
        );
        if (n > fps * 0.4) {
          const period = (key === "Run" ? RUN_METRES : WALK_METRES) / speed;
          assert.ok(Math.abs(delta - dt / period) < 1e-6);
        }
        phase = cycle(next);
        for (const name of clips.keys()) {
          const other = active(name);
          if (!other.isScheduled()) continue;
          const difference = Math.abs(phase - cycle(other));
          assert.ok(Math.min(difference, 1 - difference) < 1e-6);
        }
      }
    }
    step.prepare(dt, "StopRight", "Run");
    assert.ok(step.prepare(dt, "Walk", "StopRight"));
    assert.ok(step.offset() > 0.5, "a short stop on the right frees the left foot");
    step.sync(active("Walk"), 0, 1);
    mixer.update(dt);
    assert.ok(Math.abs(phase - cycle(active("Walk"))) < 1e-6, "no travel, no extra step");
    mixer.stopAllAction();
  }
});

for (const model of ["aether", "oguri"]) {
  test(
    model + " gathers the free foot first on abrupt release and keeps the loaded ankle still",
    async () => {
      const { scene, animations } = await load(model);
      const walk = trialStride(
        scene,
        model,
        animations.find((clip) => clip.name === "Walk"),
      );
      const idle = animations.find((clip) => clip.name === "Idle");
      for (const fps of [30, 60])
        for (const phase of [0.43, 0.93]) {
          const root = new Object3D();
          const actor = clone(scene);
          root.add(actor);
          actor.scale.setScalar(trialScale(model));
          const feet = createTrialGround(actor, model);
          const mixer = new AnimationMixer(actor);
          const action = mixer.clipAction(walk).play();
          const blend = createActionBlend();
          blend.to(action, 0.1, phase * walk.duration);
          blend.update(0.1);
          mixer.update(0);
          const ankles = ["Left", "Right"].map((s) => {
            const name = model === "oguri" ? "Ankle_" + s[0] : "mixamorig" + s + "Foot";
            return actor
              .getObjectsByProperty("isBone", true)
              .find((b) => b.name.startsWith(name + "_0"));
          });
          const original = ankles.map((foot) => foot.getWorldPosition(new Vector3()));
          const motion = new Vector3(0, 0, 0.006);
          root.position.add(motion);
          feet.gather(motion);
          const loaded = phase < 0.5 ? 0 : 1;
          assert.equal(feet.plantedSide(), loaded);
          action.paused = true;
          blend.to(mixer.clipAction(idle), 0.2, 0, false, true);
          const other = 1 - loaded;
          let touchdown;
          for (let i = 1; i <= Math.round(0.5 * fps); i++) {
            const dt = 1 / fps;
            feet.restore();
            blend.update(dt);
            mixer.update(dt);
            feet.apply(root, dt, 0, undefined, null, i * dt < 0.2, undefined, true);
            const locations = ankles.map((foot) => foot.getWorldPosition(new Vector3()));
            if (i * dt <= 0.200001) {
              assert.ok(Math.abs(locations[loaded].z - original[loaded].z) < 0.002);
              touchdown = locations[other];
            } else if (i * dt < 0.38) {
              assert.equal(feet.plantedSide(), other);
              assert.ok(Math.abs(locations[other].z - touchdown.z) < 0.002);
            } else {
              assert.equal(feet.plantedSide(), undefined);
              assert.ok(locations.every((v) => Math.abs(v.z) < 0.095));
            }
          }
        }
    },
  );
}

for (const model of ["aether", "oguri"])
  test(model + " shoulders move with the arms while walking, running and jumping", async () => {
    const { scene, animations } = await load(model);
    const pick = (side) => {
      let found;
      scene.traverse((o) => {
        if (new RegExp(`^(mixamorig${side}Arm|Arm_${side[0]})_0`).test(o.name)) found = o;
      });
      return found;
    };
    const joints = ["Left", "Right"].map(pick);
    // Shoulder joints measured against the chest, in adult centimetres.
    const sample = (clip) => {
      const mixer = new AnimationMixer(scene);
      mixer.clipAction(clip).play();
      const out = Array.from({ length: 24 }, (_, i) => {
        mixer.setTime((clip.duration * i) / 24);
        scene.updateMatrixWorld(true);
        return joints.map((arm) => {
          const chest = arm.parent.parent;
          const at = arm.getWorldPosition(new Vector3()).sub(chest.getWorldPosition(new Vector3()));
          return at
            .applyQuaternion(chest.getWorldQuaternion(chest.quaternion.clone()).invert())
            .multiplyScalar(100 * trialScale(model));
        });
      });
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      return out;
    };
    const travel = (frames, side) =>
      Math.max(...frames.map((a) => Math.max(...frames.map((b) => a[side].distanceTo(b[side])))));
    const clip = (name) => animations.find((c) => c.name === name);
    const walk = sample(trialStride(scene, model, clip("Walk"), undefined, "wardrobe"));
    const run = sample(trialStride(scene, model, clip("Run"), undefined, "wardrobe"));
    const jump = sample(trialJump(scene, model, clip("Jump"), 1, "wardrobe"));
    for (const side of [0, 1]) {
      assert.ok(travel(walk, side) > 0.8, `walk ${travel(walk, side)}`);
      assert.ok(travel(run, side) > travel(walk, side) * 1.5, `run ${travel(run, side)}`);
      assert.ok(travel(jump, side) > 1, `jump ${travel(jump, side)}`);
      // Never further than a real collarbone swings.
      assert.ok(travel(run, side) < 9 && travel(jump, side) < 9);
    }
    // Half a cycle later the other shoulder is where this one was.
    for (let i = 0; i < 12; i++) {
      const a = run[i][0].distanceTo(run[0][0]),
        b = run[i + 12][1].distanceTo(run[12][1]);
      assert.ok(Math.abs(a - b) < 0.6, `${i} ${a} ${b}`);
    }
  });
