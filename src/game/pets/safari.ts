import { Group, MathUtils, MeshBasicMaterial, Vector3 } from "three";
import { GroundGait, softKnee } from "./gait";
import type { CatPose } from "./cat-rig";
import { Pieces, articulate, disposeParts, petHeart } from "./pieces";
import { GorillaCarry } from "./gorilla-carry";
import { gorillaBuild, gorillaFace, gorillaLimb, gorillaTorso } from "./gorilla";

const sides = [-1, 1];
const velvet = "#272338",
  ivory = "#fff5df",
  ink = "#1e1925",
  charcoal = "#393243";
const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const pandaBuild = [
  { height: 0.302, width: 0.268, length: 0.76, head: 1.18, ear: 0.089, paw: 0.094 },
  { height: 0.355, width: 0.279, length: 0.87, head: 1.09, ear: 0.124, paw: 0.099 },
  { height: 0.414, width: 0.294, length: 1, head: 0.991, ear: 0.107, paw: 0.106 },
  { height: 0.439, width: 0.359, length: 1.103, head: 0.974, ear: 0.091, paw: 0.136 },
];

function pandaTorso(b: Pieces, stage: number) {
  const { length: l, width: w } = pandaBuild[stage]!;
  b.loft(
    ivory,
    [
      [0, 0, -0.505 * l, 0, 0],
      [0, 0.015, -0.412 * l, 0.765 * w, 0.736 * w],
      [0, 0.01, -0.282 * l, w, 0.97 * w],
      [0, 0.008, -0.154 * l, 1.035 * w, 1.003 * w],
      [0, 0, -0.012 * l, w, 0.974 * w],
      [0, 0.021, 0.21 * l, 0.946 * w, 0.942 * w],
      [0, 0.017, 0.365 * l, 0.58 * w, 0.635 * w],
      [0, 0.01, 0.414 * l, 0, 0],
    ],
    36,
    (x, y, z) => {
      // Continue the black coat across the shoulder and haunch, including
      // the side of the hip that rolls outwards when the panda sits down.
      const band = 0.13 + 0.012 * stage - Math.abs(z / l - 0.209 + 0.19 * y + 0.055 * Math.abs(x));
      const hip = 0.206 - Math.hypot(z / l + 0.225, 0.295 * (y / w + 0.46));
      if (band > 0) return [stage === 0 ? "#645669" : velvet, band * 32];
      if (hip > 0) return [velvet, hip * 16];
      return undefined;
    },
  );
  b.ball(ivory, [0, 0.06, -0.46 * l], [0.096, 0.092, 0.089]);
}

function pandaFace(body: Group, stage: number) {
  const { length, head: scale, ear } = pandaBuild[stage]!;
  const b = new Pieces(),
    iris = new Pieces(),
    g = stage / 3,
    w = 0.321 + 0.057 * g;
  b.loft(
    ivory,
    [
      [0, 0, -0.266, 0, 0],
      [0, 0.012, -0.188, w * 0.78, 0.211],
      [0, 0.006, -0.058, w, 0.281],
      [0, -0.006 - 0.012 * g, 0.071, w, 0.26 + 0.009 * g],
      [0, -0.017, 0.185, w * 0.788, 0.19],
      [0, -0.023, 0.25, 0.148, 0.107],
      [0, -0.025, 0.274, 0, 0],
    ],
    52,
    (x, y, z) => {
      if (z < 0.036) return undefined;
      const patch =
        0.114 +
        0.029 * g -
        Math.hypot(
          (Math.abs(x) - 0.145) * 0.951 + (y + 0.014) * (0.2 + 0.3 * g),
          (y + 0.014) * (0.85 - 0.11 * g),
        );
      if (patch > 0)
        return [stage === 0 ? "#524356" : velvet, Math.min(patch / 0.038, (z - 0.036) / 0.04)];
      if (stage < 2) {
        const blush = 1 - Math.hypot((Math.abs(x) - 0.232) / 0.052, (y + 0.098) / 0.033);
        if (blush > 0) return ["#f6ac9c", blush];
      }
      return undefined;
    },
  );
  const noseZ = 0.304 + 0.034 * g;
  for (const s of sides) {
    const ex = s * (0.231 + 0.036 * g),
      ey = stage === 0 ? 0.156 : 0.202 - 0.027 * g;
    b.ball(velvet, [ex, ey, -0.055], [ear, ear * 1.04, 0.077]);
    b.ball("#98757b", [ex, ey, 0.007], [ear * 0.594, ear * 0.639, 0.022], [0, s * 0.18, 0]);
    const x = s * 0.133,
      z = 0.252,
      r = 0.069 - 0.023 * g,
      h = r * (1.15 - 0.29 * g);
    iris.ball(ink, [x, 0, z], [r, h, 0.034], [0, s * 0.321, 0.138 * s * g]);
    iris.ball("#ae6b44", [x, -0.008, z + 0.014], [r * 0.854, h * 0.815, 0.025], [0, s * 0.321, 0]);
    iris.ball(ink, [x, 0.004, z + 0.024], [r * 0.684, h * 0.789, 0.018], [0, s * 0.32, 0]);
    iris.ball("#fff", [x - 0.013, 0.016, z + 0.039], [r * 0.254, r * 0.269, 0.009]);
    if (stage === 3)
      b.plume(
        charcoal,
        [s * 0.058, 0.044, 0.235],
        [s * 0.146, 0.074, 0.253],
        [s * 0.216, 0.083, 0.166],
        0.031,
        0.708,
      );
    b.ball(ink, [s * 0.023, -0.105, noseZ], [0.029, 0.006, 0.006], [0, 0, 0.26 * s]);
  }
  b.ball("#fffbed", [0, -0.083, 0.243], [0.1 + 0.044 * g, 0.086, noseZ - 0.243]);
  b.ball(ink, [0, -0.043, noseZ], [0.038 + 0.016 * g, 0.027, 0.021]);
  if (stage < 2) b.ball("#fa9187", [0, -0.12, noseZ - 0.009], [0.024, 0.028, 0.012]);
  if (stage === 1 || stage === 2)
    for (let i = 0; i < stage; i++)
      b.plume(
        ivory,
        [0, 0.223, 0.029],
        [0.024, 0.35 + 0.025 * i, -0.013],
        [0.141 - 0.173 * i, 0.317, -0.058],
        0.056,
        0.81,
      );
  const head = b.attach(body, [0, 0.264 - 0.071 * g, 0.371 * length]);
  head.name = "Head";
  head.scale.setScalar(scale);
  return { head, eyes: iris.attach(head, [0, 0.008 + 0.018 * g, 0]) };
}

function limb(
  pivot: Group,
  ape: boolean,
  stage: number,
  side: number,
  front: boolean,
  holding = false,
) {
  const a = gorillaBuild[stage]!,
    p = pandaBuild[stage]!;
  const arm = ape && front;
  const anchor = new Vector3(
    side * (arm ? a.shoulder : ape ? 0.137 + 0.013 * stage : p.width * 0.584),
    arm ? 0.116 + 0.036 * stage : 0,
    front ? (ape ? 0.201 : 0.226 * p.length) : ape ? -0.289 : -0.217 * p.length,
  );
  const length = arm ? a.arm : ape ? 0.208 + 0.036 * stage : p.height * 0.51;
  const sole = arm ? 0.074 + 0.017 * stage : ape ? 0.055 + 0.009 * stage : p.paw * 0.524;
  const foot = new Pieces();
  function pandaLimb() {
    const coat = new Pieces();
    const w = p.paw;
    coat.loft(
      velvet,
      [
        [0, w * 1.44, 0, 0, 0],
        [0, w * 1.1, 0, w * 0.7, w * 0.74],
        [0, w * 0.52, 0, w, w],
        [0, -length * 0.15, 0, w * 1.14, w * 1.17],
        [0, -length * 0.54, 0, w * 1.03, w * 1.09],
        [0, -length * 0.86, 0, w * 0.93, w * 0.98],
        [0, -length * 1.15, 0, w * 0.88, w * 0.932],
        [0, -length * 1.5, 0, w * 0.789, w * 0.823],
        [0, -length * 1.77, 0, w * 0.762, w * 0.794],
        [0, -length * 1.97, 0, w * 0.671, w * 0.68],
        [0, -length * 2.095, 0, 0, 0],
      ],
      16,
    );
    foot.ball(velvet, [0, 0, 0.034], [w, sole, w * 1.12]);
    for (let j = -1; j <= 1; j++)
      foot.ball(
        charcoal,
        [j * w * 0.48, -0.24 * sole, w * 1.025 - Math.abs(j) * 0.016],
        [w * 0.37, sole * 0.735, w * 0.54],
      );
    return coat;
  }
  // Each limb has a single surface. The last joint follows the planted foot
  // independently so a folded knee doesn't pull the cuff through the ground.
  const { skin, bones } = articulate(
    ape ? gorillaLimb(foot, stage, side, front, length, sole, holding) : pandaLimb(),
    [
      [0, 0, 0],
      [0, -length, 0],
      [0, -2 * length, 0],
    ],
    (_x, y) =>
      MathUtils.smoothstep(-y / length, 0.51, 1.36) + MathUtils.smoothstep(-y / length, 1.36, 2),
    2,
  );
  pivot.add(skin);
  const thigh = bones[0]!,
    shin = bones[1]!,
    wrist = bones[2]!;
  const paw = foot.attach(pivot, [0, -length * 2, 0]);
  const name = (front ? "Front" : "Rear") + (side > 0 ? "Left" : "Right");
  skin.name = name + "Coat";
  wrist.name = name + (front ? "Wrist" : "Ankle");
  thigh.name = name + "Upper";
  shin.name = name + "Lower";
  paw.name = name + "Paw";
  return { thigh, shin, wrist, skin, paw, anchor, length, sole, front, side };
}

function equipment(
  b: Pieces,
  ape: boolean,
  stage: number,
  mounted: boolean,
  accessory: number,
  saddle: number,
) {
  if (accessory > 1) {
    const red = accessory === 3,
      r = ape ? 0.277 + 0.025 * stage : 0.233 + 0.018 * stage,
      y = ape ? 0.081 + 0.016 * stage : 0.115,
      z = ape ? 0.31 : 0.17 + 0.015 * stage;
    const cloth = red ? "#e64452" : "#0eac99";
    b.ring(cloth, [0, y, z], r, red ? 0.049 : 0.029, [1.206, 0, 0]);
    if (red)
      b.plume(
        cloth,
        [0, y - 0.077, z + r - 0.012],
        [0, y - 0.178, z + r + 0.02],
        [0.071, y - 0.28, z + r - 0.04],
        0.125,
        0.322,
        [1, 0, 0],
      );
    b.ball("#ffc13f", [0, y - 0.154, z + r + 0.018], [0.053, 0.055, 0.029]);
  }
  if (mounted && !ape) {
    b.box("#984735", [0, saddle - 0.107, -0.072], [0.464, 0.154, 0.45], 0.052);
    b.box("#502c37", [0, saddle - 0.051, -0.072], [0.431, 0.102, 0.418], 0.043);
    for (const i of sides) {
      b.box("#fac85a", [i * 0.216, saddle - 0.116, -0.072], [0.049, 0.069, 0.421], 0.024);
      b.ball("#ffce53", [i * 0.218, saddle - 0.098, 0.104], [0.044, 0.054, 0.048]);
    }
  }
}

function shoulderStars(body: Group) {
  const b = new Pieces();
  for (const i of sides) {
    for (const n of [0, 1]) {
      const x = i * (0.396 + n * 0.078),
        y = 0.677 - 0.083 * n,
        z = 0.097 + n * 0.066,
        r = 0.053 - 0.017 * n;
      b.tube("#ffdd81", [x, y + r * 0.56, z], 0, r * 0.355, r * 1.12, [0, 0, 0], 4);
      b.tube("#ffb85e", [x, y - r * 0.56, z], r * 0.355, 0, r * 1.12, [0, 0, 0], 4);
      b.ball("#fff8cb", [x, y, z], [r * 0.765, r * 0.135, r * 0.207]);
    }
  }
  const stars = b.mesh(glow);
  body.add(stars);
  return stars;
}

export function safariRig(
  kind: "panda" | "gorila",
  stage: number,
  accessory: number,
  mounted: boolean,
  size: number,
) {
  const ape = kind === "gorila",
    growth = stage / 3,
    height = ape ? gorillaBuild[stage]!.height : pandaBuild[stage]!.height,
    saddleHeight = 0.458;
  const carry = ape && mounted && stage === 3 ? new GorillaCarry() : null;
  const root = new Group(),
    pivot = new Group(),
    b = new Pieces();
  root.scale.setScalar(size);
  root.add(pivot);
  if (ape) gorillaTorso(b, stage);
  else pandaTorso(b, stage);
  equipment(b, ape, stage, mounted, accessory, saddleHeight);
  const body = b.attach(pivot, [0, height, 0]);
  const { head, eyes } = ape ? gorillaFace(body, stage) : pandaFace(body, stage);
  const limbs = sides.flatMap((i) => [
    limb(pivot, ape, stage, i, true, !!carry && i > 0),
    limb(pivot, ape, stage, i, false),
  ]);
  const stars = ape && growth > 0.5 ? shoulderStars(body) : null;
  const showHeart = petHeart(root, height + (ape ? 1.041 : 0.786), 0.21);
  const gait = ape ? new GroundGait(height, growth) : null;
  let phase = 0,
    pace = 0;
  const { sin, cos, PI } = Math;
  const down = new Vector3(0, -1, 0),
    axis = new Vector3(),
    pole = new Vector3(),
    segment = new Vector3();
  body.name = "Torso";
  if (carry) pivot.add(carry.grip);
  return {
    root,
    body,
    saddleHeight,
    grip: carry?.grip,
    dispose: () => {
      for (const { skin } of limbs) skin.skeleton.dispose();
      disposeParts(root);
    },
    animate(t: number, dt: number, { speed, sit, roll, happy, jumping }: CatPose, _flying = false) {
      const delta = Math.min(0.08, dt);
      const localSpeed = Math.abs(speed) / root.scale.x;
      let moving,
        fast,
        stride = 0;
      if (gait) {
        gait.advance(localSpeed, delta);
        phase = gait.wave;
        moving = gait.moving;
        fast = gait.run;
      } else {
        pace = MathUtils.damp(pace, localSpeed, 12, delta);
        moving = Math.min(1, pace * 2);
        fast = MathUtils.smoothstep(pace, 0.9, 4.5);
        const maxCadence = 27;
        stride = Math.max(
          height * (1.015 + 0.796 * fast),
          Math.min(2 * height, (2 * PI * pace) / maxCadence),
        );
        phase = (phase + delta * Math.min(maxCadence, (2 * PI * pace) / stride)) % (2 * PI);
      }
      const rest = 1 - moving,
        seated = sit * rest,
        breath = sin(t * (ape ? 2.15 : 2.91));
      const spin = MathUtils.smoothstep(roll, 0, 1) * PI * 2;
      pivot.rotation.z = spin;
      pivot.position.y =
        height * (1 - cos(spin)) +
        0.109 * sin(spin * 0.5) +
        (happy < 0.75 ? 0.167 * sin(happy * 8.38) ** 2 : 0);
      const sway = sin(phase) * moving,
        bounce = cos(2 * phase) * moving;
      body.rotation.order = "YXZ";
      if (gait) {
        // Shift onto the supporting knuckles. At a bound the chest dips on
        // hand contact, then rocks back as the hind legs drive the next leap.
        const load = -cos(phase) * moving * (1 - 0.72 * fast);
        const heave = 0.025 * sin(t * 2.15 - 0.37) * rest;
        body.position.set(
          0.054 * load + 0.012 * sin(t * 1.21) * rest,
          height + heave - 0.067 * seated + gait.bounce,
          0.022 * breath * rest + 0.042 * sway * fast,
        );
        body.rotation.x = -0.115 * seated - 0.039 * breath * rest + gait.pitch;
        body.rotation.y = -(0.127 - 0.066 * fast) * sway + 0.04 * sin(t * 1.19) * rest;
        body.rotation.z = -0.063 * load + 0.015 * sin(1.44 * t) * rest;
        head.rotation.y =
          (mounted ? 0.045 : 0.166) * sin(t * 1.18 - 0.32) * rest - body.rotation.y * 0.78;
        head.rotation.x =
          -0.55 * body.rotation.x +
          0.033 * sin(2.15 * t - 0.71) * rest +
          0.028 * sin(2 * phase - 0.6) * moving;
        head.rotation.z = -body.rotation.z * 0.72 + 0.021 * cos(t * 1.55) * rest;
      } else {
        body.position.x = 0.014 * sway;
        body.position.y = height + 0.006 * breath - 0.049 * seated - 0.012 * bounce;
        body.rotation.x = -0.206 * seated + 0.041 * bounce + 0.014 * breath;
        body.rotation.y = 0.067 * cos(phase) * moving + 0.036 * sin(t * 1.52) * rest;
        body.rotation.z = 0.098 * sway + 0.013 * sin(1.65 * t) * rest;
        head.rotation.y =
          (mounted ? 0.049 : 0.249) * sin(t * 1.347) * rest - body.rotation.y * 0.61;
        head.rotation.x =
          -body.rotation.x * 0.694 + 0.045 * sin(t * 2.381) + 0.038 * sin(phase * 2) * moving;
        head.rotation.z = 0.095 * cos(t * 1.539) * rest - body.rotation.z * 0.663;
      }
      if (carry && gait) carry.torso(body, head, gait, !!jumping, delta);
      body.scale.y = 1 + 0.013 * breath;
      eyes.scale.y = 1 - 0.956 * Math.max(0, 1 - Math.abs(((t + 0.335) % 3.93) - 1.274) / 0.093);
      if (stars) {
        stars.position.y = 0.035 * sin(t * 2.5);
        stars.scale.setScalar(1 + 0.064 * sin(t * 4));
      }
      // Resolve elbow/knee against a planted contact point in the walking frame.
      // The stance travels backwards at ground speed. The recovery curve has
      // matching end velocities so the paw never snaps at take-off or landing.
      for (const { thigh, shin, wrist, paw, anchor, length, sole, front, side } of limbs) {
        const arm = ape && front;
        thigh.position
          .copy(anchor)
          .multiply(body.scale)
          .applyQuaternion(body.quaternion)
          .add(body.position);
        let lift;
        const holding = carry && arm && side > 0;
        if (gait && holding) {
          lift = 0;
          carry.hand(paw, body, gait, t);
        } else if (gait) {
          const step = gait.paw(front, side);
          lift = step.lift;
          const spread = arm ? 0.03 + 0.073 * lift - (0.096 + 0.053 * stage) * seated : 0.018;
          const forward = arm ? 0.115 + 0.029 * stage + 0.121 * seated : -0.047 + 0.145 * seated;
          paw.position.set(
            anchor.x + side * spread,
            sole +
              lift * height * (arm ? 0.26 : 0.22 + 0.095 * fast) +
              Math.abs(step.roll) * sole * 0.77,
            anchor.z + step.stride + forward,
          );
          paw.rotation.set(
            arm ? (0.42 + 0.19 * fast) * lift : (0.78 + 0.52 * fast) * step.roll,
            -side * (arm ? 0.19 + 0.137 * seated : 0.054),
            side * lift * (arm ? 0.173 : 0.057),
          );
          carry?.support(paw, front, side, lift, fast);
          // The shoulder blade slides over the ribs as the long arm reaches.
          thigh.position.z += (arm ? 0.3 : 0.23) * step.stride;
        } else {
          const cycle =
            (phase / (PI * 2) + (side > 0 ? 0 : 0.5) + (front ? 0 : 0.5 + 0.074 * (1 - fast))) % 1;
          const duty = 0.594 - 0.069 * fast;
          const u = Math.max(0, (cycle - duty) / (1 - duty));
          lift = sin(PI * u) ** 2 * moving;
          const travel = (duty * 0.5 - cycle + u * u * (3 - 2 * u)) * stride * moving;
          paw.position.set(
            anchor.x + side * 0.003,
            sole + lift * height * 0.26,
            anchor.z + travel + (front ? 0.021 : -0.041) + (front ? 0.038 : 0.164) * seated,
          );
          paw.rotation.set(0.204 * lift, -side * 0.055, 0.067 * side * lift);
        }
        axis.subVectors(paw.position, thigh.position);
        const distance = axis.length();
        axis.normalize();
        if (holding) pole.set(0.88, -1, -0.45);
        else pole.set(side * (arm ? 0.85 + 0.19 * lift + 1.29 * seated : 0.132), 0, front ? -1 : 1);
        pole.addScaledVector(axis, -pole.dot(axis)).normalize();
        const half = distance * 0.5;
        const bow = half * Math.tan(softKnee(distance, length));
        shin.position.copy(thigh.position).addScaledVector(axis, half).addScaledVector(pole, bow);
        thigh.quaternion.setFromUnitVectors(
          down,
          segment.subVectors(shin.position, thigh.position).normalize(),
        );
        shin.quaternion.setFromUnitVectors(
          down,
          segment.subVectors(paw.position, shin.position).normalize(),
        );
        thigh.scale.y = shin.scale.y = Math.hypot(half, bow) / length;
        wrist.position.copy(paw.position);
        wrist.position.y += (ape ? 0.46 : 0.13) * sole;
        wrist.quaternion.copy(shin.quaternion).slerp(paw.quaternion, 0.52);
      }
      showHeart(t, happy);
    },
  };
}
