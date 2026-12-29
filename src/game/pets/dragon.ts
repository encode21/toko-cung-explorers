import { Group, MathUtils, Quaternion, Vector3, type BufferGeometry, type Object3D } from "three";
import type { CatPose } from "./cat-rig";
import { dragonGallop } from "./dragon-gallop";
import { FlightStroke } from "./flight-stroke";
import { collar, saddle } from "./pet-gear";
import { disposeParts, petHeart, Pieces } from "./pieces";
import { createSkin, petLibrary, petLod, strideCorrection, type Template } from "./skinned-assets";
import { trickHold } from "./tricks";

// The two youngest ages walk upright. Each age has its own skin and bind
// pose, so a distant juvenile must never borrow an adult's cached geometry.
const ages = [0, 1, 2, 3].map((stage) => petLibrary(`naga/${stage}`));
const tau = 2 * Math.PI;
const { smoothstep, lerp } = MathUtils;

function gear(model: Object3D, stage: number, wearsCollar: boolean, mounted: boolean) {
  const pieces: BufferGeometry[] = [];
  // Each attachment sits in the bind frame of its own joint. Following the
  // throat keeps the bell in front of the neck when the dragon looks around.
  function attach(name: string, part: Pieces, anchor: Vector3, size: number) {
    const bone = model.getObjectByName(name)!;
    const mesh = part.mesh();
    mesh.name = name === "Seat" ? "DragonSaddle" : "DragonCollar";
    mesh.position.copy(bone.worldToLocal(anchor));
    bone.getWorldQuaternion(mesh.quaternion).invert();
    mesh.scale.setScalar(size);
    bone.add(mesh);
    pieces.push(mesh.geometry);
  }
  if (wearsCollar) {
    const ring = new Pieces();
    collar(ring, 0, 0, 0.178);
    const neck =
      stage < 2 ? new Vector3(0, 0.63, stage ? 0.241 : 0.185) : new Vector3(0, 1.065, 0.512);
    attach("Throat", ring, neck, stage < 2 ? 0.71 : 0.665);
  }
  if (mounted) {
    const pad = new Pieces();
    saddle(pad);
    attach("Seat", pad, new Vector3(0, 0.913, -0.072), 1);
  }
  return () => {
    for (const geometry of pieces) geometry.dispose();
  };
}

function instantiate(
  asset: Template,
  stage: number,
  wearsCollar: boolean,
  mounted: boolean,
  body: Group,
) {
  const biped = stage < 2;
  const gallop = biped ? undefined : dragonGallop(asset);
  const skin = createSkin(gallop?.asset ?? asset, 0.85, 2.5);
  const { model, mixer, actions } = skin;
  const disposeGear = gear(model, stage, wearsCollar, mounted);
  const bone = (name: string) => model.getObjectByName(name)!;
  const seat = bone("Seat");
  const seatBind = seat.getWorldQuaternion(new Quaternion()).invert();
  const lift = bone("Lift");
  const facing = new Quaternion();
  const walk = biped ? 0.32 : 0.54,
    run = biped ? 0.56 : 0.94;
  const adjust = strideCorrection(model, {
    walkLength: walk,
    runLength: run,
    biped,
    stanceSpread: biped ? 0 : 0.185,
    reachLimit: run * 0.3,
    // Cap joint travel with reachLimit, never cap the distance covered.
    maxStride: Infinity,
    runLead: gallop?.phase ?? 0,
  });
  const stroke = new FlightStroke();
  const turn = new Quaternion();
  // The glTF bones point in different directions. Convert a gesture around
  // the model's lateral/vertical axis to each parent's local bind frame.
  function joint(name: string) {
    const part = bone(name);
    const inverse = part.parent!.getWorldQuaternion(new Quaternion()).invert();
    const right = new Vector3(1, 0, 0).applyQuaternion(inverse);
    const up = new Vector3(0, 1, 0).applyQuaternion(inverse);
    return {
      part,
      sampled: part.quaternion.clone(),
      pitch(angle: number) {
        part.quaternion.premultiply(turn.setFromAxisAngle(right, angle));
      },
      yaw(angle: number) {
        part.quaternion.premultiply(turn.setFromAxisAngle(up, angle));
      },
    };
  }
  const head = joint("Head"),
    neck = joint("Neck"),
    throat = joint("Throat"),
    spine = joint("Spine");
  const eyes = ["EyeL", "EyeR"].map((name) => {
    const part = bone(name);
    const open = part.position.clone();
    return { part, open, closed: open.clone(), position: open.clone(), scale: part.scale.clone() };
  });
  const arms = ["L", "R"].map((s) => ({
    shoulder: joint("ForeArm" + s),
    elbow: joint("ForeShin" + s),
    paw: joint("ForePaw" + s),
  }));
  const legs = mounted
    ? ["L", "R"].map((s) => ({
        hip: joint("HindArm" + s),
        knee: joint("HindShin" + s),
        paw: joint("HindPaw" + s),
      }))
    : [];
  const wings = ["L", "R"].flatMap((suffix, i) =>
    ["Wing", "WingArm", "WingTip"].map((name, index) => ({
      ...joint(name + suffix),
      sweep: [0.12, 0.15, 0.58][index]! * (i ? -1 : 1),
      extended: new Quaternion(),
    })),
  );
  const controls = [
    head,
    neck,
    throat,
    spine,
    ...legs.flatMap(({ hip, knee, paw }) => [hip, knee, paw]),
    ...arms.flatMap(({ shoulder, elbow, paw }) => [shoulder, elbow, paw]),
    ...wings,
  ];

  // Use the authored joint transforms instead of estimating the folded
  // eyelids or the glide. A half-cycle blink hides the iris under the lid.
  // The level wings at the start of Fly still allow the rest of the body to move.
  const sample = actions.find((a) => a.getClip().name === (mounted ? "Fly" : "Blink"))!;
  sample.time = mounted ? 0 : sample.getClip().duration * 0.5;
  sample.setEffectiveWeight(1);
  mixer.update(0);
  if (mounted) {
    for (const wing of wings) wing.extended.copy(wing.part.quaternion);
  } else {
    for (const eye of eyes) eye.closed.copy(eye.part.position);
  }
  sample.setEffectiveWeight(0);
  actions.find((action) => action.getClip().name === "Idle")!.setEffectiveWeight(1);
  mixer.update(0);

  let modified = false;
  let current = "",
    stepLength = 0,
    stride = 0,
    still = 0,
    stream = 0,
    air = 0;

  function flightPose(aloft: number) {
    // The throat reaches forward while the gaze stays level. Both pairs of
    // feet follow the downstroke with a small delay, even when hovering.
    const beat = Math.sin(stroke.phase - 0.58) * stroke.power;
    const reach = aloft * (stream + 0.024 * beat);
    neck.pitch(0.32 * reach);
    throat.pitch(0.53 * reach);
    head.pitch(-0.74 * reach);

    const front = aloft * (0.35 + 0.65 * stream + 0.042 * beat);
    const rear =
      aloft * (0.33 + 0.67 * stream + 0.038 * Math.sin(stroke.phase - 1.16) * stroke.power);
    for (const arm of arms) {
      arm.shoulder.pitch(0.7 * front);
      arm.elbow.pitch(-0.99 * front);
      arm.paw.pitch(1.23 * front);
    }
    for (const leg of legs) {
      leg.hip.pitch(-0.22 * rear);
      leg.knee.pitch(0.98 * rear);
      leg.paw.pitch(-0.13 * rear);
    }
    for (const wing of wings) {
      wing.part.quaternion.slerp(wing.extended, aloft * stroke.glide);
      wing.yaw(aloft * stroke.dive * wing.sweep);
    }
  }

  function pose(dt: number, p: CatPose, scale: number, flying: boolean) {
    const speed = p.speed / scale;
    const moving = speed > 0.06;
    const trick = p.trick?.id,
      progress = p.trick?.progress ?? 0;
    const hold = trickHold(progress);
    const happy = !mounted && !moving && p.happy < 2 && !p.trick;
    still = moving || flying || p.trick || happy ? 0 : still + dt;
    const rest = p.idleSeconds ?? still;
    const sleep = !mounted && !p.trick && p.sit > 0.9 && rest >= 6;
    const sit = !moving && !happy && !sleep ? p.sit * 0.82 : 0;
    const resting = rest % 12;
    let mode = "Idle";
    if (happy) mode = "Happy";
    else if (moving) mode = speed > (current === "Run" ? 1.55 : 1.85) ? "Run" : "Walk";
    else if (sleep) mode = "Sleep";
    else if (!p.trick && !sit) {
      if (resting >= 4 && resting < 6) mode = "TailSway";
      if (resting >= 6 && resting < 6.5) mode = "Blink";
      if (resting >= 6.5 && resting < 9.5) mode = "Breathing";
    }
    const blend = current ? 1 - Math.exp(-dt * (sleep ? 4 : mounted ? 22 : 14)) : 1;
    current = mode;
    if (moving) {
      // Four-legged dragons take longer, less hurried steps than hatchlings.
      const cadence =
        mode === "Run"
          ? Math.min(speed / run, 1.85 + speed * 0.25, biped ? 3.5 : 3.12)
          : Math.min(speed / walk, (biped ? 1.26 : 0.95) + speed * 0.55);
      stride = (stride + dt * cadence) % 1;
      stepLength = speed / cadence;
    }
    // Takeoff and Landing join the same grounded and airborne endpoints.
    // Reversing halfway uses the current progress rather than snapping to idle.
    air = MathUtils.clamp(air + (flying ? dt : -dt) * 1.4, 0, 1);
    const aloft = smoothstep(air, 0.57, 1);
    const ground = 1 - smoothstep(air, 0, 0.24);
    const forward = 0.26 * smoothstep(speed, 0, 7);
    if (mounted) stroke.advance(dt, tau * (0.75 + 0.25 * forward), aloft, flying, p.flight);
    const cruise = lerp(forward, 1, stroke.legTuck);
    const flap = trick === "jump" ? 0.58 * hold : 0;
    const transition = flying ? "Takeoff" : "Landing";
    let walkWeight = 0,
      runWeight = 0;
    for (const action of actions) {
      const { name, duration } = action.getClip();
      let target = 0;
      if (name === transition) target = 1 - ground - aloft;
      else if (name === "Fly") target = aloft * cruise;
      else if (name === "Hover") target = aloft * (1 - cruise);
      else if (name === "WingFlap") target = flap;
      else if (name === "Sleep" && sit) target = sit;
      else if (name === mode) target = ground * (1 - sit - flap);
      const weight = lerp(action.weight, target, blend);
      action.setEffectiveWeight(weight < 0.0001 ? 0 : weight);
      if (name === "Walk" || name === "Run") {
        action.time = stride * duration;
        if (name === "Walk") walkWeight = action.weight;
        else runWeight = action.weight;
      } else if (name === "Fly" || name === "Hover")
        action.time = ((stroke.phase / tau) % 1) * duration;
      else if (name === "Takeoff" || name === "Landing")
        action.time = (name === "Takeoff" ? air : 1 - air) * (duration - 1e-6);
      else if (name === "Happy") action.time = Math.min(p.happy, duration);
      else if (name === "WingFlap") action.time = progress * duration;
      else if (name === "Blink" || name === "TailSway") action.time = resting % duration;
      else action.time = (action.time + dt) % duration;
    }
    // Three skips re-writing a held sample. Restore it before every mixer
    // update so offsets never accumulate when a player holds the same pose.
    if (modified) {
      for (const { part, sampled } of controls) part.quaternion.copy(sampled);
      for (const eye of eyes) {
        eye.part.position.copy(eye.position);
        eye.part.scale.copy(eye.scale);
      }
    }
    adjust.reset();
    mixer.update(0);
    const stepping = walkWeight + runWeight;
    modified = stepping > 0 || (mounted ? aloft > 0 : !!(trick || sit));
    if (modified) {
      for (const { part, sampled } of controls) sampled.copy(part.quaternion);
      for (const eye of eyes) {
        eye.position.copy(eye.part.position);
        eye.scale.copy(eye.part.scale);
      }
    }
    facing.copy(lift.parent!.quaternion).multiply(lift.quaternion);
    adjust.apply(facing, stride, stepLength, walkWeight, runWeight);
    if (biped) model.position.y = 0;
    if (stepping) {
      // The neck follows the alternating walk and the single gallop impulse.
      // Counter-rotate the head so the eyes still look down the path.
      const phase = tau * stride;
      const nod =
        walkWeight * (0.055 + 0.035 * Math.sin(2 * phase)) +
        runWeight * (0.18 + 0.06 * Math.sin(phase - 0.4));
      neck.pitch(nod);
      head.pitch(-0.8 * nod);
      neck.yaw(0.04 * walkWeight * Math.sin(phase));
      if (biped) {
        // Short, low bounds. Tiny folded wings help balance the hatchling
        // as the planted foot releases. The hands never touch the floor.
        const chase = runWeight * smoothstep(stepLength, 1.4, 4.2);
        const contact = phase - tau * 0.19;
        const push = Math.sin(2 * contact);
        model.position.y = chase * 0.034 * Math.sin(contact) ** 2;
        spine.pitch(chase * (0.16 + 0.04 * push));
        head.pitch(-0.12 * chase);
        for (const wing of wings) wing.yaw(wing.sweep * chase * (0.28 + 0.19 * push));
      }
    }
    if (mounted) {
      stream = MathUtils.damp(stream, stroke.legTuck, 9, dt);
      if (aloft) flightPose(aloft);
      // Copy the animated anchor in local mount space. The bank and player
      // yaw are applied once, by PetMount, to the rider and the rig together.
      body.position.set(0, 0, 0);
      body.quaternion.copy(seatBind);
      for (let node: Object3D | null = seat; node && node !== model; node = node.parent) {
        body.position.multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
        body.quaternion.premultiply(node.quaternion);
      }
    } else if (trick || sit) {
      if (sit) {
        for (const eye of eyes) {
          eye.part.position.copy(eye.open);
          eye.part.scale.setScalar(1);
        }
        head.pitch(-0.28 * sit);
      }
      if (trick === "playDead") {
        for (const eye of eyes) {
          eye.part.position.lerp(eye.closed, hold * hold);
          eye.part.scale.z = lerp(eye.part.scale.z, 0.019, hold);
        }
      }
      if (trick === "search") {
        neck.pitch(0.52 * hold);
        head.pitch(hold * (0.46 + 0.08 * Math.sin(33 * progress)));
        head.yaw(0.35 * hold * Math.cos(13 * progress));
      }
      if (trick === "stand") {
        // Rear up from the hips. Both hind feet and the tail stay planted.
        spine.pitch(-(biped ? 0.085 : 0.68) * hold);
        head.pitch((biped ? 0.04 : 0.46) * hold);
      }
      for (const [i, arm] of arms.entries()) {
        const offer = trick === "paw" && !i ? hold : 0;
        const tuck = trick === "stand" || trick === "jump" || trick === "playDead" ? hold : 0;
        arm.shoulder.pitch(-(biped ? 0.66 : 0.53) * offer - (biped ? 0.92 : 0.18) * tuck);
        arm.elbow.pitch(-0.62 * offer - 0.44 * tuck);
        arm.paw.pitch(offer * (0.72 + 0.17 * Math.sin(26 * progress)) + 0.32 * tuck);
      }
    }
  }
  return {
    ...skin,
    pose,
    dispose() {
      disposeGear();
      skin.dispose();
    },
  };
}

export function dragonRig(
  stage: number,
  wearsCollar: boolean,
  mounted: boolean,
  size: number,
  library = ages[stage]!,
) {
  const root = new Group(),
    pivot = new Group(),
    body = new Group();
  root.scale.setScalar(size);
  root.userData["rearFromHips"] = true;
  root.add(pivot, body);
  body.position.set(0, 0.913, -0.072);
  const heart = petHeart(root, stage < 2 ? 1.43 : 1.84, stage < 2 ? 0.19 : 0.52);
  const lod = petLod(
    root,
    pivot,
    library,
    stage,
    (asset) => instantiate(asset, stage, wearsCollar, mounted, body),
    mounted,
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
      model.pose(Math.min(dt, 0.08), p, root.scale.x, mounted && flying);
      const lean = p.trick?.id === "playDead" ? root.rotation.z : 0;
      const spin = tau * smoothstep(p.roll, 0, 1);
      pivot.rotation.z = spin;
      if (lean || spin) {
        // animatePet already provides the initial sideways lean and lift.
        const lift = model.rollHeight(lean + spin) - 0.22 * Math.sin(lean);
        pivot.position.set(lift * Math.sin(lean), lift * Math.cos(lean), 0);
      } else pivot.position.set(0, 0, 0);
      heart(t, p.happy);
    },
    dispose() {
      lod.dispose();
      disposeParts(root);
    },
  };
}
