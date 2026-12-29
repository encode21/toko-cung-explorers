import { Group, MathUtils } from "three";
import type { CatPose } from "./cat-rig";
import { Pieces, disposeParts, petHeart } from "./pieces";

const ivory = "#fff8ed",
  lilac = "#bf9aff",
  violet = "#8858cb",
  pearl = "#ffebfa",
  gold = "#ffc652",
  ink = "#382448";
const sides = [-1, 1];
const { sin, cos, PI } = Math;
const { lerp, damp, smoothstep } = MathUtils;
const height = 0.648,
  saddleHeight = 0.352;
type V = [number, number, number];

function barrel(mounted: boolean) {
  const b = new Pieces();
  b.loft(
    ivory,
    [
      [0, 0.009, -0.613, 0, 0],
      [0, 0.011, -0.543, 0.162, 0.168],
      [0, 0.006, -0.382, 0.224, 0.217],
      [0, -0.028, -0.147, 0.201, 0.202],
      [0, -0.03, 0.093, 0.217, 0.227],
      [0, -0.004, 0.302, 0.213, 0.244],
      [0, 0.009, 0.451, 0.15, 0.169],
      [0, 0.02, 0.51, 0, 0],
    ],
    16,
  );
  if (mounted) {
    b.box(violet, [0, 0.208, -0.072], [0.464, 0.112, 0.448], 0.047);
    b.box("#673552", [0, 0.282, -0.072], [0.398, 0.14, 0.403], 0.066);
    for (const i of sides) {
      b.box(gold, [0.219 * i, 0.193, -0.072], [0.038, 0.091, 0.445], 0.018);
      b.ball("#ffde70", [i * 0.238, 0.172, 0.061], [0.027, 0.044, 0.044]);
    }
  }
  return b;
}

function crest(body: Group, stage: number, accessory: number) {
  const n = new Pieces();
  n.loft(ivory, [
    [0, -0.12, -0.011, 0.19, 0.19],
    [0, 0.052, 0.018, 0.196, 0.2],
    [0, 0.202, 0.077, 0.159, 0.17],
    [0, 0.338, 0.104, 0.13, 0.144],
    [0, 0.45, 0.154, 0.13, 0.12],
    [0, 0.509, 0.186, 0.081, 0.082],
  ]);
  if (accessory > 1) {
    const scarf = accessory === 3;
    n.ring(
      scarf ? "#f6535d" : "#23c0b8",
      [0, 0.223, 0.082],
      0.17,
      scarf ? 0.042 : 0.025,
      [1.28, 0, 0],
    );
    if (scarf)
      n.plume(
        "#e83e57",
        [0, 0.177, 0.249],
        [0, 0.102, 0.271],
        [0.057, -0.008, 0.2],
        0.101,
        0.42,
        [1, 0, 0],
      );
    n.ball(gold, [0, 0.153, 0.28], [0.045, 0.053, 0.024]);
  }
  const neck = n.attach(body, [0, 0.074, 0.31]);
  const hair = new Pieces();
  for (let j = 0; j < 5; j++) {
    const y = 0.417 - 0.076 * j;
    hair.plume(
      j % 2 ? lilac : violet,
      [0, y, 0.023],
      [0, y + 0.049, -0.156],
      [0, y - 0.113, -0.226],
      0.108,
      1,
    );
    for (const i of sides)
      hair.plume(
        j % 2 ? "#d4b3ff" : lilac,
        [0.038 * i, y + 0.028, 0.009],
        [0.181 * i, y, -0.009],
        [0.158 * i, y - 0.152, -0.139],
        0.084,
        0.643,
        [0, 0, 1],
      );
  }
  hair.plume(
    gold,
    [0.102, 0.439, 0.011],
    [0.209, 0.302, 0.009],
    [0.164, 0.219, -0.102],
    0.017,
    0.7,
  );
  const mane = hair.attach(neck, [0, 0, 0]);
  const skull = new Pieces(),
    pupils = new Pieces();
  skull.loft(
    ivory,
    [
      [0, 0.017, -0.239, 0, 0],
      [0, 0.017, -0.169, 0.143, 0.149],
      [0, 0.01, -0.056, 0.217, 0.214],
      [0, 0, 0.073, 0.202, 0.193],
      [0, -0.057, 0.165, 0.153, 0.131],
      [0, -0.134, 0.254, 0.12, 0.116],
      [0, -0.151, 0.292, 0.098, 0.087],
    ],
    16,
  );
  skull.ball("#ffddcd", [0, -0.148, 0.283], [0.156, 0.115, 0.125]);
  skull.ball("#865149", [0, -0.202, 0.383], [0.059, 0.01, 0.009], [0.4, 0, 0]);
  for (const i of sides) {
    skull.ball(
      "#83514f",
      [0.077 * i, -0.132, 0.39],
      [0.019, 0.026, 0.011],
      [0, 0.465 * i, 0.273 * i],
    );
    skull.ball("#ffbcbb", [i * 0.174, -0.057, 0.109], [0.034, 0.018, 0.047], [0, -0.341 * i, 0.08]);
    skull.plume(
      ink,
      [i * 0.117, 0.095, 0.174],
      [i * 0.189, 0.147, 0.108],
      [i * 0.216, 0.113, 0.021],
      0.015,
      0.754,
    );
    // The entire eye assembly blinks around its centre, including the two reflections.
    const yaw = i * 0.853;
    pupils.ball(ink, [0.164 * i, 0, 0.112], [0.079, 0.088, 0.04], [0, yaw, 0]);
    pupils.ball(violet, [0.181 * i, -0.014, 0.127], [0.065, 0.068, 0.027], [0, yaw, 0]);
    pupils.ball("#281740", [0.187 * i, 0.01, 0.136], [0.053, 0.062, 0.027], [0, yaw, 0]);
    pupils.ball("#ffffff", [0.19 * i, 0.039, 0.164], [0.02, 0.02, 0.02]);
    pupils.ball("#fffaff", [0.217 * i, -0.024, 0.126], [0.009, 0.009, 0.009]);
    pupils.plume(
      ink,
      [i * 0.192, 0.042, 0.091],
      [i * 0.225, 0.052, 0.06],
      [i * 0.233, 0.084, 0.04],
      0.015,
      0.7,
    );
  }
  const head = skull.attach(neck, [0, 0.451, 0.208]);
  const eyes = pupils.attach(head, [0, 0.027, 0]);
  head.scale.setScalar(1 + (3 - stage) * 0.052);
  const ears = sides.map((i) => {
    const e = new Pieces();
    e.loft(
      ivory,
      [
        [0, 0, 0, 0.071, 0.056],
        [0.014 * i, 0.086, -0.003, 0.063, 0.038],
        [0.049 * i, 0.203, -0.027, 0, 0],
      ],
      9,
    );
    e.plume(
      "#f1a3bf",
      [0.005 * i, 0.027, 0.042],
      [0.018 * i, 0.106, 0.036],
      [0.046 * i, 0.175, -0.005],
      0.038,
      0.31,
      [1, 0, 0],
    );
    return e.attach(head, [i * 0.131, 0.138, -0.067]);
  });
  const forelock = new Pieces();
  forelock.plume(
    violet,
    [0, 0.126, -0.069],
    [0, 0.34, 0.092],
    [0.147, 0.15, 0.138],
    0.13,
    0.742,
    [1, 0, 0],
  );
  forelock.plume(
    lilac,
    [-0.095, 0.17, -0.034],
    [0, 0.311, 0.179],
    [0.14, 0.118, 0.171],
    0.116,
    0.823,
    [1, 0, 0],
  );
  forelock.plume(
    "#edcdff",
    [-0.044, 0.227, -0.09],
    [0.029, 0.342, 0.082],
    [0.126, 0.211, 0.175],
    0.046,
    0.827,
    [1, 0, 0],
  );
  forelock.plume(
    gold,
    [0.11, 0.208, 0.109],
    [0.058, 0.156, 0.217],
    [-0.037, 0.051, 0.207],
    0.028,
    0.721,
    [1, 0, 0],
  );
  const fringe = forelock.attach(head, [0, 0, 0]);
  return { head, neck, eyes, ears, mane, fringe };
}

function flowingTail(body: Group, stage: number) {
  const tuft = new Pieces(),
    fan = new Pieces();
  tuft.loft(violet, [
    [0, 0, 0, 0.064, 0.06],
    [0, 0.059, -0.147, 0.098, 0.091],
    [0, 0.028, -0.248, 0.112, 0.106],
    [0, -0.034, -0.319, 0.105, 0.102],
  ]);
  for (let j = -1; j <= 1; j++) {
    tuft.plume(
      j === 0 ? "#edc9ff" : lilac,
      [0.019 * j, 0.022, 0],
      [0.19 * j, 0.212 - 0.063 * Math.abs(j), -0.176],
      [0.096 * j, -0.093, -0.423],
      0.084,
      0.88,
    );
    fan.plume(
      j === 0 ? lilac : violet,
      [0.037 * j, 0.041, 0.043],
      [0.159 * j, -0.236, -0.101],
      [0.11 * j, -0.393 + 0.048 * j, -0.491],
      0.138,
      0.765,
    );
    fan.plume(
      j === 0 ? "#edd8ff" : lilac,
      [0.07 * j, 0.046, -0.047],
      [0.12 * j, -0.038, -0.194],
      [0.158 * j, -0.238 + 0.046 * j, -0.424],
      0.093,
      0.7,
    );
  }
  fan.plume(
    gold,
    [0.036, 0.012, -0.087],
    [0.089, -0.209, -0.261],
    [0.074, -0.277, -0.445],
    0.022,
    0.86,
  );
  const tail = tuft.attach(body, [0, 0.085, -0.506]);
  tail.scale.setScalar(0.691 + 0.103 * stage);
  return { tail, tip: fan.attach(tail, [0, -0.022, -0.302]) };
}

// The wrist lags the shoulder. Rotating each feather fan edge-on lets it fold along the flank.
function featherWing(body: Group, i: number) {
  const arm = new Pieces(),
    fan = new Pieces();
  const axis: V = [0, 0, 1];
  arm.plume(
    ivory,
    [0, 0, 0],
    [0.291 * i, 0.114, 0.134],
    [0.661 * i, 0.076, 0.049],
    0.179,
    0.65,
    axis,
  );
  arm.plume(
    gold,
    [0, 0.018, 0.061],
    [0.254 * i, 0.121, 0.225],
    [0.641 * i, 0.081, 0.134],
    0.032,
    0.898,
    axis,
  );
  for (let j = 0; j < 6; j++) {
    const x = 0.059 + j * 0.093;
    arm.plume(
      j % 2 ? "#eadcff" : pearl,
      [i * x, 0.027, 0.025],
      [i * (x + 0.109), 0.034, -0.253],
      [i * (x + 0.213), 0.005, -0.351 - 0.055 * j],
      0.102,
      0.369,
      [1, 0, 0],
    );
    arm.plume(
      ivory,
      [i * x, -0.014, 0.025],
      [i * (x + 0.091), -0.075, -0.136],
      [i * (x + 0.183), -0.067, -0.215 - 0.033 * j],
      0.096,
      0.43,
      [1, 0, 0],
    );
  }
  for (let j = 0; j < 8; j++) {
    const f = j / 7;
    const end: V = [(1.003 - 0.686 * f * f) * i, 0.197 - 0.22 * f, 0.083 - 0.868 * f];
    fan.plume(
      j % 2 ? pearl : "#e3d0ff",
      [0, 0.008 - 0.011 * j, -0.059 * j],
      [i * (0.61 - 0.231 * f), 0.096 - 0.124 * f, 0.09 - 0.635 * f],
      end,
      0.131,
      0.267,
      axis,
    );
    if (j < 6)
      fan.plume(
        j === 0 ? gold : ivory,
        [0, -0.017 - 0.009 * j, -0.036 * j],
        [i * 0.291, 0.019 - 0.112 * f, 0.094 - 0.419 * f],
        [i * (0.61 - 0.187 * f), 0.065 - 0.209 * f, 0.094 - 0.641 * f],
        0.091,
        0.373,
        axis,
      );
  }
  const wing = arm.attach(body, [0.211 * i, 0.103, 0.214]);
  wing.name = i > 0 ? "WingLeft" : "WingRight";
  return { i, wing, wrist: fan.attach(wing, [0.527 * i, 0.059, 0.031]) };
}

function leg(body: Group, i: number, front: boolean) {
  const upper = new Pieces(),
    lower = new Pieces(),
    hoof = new Pieces();
  const length = front ? 0.299 : 0.308,
    z = front ? 0.344 : -0.375;
  upper.loft(
    ivory,
    [
      [0, 0.119, 0, 0, 0],
      [0, 0.024, 0, 0.106, front ? 0.117 : 0.164],
      [0, -0.102, 0.011, 0.089, front ? 0.101 : 0.131],
      [0, -0.225, front ? 0.009 : -0.034, 0.054, 0.073],
      [0, -length, 0, 0.051, 0.055],
      [0, -length - 0.038, 0, 0, 0],
    ],
    10,
  );
  lower.loft(
    ivory,
    [
      [0, 0.028, 0, 0.035, 0.04],
      [0, 0, 0, 0.052, 0.058],
      [0, -0.12, -0.021, 0.037, 0.039],
      [0, -length + 0.059, -0.002, 0.063, 0.064],
      [0, -length, 0, 0.064, 0.065],
    ],
    10,
  );
  lower.tube(gold, [0, -length + 0.071, -0.002], 0.064, 0.069, 0.029, [0, 0, 0], 12);
  for (const side of sides)
    hoof.plume(
      pearl,
      [side * 0.036, 0.047, -0.02],
      [side * 0.074, 0.006, -0.065],
      [side * 0.067, -0.012, -0.134],
      0.035,
      0.636,
    );
  hoof.loft(
    "#533965",
    [
      [0, 0.033, 0, 0.061, 0.064],
      [0, -0.013, 0.017, 0.076, 0.081],
      [0, -0.069, 0.019, 0.081, 0.097],
    ],
    12,
  );
  hoof.tube("#f8c85f", [0, -0.073, 0.018], 0.082, 0.081, 0.012, [0, 0, 0], 12);
  const thigh = upper.attach(body, [0.124 * i, 0, z]);
  const shin = lower.attach(thigh, [0, -length, 0]);
  const foot = hoof.attach(shin, [0, -length, 0]);
  foot.name = (front ? "Front" : "Rear") + (i > 0 ? "Left" : "Right") + "Hoof";
  return { i, front, z, length, thigh, shin, foot };
}

export function pegasusRig(stage: number, accessory: number, mounted: boolean, size: number) {
  const root = new Group(),
    pivot = new Group();
  root.scale.setScalar(size);
  root.add(pivot);
  const body = barrel(mounted).attach(pivot, [0, height, 0]);
  const { head, neck, eyes, ears, mane, fringe } = crest(body, stage, accessory);
  const { tail, tip } = flowingTail(body, stage);
  const wings = sides.map((i) => featherWing(body, i));
  const legs = sides.flatMap((i) => [leg(body, i, true), leg(body, i, false)]);
  const showHeart = petHeart(root, 1.767, 0.41);
  let phase = 0,
    air = 0,
    pace = 0,
    flap = 0;
  function animate(t: number, dt: number, { speed, sit, roll, happy }: CatPose, flying = false) {
    const delta = Math.min(dt, 0.08);
    pace = damp(pace, Math.abs(speed) / root.scale.x, 12, delta);
    air = damp(air, (mounted ? flying : pace > 3.75) ? 1 : 0, 5, delta);
    const run = smoothstep(pace, 1.72, 4.52),
      move = Math.min(1, pace * 2) * (1 - air),
      rest = sit * (1 - air) * (1 - move);
    const stride = lerp(0.178, 0.331, run);
    phase = (phase + delta * Math.min(21, (pace * PI) / (2 * stride))) % (2 * PI);
    flap = (flap + delta * (4.92 + Math.min(1, pace * 0.161) * 1.24)) % (2 * PI);
    const breath = sin(2.427 * t),
      pulse = sin(flap - 0.42);
    const lift = move * lerp(0.021 * sin(phase) ** 2, 0.033 + 0.043 * sin(phase - 0.43), run);
    const spin = 2 * PI * smoothstep(roll, 0, 1);
    pivot.rotation.z = spin;
    pivot.position.y = height * (1 - cos(spin));
    const y = height + 0.008 * breath + lift - 0.172 * rest;
    body.position.y =
      y + air * (0.116 + 0.072 * pulse) + (happy < 0.69 ? 0.154 * Math.abs(sin(happy * 9.11)) : 0);
    body.rotation.x =
      move * (0.034 * sin(2 * phase) + run * 0.11 * cos(phase)) -
      0.326 * rest +
      air * (0.022 - 0.065 * pulse);
    body.rotation.y = 0.043 * move * sin(phase + 0.4);
    body.scale.y = 1 + 0.012 * breath * (1 - move);
    neck.rotation.x =
      0.131 * rest + move * 0.076 * sin(phase * 2 - 0.13) + air * 0.163 + 0.043 * sin(t * 2.06);
    head.rotation.x =
      0.035 +
      0.083 * rest +
      0.054 * sin(t * 1.72) +
      0.042 * move * cos(phase * 2 - 0.32) -
      0.127 * air;
    head.rotation.y = sin(t * 1.42) * (0.246 - 0.173 * move) * (mounted ? 0.35 : 1);
    head.rotation.z = 0.064 * sin(t * 1.97);
    eyes.scale.y = 1 - 0.96 * Math.max(0, 1 - Math.abs((t % 3.96) - 1.26) / 0.089);
    ears.forEach((ear, j) => {
      ear.rotation.x =
        -0.072 - 0.29 * move - 0.29 * air - 0.22 * Math.max(0, sin(4.83 * t + j)) ** 8;
      ear.rotation.z = (j === 0 ? 1 : -1) * (0.086 + 0.116 * sin(2.19 * t + j));
    });
    mane.rotation.x = 0.095 * sin(3.21 * t) + 0.15 * move * sin(phase - 0.667) + air * 0.17;
    mane.rotation.z = 0.082 * sin(2.12 * t - 0.226);
    fringe.rotation.z = 0.082 * sin(3.15 * t) + 0.099 * move * cos(phase);
    tail.rotation.y = 0.328 * sin(t * 2.17) + move * 0.174 * sin(phase);
    tail.rotation.x =
      0.162 +
      0.091 * sin(t * 2.95) +
      move * (0.347 + 0.173 * sin(phase - 0.52)) +
      0.352 * air +
      0.584 * rest;
    tip.rotation.y = 0.369 * sin(t * 2.17 - 0.813);
    tip.rotation.x =
      0.11 * sin(t * 2.95 - 1.235) + move * 0.174 * sin(phase - 1.32) + air * 0.082 * cos(flap);
    for (const { i, front, z, length, thigh, shin, foot } of legs) {
      // Diagonal pairs trot in unison, then the hindquarters collect into a canter.
      const step = phase + (front ? 0 : PI) + (i === 1 ? lerp(PI, 0.725, run) : 0);
      const raise = move * Math.max(0, sin(step));
      const forward =
        -cos(step) * stride * move + rest * (front ? 0.077 : 0.224) + (front ? 0.019 : -0.021);
      const down = (y - z * sin(body.rotation.x) - 0.079) / body.scale.y - 0.19 * raise;
      const knee =
        (front ? -1 : 1) *
        Math.acos(MathUtils.clamp(Math.hypot(forward, down) / (2 * length), 0, 1));
      thigh.rotation.x = lerp(
        -Math.atan2(forward, down) + knee - body.rotation.x,
        front ? -0.887 : 1.196,
        air,
      );
      shin.rotation.x = lerp(-2 * knee, front ? 1.77 : -0.575, air);
      foot.rotation.x = lerp(
        -body.rotation.x - thigh.rotation.x - shin.rotation.x + 0.558 * raise,
        -0.206,
        air,
      );
    }
    for (const { i, wing, wrist } of wings) {
      wing.scale.setScalar((0.675 + 0.492 * air) * (0.739 + stage * 0.087));
      wing.rotation.set(
        -1.423 * (1 - air) - 0.102 * air,
        i * lerp(1.289, 0.128 + 0.1 * pulse, air),
        i * lerp(0.276 + 0.055 * breath + 0.1 * move * sin(phase), 0.277 + 0.57 * sin(flap), air),
        "YZX",
      );
      wrist.rotation.z =
        i * lerp(0.106 + 0.067 * sin(t * 2.4 - 0.79), 0.066 + 0.459 * sin(flap - 0.94), air);
      wrist.rotation.y = i * (0.141 + 0.163 * air * sin(flap - 0.487));
    }
    showHeart(t, happy);
  }
  animate(0, 0, { speed: 0, sit: 0, roll: 0, happy: Infinity });
  return { root, body, saddleHeight, animate, dispose: () => disposeParts(root) };
}
