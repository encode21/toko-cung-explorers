import {
  Bone,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
  Sphere,
} from "three";
import type { CatPose } from "./cat-rig";
import { FlightStroke } from "./flight-stroke";
import { redDragonHead } from "./red-dragon-head";
import { Pieces, articulate, disposeParts, petHeart } from "./pieces";

const red = "#bd282b",
  mane = "#86192a",
  gold = "#ffbd43",
  ivory = "#ffdf96";
const segments = 40,
  middle = segments / 2,
  tau = 2 * Math.PI;

// The bind pose is a straight spine along +Z. Weights also deform the raised
// scales and the crest, so the silhouette stays continuous through tight turns.
function dragonSpine(length: number, mounted: boolean, wearsCollar: boolean, stage: number) {
  const b = new Pieces();
  const radius = (u: number) =>
    0.222 -
    0.156 * u * u +
    // Carry the width of the back of the skull through the first few
    // vertebrae. A gradual taper prevents a pinch just behind the ears.
    0.052 * (1 - MathUtils.smoothstep(u, 0.01, 0.144)) +
    0.107 * (1 - stage / 3) * Math.exp(-((u - 0.49) ** 2) * 36) +
    0.044 * Math.exp(-((u - 0.283) ** 2) * 128) +
    0.045 * Math.exp(-((u - 0.615) ** 2) * 154);
  const zAt = (u: number) => (0.5 - u) * length;
  const rings: [number, number, number, number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24,
      r = radius(u);
    rings.push([0, 0, zAt(u), r, 1.04 * r]);
  }
  b.loft(red, rings, 16, (_x, y, z) => {
    const u = 0.5 - z / length;
    const h = y / radius(u);
    if (h < -0.36)
      return [
        "#ffb296",
        MathUtils.smoothstep(-h, 0.36, 0.68) * (0.88 - 0.11 * Math.cos(u * tau * 24)),
      ];
    if (h > 0.48) return [mane, 0.86 * h];
    return ["#ff5732", 0.24 * Math.sin(Math.PI * u)];
  });

  const crests = 7 + stage * 6;
  for (let j = 0; j < crests; j++) {
    const u = j / crests,
      z = zAt(u),
      r = radius(u);
    if (mounted && u < 0.1) continue;
    const spike =
      (0.22 + 0.26 * stage) * (0.168 + 0.13 * (1 - u) ** 3 + (j % 2) * 0.036) * (1 - 0.42 * u);
    const x = 0.024 * Math.sin(j * 1.95);
    b.plume(
      j % 3 ? mane : "#9b1825",
      [0, r * 0.74, z + 0.095],
      [x, r + spike * 0.63, z - 0.034],
      [0, r + spike, z - 0.163],
      0.088 - u * 0.04,
      0.67,
      [0, 1, 0],
    );
    if (stage >= 2 && j % 2 === 0 && u < 0.76)
      for (const i of [-1, 1]) {
        const color = j === 2 || j === 14 ? gold : "#dd3b2c";
        b.plume(
          color,
          [i * r * 0.77, r * 0.41, z],
          [i * r * 0.96, r * 0.59, z - 0.07],
          [i * r * 0.81, r * 0.67, z - 0.186],
          0.034,
          0.41,
        );
      }
  }
  if (wearsCollar) {
    const z = zAt(0.16);
    b.ring("#263852", [0, 0, z], 0.222, 0.036, [0, 0, 0]);
    b.ring(gold, [0, 0, z + 0.032], 0.224, 0.011, [0, 0, 0]);
    b.ball(gold, [0, -0.271, z], [0.066, 0.071, 0.057]);
  }
  const { geometry, material } = b.mesh();
  const position = geometry.getAttribute("position");
  const indices = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const k = MathUtils.clamp((0.5 - position.getZ(i) / length) * segments, 0, segments);
    const n = Math.min(segments - 1, Math.floor(k));
    indices[4 * i] = n;
    indices[4 * i + 1] = n + 1;
    weights[4 * i] = 1 - (k - n);
    weights[4 * i + 1] = k - n;
  }
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new Float32BufferAttribute(weights, 4));
  const skin = new SkinnedMesh(geometry, material);
  skin.name = "DragonSpine";
  skin.castShadow = skin.receiveShadow = true;
  const bones = Array.from({ length: segments + 1 }, (_, i) => {
    const bone = new Bone();
    bone.position.z = zAt(i / segments);
    skin.add(bone);
    return bone;
  });
  skin.updateMatrixWorld();
  skin.bind(new Skeleton(bones));
  // Keep culling independent of the first pose, even if it was tightly curled.
  skin.boundingSphere = new Sphere(
    new Vector3(0, 1, 0),
    mounted ? length + 0.65 : length * 0.5 + 1.6,
  );
  return { skin, bones };
}

function tailFlame(parent: Bone, stage: number) {
  const b = new Pieces();
  b.plume(mane, [0, 0, 0.14], [0, 0, -0.27], [0, 0.094, -0.69], 0.17, 0.6);
  for (const i of [-1, 1]) {
    if (stage >= 1)
      b.plume("#ad1e28", [0, 0, 0.055], [0, 0.139 * i, -0.27], [0, 0.216 * i, -0.495], 0.119, 0.65);
    if (stage >= 2)
      b.plume(
        gold,
        [0, 0, 0.054],
        [0.156 * i, 0.047, -0.21],
        [0.053 * i, 0.104, -0.492],
        0.066,
        0.51,
      );
    if (stage === 3)
      b.plume(
        ivory,
        [0, 0, 0.06],
        [0.143 * i, -0.033, -0.16],
        [0.075 * i, -0.114, -0.327],
        0.051,
        0.36,
      );
  }
  const tuft = b.mesh();
  tuft.scale.set(0.76 + stage * 0.08, 0.65 + stage * 0.12, 0.34 + 0.22 * stage);
  parent.add(tuft);
  tuft.name = "DragonTail";
  return tuft;
}

function claw(parent: Group, side: number, front: boolean, stage: number) {
  const b = new Pieces();
  const x = side * 0.137;
  b.loft(
    red,
    [
      [-x * 0.47, 0.089, 0.048, 0.049, 0.066],
      [x * 0.18, 0.026, -0.019, 0.132, 0.138],
      [x * 0.71, -0.065, -0.088, 0.117, 0.114],
      [x, -0.134, -0.139, 0.086, 0.084],
      [x, -0.193, -0.147, 0.081, 0.069],
      [x, -0.238, -0.105, 0.075, 0.072],
      [x, -0.285, -0.025, 0.067, 0.065],
      [x, -0.337, 0.065, 0.068, 0.063],
      [x, -0.362, 0.114, 0.082, 0.058],
    ],
    12,
  );
  if (stage >= 2) b.plume(mane, [x, -0.193, -0.13], [x, -0.176, -0.23], [x, -0.096, -0.334], 0.06);
  b.ball(red, [x, -0.364, 0.113], [0.102, 0.063, 0.108]);
  for (const j of [-1, 0, 1]) {
    const digit = x + j * 0.058;
    b.plume(
      gold,
      [digit, -0.357, 0.154],
      [digit, -0.398, 0.26],
      [digit + j * 0.014, -0.392 - 0.029 * stage, 0.224],
      0.034,
      0.9,
    );
  }
  // Anchor the root to the rolling spine and blend toward the swept arm
  // before the elbow. The talons remain rigidly attached to the palm.
  const { skin, bones } = articulate(
    b,
    [
      [0, 0, 0],
      [0, 0, 0],
      [x, -0.193, -0.147],
    ],
    (px, y) =>
      MathUtils.smoothstep(0.36 * side * px - y, -0.024, 0.174) +
      MathUtils.smoothstep(-y, 0.137, 0.27),
    0.81,
  );
  skin.name = (front ? "Front" : "Rear") + (side > 0 ? "Left" : "Right") + "Claw";
  parent.add(skin);
  const span = front ? 1 : 0.89;
  const arm = bones[1]!;
  // The bind pose of the arm is identity. Parent the distal bone at
  // the elbow so the whole hand follows the fold without bending the talons.
  const elbow = bones[2]!;
  arm.add(elbow);
  arm.scale.set(span, span * (0.58 + 0.14 * stage), span * (0.7 + stage * 0.1));
  bones[0]!.scale.copy(arm.scale);
  return { skin, arm, elbow, socket: bones[0]!, side, index: front ? 11 : 25 };
}

export function redDragonRig(stage: number, wearsCollar: boolean, mounted: boolean, size: number) {
  const root = new Group(),
    body = new Group();
  root.scale.setScalar(size);
  const length = [2.12, 2.88, 3.65, 4.215][stage]!;
  const { skin, bones } = dragonSpine(length, mounted, wearsCollar, stage);
  root.add(skin, body);
  const face = redDragonHead(root, stage, mounted);
  face.head.name = "DragonHead";
  const tail = tailFlame(bones[segments]!, stage);
  const feet = [-1, 1].flatMap((side) => [
    claw(root, side, true, stage),
    claw(root, side, false, stage),
  ]);
  const showHeart = petHeart(face.head, 0.52 + 0.18 * stage, 0.426);
  const offset = new Vector3(),
    step = new Vector3(),
    lastStep = new Vector3();
  const stroke = new FlightStroke();
  let glide = 0,
    air = 0,
    move = 0,
    lag = 0,
    heading = 0,
    placed = false;
  function animate(
    t: number,
    delta: number,
    { speed, roll, happy, flight, heading: facing = root.rotation.y }: CatPose,
    flying = false,
  ) {
    const dt = Math.min(0.1, delta);
    const pace = MathUtils.clamp(speed / 4, 0, 1);
    glide = MathUtils.damp(glide, MathUtils.smoothstep(speed, 0, 1.98), 7.2, dt);
    air = MathUtils.damp(air, flying ? 1 : 0, 6.2, dt);
    // A second easing pass avoids a sudden extension on the first moving frame.
    move = MathUtils.damp(move, 1 - (1 - glide) * (1 - air), mounted ? 1.95 : 10, dt);
    // This wingless mount pulses once per travelling wave. Keep a small
    // wave even in a dive, with a straighter spine and swept-back claws.
    const phase = stroke.advance(
      dt,
      2.32 + move * (1.02 + 1.44 * pace),
      air,
      mounted && flying,
      flight,
      true,
    );
    const flex = 1 - 0.57 * stroke.glide;
    const turn = placed ? Math.sin(facing - heading) : 0;
    heading = facing;
    placed = dt > 0;
    lag = MathUtils.clamp(lag * Math.exp(-dt * 4) + turn, -0.82, 0.82);
    const trick = MathUtils.smoothstep(roll, 0, 1) * tau;
    const breath = Math.sin(t * 2.05);
    const elevation = mounted
      ? 1.04 + air * 0.14 + 0.04 * breath + move * flex * 0.07 * Math.sin(phase + 0.9)
      : 0.754 + move * 0.674 + 0.087 * breath + 0.19 * Math.sin(trick / 2);

    // Integrate unit tangents along the spine. A travelling wave straightens
    // the curl without stretching the skin or jolting the rider at the horns.
    for (let j = 0; j <= segments; j++) {
      const u = j / segments,
        bone = bones[j]!;
      const bend = Math.sin(phase - u * 5.36);
      let pitch: number, yaw: number;
      if (mounted) {
        // A small nod at the horns grows into a wave down the uninterrupted
        // back. At rest, coil sideways so the claws stay above the ground.
        const free = MathUtils.smoothstep(u, 0.012, 0.16);
        const curl = -0.19 * Math.sin(u * tau) + 0.13 * bend + 0.56 * u ** 4;
        const wave = flex * (0.33 + 0.47 * u) * bend * (0.68 + 0.32 * air) + 0.16 * u ** 4;
        pitch = free * MathUtils.lerp(curl, wave, move);
        yaw =
          free *
          ((1 - move) * 2.2 * MathUtils.smoothstep(u, 0.1, 1) +
            flex * (0.1 + 0.24 * u) * Math.sin(t * 1.79 - 6.7 * u) -
            lag * u * 1.21);
      } else {
        const curl =
          -(1.01 + 0.16 * stage) * Math.sin((u - 0.016) * tau) +
          0.23 * bend +
          0.52 * u ** 4 * Math.sin(phase + 0.52);
        const sweep = -0.42 * Math.sin(tau * u) + (0.36 + 0.22 * u) * bend;
        pitch = MathUtils.lerp(curl, sweep, move);
        yaw = (0.125 + u * 0.252) * Math.sin(t * 1.79 - 6.7 * u) - lag * u * 1.21;
      }
      bone.rotation.set(pitch, yaw, trick + 0.078 * Math.sin(t * 2.24 - 5.1 * u), "YXZ");
      step.set(0, 0, -length / segments).applyQuaternion(bone.quaternion);
      if (j === 0) bone.position.set(0, 0, 0);
      else
        bone.position
          .copy(bones[j - 1]!.position)
          .addScaledVector(lastStep, 0.5)
          .addScaledVector(step, 0.5);
      lastStep.copy(step);
    }
    // Keep the head over the player capsule while riding. A loose companion
    // still follows the path by its centre, with its head extending forward.
    if (mounted) offset.set(0, elevation, 0.072);
    else {
      offset.copy(bones[middle]!.position).negate();
      offset.y += elevation;
      // Grow the long body behind the muzzle instead of pushing its head into the owner.
      if (stage === 3) offset.z -= (length / 2 + 0.8) * (1 - size / root.scale.z);
    }
    for (const bone of bones) bone.position.add(offset);
    body.position.copy(bones[middle]!.position);
    body.rotation.set(0.039 * breath, 0, 0.032 * Math.sin(t * 1.81));
    const neck = bones[0]!;
    face.head.position.copy(neck.position);
    face.head.rotation.set(
      mounted
        ? 0.105 + 0.038 * breath + 0.04 * Math.sin(phase)
        : 0.183 - move * 0.126 + 0.082 * breath + 0.22 * neck.rotation.x,
      mounted ? 0.045 * Math.sin(t * 1.37) + 0.1 * lag : 0.22 * Math.sin(t * 1.37) + 0.28 * lag,
      trick + (mounted ? 0.026 : 0.082) * Math.sin(t * 1.8),
      "YXZ",
    );
    // The neck ring embedded in the head follows its nod. Ease the
    // correction out along the spine without disturbing the centreline.
    for (let j = 0; j < 4; j++) {
      bones[j]!.quaternion.slerp(face.head.quaternion, 0.74 * (1 - MathUtils.smoothstep(j, 0, 4)));
    }
    face.animate(t, move, happy);
    showHeart(t, happy);
    tail.rotation.x = 0.27 * flex * Math.sin(phase + 0.42);
    tail.rotation.y = 0.26 * flex * Math.sin(t * 2.48);
    for (const { skin: limb, arm, elbow, socket, side, index } of feet) {
      const bone = bones[index]!;
      limb.position
        .set(side * 0.15, -0.086, 0)
        .applyQuaternion(bone.quaternion)
        .add(bone.position);
      const tuck = air * stroke.legTuck;
      elbow.rotation.x = -0.76 * tuck;
      arm.rotation.set(
        0.12 + move * 1.285 + 0.46 * tuck + 0.18 * flex * Math.sin(phase + side * 1.25 + index),
        bone.rotation.y,
        trick + side * (0.19 + 0.085 * breath),
        "YXZ",
      );
      // Share the turn with the socket before skinning, or opposing
      // rotations would collapse the root when the claws fold back.
      socket.quaternion.slerpQuaternions(bone.quaternion, arm.quaternion, 0.61);
    }
  }
  animate(0, 0, { speed: 0, sit: 0, roll: 0, happy: Infinity });
  return {
    root,
    body,
    // The head stays close to the owner as the long spine unfolds during a walk.
    mountPoint: face.head,
    saddleHeight: 0.32,
    animate,
    dispose() {
      for (const foot of feet) foot.skin.skeleton.dispose();
      skin.skeleton.dispose();
      disposeParts(root);
    },
  };
}
