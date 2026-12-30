import { BufferGeometry, Group, MathUtils, Quaternion, Vector3, type Object3D } from "three";
import type { CatPose } from "./cat-rig";
import { dragonRig } from "./dragon";
import { celestialPose } from "./celestial-pose";
import { celestialFeet } from "./celestial-feet";
import { FlightStroke } from "./flight-stroke";
import { collar, saddle } from "./pet-gear";
import { Pieces, disposeParts, petHeart } from "./pieces";
import { createSkin, petLibrary, petLod, type Template } from "./skinned-assets";

const { smoothstep, lerp, clamp } = MathUtils;
const tau = 2 * Math.PI;

// Shorter crown for the adolescent. Leave the rig, sockets, UVs and
// paw pads intact. Only clone positions on meshes with growing horns.
function grow(source: BufferGeometry, stage: number) {
  if (stage === 3) return source;
  const p = source.getAttribute("position");
  let result;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y <= 2.32 || p.getZ(i) <= -0.1 || Math.abs(p.getX(i)) > 0.6) continue;
    result ??= p.clone();
    const amount = 0.13 * smoothstep(p.getZ(i), -0.1, 0.04);
    result.setY(i, y - amount * (y - 2.32));
  }
  if (!result) return source;
  const geometry = new BufferGeometry();
  geometry.setIndex(source.index);
  for (const [name, attr] of Object.entries(source.attributes)) geometry.setAttribute(name, attr);
  geometry.setAttribute("position", result);
  return geometry;
}
// Hatchlings use the blue dragon's two-foot step cycle and their own Celestial skins.
const young = [0, 1].map((stage) => petLibrary(`celestial/${stage}`, undefined, undefined, 3));
const assets = petLibrary("celestial", grow, undefined, 3);

function instantiate(asset: Template, wearsCollar: boolean, mounted: boolean, body: Group) {
  const skin = createSkin(asset, 1.58, 3.15);
  const { model, actions, mixer } = skin;
  model.updateMatrixWorld(true);
  const feet = celestialFeet(model);
  const gesture = mounted ? undefined : celestialPose(model, asset.animations);
  const gear: BufferGeometry[] = [];
  function attach(part: Pieces, joint: Object3D, point: Vector3, name: string) {
    const mesh = part.mesh();
    mesh.name = name;
    mesh.position.copy(joint.worldToLocal(point));
    joint.getWorldQuaternion(mesh.quaternion).invert();
    joint.add(mesh);
    gear.push(mesh.geometry);
    return mesh;
  }
  if (wearsCollar) {
    const ring = new Pieces();
    collar(ring, 0, 0, 0.226);
    attach(ring, model.getObjectByName("Throat")!, new Vector3(0, 1.8, 0.406), "CelestialCollar");
  }
  // Set the cushion behind the hanging halo and the wing roots, on the
  // animated Mount bone. Read back its centre for both local and remote riders.
  let seat: Object3D | undefined;
  if (mounted) {
    // Flatten the rear of the orbit so the player’s face clears the halo.
    model.getObjectByName("Halo")!.scale.z = 0.46;
    const pad = new Pieces();
    saddle(pad);
    seat = attach(pad, model.getObjectByName("Mount")!, body.position.clone(), "CelestialSaddle");
  }
  const stroke = new FlightStroke();
  // Layer the slipstream pose on top of Fly/Glide. Transform the axes
  // once: mirrored wing joints have different local bind frames.
  const turn = new Quaternion();
  function fold(name: string, angle: number, wing = false) {
    const part = model.getObjectByName(name)!;
    const axis = (wing ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).applyQuaternion(
      part.parent!.getWorldQuaternion(new Quaternion()).invert(),
    );
    return { part, axis, angle, wing, sampled: part.quaternion.clone() };
  }
  const controls = mounted
    ? [
        fold("Neck", 0.23),
        fold("Throat", 0.26),
        fold("Head", -0.4),
        ...["L", "R"].flatMap((side, i) => {
          const sign = i ? -1 : 1;
          return [
            fold("ForeArm" + side, 0.38),
            fold("ForeShin" + side, -0.46),
            fold("ForePaw" + side, 0.55),
            fold("HindArm" + side, 0.15),
            fold("HindHock" + side, 0.2),
            fold("Wing" + side, sign * 0.23, true),
            fold("WingArm" + side, sign * 0.28, true),
            fold("WingTip" + side, sign * 0.31, true),
          ];
        }),
      ]
    : [];
  let tucked = false;
  let phase = 0,
    air = 0,
    clock = 0;
  let start = true;
  function pose(dt: number, p: CatPose, scale: number, flying: boolean, yaw: number) {
    const speed = p.speed / scale;
    const move = smoothstep(speed, 0.02, 0.82);
    // Longer legs slow the stride, but the adult must finish its transition
    // to gallop at the same player speed before locking the galloping paws.
    const run = smoothstep(Math.max(speed, p.speed), 1.96, 3.28);
    const length = lerp(1.24, 2.88, run);
    const cadence = Math.min(speed / length, 3.25);
    const stride = cadence ? speed / cadence : length;
    phase = (phase + dt * cadence) % 1;
    clock += dt;
    const trick = p.trick?.id;
    const jump = trick === "jump";
    const frame = !mounted && !trick && !p.roll && !p.jumping ? p.celestial : undefined;
    const happy = !mounted && !trick && speed < 0.05 && p.happy < 2;
    const rest = !mounted && !happy && !move && !jump ? p.sit : 0;
    const progress = p.trick?.progress ?? 0;
    air = clamp(air + (flying ? dt : -dt) / 0.58, 0, 1);
    const airborne = smoothstep(air, 0.64, 1);
    const ground = 1 - smoothstep(air, 0, 0.28);
    const forward = smoothstep(p.speed, 0.4, 7.6);
    if (mounted) stroke.advance(dt, tau * lerp(0.72, 1.05, forward), airborne, flying, p.flight);
    const glide = Math.max(stroke.glide, p.flight ? 0 : smoothstep(p.speed, 10, 13.4));
    const blend = start ? 1 : 1 - Math.exp(-dt * (mounted ? 22 : 16));
    start = false;
    let idleWeight = 0,
      restWeight = 0,
      walkWeight = 0,
      runWeight = 0;
    for (const action of actions) {
      const { name, duration } = action.getClip();
      let weight = 0;
      let time = clock % duration;
      if (name === "TakeOff" || name === "Land") {
        if ((name === "TakeOff") === flying) weight = 1 - ground - airborne;
        time = (name === "TakeOff" ? air : 1 - air) * (duration - 1e-6);
      } else if (name === "Fly" || name === "Hover") {
        weight = airborne * (1 - glide) * (name === "Fly" ? forward : 1 - forward);
        time = ((stroke.phase / tau) % 1) * duration;
      } else if (name === "Glide") {
        weight = airborne * glide;
      } else if (name === "Jump") {
        weight = jump ? 1 : 0;
        time = (duration - 1e-6) * progress;
      } else if (name === "Roar") {
        weight = happy ? 1 : 0;
        time = Math.min(1, p.happy / 2) * (duration - 1e-6);
      } else if (name === "Rest") {
        weight = rest;
      } else if (!happy && !jump) {
        if (name === "Idle") {
          weight = ground * (1 - move) * (1 - rest);
          // Two breaths per clip. Keep the crystal pulse in phase.
          if (frame) time = ((frame.time / 8 + frame.phase / (2 * tau)) % 1) * duration;
        }
        if (name === "Run" || name === "Walk") {
          weight = ground * move * (name === "Run" ? run : 1 - run);
          time = phase * duration;
        }
      }
      action.time = time;
      const mixed = lerp(action.weight, weight, blend);
      action.setEffectiveWeight(mixed < 0.0001 ? 0 : mixed > 0.9999 ? 1 : mixed);
      if (name === "Idle") idleWeight = action.weight;
      if (name === "Rest") restWeight = action.weight;
      if (name === "Walk") walkWeight = action.weight;
      if (name === "Run") runWeight = action.weight;
    }
    gesture?.reset();
    feet.reset();
    if (tucked) for (const { part, sampled } of controls) part.quaternion.copy(sampled);
    mixer.update(0);
    const tuck = airborne * Math.max(stroke.legTuck, glide);
    tucked = tuck > 0.0001 || airborne * stroke.dive > 0.0001;
    if (tucked)
      for (const { part, sampled, axis, angle, wing } of controls) {
        sampled.copy(part.quaternion);
        part.quaternion.premultiply(
          turn.setFromAxisAngle(axis, angle * (wing ? airborne * stroke.dive : tuck)),
        );
      }
    feet.apply(phase, stride, walkWeight, runWeight, yaw, speed * dt, scale);
    const lift = (frame?.lift ?? 0) / scale;
    if (frame) gesture?.apply(frame, idleWeight, restWeight, lift);
    if (seat) {
      body.position.set(0, 0, 0);
      body.quaternion.identity();
      for (let joint: Object3D | null = seat; joint && joint !== model; joint = joint.parent) {
        body.position.multiply(joint.scale).applyQuaternion(joint.quaternion).add(joint.position);
        body.quaternion.premultiply(joint.quaternion);
      }
    }
    return lift;
  }
  return {
    ...skin,
    pose,
    dispose() {
      for (const part of gear) part.dispose();
      skin.dispose();
    },
  };
}

export function celestialRig(stage: number, wearsCollar: boolean, mounted: boolean, size: number) {
  if (stage < 2) return dragonRig(stage, wearsCollar, false, size, young[stage]!);
  const root = new Group(),
    pivot = new Group(),
    body = new Group();
  root.scale.setScalar(size);
  root.userData["jumpClip"] = true;
  root.add(pivot, body);
  body.position.set(0, 1.575, -0.49);
  const heart = petHeart(root, 3.03, 0.45);
  const lod = petLod(
    root,
    pivot,
    assets,
    stage,
    (asset) => instantiate(asset, wearsCollar, mounted, body),
    true,
  );
  return {
    root,
    body,
    saddleHeight: 0,
    saddleDepth: 0,
    get ready() {
      return lod.ready;
    },
    animate(t: number, dt: number, p: CatPose, flying = false) {
      const model = lod.at(p.distance ?? 0);
      if (!model) return;
      const lift = model.pose(
        Math.min(dt, 0.08),
        p,
        root.scale.x,
        mounted && flying,
        p.heading ?? root.rotation.y,
      );
      const angle = tau * smoothstep(p.roll, 0, 1);
      pivot.rotation.z = angle;
      pivot.position.y = angle ? model.rollHeight(angle) : lift;
      heart(t, p.happy);
    },
    dispose() {
      lod.dispose();
      disposeParts(root);
    },
  };
}
