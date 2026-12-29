import { Group, MathUtils, MeshBasicMaterial, Vector3 } from "three";
import type { CatPose } from "./cat-rig";
import { Pieces, disposeParts, petHeart } from "./pieces";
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
      [0, 0.015, -0.412 * l, 0.702 * w, 0.698 * w],
      [0, 0.006, -0.259 * l, w, 0.97 * w],
      [0, 0, -0.012 * l, w, 0.974 * w],
      [0, 0.021, 0.21 * l, 0.913 * w, 0.922 * w],
      [0, 0.017, 0.365 * l, 0.58 * w, 0.635 * w],
      [0, 0.01, 0.414 * l, 0, 0],
    ],
    20,
    (x, y, z) => {
      const band =
        0.108 + 0.014 * stage - Math.abs(z / l - 0.195 + 0.061 * y + 0.103 * Math.abs(x));
      if (band > 0) return [stage === 0 ? "#645669" : velvet, band * 34];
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
    w = 0.321 + 0.041 * g;
  b.loft(
    ivory,
    [
      [0, 0, -0.266, 0, 0],
      [0, 0.012, -0.188, w * 0.78, 0.211],
      [0, 0.006, -0.058, w, 0.281],
      [0, -0.006, 0.071, w, 0.26],
      [0, -0.017, 0.185, w * 0.788, 0.19],
      [0, -0.023, 0.25, 0.148, 0.107],
      [0, -0.025, 0.274, 0, 0],
    ],
    36,
    (x, y, z) => {
      if (z < 0.044) return undefined;
      const patch =
        0.107 +
        0.029 * g -
        Math.hypot(
          (Math.abs(x) - 0.145) * 0.951 + (y + 0.014) * (0.2 + 0.3 * g),
          (y + 0.014) * (0.85 - 0.11 * g),
        );
      if (patch > 0) return [stage === 0 ? "#524356" : velvet, patch / 0.018];
      return undefined;
    },
  );
  const noseZ = 0.304 + 0.034 * g;
  for (const s of sides) {
    const ex = s * (0.231 + 0.036 * g),
      ey = stage === 0 ? 0.156 : 0.202 - 0.027 * g;
    b.ball(velvet, [ex, ey, -0.055], [ear, ear * 1.04, 0.077]);
    b.ball("#98757b", [ex, ey, 0.007], [ear * 0.594, ear * 0.639, 0.022], [0, s * 0.18, 0]);
    if (stage < 2)
      b.ball("#f6ac9c", [s * 0.235, -0.095, 0.176], [0.044, 0.022, 0.017], [0, 0.72 * s, 0]);
    if (stage >= 2)
      for (let j = 0; j < (stage === 3 ? 3 : 1); j++) {
        const h = -0.001 - 0.058 * j;
        b.plume(
          j === 1 ? "#f5e6ce" : ivory,
          [s * 0.233, h, 0.029],
          [s * 0.355, h - 0.042, 0.082],
          [s * (0.393 - 0.028 * j), h - 0.13, 0.037],
          0.078,
          0.74,
          [1, 0, 0],
        );
      }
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

function limb(pivot: Group, ape: boolean, stage: number, side: number, front: boolean) {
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
  const upper = new Pieces(),
    lower = new Pieces(),
    foot = new Pieces();
  if (ape) gorillaLimb(upper, lower, foot, stage, side, front, length, sole);
  else {
    const w = p.paw;
    upper.loft(velvet, [
      [0, w * 1.46, 0, 0, 0],
      [0, w * 0.68, 0, w, w],
      [0, -0.026, 0, w * 1.14, w * 1.173],
      [0, -length, 0, w * 0.834, w * 0.897],
      [0, -length - w * 0.57, 0, 0, 0],
    ]);
    lower.loft(velvet, [
      [0, w * 0.667, 0, 0.34 * w, 0.34 * w],
      [0, 0, 0, w * 0.89, w * 0.909],
      [0, -length * 0.74, 0, w * 0.713, w * 0.787],
      [0, -length, 0, w * 0.5, w * 0.52],
    ]);
    foot.ball(velvet, [0, 0, 0.034], [w, sole, w * 1.12]);
    for (let j = -1; j <= 1; j++)
      foot.ball(
        charcoal,
        [j * w * 0.48, -0.24 * sole, w * 1.025 - Math.abs(j) * 0.016],
        [w * 0.37, sole * 0.735, w * 0.54],
      );
  }
  const thigh = upper.attach(pivot, [anchor.x, anchor.y, anchor.z]);
  const shin = lower.attach(pivot, [0, -length, 0]),
    paw = foot.attach(pivot, [0, -length * 2, 0]);
  const name = (front ? "Front" : "Rear") + (side > 0 ? "Left" : "Right");
  thigh.name = name + "Upper";
  shin.name = name + "Lower";
  paw.name = name + "Paw";
  return { thigh, shin, paw, anchor, length, sole, front, side };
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
  if (mounted) {
    if (ape) {
      // Follow the sloping back under the rear edge of the seat.
      b.loft("#653643", [
        [0, 0.159, -0.285, 0.14, 0.057],
        [0, 0.213, -0.221, 0.203, 0.102],
        [0, 0.245, -0.097, 0.221, 0.123],
        [0, 0.286, 0.071, 0.21, 0.075],
      ]);
    }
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
    saddleHeight = ape ? 0.481 : 0.458;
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
    limb(pivot, ape, stage, i, true),
    limb(pivot, ape, stage, i, false),
  ]);
  const stars = ape && growth > 0.5 ? shoulderStars(body) : null;
  const showHeart = petHeart(root, height + (ape ? 1.041 : 0.786), 0.21);
  let phase = 0,
    pace = 0;
  const { sin, cos, PI } = Math;
  const down = new Vector3(0, -1, 0),
    axis = new Vector3(),
    pole = new Vector3(),
    segment = new Vector3();
  body.name = "Torso";
  return {
    root,
    body,
    saddleHeight,
    dispose: () => disposeParts(root),
    animate(t: number, dt: number, { speed, sit, roll, happy }: CatPose, _flying = false) {
      const delta = Math.min(0.08, dt);
      pace = MathUtils.damp(pace, Math.abs(speed) / root.scale.x, 12, delta);
      const moving = Math.min(1, pace * 2),
        fast = MathUtils.smoothstep(pace, 0.9, 4.5);
      // Small paws reach the cadence limit sooner. Lengthen the step within
      // anatomical reach before capping the cycle during a sprint.
      const maxCadence = 27;
      const stride = Math.max(
        height * (1.015 + 0.796 * fast),
        Math.min(2 * height, (2 * PI * pace) / maxCadence),
      );
      phase = (phase + delta * Math.min(maxCadence, (2 * PI * pace) / stride)) % (2 * PI);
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
      body.position.x = (ape ? 0.044 : 0.014) * sway;
      body.position.y =
        height + 0.006 * breath - (ape ? 0.112 : 0.049) * seated - (ape ? 0.016 : 0.012) * bounce;
      body.rotation.order = "YXZ";
      body.rotation.x = -(ape ? 0.334 : 0.206) * seated + 0.041 * bounce + 0.014 * breath;
      body.rotation.y = (ape ? 0.154 : 0.067) * cos(phase) * moving + 0.036 * sin(t * 1.52) * rest;
      body.rotation.z = (ape ? 0.041 : 0.098) * sway + 0.013 * sin(1.65 * t) * rest;
      body.scale.y = 1 + 0.013 * breath;
      head.rotation.y = (mounted ? 0.049 : 0.249) * sin(t * 1.347) * rest - body.rotation.y * 0.61;
      head.rotation.x =
        -body.rotation.x * 0.694 + 0.045 * sin(t * 2.381) + 0.038 * sin(phase * 2) * moving;
      head.rotation.z = (ape ? 0.044 : 0.095) * cos(t * 1.539) * rest - body.rotation.z * 0.663;
      eyes.scale.y = 1 - 0.956 * Math.max(0, 1 - Math.abs(((t + 0.335) % 3.93) - 1.274) / 0.093);
      if (stars) {
        stars.position.y = 0.035 * sin(t * 2.5);
        stars.scale.setScalar(1 + 0.064 * sin(t * 4));
      }
      // Resolve elbow/knee against a planted contact point in the walking frame.
      // The stance travels backwards at ground speed. The recovery curve has
      // matching end velocities so the paw never snaps at take-off or landing.
      for (const { thigh, shin, paw, anchor, length, sole, front, side } of limbs) {
        const arm = ape && front;
        const cycle =
          (phase / (PI * 2) +
            (side > 0 ? 0 : 0.5) +
            (front ? 0 : 0.5 + (ape ? 0.121 : 0.074) * (1 - fast))) %
          1;
        const duty = 0.594 - 0.069 * fast;
        const u = Math.max(0, (cycle - duty) / (1 - duty));
        const lift = sin(PI * u) ** 2 * moving;
        const travel = (duty * 0.5 - cycle + u * u * (3 - 2 * u)) * stride * moving;
        const forward = arm ? 0.12 + 0.052 * stage : front ? 0.021 : -0.041;
        paw.position.set(
          anchor.x + side * (arm ? 0.051 + 0.06 * lift : 0.003),
          sole + lift * height * (arm ? 0.297 : 0.26),
          anchor.z + travel + forward + (front ? 0.038 : 0.164) * seated,
        );
        paw.rotation.set(0.204 * lift, -side * (arm ? 0.204 : 0.055), 0.067 * side * lift);
        thigh.position
          .copy(anchor)
          .multiply(body.scale)
          .applyQuaternion(body.quaternion)
          .add(body.position);
        axis.subVectors(paw.position, thigh.position);
        const distance = axis.length();
        axis.normalize();
        pole.set(side * (arm ? 0.616 + 0.188 * lift : 0.132), 0, front ? -1 : 1);
        pole.addScaledVector(axis, -pole.dot(axis)).normalize();
        const half = distance * 0.5;
        const bow = Math.sqrt(Math.max(0.001, length * length - half * half));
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
      }
      showHeart(t, happy);
    },
  };
}
