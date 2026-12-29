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
import { redDragonHead } from "./red-dragon-head";
import { Pieces, disposeParts, petHeart } from "./pieces";

const red = "#bd282b",
  mane = "#86192a",
  gold = "#ffbd43",
  ivory = "#ffdf96";
const segments = 40,
  middle = segments / 2,
  tau = 2 * Math.PI;

// The bind pose is a straight spine along +Z. Weights also deform the raised
// scales and the crest, so the silhouette stays continuous through tight turns.
function dragonSpine(length: number, mounted: boolean, accessory: number, stage: number) {
  const b = new Pieces();
  const radius = (u: number) =>
    0.222 -
    0.156 * u * u +
    0.107 * (1 - stage / 3) * Math.exp(-((u - 0.49) ** 2) * 36) +
    0.032 * Math.exp(-((u - 0.3) ** 2) * 128) +
    0.032 * Math.exp(-((u - 0.61) ** 2) * 175);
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
    if (h < -0.49) return ["#ffb296", 0.9 - 0.16 * Math.cos(u * tau * 24)];
    if (h > 0.48) return [mane, 0.86 * h];
    return ["#ff5732", 0.24 * Math.sin(Math.PI * u)];
  });

  const crests = 7 + stage * 6;
  for (let j = 0; j < crests; j++) {
    const u = j / crests,
      z = zAt(u),
      r = radius(u);
    if (mounted && Math.abs(z) < 0.39) continue;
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
  if (accessory >= 2) {
    const z = zAt(0.16);
    b.ring(accessory === 3 ? "#e93b45" : "#263852", [0, 0, z], 0.222, 0.036, [0, 0, 0]);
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
  skin.boundingSphere = new Sphere(new Vector3(0, 1, 0), length * 0.5 + 1.6);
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
      [0, 0.065, 0, 0.078, 0.074],
      [x * 0.61, -0.069, -0.076, 0.116, 0.11],
      [x, -0.2, -0.159, 0.087, 0.086],
      [x, -0.227, -0.132, 0.078, 0.08],
      [x, -0.3, 0.008, 0.064, 0.066],
      [x, -0.35, 0.076, 0.071, 0.065],
    ],
    10,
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
  const arm = b.attach(parent, [0, 0, 0]);
  const span = front ? 1 : 0.89;
  arm.scale.set(span, span * (0.58 + 0.14 * stage), span * (0.7 + stage * 0.1));
  return { arm, side, index: front ? 11 : 25 };
}

export function redDragonRig(stage: number, accessory: number, mounted: boolean, size: number) {
  const root = new Group(),
    body = new Group();
  root.scale.setScalar(size);
  const length = [2.12, 2.88, 3.65, 4.215][stage]!;
  const { skin, bones } = dragonSpine(length, mounted, accessory, stage);
  root.add(skin, body);
  const face = redDragonHead(root, stage);
  face.head.name = "DragonHead";
  const tail = tailFlame(bones[segments]!, stage);
  const feet = [-1, 1].flatMap((side) => [
    claw(root, side, true, stage),
    claw(root, side, false, stage),
  ]);
  if (mounted) {
    const b = new Pieces();
    b.box("#64183a", [0, 0.204, -0.07], [0.536, 0.107, 0.533], 0.043);
    b.box(gold, [0, 0.241, -0.07], [0.547, 0.035, 0.545], 0.016);
    b.box("#472340", [0, 0.27, -0.07], [0.514, 0.066, 0.516], 0.032);
    for (const side of [-1, 1]) {
      b.box("#7a1531", [side * 0.203, 0, -0.07], [0.048, 0.37, 0.356], 0.016, [0, 0, side * 0.1]);
      b.ball(gold, [side * 0.239, -0.08, -0.07], [0.023, 0.069, 0.069]);
    }
    b.attach(body, [0, 0, 0]);
  }
  const showHeart = petHeart(face.head, 0.52 + 0.18 * stage, 0.426);
  const offset = new Vector3(),
    step = new Vector3(),
    lastStep = new Vector3();
  let glide = 0,
    air = 0,
    move = 0,
    phase = 0,
    lag = 0,
    heading = 0,
    placed = false;
  function animate(t: number, delta: number, { speed, roll, happy }: CatPose, flying = false) {
    const dt = Math.min(0.1, delta);
    const pace = MathUtils.clamp(speed / 4, 0, 1);
    glide = MathUtils.damp(glide, MathUtils.smoothstep(speed, 0, 1.98), 7.2, dt);
    air = MathUtils.damp(air, flying ? 1 : 0, 6.2, dt);
    // A second easing pass avoids a sudden extension on the first moving frame.
    move = MathUtils.damp(move, 1 - (1 - glide) * (1 - air), 10, dt);
    phase = (phase + dt * (2.32 + move * (1.02 + 1.44 * pace))) % tau;
    const turn = placed ? Math.sin(root.rotation.y - heading) : 0;
    heading = root.rotation.y;
    placed = dt > 0;
    lag = MathUtils.clamp(lag * Math.exp(-dt * 4) + turn, -0.82, 0.82);
    const trick = MathUtils.smoothstep(roll, 0, 1) * tau;
    const breath = Math.sin(t * 2.05);
    const hoverHeight = mounted ? 0.9 + air * 0.16 : 0.754 + move * 0.674;
    const elevation = hoverHeight + (mounted ? 0.046 : 0.087) * breath + 0.19 * Math.sin(trick / 2);

    // Integrate unit tangents along the spine. A travelling wave straightens
    // the curl without stretching the skin or moving the rider off the saddle.
    for (let j = 0; j <= segments; j++) {
      const u = j / segments,
        bone = bones[j]!;
      const bend = Math.sin(phase - u * 5.36);
      const free = mounted ? MathUtils.smoothstep(Math.abs(u - 0.5), 0.045, 0.22) : 1;
      const curl =
        -(1.01 + 0.16 * stage) * Math.sin((u - 0.016) * tau) +
        0.23 * bend +
        0.52 * u ** 4 * Math.sin(phase + 0.52);
      const sweep = -0.42 * Math.sin(tau * u) + (0.36 + 0.22 * u) * bend;
      const pitch = free * MathUtils.lerp(curl, sweep, move);
      const yaw = free * ((0.125 + u * 0.252) * Math.sin(t * 1.79 - 6.7 * u) - lag * u * 1.21);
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
    offset.copy(bones[middle]!.position).negate();
    offset.y += elevation;
    for (const bone of bones) bone.position.add(offset);
    body.position.copy(bones[middle]!.position);
    body.rotation.set(0.039 * breath, 0, 0.032 * Math.sin(t * 1.81));
    const neck = bones[0]!;
    face.head.position.copy(neck.position);
    face.head.rotation.set(
      0.183 - move * 0.126 + 0.082 * breath + 0.22 * neck.rotation.x,
      0.22 * Math.sin(t * 1.37) + 0.28 * lag,
      trick + 0.082 * Math.sin(t * 1.8),
      "YXZ",
    );
    face.animate(t, move, happy);
    showHeart(t, happy);
    tail.rotation.x = 0.27 * Math.sin(phase + 0.42);
    tail.rotation.y = 0.26 * Math.sin(t * 2.48);
    for (const { arm, side, index } of feet) {
      const bone = bones[index]!;
      arm.position
        .set(side * 0.15, -0.086, 0)
        .applyQuaternion(bone.quaternion)
        .add(bone.position);
      arm.rotation.set(
        0.12 + move * 1.285 + 0.18 * Math.sin(phase + side * 1.25 + index),
        bone.rotation.y,
        trick + side * (0.19 + 0.085 * breath),
        "YXZ",
      );
    }
  }
  animate(0, 0, { speed: 0, sit: 0, roll: 0, happy: Infinity });
  return {
    root,
    body,
    // The head stays close to the owner as the long spine unfolds during a walk.
    mountPoint: face.head,
    saddleHeight: 0.302,
    animate,
    dispose() {
      skin.skeleton.dispose();
      disposeParts(root);
    },
  };
}
