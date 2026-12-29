import { Group, MathUtils } from "three";
import type { CatPose } from "./cat-rig";
import { FlightStroke } from "./flight-stroke";
import { GroundGait, softKnee } from "./gait";
import { barding, bracer, bridle, greave } from "./pegasus-armor";
import { featherWing } from "./pegasus-feathers";
import { Pieces, articulate, disposeParts, petHeart } from "./pieces";

const ivory = "#fff9ed",
  flax = "#f1ba6c",
  honey = "#cf8244",
  silk = "#ffe9ad";
const sides = [-1, 1];
const { sin, cos, PI } = Math;
const { lerp, damp, smoothstep } = MathUtils;
const saddleHeight = 0.352;
const poll: [number, number, number] = [0, 0.715, 0.282];
// Hip height drives both the barrel and the two bone reach of each leg.
const growth = [
  { height: 0.55, rump: 0.72, neck: 0.57, face: 0.72, mane: 0.36, pinions: 3, tip: 0.22 },
  { height: 0.756, rump: 0.84, neck: 0.74, face: 0.81, mane: 0.64, pinions: 5, tip: 0.52 },
  { height: 0.888, rump: 0.965, neck: 0.92, face: 0.89, mane: 0.88, pinions: 6, tip: 0.87 },
  { height: 0.895, rump: 1, neck: 1, face: 0.94, mane: 1, pinions: 8, tip: 1 },
];

function barrel(stage: number, accessory: number) {
  const { rump } = growth[stage]!;
  const chest = [0.211, 0.202, 0.218, 0.242][stage]!;
  const b = new Pieces();
  b.loft(
    ivory,
    [
      [0, 0.005, -0.724 * rump, 0, 0],
      [0, 0.018, -0.661 * rump, 0.159, 0.166],
      [0, 0.02, -0.533 * rump, 0.232, 0.226],
      [0, 0.015, -0.403 * rump, 0.23, 0.233],
      [0, 0.008, -0.227 * rump, 0.194, 0.196],
      [0, stage === 0 ? -0.05 : -0.023, -0.072, 0.21, 0.228],
      [0, -0.024, 0.121, 0.226, 0.249],
      [0, 0.012, 0.315, chest, chest + 0.033],
      [0, 0.024, 0.462, 0.187, 0.218],
      [0, 0.034, 0.54, 0.112, 0.142],
      [0, 0.041, 0.572, 0, 0],
    ],
    20,
    (_x, y) => ["#deced2", 0.44 * (1 - smoothstep(y, -0.273, -0.015))],
    { subdivisions: 3 },
  );
  if (stage === 3) barding(b, accessory);
  return b;
}

function neckMane(neck: Group, flow: number) {
  const hair = new Pieces();
  // A high, curved crest continues behind the ears. Locks overlap at the
  // roots and taper in alternating waves, with shorter flyaways on the rim.
  hair.loft(
    honey,
    [
      [0, 0.809, 0.269, 0.035, 0.034],
      [0, 0.759, 0.163, 0.078, 0.068],
      [0, 0.638, 0.057, 0.088, 0.099],
      [0, 0.437, -0.033, 0.105, 0.126],
      [0, 0.209, -0.124, 0.09, 0.095],
      [0, 0.138, -0.207, 0.05, 0.047],
      [0, 0.136, -0.269, 0, 0],
    ],
    10,
  );
  for (let j = 0; j < 6; j++) {
    const u = j / 5,
      y = 0.816 - 0.427 * u,
      z = 0.257 - 0.295 * u + 0.06 * u * u;
    const reach = (0.296 + 0.058 * sin(PI * u * 1.61) + 0.031 * cos(j * 2.9)) * flow + 0.034;
    const drop = 0.012 + 0.171 * u,
      x = 0.069 + 0.04 * u;
    for (const side of sides) {
      const tipY = y - drop + 0.033 * sin(j * 2.72 + side);
      const end = z - reach * (1 + 0.055 * side);
      const color = ["#ffdf97", "#ffd897", "#f6c076"][j % 3]!;
      const wave = 0.036 * sin(1.93 * j + 0.47 * side);
      hair.loft(
        color,
        [
          [side * 0.021, y - 0.055, z + 0.049, 0.038, 0.043],
          [side * x * 0.79, y - 0.009, z - reach * 0.18, 0.045, 0.068],
          [side * x * 1.11, y - drop * 0.48 + wave, z - reach * 0.46, 0.046, 0.068],
          [side * x, y - drop * 0.78 + wave * 0.7, z - reach * 0.67, 0.037, 0.049],
          [side * x * 0.76, tipY - 0.018, end + 0.058, 0.017, 0.021],
          [side * x * 0.62, tipY + wave * 0.45 + 0.021, end, 0, 0],
        ],
        8,
        (_x, py, pz) => [
          honey,
          0.52 * (1 - smoothstep(py, y - drop - 0.075, y + 0.05)) +
            0.13 * smoothstep(pz, z - 0.18, z),
        ],
        { subdivisions: 3 },
      );
      // Fine, offset highlights ride along each main lock.
      if (flow > 0.4)
        hair.loft(
          silk,
          [
            [side * x * 0.67, y - 0.051, z + 0.008, 0.009, 0.014],
            [side * (x + 0.036), y - drop * 0.42 + wave, z - reach * 0.3, 0.012, 0.018],
            [side * (x + 0.053), y - drop * 0.71 + wave, z - reach * 0.53, 0.01, 0.015],
            [side * (x + 0.018), tipY - 0.029, end + 0.068, 0.007, 0.008],
            [side * x * 0.68, tipY + 0.015, end - 0.014, 0, 0],
          ],
          6,
          undefined,
          { subdivisions: 2 },
        );
    }
  }
  const mane = hair.attach(neck, [0, 0, 0]);
  mane.name = "Mane";
  return mane;
}

// Work along the nose axis, so the bridle follows the jaw through the
// whole nod. Keep the poll independent of the head's resting inclination.
function face(pivot: Group, stage: number) {
  const skull = new Pieces(),
    pupils = new Pieces();
  const slope = growth[stage]!.face;
  const foal = 1 - stage / 3;
  const nose = 0.333 - 0.081 * foal;
  skull.loft(
    ivory,
    [
      [0, 0, -0.168, 0, 0],
      [0, 0, -0.123, 0.094, 0.111],
      [0, 0, -0.044, 0.135, 0.151],
      [0, 0, 0.041, 0.132, 0.151],
      [0, 0, 0.105, 0.119, 0.132],
      [0, 0.007, 0.173, 0.088, 0.106],
      [0, 0.019, nose - 0.059, 0.076, 0.083],
      [0, 0.019, nose, 0.086, 0.084],
      [0, 0.023, nose + 0.043, 0.064, 0.058],
      [0, 0.024, nose + 0.059, 0, 0],
    ],
    20,
    (_x, _y, z) => ["#e1aea1", 0.86 * smoothstep(z, nose - 0.088, nose + 0.04)],
    { subdivisions: 4 },
  );
  skull.loft(
    "#e4baaf",
    [
      [0, -0.042, nose - 0.097, 0.049, 0.028],
      [0, -0.055, nose - 0.028, 0.068, 0.042],
      [0, -0.053, nose + 0.015, 0.066, 0.039],
      [0, -0.043, nose + 0.041, 0, 0],
    ],
    12,
  );
  if (stage === 3) bridle(skull);
  for (const i of sides) {
    // Flared nostrils, lower lip, and a short crease at each mouth corner.
    skull.ball(
      "#ad7161",
      [i * 0.062, 0.055, nose + 0.015],
      [0.022, 0.028, 0.035],
      [0.26, 0.36 * i, -0.43 * i],
    );
    skull.ball(
      "#4c302c",
      [i * 0.068, 0.058, nose + 0.021],
      [0.018, 0.023, 0.03],
      [0.26, 0.36 * i, -0.49 * i],
    );
    skull.loft(
      "#875951",
      [
        [i * 0.074, -0.019, nose - 0.055, 0, 0],
        [i * 0.074, -0.024, nose - 0.016, 0.003, 0.004],
        [i * 0.066, -0.027, nose + 0.009, 0.003, 0.004],
        [i * 0.049, -0.029, nose + 0.028, 0.002, 0.003],
        [0, -0.032, nose + 0.04, 0.001, 0.002],
      ],
      6,
    );
    const w = 0.042 + 0.009 * foal;
    // The lids close around the longitudinal axis of the eye. The outer
    // corner disappears into the cheek and the inner corner tapers forward.
    const turn: [number, number, number] = [0, -0.6 * i, 0.235 * i];
    skull.ball(
      "#e3cdb9",
      [i * 0.108, 0.068, 0.062],
      [0.019, 0.037 + 0.011 * foal, 0.051 + 0.007 * foal],
      [-0.71, turn[1], turn[2]],
    );
    pupils.ball("#382628", [i * 0.111, 0, 0], [0.019, 0.034 + foal * 0.014, w + 0.006], turn);
    pupils.ball("#110f1e", [i * 0.113, 0, 0.003], [0.018, 0.031 + foal * 0.012, w], turn);
    pupils.ball("#fffdf6", [i * 0.129, 0.011, -0.001], [0.006, 0.007, 0.007]);
  }
  const head = skull.attach(pivot, [0, 0, 0]);
  head.name = "Head";
  head.rotation.x = slope;
  const eyes = pupils.attach(head, [0, 0.069, 0.067]);
  eyes.rotation.x = -0.71;
  const ears = sides.map((i) => {
    const e = new Pieces();
    e.loft(
      ivory,
      [
        [0, 0, 0, 0.029, 0.021],
        [i * 0.007, 0.053, 0.002, 0.046, 0.03],
        [i * 0.017, 0.103, 0.015, 0.031, 0.019],
        [i * 0.027, 0.165, 0.053, 0, 0],
      ],
      10,
    );
    e.loft(
      "#996c60",
      [
        [i * 0.003, 0.022, 0.023, 0, 0],
        [i * 0.009, 0.061, 0.03, 0.027, 0.007],
        [i * 0.017, 0.099, 0.034, 0.018, 0.005],
        [i * 0.024, 0.143, 0.044, 0, 0],
      ],
      8,
      (_x, y) => ["#402b35", 1 - smoothstep(y, 0.044, 0.13)],
      { subdivisions: 2 },
    );
    const ear = e.attach(head, [i * 0.079, 0.065, -0.086]);
    ear.scale.y = 0.94 + 0.1 * foal;
    return ear;
  });
  const forelock = new Pieces();
  for (let j = 0; j < (stage === 0 ? 2 : 4); j++) {
    const x = (j - 1.5) * 0.024;
    forelock.loft(
      [flax, silk, "#f6c679", flax][j]!,
      [
        [x, 0.037, -0.134, 0.027, 0.039],
        [x - 0.017, 0.112, -0.113, 0.041, 0.049],
        [x * 0.94, 0.166, -0.048, 0.039, 0.042],
        [x + 0.021, 0.166, 0.01 + j * 0.008, 0.027, 0.022],
        [x + 0.05, 0.15, 0.069 + j * 0.007, 0.016, 0.012],
        [x + 0.052, 0.139 - 0.012 * j, 0.103 + 0.017 * sin(j * 2), 0, 0],
      ],
      8,
      (_x, y) => [honey, 0.47 * (1 - smoothstep(y, 0.07, 0.18))],
      { subdivisions: 3 },
    );
  }
  const fringe = forelock.attach(head, [0, 0, 0]);
  return { eyes, ears, fringe, slope };
}

function crest(body: Group, stage: number, accessory: number) {
  const { neck: stature, mane: flow } = growth[stage]!;
  const n = new Pieces();
  n.loft(
    ivory,
    [
      [0, -0.17, -0.034, 0.111, 0.131],
      [0, -0.055, -0.013, stage === 3 ? 0.228 : 0.198, 0.232],
      [0, 0.056, 0.016, stage === 3 ? 0.218 : 0.193, 0.236],
      [0, 0.206, 0.057, 0.176, 0.207],
      [0, 0.388, 0.082, 0.139, 0.178],
      [0, 0.534, 0.11, 0.122, 0.156],
      [0, 0.658, 0.173, 0.116, 0.138],
      [0, 0.718, 0.239, 0.105, 0.119],
      [0, 0.733, 0.316, 0.085, 0.084],
    ],
    18,
    (_x, y, z) => ["#ead7c6", 0.39 * smoothstep(y, 0.18, 0.54) * smoothstep(z, 0.17, 0.32)],
    { subdivisions: 3, neckSmoothing: 2 },
  );
  const { skin, bones } = articulate(
    n,
    [[0, 0, 0], [0, 0, 0], poll],
    (_, y) => smoothstep(y, -0.065, 0.197) + smoothstep(y, 0.49, 0.724),
    1.13,
  );
  skin.name = "Withers";
  skin.position.set(0, 0.074, 0.31);
  bones[0]!.scale.y = stature;
  body.add(skin);
  const neck = new Group();
  neck.position.copy(skin.position);
  neck.scale.y = stature;
  body.add(neck);
  if (stage !== 3 && accessory > 1) {
    const scarf = accessory === 3;
    n.ring(
      scarf ? "#f6535d" : "#23c0b8",
      [0, 0.306, 0.066],
      0.182,
      scarf ? 0.039 : 0.025,
      [1.38, 0, 0],
    );
    if (scarf)
      n.plume(
        "#e83e57",
        [0, 0.25, 0.244],
        [0, 0.156, 0.296],
        [0.055, 0.042, 0.232],
        0.089,
        0.42,
        [1, 0, 0],
      );
    n.ball("#ffc652", [0, 0.28, 0.255], [0.031, 0.039, 0.019]);
    neck.add(n.mesh());
  }
  const mane = neckMane(neck, flow);
  const head = new Group();
  head.position.set(...poll);
  const breadth = 1 + 0.123 * (1 - stage / 3);
  head.scale.set(breadth, breadth / stature, 0.915 + stage * 0.054);
  neck.add(head);
  const { eyes, ears, fringe, slope } = face(head, stage);
  function flex() {
    bones[1]!.quaternion.copy(neck.quaternion);
    bones[1]!.scale.y = stature;
    bones[2]!.position.copy(head.position).multiply(neck.scale).applyQuaternion(neck.quaternion);
    bones[2]!.quaternion.multiplyQuaternions(neck.quaternion, head.quaternion);
    bones[2]!.scale.y = stature;
  }
  return { head, neck, eyes, ears, mane, fringe, slope, flex, skeleton: skin.skeleton };
}

function flowingTail(body: Group, stage: number) {
  const { rump, tip } = growth[stage]!;
  const strands = new Pieces();
  const length = 0.29 + 0.49 * tip;
  // A shared S bend sweeps the hair down from the dock and back at the
  // ends. Vary the length and curl of individual locks within that flow.
  function lock(
    x: number,
    height: number,
    width: number,
    depth: number,
    reach: number,
    curl: number,
    color: string,
  ) {
    const end = length * reach;
    strands.loft(
      color,
      [
        [0, 0, 0, 0.048, 0.041],
        [x * 0.56, 0.043 + height * 0.39, -end * 0.186, width * 0.63, depth * 0.48],
        [x, 0.024 + height * 0.71, -length * 0.344, width * 0.89, depth * 0.79],
        [x * 1.05, -0.157 + height, -length * 0.495, width, depth],
        [x * 0.94, -0.343 + height * 0.81, -end * 0.54, width * 0.94, depth * 0.91],
        [x * 0.92, -0.533 + height * 0.82, -end * 0.662, width * 0.63, depth * 0.68],
        [x * 0.85, -0.661 + height + curl * 0.21, -end * 0.855, width * 0.35, depth * 0.33],
        [x * 0.56, -0.684 + height + curl * 1.19, -end, 0, 0],
      ],
      8,
      (_x, _y, z) => ["#b4642b", 0.27 * smoothstep(-z, end * 0.24, end)],
      { subdivisions: 3 },
    );
  }
  lock(0, 0, 0.111, 0.117, 1.066, 0.061, flax);
  lock(0, 0.089, 0.056, 0.04, 1.122, 0.052, silk);
  for (const i of sides) {
    lock(i * 0.088, -0.042, 0.068, 0.063, 1.076 + i * 0.048, 0.022 + i * 0.009, "#ebb064");
    lock(i * 0.104, 0.059, 0.046, 0.068, 1.009 - i * 0.024, 0.096 - i * 0.019, "#ffd792");
    if (stage > 0) {
      lock(i * 0.14, 0.017, 0.017, 0.028, 1.061 - i * 0.024, 0.081, silk);
      lock(i * 0.076, -0.101, 0.036, 0.035, 0.984 + i * 0.049, 0.018, "#eda764");
    }
  }
  const tail = new Group();
  tail.name = "Tail";
  tail.position.set(0, 0.104, -0.638 * rump);
  tail.scale.setScalar(0.636 + 0.119 * stage);
  body.add(tail);
  const { skin, bones } = articulate(
    strands,
    [
      [0, 0, 0],
      [0, 0.018, -length * 0.34],
      [0, -0.432, -length * 0.68],
    ],
    (_x, _y, z) => smoothstep(-z / length, 0.14, 0.57) + smoothstep(-z / length, 0.57, 0.96),
    1.32,
  );
  skin.name = "TailHair";
  tail.add(skin);
  const mid = bones[1]!,
    end = bones[2]!;
  const offset = end.position.clone().sub(mid.position);
  function bend() {
    end.position.copy(offset).applyQuaternion(mid.quaternion).add(mid.position);
  }
  return { tail, mid, tip: end, bend, skeleton: skin.skeleton };
}

function leg(body: Group, i: number, front: boolean, stage: number) {
  const { height, rump } = growth[stage]!;
  const coat = new Pieces(),
    hoof = new Pieces();
  const length = (height - 0.079) / 2 + (front ? 0.002 : 0.0095),
    z = front ? 0.358 : -0.47 * rump;
  // The forearm narrows into the carpus. The rear profile runs from
  // the broad thigh through the stifle to the backward-pointing hock.
  coat.loft(
    ivory,
    [
      [-0.048 * i, 0.17, 0, 0.056, 0.064],
      [-0.019 * i, 0.071, 0, front ? 0.106 : 0.122, front ? 0.137 : 0.189],
      [0, -0.155 * length, 0.006, front ? 0.105 : 0.116, front ? 0.116 : 0.183],
      [0, -0.382 * length, front ? 0.003 : 0.082, front ? 0.087 : 0.104, front ? 0.097 : 0.141],
      [0, -0.58 * length, front ? 0.007 : 0.064, front ? 0.066 : 0.077, front ? 0.073 : 0.107],
      [0, -0.82 * length, front ? 0.001 : -0.002, 0.048, front ? 0.049 : 0.064],
      [0, -length, front ? 0.001 : -0.014, 0.053, front ? 0.056 : 0.061],
      [0, -1.14 * length, -0.007, 0.04, 0.045],
      [0, -1.43 * length, -0.014, 0.038, 0.041],
      [0, -2 * length + 0.134, -0.021, 0.04, 0.044],
      [0, -2 * length + 0.089, -0.023, 0.055, 0.057],
      [0, -2 * length + 0.046, -0.011, 0.046, 0.05],
      [0, -2 * length - 0.019, 0, 0.042, 0.044],
    ],
    12,
    (_x, y) => ["#d8c8c3", 0.4 * (1 - smoothstep(y, -2 * length, -2 * length + 0.125))],
    { subdivisions: 3 },
  );
  if (stage === 3) {
    greave(coat, length);
    if (front) bracer(coat, i);
  }
  hoof.loft(
    stage === 3 ? "#eba646" : "#957567",
    [
      [0, 0.025, 0, 0.047, 0.046],
      [0, 0.003, 0.002, 0.054, 0.056],
      [0, -0.046, 0.015, 0.065, 0.069],
      [0, -0.063, 0.015, 0.069, 0.071],
      [0, -0.071, 0.015, 0.069, 0.07],
    ],
    12,
  );
  hoof.tube(
    stage === 3 ? "#a36129" : "#534346",
    [0, -0.073, 0.015],
    0.07,
    0.07,
    0.012,
    [0, 0, 0],
    12,
  );
  const { skin, bones } = articulate(
    coat,
    [
      [0, 0, 0],
      [0, 0, 0],
      [0, -length, 0],
    ],
    (_, y) => smoothstep(-y, -0.052, 0.46 * length) + smoothstep(-y / length, 0.69, 1.31),
    1.05,
  );
  skin.position.set(i * 0.124, 0, z);
  body.add(skin);
  const thigh = new Group(),
    shin = new Group();
  thigh.position.copy(skin.position);
  thigh.rotation.order = "ZXY";
  body.add(thigh);
  thigh.add(shin);
  const foot = hoof.attach(shin, [0, -length, 0]);
  const side = (front ? "Front" : "Rear") + (i > 0 ? "Left" : "Right");
  foot.name = side + "Hoof";
  skin.name = side + "Coat";
  function fit(span: number) {
    shin.position.y = foot.position.y = -span;
    const upper = bones[1]!,
      lower = bones[2]!;
    upper.position.subVectors(thigh.position, skin.position);
    upper.quaternion.copy(thigh.quaternion);
    lower.position.copy(shin.position).applyQuaternion(upper.quaternion).add(upper.position);
    lower.quaternion.multiplyQuaternions(upper.quaternion, shin.quaternion);
    upper.scale.y = lower.scale.y = span / length;
  }
  return { i, front, z, length, thigh, shin, foot, fit, skeleton: skin.skeleton };
}

export function pegasusRig(stage: number, accessory: number, mounted: boolean, size: number) {
  const root = new Group(),
    pivot = new Group();
  root.scale.setScalar(size);
  root.add(pivot);
  const { height } = growth[stage]!;
  const body = barrel(stage, accessory).attach(pivot, [0, height, 0]);
  const { head, neck, eyes, ears, mane, fringe, slope, flex, skeleton } = crest(
    body,
    stage,
    accessory,
  );
  const { tail, mid, tip, bend: bendTail, skeleton: tailSkin } = flowingTail(body, stage);
  const wings = sides.map((i) => featherWing(body, i, stage, growth[stage]!.pinions));
  const legs = sides.flatMap((i) => [leg(body, i, true, stage), leg(body, i, false, stage)]);
  const showHeart = petHeart(root, height + 1.154, 0.41);
  const gait = new GroundGait(height);
  const stroke = new FlightStroke();
  let air = 0,
    climb = 0;
  function animate(
    t: number,
    dt: number,
    { speed, sit, roll, happy, flight }: CatPose,
    flying = false,
  ) {
    const delta = Math.min(dt, 0.08);
    gait.advance(speed / root.scale.x, delta);
    const { pace, wave: phase, run } = gait;
    air = damp(air, (mounted ? flying : pace > 3.75) ? 1 : 0, 5, delta);
    const move = gait.moving * (1 - air),
      // The foal's short hind legs need less compression before its hocks reach the ground.
      rest = sit * (1 - air) * (1 - move) * Math.min(1, (height / 0.648) ** 2);
    const flap = stroke.advance(
      delta,
      4.92 + Math.min(1, pace * 0.161) * 1.24,
      air,
      mounted && flying,
      flight,
    );
    const { power, glide, dive } = stroke;
    // Lift the forearms when gaining altitude and ease back to a relaxed hover.
    climb = damp(climb, flying ? smoothstep(flight?.climb ?? 0, 0, 0.88) : 0, 6, delta);
    const breath = sin(2.427 * t),
      pulse = power * sin(flap - 0.42);
    const spin = 2 * PI * smoothstep(roll, 0, 1);
    pivot.rotation.z = spin;
    pivot.position.y = height * (1 - cos(spin));
    const y = height + 0.008 * breath + 0.5 * gait.bounce * (1 - air) - 0.172 * rest;
    body.position.y =
      y + air * (0.116 + 0.072 * pulse) + (happy < 0.69 ? 0.154 * Math.abs(sin(happy * 9.11)) : 0);
    body.rotation.x = 0.68 * gait.pitch * (1 - air) - 0.326 * rest + air * (0.022 - 0.065 * pulse);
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
    flex();
    eyes.scale.y =
      (1.05 - 0.1 * stage) * (1 - 0.96 * Math.max(0, 1 - Math.abs((t % 3.96) - 1.26) / 0.089));
    ears.forEach((ear, j) => {
      ear.rotation.x =
        -slope - 0.072 - 0.29 * move - 0.29 * air - 0.22 * Math.max(0, sin(4.83 * t + j)) ** 8;
      ear.rotation.z =
        (j === 0 ? 1 : -1) * (0.086 + (stage === 0 ? 0.58 : 0) + 0.116 * sin(2.19 * t + j));
    });
    mane.rotation.x = 0.038 * sin(3.21 * t) + 0.068 * move * sin(phase - 0.667) + air * 0.061;
    mane.rotation.z = 0.043 * sin(2.12 * t - 0.226);
    fringe.rotation.z = 0.082 * sin(3.15 * t) + 0.099 * move * cos(phase);
    tail.rotation.y = 0.328 * (1 - 0.63 * glide) * sin(t * 2.17) + move * 0.174 * sin(phase);
    tail.rotation.x =
      0.076 +
      0.08 * sin(t * 2.95) +
      move * (0.347 + 0.173 * sin(phase - 0.52)) +
      0.422 * air +
      0.115 * glide +
      0.744 * rest;
    mid.rotation.y = 0.19 * (1 - 0.63 * glide) * sin(t * 2.17 - 0.605);
    mid.rotation.x = 0.065 * sin(t * 2.95 - 0.856) + move * 0.092 * sin(phase - 1.12);
    bendTail();
    tip.rotation.y = 0.348 * (1 - 0.63 * glide) * sin(t * 2.17 - 1.34);
    tip.rotation.x =
      0.082 * sin(t * 2.95 - 1.684) +
      move * 0.124 * sin(phase - 1.32) +
      air * 0.082 * power * cos(flap);
    const pitch = body.rotation.x,
      yaw = body.rotation.y;
    // Let the chest rise first. Lead with the knees in a climb. In a
    // sprint draw the hooves under the chest and fold the hocks back.
    const foldAir = smoothstep(air, 0.23, 0.95);
    const tuck = stroke.legTuck;
    const foreLift = lerp(0.85 + 0.77 * climb, 0.96 + 0.28 * climb, tuck);
    const foreBend = lerp(1.35 + 0.56 * climb, 2.16, tuck) + 0.065 * pulse;
    for (const { i, front, z, length, thigh, shin, foot, fit } of legs) {
      const paw = gait.paw(front, i);
      const stride = paw.stride * (1 - air);
      const lift = paw.lift * (1 - air);
      const angle = paw.roll * (1 - air) * (front ? 0.55 : 1);
      // Rock over the rim of the shoe at push-off, then present the heel for landing.
      const rim = angle > 0 ? 0.085 : -0.055;
      const sole = 0.079 * body.scale.y;
      const clearance = height * lift * (front ? lerp(0.13, 0.19, run) : lerp(0.17, 0.26, run));
      const drop = y - clearance - sole * cos(angle) - rim * sin(angle);
      const target =
        z +
        stride +
        rest * (front ? 0.077 : 0.224) +
        (front ? 0.019 : -0.021) +
        sole * sin(angle) +
        rim * (1 - cos(angle));
      // Undo the spine's pitch, yaw and breathing before solving for the knee.
      const depth = target * cos(pitch) + drop * sin(pitch);
      // Keep the hind hooves outside the narrower track of the forelegs.
      const lateral = i * move * (front ? -0.025 : 0.149);
      const side = 0.124 * i + lateral;
      thigh.position.x = side * cos(yaw) - depth * sin(yaw) - lateral;
      thigh.position.z = z + 0.223 * stride;
      const forward = depth * cos(yaw) + side * sin(yaw) - thigh.position.z;
      const vertical = (drop * cos(pitch) - target * sin(pitch)) / body.scale.y;
      const spread = Math.atan2(lateral, vertical);
      thigh.rotation.z = spread;
      foot.rotation.z = -spread;
      const down = Math.hypot(vertical, lateral);
      const distance = Math.hypot(forward, down);
      const bend = softKnee(distance, length);
      // A planted foreleg bears weight almost straight. Allow flexion on
      // recovery and keep the full reach solver when lowering into a sit.
      const knee = front
        ? -lerp(0.055 + 0.045 * move, bend, Math.max(rest, 0.84 * lift))
        : lerp(bend, 0.22 + lift * 0.49, 0.72 * move);
      const hip = -Math.atan2(forward, down) + knee;
      thigh.rotation.x = lerp(
        hip,
        front ? -foreLift + i * 0.048 : 0.67 + 0.98 * tuck - i * 0.046,
        foldAir,
      );
      shin.rotation.x = lerp(-2 * knee, front ? foreBend : -0.5 - 0.93 * tuck, foldAir);
      fit(lerp(distance / (2 * cos(knee)), length, foldAir));
      foot.rotation.x = lerp(
        angle - pitch - hip + 2 * knee,
        front ? 0.27 + 0.13 * climb + 0.19 * tuck : -0.12 + 0.51 * tuck,
        foldAir,
      );
    }
    // Fold below the rider's boots, returning to the shoulder as the wings open.
    const saddleClearance = mounted ? (1 - air) * (1 - rest) : 0;
    for (const { i, wing, wrist, flex: tips } of wings) {
      wing.position.y = 0.135 - 0.204 * saddleClearance;
      wing.scale.setScalar(lerp(mounted ? 0.753 : 0.805, 1.26, air) * (0.505 + stage * 0.165));
      wing.rotation.set(
        -1.423 * (1 - air) - (0.102 + 0.98 * dive) * air,
        i * lerp(mounted ? 1.289 : 0.92, 0.128 + 0.1 * pulse + 0.143 * glide + 0.701 * dive, air),
        i *
          lerp(
            (mounted ? 0.327 : 0.819) +
              0.055 * breath +
              0.13 * rest +
              (mounted ? 0.045 : 0.1) * move * sin(phase),
            0.277 + 0.57 * power * sin(flap) - 0.124 * glide,
            air,
          ),
        "YZX",
      );
      // Fan the long feathers out of their overlapping resting position.
      wrist.scale.z = (0.55 + 0.15 * stage) * lerp(mounted ? 0.882 : 1.162, 1, air);
      wrist.rotation.z =
        i *
        lerp(
          (mounted ? 0.168 : 0.049) + 0.067 * sin(t * 2.4 - 0.79),
          0.066 + 0.459 * power * sin(flap - 0.94),
          air,
        );
      wrist.rotation.y =
        i *
        (0.141 -
          (mounted ? 0.024 : 0.074) * (1 - air) +
          0.163 * air * power * sin(flap - 0.487) +
          0.269 * dive);
      // Air pressure flexes the tips last. Let them settle when gliding.
      tips.rotation.z =
        i * (0.018 * sin(2.4 * t - 1.6) * (1 - air) - 0.197 * air * power * cos(flap - 0.94));
      tips.rotation.x = air * (0.15 * power * cos(flap - 0.82) + 0.044 * glide);
    }
    showHeart(t, happy);
  }
  animate(0, 0, { speed: 0, sit: 0, roll: 0, happy: Infinity });
  return {
    root,
    body,
    saddleHeight,
    animate,
    dispose() {
      skeleton.dispose();
      tailSkin.dispose();
      for (const leg of legs) leg.skeleton.dispose();
      for (const wing of wings) wing.skeleton.dispose();
      disposeParts(root);
    },
  };
}
