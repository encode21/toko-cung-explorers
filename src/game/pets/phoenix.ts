import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  MeshBasicMaterial,
  Vector3,
} from "three";
import { phoenixLightning } from "./phoenix-lightning";
import type { CatPose } from "./cat-rig";
import { FlightStroke } from "./flight-stroke";
import { articulate, Pieces, disposeParts, petHeart } from "./pieces";

type Point = [number, number, number];
const coal = "#20202a",
  raven = "#2c2c36",
  slate = "#393944",
  soot = "#10101e";
const gold = "#ffda42",
  sun = "#ffe66a",
  white = "#fffdb7";
const light = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const sides = [-1, 1];
// A downy hatchling, a fledgling with pin feathers, a rangy juvenile and a mature firebird.
const flightPlumage = [
  { breast: 0.299, neck: 0.33, crest: 0, length: 0.393, wing: 0.54, flame: "#ffba47" },
  { breast: 0.276, neck: 0.399, crest: 1, length: 0.726, wing: 0.748, flame: "#ff9b32" },
  { breast: 0.238, neck: 0.469, crest: 2, length: 1.117, wing: 0.901, flame: "#ff7b21" },
  { breast: 0.275, neck: 0.578, crest: 3, length: 1.71, wing: 1, flame: "#ffd42c" },
];

// Each feather is a curved, ridged blade. Split the two colours on a chevron so
// the luminous end meets the dark vane on both faces, even mid-upstroke.
class Plumage {
  dark = new Pieces();
  bright = new Pieces();

  feather(
    from: Point,
    bow: Point,
    to: Point,
    width: number,
    axis: Point,
    base: string,
    tip = gold,
    split = 0.63,
  ) {
    const a = new Vector3(...from),
      b = new Vector3(...bow),
      d = new Vector3(...to);
    const spine = d.clone().sub(a).normalize();
    const normal = spine
      .clone()
      .cross(new Vector3(...axis))
      .normalize();
    const wide = normal.clone().cross(spine);
    const v = new Vector3();
    const section = (bright: boolean) => {
      const points: number[] = [],
        index: number[] = [];
      for (let j = 0; j <= 4; j++) {
        for (let k = 0; k < 4; k++) {
          const edge = k % 2 === 0;
          const seam = split + (edge ? -0.049 : 0.059);
          const t = bright ? seam + ((1 - seam) * j) / 4 : (seam * j) / 4;
          const u = 1 - t;
          const w =
            width * (0.58 * u + 0.707 * Math.sin(Math.PI * t)) * (0.73 + 0.31 * u) + 0.00002;
          v.copy(a)
            .multiplyScalar(u * u)
            .addScaledVector(b, 2 * t * u)
            .addScaledVector(d, t * t);
          v.addScaledVector(edge ? wide : normal, w * (k < 2 ? 1 : -1) * (edge ? 1 : 0.27));
          points.push(v.x, v.y, v.z);
          const m = j * 4 + k,
            n = j * 4 + ((k + 1) % 4);
          if (j) index.push(m - 4, n - 4, m, n - 4, n, m);
        }
      }
      if (bright) index.push(16, 17, 18, 16, 18, 19);
      else index.push(0, 2, 1, 0, 3, 2);
      const g = new BufferGeometry();
      g.setAttribute("position", new Float32BufferAttribute(points, 3));
      g.setIndex(index);
      g.computeVertexNormals();
      if (bright && tip !== base) this.bright.geometry(g, tip);
      else this.dark.geometry(g, base);
    };
    section(false);
    section(true);
  }

  attach(parent: Group, at: Point) {
    const part = this.dark.attach(parent, at);
    part.add(this.bright.mesh(light));
    return part;
  }
}

function neckHeight(stage: number, mounted: boolean) {
  // Crouch into the wind so the rider can see above the crown.
  return flightPlumage[stage]!.neck - (mounted ? 0.091 : 0);
}

function breast(stage: number, accessory: number, mounted: boolean) {
  const feathers = new Plumage(),
    b = feathers.dark;
  const growth = stage / 3;
  const { breast } = flightPlumage[stage]!;
  const neck = neckHeight(stage, mounted);
  // A single envelope from the rump through the breast to the nape.
  // A short, rounded neck on the chick becomes an S-curve in flight.
  const front = 0.366 + 0.132 * growth;
  b.loft(
    coal,
    [
      [0, 0.079, -0.486 - 0.162 * growth, 0, 0],
      [0, 0.054, -0.362 - growth * 0.106, 0.144, 0.126],
      [0, 0.009, -0.211, 0.214, 0.217],
      [0, 0, 0.015, breast * 0.976, breast],
      [0, 0.037, 0.104 + 0.034 * growth, breast, breast + 0.01],
      [0, neck * 0.273, front - 0.192, 0.234, 0.225],
      [0, neck * 0.536, front - 0.103, 0.181, 0.184],
      [0, neck * 0.786, front - 0.049 + (mounted ? 0.026 : 0), 0.161, 0.156],
      [0, neck, front - 0.025 + (mounted ? 0.054 : 0), 0.139, 0.142],
      [0, neck + 0.082, front + 0.017 + (mounted ? 0.054 : 0), 0, 0],
    ],
    24,
  );
  // Scapular feathers drape over the shoulder and blend the folded wing into the back.
  for (const i of sides) {
    for (let j = 0; j < 3; j++) {
      const shade = j === 1 ? coal : raven;
      feathers.feather(
        [i * 0.143, 0.117 + 0.029 * j, 0.19],
        [i * (breast + 0.089 - j * 0.041), 0.134 + 0.073 * j, -0.029],
        [i * (0.18 - j * 0.033), 0.101 + 0.056 * j, -0.22 - j * 0.066],
        0.078,
        [i * 0.61, -1, 0],
        shade,
        shade,
      );
    }
    feathers.feather(
      [i * 0.077, 0.114, -0.174],
      [i * 0.135, 0.276, -0.338],
      [i * 0.109, 0.125, -0.49 - 0.184 * growth],
      0.104,
      [1, 0, 0],
      raven,
      raven,
    );
  }
  // Stagger the two collars so the gold tips form a continuous chevron.
  const rows = stage === 0 ? 1 : 2;
  for (let row = 0; row < rows; row++) {
    const top = row === 1;
    for (let j = -5; j <= 5; j++) {
      const a = j * 0.345,
        x = Math.sin(a),
        z = Math.cos(a);
      const h = neck * (top ? 0.822 : 0.489);
      const base = front - (top ? 0.058 : 0.109);
      const start = top ? 0.125 : 0.177;
      const radius = top ? 0.213 : breast + 0.035;
      const depth = (top ? 0.206 : 0.193) + growth * (top ? 0.062 : 0.153);
      const y = h - depth + (1 - z) * 0.101;
      feathers.feather(
        [start * x, h, base + start * z],
        [radius * x, h - depth * 0.47, base - 0.009 + (radius + 0.042) * z],
        [(radius + 0.008) * x, y, base - (top ? 0.031 : 0.101) + (radius + 0.034) * z],
        top ? 0.068 : 0.098,
        [z, 0, -x],
        j % 2 ? coal : raven,
        top ? sun : gold,
        top ? 0.718 : 0.658,
      );
    }
  }
  if (accessory > 1) {
    const red = accessory === 3;
    b.ring(
      red ? "#b62844" : "#22b6bb",
      [0, neck * 0.545, front - 0.106],
      0.239,
      red ? 0.026 : 0.02,
      [1.31, 0, 0],
    );
    b.box("#ad651d", [0, neck * 0.545 - 0.077, front + 0.171], [0.09, 0.09, 0.024], 0.008, [
      0,
      0,
      Math.PI / 4,
    ]);
    feathers.bright.box(
      red ? gold : white,
      [0, neck * 0.545 - 0.077, front + 0.187],
      [0.065, 0.065, 0.013],
      0,
      [0, 0, Math.PI / 4],
    );
  }
  if (mounted) {
    // The seat follows the rounded back. The top meets PetMount's rider anchor.
    b.loft(
      "#3a2631",
      [
        [0, 0.232, -0.315, 0.094, 0.043],
        [0, 0.226, -0.245, 0.192, 0.102],
        [0, 0.25, -0.074, 0.212, 0.102],
        [0, 0.247, 0.1, 0.175, 0.093],
        [0, 0.232, 0.177, 0.111, 0.03],
      ],
      16,
    );
    for (const i of sides) {
      b.plume(
        "#b77b20",
        [0.158 * i, 0.245, -0.275],
        [0.261 * i, 0.305, -0.092],
        [0.153 * i, 0.272, 0.155],
        0.028,
        0.66,
      );
      b.ball(gold, [0.193 * i, 0.234, 0.079], [0.032, 0.035, 0.034]);
    }
  }
  return feathers;
}

function crown(body: Group, stage: number, mounted: boolean) {
  const growth = stage / 3,
    chick = stage < 2;
  const plumageProfile = flightPlumage[stage]!;
  const b = new Pieces(),
    pupils = new Pieces();
  b.loft(
    coal,
    [
      [0, 0.003, -0.226, 0, 0],
      [0, 0, -0.153, 0.149, 0.149],
      [0, 0.004, -0.034, 0.198, 0.183],
      [0, -0.004, 0.093, 0.176, 0.157],
      [0, -0.026, 0.188, 0.109, 0.092],
      [0, -0.044, 0.228, 0, 0],
    ],
    24,
  );
  b.loft(chick ? "#f7ac28" : "#1a1922", [
    [0, -0.03, 0.127, 0.104, 0.071],
    [0, -0.032, 0.203, 0.096, 0.061],
    [0, -0.041, 0.25 + growth * 0.043, 0.056, 0.045],
    [0, -0.069, 0.255 + growth * 0.112, 0.029, 0.022],
    [0, -0.107 - growth * 0.011, 0.245 + growth * 0.121, 0, 0],
  ]);
  b.loft(chick ? "#ca6525" : raven, [
    [0, -0.068, 0.105, 0.077, 0.04],
    [0, -0.081, 0.181, 0.079, 0.038],
    [0, -0.088, 0.226 + growth * 0.044, 0.05, 0.023],
    [0, -0.071, 0.251 + growth * 0.083, 0, 0],
  ]);
  for (const i of sides) {
    if (chick) {
      pupils.ball(soot, [i * 0.118, 0, 0.144], [0.061, 0.075, 0.042], [0, 0.62 * i, 0]);
      pupils.ball("#ffffff", [i * 0.131, 0.031, 0.18], [0.019, 0.022, 0.017]);
      if (stage === 1)
        b.plume(
          gold,
          [0.082 * i, 0.073, 0.17],
          [i * 0.145, 0.116, 0.122],
          [i * 0.197, 0.061, 0.031],
          0.013,
          0.71,
        );
      else b.ball("#ed7e52", [i * 0.16, -0.063, 0.092], [0.032, 0.017, 0.038], [0, 0.81 * i, 0]);
    } else {
      b.ball(soot, [i * 0.139, 0.025, 0.126], [0.047, 0.049, 0.104], [0.4, -0.629 * i, 0]);
      pupils.ball("#ff9214", [i * 0.153, 0, 0.139], [0.04, 0.028, 0.089], [0.437, -0.636 * i, 0]);
      pupils.ball("#fff498", [i * 0.163, 0, 0.151], [0.038, 0.021, 0.074], [0.437, -0.635 * i, 0]);
      pupils.ball(
        "#ffffff",
        [i * 0.171, -0.002, 0.151],
        [0.036, 0.016, 0.039],
        [0.437, -0.635 * i, 0],
      );
      b.plume(
        slate,
        [i * 0.071, 0.035, 0.209],
        [i * 0.174, 0.087, 0.123],
        [i * 0.216, 0.144, -0.074],
        0.043,
        0.55,
      );
    }
  }
  const head = b.attach(body, [0, neckHeight(stage, mounted), 0.366 + 0.132 * growth]);
  const skullSize = [1.54, 1.265, 1.06, 1.018][stage]!;
  head.scale.set(skullSize, skullSize, 1.06);
  const eyes = pupils.attach(head, [0, 0.027, 0]);
  head.name = "Head";
  const crest = new Plumage();
  const reach = plumageProfile.crest;
  for (let j = -reach; j <= reach; j++) {
    const a = Math.abs(j);
    crest.feather(
      [j * 0.038, -0.021, 0.02],
      [j * 0.07, (stage === 0 ? 0.23 : 0.11) + 0.088 * growth, -0.09],
      [
        j * (0.061 + 0.018 * growth),
        [0.081, 0.268, 0.212, 0.346][stage]! - a * 0.068,
        [0.054, -0.127, -0.441, -0.396][stage]! - a * 0.041,
      ],
      0.087,
      [1, 0, 0],
      a === 0 ? slate : coal,
      a === 0 ? gold : a % 2 === 1 ? sun : plumageProfile.flame,
      stage === 3 ? 0.454 : 0.58,
    );
  }
  if (stage === 3)
    for (const i of sides) {
      crest.feather(
        [i * 0.042, -0.081, 0.076],
        [i * 0.096, 0.142, -0.082],
        [i * 0.125, 0.318, -0.258],
        0.072,
        [1, 0, 0],
        coal,
        coal,
      );
    }
  return { head, eyes, crest: crest.attach(head, [0, 0.132, 0.078]) };
}

function pinion(body: Group, i: number, stage: number) {
  const arm = new Plumage(),
    hand = new Plumage();
  // Broad secondaries sweep back from the humerus. The primaries fan out from a separate wrist.
  // A single flexible leading edge bridges the two feather fans at the wrist.
  const wristAt: Point = [i * 0.626, 0.048, -0.132];
  const leading = new Pieces();
  leading.loft(
    coal,
    [
      [-i * 0.09, 0.01, 0.015, 0, 0],
      [0, 0.01, -0.005, 0.133, 0.085],
      [i * 0.14, 0.022, -0.032, 0.198, 0.108],
      [i * 0.32, 0.043, -0.08, 0.219, 0.102],
      [i * 0.48, 0.052, -0.119, 0.196, 0.094],
      [i * 0.625, 0.048, -0.152, 0.178, 0.082],
      [i * 0.76, 0.051, -0.197, 0.174, 0.075],
      [i * 0.91, 0.055, -0.224, 0.124, 0.051],
      [i * 1.032, 0.06, -0.228, 0, 0],
    ],
    16,
  );
  const { skin, bones } = articulate(
    leading,
    [[0, 0, 0], wristAt],
    (x) => MathUtils.smoothstep(i * x, 0.417, 0.83),
    1.36,
  );
  for (let j = 0; j < 6; j++) {
    const x = 0.104 * j,
      f = j / 5;
    arm.feather(
      [i * x, 0, 0.018],
      [i * (x + 0.083), 0.015, -0.257],
      [i * (x + 0.181 + 0.072 * f), -0.043, -0.47 - 0.353 * f],
      0.139,
      [1, 0, 0],
      j % 2 ? coal : raven,
      j % 2 ? sun : gold,
      0.61,
    );
    arm.feather(
      [i * x, 0.051, 0.055],
      [i * (x + 0.026), 0.168, -0.086],
      [i * (x + 0.189), 0.039, -0.324 - 0.243 * f],
      0.134,
      [1, 0, 0],
      j % 2 ? raven : coal,
      j % 2 ? raven : coal,
    );
  }
  const count = 4 + stage;
  const reach = 0.369 + 0.309 * stage;
  for (let j = 0; j < count; j++) {
    const f = j / (count - 1),
      span = reach * (1 - 0.745 * f ** 1.49),
      sweep = f * (0.603 + stage * 0.127);
    hand.feather(
      [i * 0.005, 0, -0.198 * f],
      [i * span * 0.578, 0.039, 0.09 - 0.791 * sweep],
      [i * span, 0.127 - 0.205 * f, 0.199 - 1.097 * sweep],
      0.164,
      [0, 0, 1],
      j % 2 ? coal : raven,
      j % 2 ? sun : gold,
      0.658 - 0.078 * stage + 0.125 * f,
    );
    const shade = j % 3 === 0 ? raven : coal;
    hand.feather(
      [-i * 0.045, 0.023, -0.191 * f],
      [i * span * 0.271, 0.13, -0.361 * sweep],
      [i * (span * 0.596 - 0.045 * f), 0.118 - 0.095 * f, 0.153 - 0.842 * sweep],
      0.125,
      [0, 0, 1],
      shade,
      shade,
    );
  }
  const wing = arm.attach(body, [i * (stage === 0 ? 0.228 : 0.167), 0.082, 0.192]);
  wing.name = i > 0 ? "WingLeft" : "WingRight";
  wing.add(skin);
  const wrist = hand.attach(wing, wristAt);
  wrist.name = "Primaries";
  const spark = stage === 3 ? phoenixLightning(wrist, "Wing", i) : null;
  return { i, wing, wrist, spark, skin, carpal: bones[1]! };
}

function train(body: Group, stage: number) {
  const tails = [];
  const profile = flightPlumage[stage]!;
  for (const i of [0, -1, 1]) {
    const b = new Plumage();
    const length = profile.length * (i === 0 ? 1 : 0.818);
    if (stage === 3) {
      // A continuous flame with an arched spine and a curling, split tip.
      const plume = (offset: number, scale: number, width: number, color: string) => {
        const l = length * scale;
        b.bright.loft(
          color,
          [
            [0, 0, 0, 0.054, 0.053],
            [0.038 * i, 0.046, -0.18 * l, width * 0.63, width * 0.47],
            [0.113 * i, 0.014 + offset * 0.28, -0.37 * l, width, width * 0.65],
            [0.129 * i, -0.036 + offset * 0.65, -0.583 * l, width * 0.88, width * 0.44],
            [0.195 * i, 0.033 + offset, -0.829 * l, width * 0.398, width * 0.203],
            [0.158 * i, 0.153 + offset, -l, 0, 0],
          ],
          10,
        );
      };
      plume(i * 0.069, 1, i === 0 ? 0.134 : 0.091, i === 0 ? white : sun);
      plume(0.164 - i * 0.105, 0.742, 0.061, sun);
      b.feather(
        [0, 0, 0.041],
        [i * 0.083, 0.137, -0.21],
        [i * 0.171, 0.107, -0.531],
        0.108,
        [1, 0, 0],
        coal,
        gold,
        0.538,
      );
    } else {
      b.feather(
        [0, 0, 0],
        [i * 0.136, 0.191, -length * 0.508],
        [i * (0.084 + stage * 0.092), 0.042 + i * 0.086, -length],
        0.147,
        [1, 0, 0],
        coal,
        i ? gold : sun,
        0.265,
      );
      if (stage > 0)
        b.feather(
          [0, 0.046, 0.032],
          [i * 0.072, 0.159, -length * 0.258],
          [i * 0.188, 0.186, -length * 0.627],
          0.108,
          [1, 0, 0],
          raven,
          i ? gold : white,
          0.51,
        );
      b.feather(
        [0, 0.036, 0],
        [i * 0.109, 0.114, -length * 0.185],
        [i * 0.211, 0.161, -length * 0.358],
        0.098,
        [1, 0, 0],
        slate,
        slate,
      );
    }
    const tail = b.attach(body, [i * 0.062, 0.024, -0.354]);
    tail.name = "TailFeathers";
    tails.push({ tail, i });
  }
  return tails;
}

function talon(body: Group, i: number, stage: number) {
  const b = new Pieces(),
    foot = new Pieces();
  b.loft(
    coal,
    [
      [0, 0.108, 0.002, 0, 0],
      [0, 0.023, 0.01, 0.086, 0.1],
      [0, -0.057, 0.004, 0.094, 0.102],
      [0, -0.12, -0.018, 0.068, 0.064],
      [0, -0.163, -0.025, 0.047, 0.048],
      [0, -0.236, -0.014, 0.031, 0.034],
      [0, -0.295, 0.012, 0.041, 0.042],
      [0, -0.315, 0.015, 0.024, 0.028],
      [0, -0.32, 0.015, 0, 0],
    ],
    12,
    (_x, y) => [slate, MathUtils.smoothstep(-y, 0.101, 0.195)],
  );
  foot.loft(slate, [
    [0, 0.017, -0.041, 0, 0],
    [0, 0.018, 0.002, 0.043, 0.035],
    [0, 0.023, 0.042, 0.056, 0.024],
    [0, 0.018, 0.076, 0, 0],
  ]);
  for (const k of [-1, 0, 1]) {
    foot.plume(
      slate,
      [0, 0.021, 0],
      [0.062 * k, 0.037, 0.082],
      [0.067 * k, -0.008, 0.139 - 0.034 * Math.abs(k)],
      0.032,
      0.98,
    );
    foot.plume(
      soot,
      [0.062 * k, 0.012, 0.092 - 0.03 * Math.abs(k)],
      [0.073 * k, 0.008, 0.131 - 0.027 * Math.abs(k)],
      [0.069 * k, -0.026, 0.145 - 0.03 * Math.abs(k)],
      0.013,
      0.984,
    );
  }
  foot.plume(soot, [0, 0.023, 0], [0, 0.029, -0.072], [0, -0.024, -0.083], 0.026, 0.97);
  if (stage === 3)
    for (const k of [-1, 0, 1]) {
      b.plume(
        "#e49b31",
        [0.033 * k, -0.063, 0.052],
        [0.043 * k, -0.17, 0.031],
        [0.021 * k, -0.213, 0.008],
        0.025,
        0.79,
        [1, 0, 0],
      );
    }
  const leg = b.attach(body, [i * 0.107, -0.173, -0.017]);
  const toes = foot.attach(leg, [0, -0.3, 0.014]);
  return { leg, toes, i };
}

export function phoenixRig(stage: number, accessory: number, mounted: boolean, size: number) {
  const root = new Group(),
    pivot = new Group();
  root.scale.setScalar(size);
  root.add(pivot);
  const body = breast(stage, accessory, mounted).attach(pivot, [0, 0.5, 0]);
  const { head, eyes, crest } = crown(body, stage, mounted);
  if (mounted) {
    // Leave the rider room to lean without crossing the trailing crest.
    head.position.z += 0.054;
    crest.scale.set(0.93, 0.646, 0.77);
  }
  const wings = sides.map((i) => pinion(body, i, stage));
  const tail = train(body, stage);
  const tailBolt = stage === 3 ? phoenixLightning(tail[0]!.tail, "Tail") : null;
  const crownBolt = stage === 3 ? phoenixLightning(head, "Head") : null;
  const bodyBolt =
    stage === 3 ? phoenixLightning(body, "Body", 1, neckHeight(stage, mounted)) : null;
  const feet = sides.map((i) => talon(body, i, stage));
  const showHeart = petHeart(root, 1.957, 0.49);
  const stroke = new FlightStroke();
  let air = mounted ? 0 : 1,
    pace = 0,
    walk = 0;
  return {
    root,
    body,
    saddleHeight: 0.352,
    dispose() {
      for (const { skin } of wings) skin.skeleton.dispose();
      disposeParts(root);
    },
    animate(t: number, dt: number, { speed, sit, roll, happy, flight }: CatPose, flying = false) {
      showHeart(t, happy);
      const delta = Math.min(0.08, dt);
      air = MathUtils.damp(air, mounted ? Number(flying) : 1 - sit, 6, delta);
      pace = MathUtils.damp(pace, Math.abs(speed) / root.scale.x, 8, delta);
      const rush = Math.min(1, pace / 5),
        stride = Math.min(1, pace * 1.77) * (1 - air);
      const delight = happy < 1 ? Math.sin(happy * Math.PI) : 0;
      const phase = stroke.advance(
        delta,
        5.1 + (3 - stage) * 0.56 + rush * 1.62 + delight * 2,
        air,
        mounted && flying,
        flight,
      );
      const { glide, dive, power } = stroke;
      walk = (walk + delta * (4 + Math.min(15, pace * 3.66))) % (2 * Math.PI);
      // Unridden phoenixes still choose their own brief glides.
      const coast = rush * 0.69 * Math.max(0, Math.sin(t * 1.47)) ** 2;
      const amplitude = power * (1 - coast * (mounted && flight ? 1 - air : 1));
      const flap = Math.sin(phase) * amplitude,
        idle = Math.sin(2.14 * t);
      const rollAngle = MathUtils.smoothstep(roll, 0, 1) * Math.PI * 2;
      const tuck = Math.sin(rollAngle / 2) ** 2;
      pivot.rotation.z = rollAngle;
      pivot.position.y = (0.503 + 0.303 * air) * (1 - Math.cos(rollAngle)) + 0.562 * tuck;
      body.position.y =
        0.503 +
        0.004 * idle +
        air * (0.303 + 0.061 * amplitude * Math.cos(phase + 0.36)) +
        0.039 * stride * Math.sin(walk) ** 2 +
        0.109 * delight;
      body.rotation.x =
        air * (0.043 + 0.161 * rush + 0.04 * power * Math.sin(phase - 0.63)) - 0.051 * sit;
      body.rotation.z = 0.037 * stride * Math.sin(walk) + air * 0.018 * Math.sin(t * 1.81);
      head.rotation.y = (mounted ? 0.081 : 0.233) * Math.sin(1.303 * t) * (1 - 0.735 * rush);
      head.rotation.x = -body.rotation.x * 0.816 + 0.051 * idle + 0.029 * Math.sin(phase - 0.641);
      head.rotation.z = 0.057 * Math.sin(1.732 * t) + 0.136 * delight;
      eyes.scale.y = 1 - 0.958 * Math.max(0, 1 - Math.abs(((t + 0.6) % 4.01) - 1.2) / 0.091);
      crest.rotation.x = 0.075 * Math.sin(phase - 0.775) + 0.127 * rush;
      for (const { i, wing, wrist, spark, carpal } of wings) {
        const spread = air * (1 - 0.062 * rush) * (1 - tuck);
        wing.scale.setScalar(flightPlumage[stage]!.wing * (0.611 + 0.389 * spread));
        // Sweep the shoulder back on landing, lag the wrist behind the power stroke.
        wing.rotation.set(
          0.163 * (1 - air) - 1.16 * dive * air + 0.094 * air * power * Math.cos(phase),
          i *
            ((1 - spread) * 1.184 +
              air * (0.122 + 0.108 * power * Math.cos(phase) + 0.132 * glide + 0.596 * dive)),
          i * ((1 - air) * (-0.115 + 0.039 * idle) + spread * (0.155 + 0.548 * flap)),
          "YZX",
        );
        wrist.rotation.set(
          0.112 * power * Math.cos(phase - 0.67) * air,
          i *
            ((1 - spread) * 0.427 +
              spread * (0.168 + 0.185 * power * Math.cos(phase - 0.537) + 0.319 * dive)),
          i *
            ((1 - spread) * 0.149 + spread * (0.042 + 0.364 * amplitude * Math.sin(phase - 0.963))),
          "YZX",
        );
        carpal.quaternion.copy(wrist.quaternion);
        spark?.(t, (0.68 + 0.32 * air) * (1 - tuck));
      }
      crownBolt?.(t, 1 - tuck);
      bodyBolt?.(t, 1 - tuck);
      tailBolt?.(t, 1 - tuck);
      for (const { tail: part, i } of tail) {
        part.rotation.x =
          0.024 -
          air * 0.149 +
          0.102 * (1 - 0.7 * glide) * Math.sin(phase - 0.92 - i * 0.536) +
          0.032 * i -
          0.106 * rush;
        part.rotation.y =
          0.122 * (1 - 0.52 * glide) * Math.sin(2.184 * t + i * 0.563) + i * 0.027 * flap;
        part.rotation.z = 0.067 * i * idle;
      }
      for (const { leg, toes, i } of feet) {
        leg.rotation.x =
          air * (0.39 + 0.643 * rush + 0.063 * power * Math.sin(phase - 0.76 + i * 0.116)) +
          i * 0.571 * stride * Math.sin(walk);
        leg.position.y = -0.173 + 0.092 * stride * Math.max(0, i * Math.cos(walk));
        toes.rotation.x =
          air * (0.952 + 0.114 * flap) - (1 - air) * (leg.rotation.x + body.rotation.x);
      }
    },
  };
}
