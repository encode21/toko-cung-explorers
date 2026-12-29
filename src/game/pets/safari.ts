import { Group, MathUtils, MeshBasicMaterial, Vector3 } from "three";
import type { CatPose } from "./cat-rig";
import { Pieces, disposeParts, petHeart } from "./pieces";

const sides = [-1, 1];
const charcoal = "#302b39",
  velvet = "#231e2b",
  ink = "#19141e",
  ivory = "#fff6df",
  silver = "#ebe1d5",
  skin = "#867375";
const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });

function torso(b: Pieces, ape: boolean, growth: number) {
  if (ape) {
    b.loft(
      charcoal,
      [
        [0, -0.049, -0.542, 0, 0],
        [0, -0.034, -0.434, 0.212, 0.207],
        [0, -0.022, -0.274, 0.242, 0.225],
        [0, 0.028, -0.047, 0.256, 0.251],
        [0, 0.055, 0.167, 0.364, 0.327],
        [0, 0.116, 0.301, 0.405, 0.317],
        [0, 0.124, 0.449, 0.305, 0.225],
        [0, 0.111, 0.533, 0, 0],
      ],
      20,
      (x, y, z) => {
        const back = (y - 0.16) * 1.55 - z * 0.404 - Math.abs(x) * 0.33;
        if (back > 0) return ["#918a97", back * 5 * growth];
        return undefined;
      },
    );
    for (const i of sides) {
      b.ball(
        "#49404e",
        [i * 0.133, 0.046, 0.421],
        [0.193, 0.151, 0.093],
        [-0.119, -0.24 * i, 0.17 * i],
      );
      for (let k = 0; k < 3; k++)
        b.plume(
          velvet,
          [i * 0.143, 0.03 - k * 0.072, 0.324],
          [i * 0.169, 0.005 - k * 0.082, 0.419],
          [0, -0.129 - k * 0.068, 0.337],
          0.086,
          0.69,
        );
    }
    return;
  }
  // A continuous saddle-shaped black band wraps around the shoulders.
  b.loft(
    ivory,
    [
      [0, 0.014, -0.505, 0, 0],
      [0, 0.015, -0.414, 0.201, 0.199],
      [0, 0.009, -0.253, 0.287, 0.291],
      [0, 0, -0.014, 0.306, 0.292],
      [0, 0.012, 0.212, 0.271, 0.253],
      [0, 0.012, 0.358, 0.183, 0.172],
      [0, 0.01, 0.414, 0, 0],
    ],
    20,
    (x, y, z) => {
      const band = 0.137 - Math.abs(z - 0.195 + 0.061 * y + 0.103 * Math.abs(x));
      if (band > 0) return [velvet, band * 34];
      return undefined;
    },
  );
  b.ball(ivory, [0, 0.061, -0.466], [0.096, 0.092, 0.089]);
}

function face(body: Group, ape: boolean, growth: number) {
  const b = new Pieces(),
    iris = new Pieces();
  const coat = ape ? charcoal : ivory;
  const w = ape ? 0.301 : 0.343;
  b.loft(
    coat,
    [
      [0, 0, -0.266, 0, 0],
      [0, 0.012, -0.188, w * 0.78, 0.211],
      [0, 0.007, -0.058, w, 0.282],
      [0, -0.008, 0.071, w * 0.979, 0.261],
      [0, -0.031, 0.185, w * 0.772, 0.189],
      [0, -0.042, 0.25, 0.148, 0.107],
      [0, -0.057, 0.274, 0, 0],
    ],
    42,
    (x, y, z) => {
      if (z < 0.044) return undefined;
      const a = Math.abs(x);
      if (ape) {
        const mask = 0.127 - Math.hypot((a - 0.107) * 0.858, y - 0.018);
        if (mask > 0) return [skin, Math.min(mask, z - 0.044) / 0.039];
      } else {
        const patch =
          0.121 - Math.hypot((a - 0.145) * 0.951 + (y + 0.014) * 0.319, (y + 0.014) * 0.787);
        if (patch > 0) return [charcoal, patch / 0.023];
      }
      return undefined;
    },
  );
  for (const i of sides) {
    const ear = ape ? 0.287 : 0.238;
    const y = ape ? 0.008 : 0.189;
    b.ball(velvet, [i * ear, y, -0.055], [ape ? 0.077 : 0.112, ape ? 0.093 : 0.116, 0.076]);
    b.ball(
      ape ? skin : "#a17e7e",
      [i * ear, y, 0.006],
      [ape ? 0.054 : 0.069, ape ? 0.066 : 0.071, 0.024],
      [0, i * 0.18, 0],
    );
    if (ape) {
      for (let j = 0; j < 3; j++) {
        const x = i * (0.195 - 0.018 * j),
          h = 0.103 - 0.071 * j;
        b.plume(
          j === 1 ? charcoal : velvet,
          [x, h, 0.094],
          [x * 1.7, h - 0.054, 0.097],
          [x * 1.473, h - 0.184, 0.009],
          0.09,
          0.66,
          [1, 0, 0],
        );
      }
      b.plume(
        velvet,
        [i * 0.008, 0.096, 0.238],
        [i * 0.142, 0.145, 0.265],
        [i * 0.252, 0.133, 0.107],
        0.058,
        0.809,
      );
    } else {
      b.ball("#f6b1a0", [i * 0.248, -0.109, 0.168], [0.044, 0.018, 0.017], [0, 0.72 * i, 0]);
    }
    const x = i * (ape ? 0.111 : 0.132),
      z = ape ? 0.259 : 0.25,
      r = ape ? 0.054 : 0.059;
    iris.ball(ink, [x, 0, z], [r, r * 1.134, 0.034], [0, i * 0.321, 0]);
    iris.ball(
      ape ? "#da8641" : "#ab7263",
      [x, -0.009, z + 0.014],
      [r * 0.862, r * 0.91, 0.025],
      [0, i * 0.321, 0],
    );
    iris.ball(ink, [x, 0.005, z + 0.023], [r * 0.74, r * 0.892, 0.019], [0, i * 0.32, 0]);
    iris.ball("#fff", [x - 0.014, 0.024, z + 0.039], [0.016, 0.017, 0.009]);
    iris.ball(ivory, [x + 0.021, -0.017, z + 0.038], [0.007, 0.007, 0.005]);
  }
  if (ape) {
    // Mature silverbacks have a swept crest extending into the pale nape.
    for (let n = -2; n <= 2; n++) {
      const h = 0.226 - 0.028 * Math.abs(n);
      b.plume(
        growth > 0.42 ? (Math.abs(n) === 2 ? silver : ivory) : "#6b616d",
        [n * 0.062, h, 0.095],
        [n * 0.097, h + 0.127, -0.068],
        [n * 0.095, h + 0.086 + growth * 0.092, -0.189 - 0.082 * growth],
        0.082,
        0.749,
        [1, 0, 0],
      );
    }
    for (const i of sides)
      for (let j = 0; j < 2; j++)
        b.plume(
          growth > 0.42 ? silver : "#6b616d",
          [i * 0.137, 0.178 - j * 0.097, -0.068],
          [i * 0.241, 0.206 - j * 0.079, -0.183],
          [i * 0.217, 0.07 - j * 0.086, -0.324],
          0.082,
          0.7,
        );
    b.loft(skin, [
      [0, -0.095, 0.162, 0.126, 0.084],
      [0, -0.096, 0.241, 0.176, 0.135],
      [0, -0.114, 0.319, 0.15, 0.095],
      [0, -0.128, 0.352, 0, 0],
    ]);
    b.ball("#534555", [0, -0.039, 0.295], [0.107, 0.065, 0.059]);
    for (const i of sides)
      b.ball(ink, [0.046 * i, -0.036, 0.346], [0.024, 0.017, 0.01], [0, 0.232 * i, 0.312 * i]);
    b.ball("#463641", [0, -0.132, 0.349], [0.079, 0.007, 0.006]);
    b.plume(
      "#483945",
      [0, -0.186, 0.234],
      [0, -0.211, 0.251],
      [0, -0.288, 0.12],
      0.114,
      0.62,
      [1, 0, 0],
    );
  } else {
    b.ball("#fffbed", [0, -0.083, 0.245], [0.119, 0.087, 0.063]);
    b.loft(
      ink,
      [
        [0, -0.023, 0.297, 0, 0],
        [0, -0.037, 0.302, 0.047, 0.025],
        [0, -0.065, 0.303, 0.031, 0.019],
        [0, -0.08, 0.303, 0, 0],
      ],
      10,
    );
    b.ball("#ff9e96", [0, -0.12, 0.295], [0.027, 0.032, 0.009]);
    for (const i of sides)
      b.ball(ink, [0.023 * i, -0.102, 0.308], [0.03, 0.007, 0.005], [0, 0, 0.344 * i]);
    b.plume(ivory, [0, 0.233, 0.016], [0.012, 0.324, -0.019], [0.112, 0.319, -0.06], 0.055, 0.801);
  }
  const head = b.attach(body, ape ? [0, 0.348, 0.427] : [0, 0.233, 0.336]);
  head.name = "Head";
  head.scale.setScalar(1 + 0.14 * (1 - growth));
  const eyes = iris.attach(head, [0, ape ? 0.036 : 0.012, 0]);
  return { head, eyes };
}

function limb(pivot: Group, ape: boolean, growth: number, side: number, front: boolean) {
  const arm = ape && front,
    coat = ape ? charcoal : velvet;
  const anchor = new Vector3(
    side * (arm ? 0.318 + 0.054 * growth : ape ? 0.17 : 0.164),
    arm ? 0.158 : 0,
    front ? 0.226 : ape ? -0.284 : -0.221,
  );
  const length = arm ? 0.351 : ape ? 0.269 : 0.187,
    sole = arm ? 0.089 : ape ? 0.062 : 0.059;
  const w = arm ? 0.154 + 0.046 * growth : ape ? 0.134 : 0.107;
  const upper = new Pieces(),
    lower = new Pieces(),
    foot = new Pieces();
  upper.loft(coat, [
    [0, w * 1.12, 0, 0, 0],
    [0, w * 0.59, 0, w * 0.852, w * 0.902],
    [0, -0.014, 0, w, w * 1.111],
    [0, -length * 0.586, 0, w * 0.887, w * 0.948],
    [0, -length, 0, w * 0.735, w * 0.731],
    [0, -length - w * 0.669, 0, 0, 0],
  ]);
  lower.loft(coat, [
    [0, w * 0.621, 0, 0, 0],
    [0, 0, 0, w * 0.78, w * 0.783],
    [0, -length * 0.421, 0, w * 0.838, w * 0.861],
    [0, -length + (arm ? 0.033 : 0), 0, w * 0.563, w * 0.591],
  ]);
  if (arm) {
    for (let j = -1; j <= 1; j++) {
      upper.plume(
        velvet,
        [0.091 * side, 0.079, 0.068 * j],
        [w * 1.15 * side, 0.012, 0.099 * j],
        [w * 1.099 * side, -0.118, 0.127 * j],
        0.096,
        0.58,
        [0, 0, 1],
      );
    }
    if (growth > 0.31)
      for (let n = 0; n < 7; n++) {
        const x = Math.cos((n * 2 * Math.PI) / 7),
          z = Math.sin((n * 2 * Math.PI) / 7);
        lower.plume(
          n % 2 ? silver : ivory,
          [w * 0.471 * x, -length + 0.052, w * 0.471 * z],
          [w * 0.856 * x, -length + 0.151, w * 0.856 * z],
          [w * 1.15 * x, -length + 0.225, w * 1.15 * z],
          0.071,
          0.64,
          [z, 0, -x],
        );
      }
    foot.ball("#705e68", [0, 0.038, 0.017], [0.147, 0.102, 0.125]);
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.065;
      foot.ball(skin, [x, -0.01, 0.094 - x * x * 1.91], [0.043, sole - 0.01, 0.062]);
      foot.ball("#b19a97", [x, -0.03, 0.153 - x * x * 1.91], [0.02, 0.014, 0.006]);
    }
    foot.ball(skin, [-side * 0.124, 0.036, 0.067], [0.052, 0.052, 0.074], [0, -side * 0.41, 0]);
  } else {
    foot.ball(ape ? "#685762" : coat, [0, 0, 0.027], [0.102, sole, 0.124]);
    for (let j = -1; j <= 1; j++) {
      foot.ball(
        ape ? skin : charcoal,
        [j * 0.046, -0.016, 0.106 - Math.abs(j) * 0.015],
        [0.036, 0.041, 0.059],
      );
    }
  }
  const thigh = upper.attach(pivot, [anchor.x, anchor.y, anchor.z]);
  const shin = lower.attach(thigh, [0, -length, 0]),
    paw = foot.attach(shin, [0, -length, 0]);
  paw.name = (front ? "Front" : "Rear") + (side > 0 ? "Left" : "Right") + "Paw";
  return { thigh, shin, paw, anchor, length, sole, front, side };
}

function equipment(b: Pieces, ape: boolean, mounted: boolean, accessory: number, saddle: number) {
  if (accessory > 1) {
    const red = accessory === 3,
      r = ape ? 0.31 : 0.266,
      y = ape ? 0.176 : 0.107,
      z = ape ? 0.299 : 0.236;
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
      const x = i * (0.444 + n * 0.088),
        y = 0.444 - 0.073 * n,
        z = 0.252 + n * 0.115,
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
    height = ape ? 0.537 : 0.386,
    saddleHeight = ape ? 0.468 : 0.415;
  const root = new Group(),
    pivot = new Group(),
    b = new Pieces();
  root.scale.setScalar(size);
  root.add(pivot);
  torso(b, ape, growth);
  equipment(b, ape, mounted, accessory, saddleHeight);
  const body = b.attach(pivot, [0, height, 0]);
  const { head, eyes } = face(body, ape, growth);
  const limbs = sides.flatMap((i) => [
    limb(pivot, ape, growth, i, true),
    limb(pivot, ape, growth, i, false),
  ]);
  const stars = ape && growth > 0.5 ? shoulderStars(body) : null;
  const showHeart = petHeart(root, height + (ape ? 1.041 : 0.786), 0.21);
  let phase = 0,
    pace = 0;
  const { sin, cos, PI } = Math;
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
      const reach = height * (0.263 + 0.247 * fast) * moving;
      phase =
        (phase + delta * moving * Math.min(24, (PI * pace) / Math.max(0.055, 2 * reach))) %
        (2 * PI);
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
      body.position.y =
        height + 0.006 * breath - (ape ? 0.112 : 0.049) * seated - (ape ? 0.016 : 0.012) * bounce;
      body.rotation.order = "YXZ";
      body.rotation.x = -(ape ? 0.334 : 0.206) * seated + 0.041 * bounce + 0.014 * breath;
      body.rotation.y = (ape ? 0.173 : 0.067) * cos(phase) * moving + 0.036 * sin(t * 1.52) * rest;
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
      // Resolve each limb in the walking frame so the paws stay planted through a
      // panda's side-to-side roll and the forward reach of a gorilla's shoulders.
      for (const { thigh, shin, paw, anchor, length, sole, front, side } of limbs) {
        const step =
          phase + (side > 0 ? 0 : PI) + (front ? 0 : PI + (1 - fast) * (ape ? 0.636 : 0.409));
        const lift = Math.max(0, sin(step)) * moving;
        const z =
          -cos(step) * reach +
          (front ? (ape ? 0.119 : 0.014) : -0.041) +
          (front ? 0.038 : 0.15) * seated;
        thigh.position
          .copy(anchor)
          .multiply(body.scale)
          .applyQuaternion(body.quaternion)
          .add(body.position);
        const down = thigh.position.y - sole - height * 0.27 * lift;
        const bend = (front ? 1 : -1) * Math.acos(Math.min(1, Math.hypot(down, z) / (2 * length)));
        thigh.rotation.x = bend - Math.atan2(z, down);
        shin.rotation.x = -2 * bend;
        paw.rotation.x = -thigh.rotation.x - shin.rotation.x + 0.398 * lift;
      }
      showHeart(t, happy);
    },
  };
}
