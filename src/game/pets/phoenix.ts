import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  MeshBasicMaterial,
  Vector3,
} from "three";
import type { CatPose } from "./cat-rig";
import { Pieces, disposeParts, petHeart } from "./pieces";

type Point = [number, number, number];
const coal = "#191827",
  raven = "#2a293a",
  slate = "#383749",
  soot = "#10101e";
const gold = "#ffcd39",
  sun = "#ffe76a",
  white = "#fff5a2";
const light = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const sides = [-1, 1];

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

function breast(stage: number, accessory: number, mounted: boolean) {
  const feathers = new Plumage(),
    b = feathers.dark;
  const growth = stage / 3;
  b.loft(
    coal,
    [
      [0, 0.083, -0.615, 0, 0],
      [0, 0.046, -0.437, 0.138, 0.144],
      [0, 0.002, -0.219, 0.219, 0.224],
      [0, -0.009, 0.075, 0.267, 0.284],
      [0, 0.018, 0.271, 0.251, 0.272],
      [0, 0.061, 0.443, 0.174, 0.184],
      [0, 0.087, 0.501, 0, 0],
    ],
    16,
  );
  b.loft(
    raven,
    [
      [0, 0.013, 0.22, 0.223, 0.226],
      [0, 0.174, 0.323, 0.207, 0.223],
      [0, 0.321, 0.389, 0.159, 0.189],
      [0, 0.444, 0.441, 0.143, 0.157],
      [0, 0.49, 0.457, 0.098, 0.092],
    ],
    16,
  );
  // Two overlapping breast ruffs, short and soft on the hatchling.
  for (let layer = 0; layer < 2; layer++) {
    for (let j = -4; j <= 4; j++) {
      const a = j * 0.413,
        s = Math.sin(a),
        c = Math.cos(a),
        upper = layer === 1;
      const y = upper ? 0.373 : 0.185;
      const z = upper ? 0.392 : 0.28;
      const reach = upper ? 0.179 : 0.225;
      feathers.feather(
        [s * reach, y, z + c * reach],
        [s * (reach + 0.046), y - 0.124, z + c * (reach + 0.095)],
        [
          s * (reach + 0.062),
          y - (upper ? 0.144 : 0.178) - growth * 0.099 + 0.08 * (1 - c),
          z - 0.057 + c * (reach + 0.084),
        ],
        upper ? 0.071 : 0.093,
        [c, 0, -s],
        j % 2 === 0 ? coal : raven,
        upper ? sun : gold,
        upper ? 0.78 : 0.63,
      );
    }
  }
  if (accessory > 1) {
    const red = accessory === 3;
    b.ring(red ? "#b62844" : "#22b6bb", [0, 0.24, 0.363], 0.213, red ? 0.026 : 0.02, [1.31, 0, 0]);
    b.box("#ad651d", [0, 0.16, 0.607], [0.09, 0.09, 0.024], 0.008, [0, 0, Math.PI / 4]);
    feathers.bright.box(red ? gold : white, [0, 0.16, 0.623], [0.065, 0.065, 0.013], 0, [
      0,
      0,
      Math.PI / 4,
    ]);
  }
  if (mounted) {
    b.box("#803828", [0, 0.235, -0.072], [0.44, 0.132, 0.452], 0.051);
    b.box("#432939", [0, 0.303, -0.072], [0.413, 0.097, 0.439], 0.044);
    for (const i of sides) {
      b.box("#dba143", [i * 0.218, 0.231, -0.072], [0.04, 0.073, 0.444], 0.018);
      b.ball(gold, [i * 0.228, 0.243, 0.101], [0.035, 0.04, 0.046]);
    }
  }
  return feathers;
}

function crown(body: Group, stage: number) {
  const growth = stage / 3,
    chick = stage < 2;
  const plumage = new Plumage(),
    b = plumage.dark,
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
    16,
  );
  b.loft(chick ? "#f7ac28" : soot, [
    [0, -0.03, 0.127, 0.104, 0.071],
    [0, -0.032, 0.203, 0.096, 0.061],
    [0, -0.041, 0.25 + growth * 0.043, 0.056, 0.045],
    [0, -0.069, 0.255 + growth * 0.098, 0.029, 0.022],
    [0, -0.107, 0.245 + growth * 0.11, 0, 0],
  ]);
  b.ball(chick ? "#ca6525" : raven, [0, -0.081, 0.178], [0.083, 0.039, 0.094]);
  for (const i of sides) {
    if (chick) {
      pupils.ball(soot, [i * 0.118, 0, 0.144], [0.061, 0.075, 0.042], [0, 0.62 * i, 0]);
      pupils.ball("#ffffff", [i * 0.131, 0.031, 0.18], [0.019, 0.022, 0.017]);
      b.ball("#ed7e52", [i * 0.16, -0.063, 0.092], [0.032, 0.017, 0.038], [0, 0.81 * i, 0]);
    } else {
      b.ball(soot, [i * 0.139, 0.025, 0.126], [0.047, 0.056, 0.104], [0.4, -0.629 * i, 0]);
      pupils.ball("#ff9214", [i * 0.153, 0, 0.139], [0.038, 0.032, 0.084], [0.437, -0.636 * i, 0]);
      pupils.ball("#fff498", [i * 0.163, 0, 0.151], [0.035, 0.023, 0.066], [0.437, -0.635 * i, 0]);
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
    for (let j = 0; j < 4; j++) {
      const y = 0.094 - 0.064 * j;
      plumage.feather(
        [i * 0.121, y, 0.037],
        [i * (0.212 - j * 0.006), y + 0.023, -0.128],
        [i * (0.213 - j * 0.015), y + 0.102 - 0.043 * j, -0.204 - growth * (0.312 - 0.043 * j)],
        0.072,
        [0, 1, 0],
        j % 2 ? coal : raven,
        j % 2 ? gold : sun,
        0.605,
      );
    }
  }
  const head = plumage.attach(body, [0, 0.432 + 0.061 * growth, 0.438 + 0.06 * growth]);
  head.scale.setScalar(1.28 - 0.28 * growth);
  const eyes = pupils.attach(head, [0, 0.027, 0]);
  head.name = "Head";
  const crest = new Plumage();
  for (let j = -2; j <= 2; j++) {
    const a = Math.abs(j);
    crest.feather(
      [j * 0.038, -0.021, 0.02],
      [j * 0.067, 0.064 + 0.096 * growth, -0.118],
      [
        j * (0.063 + 0.042 * growth),
        0.09 + 0.24 * growth - a * 0.04,
        -0.17 - 0.231 * growth + a * 0.021,
      ],
      0.064,
      [1, 0, 0],
      a === 0 ? slate : coal,
      a === 1 ? sun : gold,
      0.58,
    );
  }
  return { head, eyes, crest: crest.attach(head, [0, 0.132, 0.078]) };
}

function pinion(body: Group, i: number, stage: number) {
  const arm = new Plumage(),
    hand = new Plumage();
  // Broad secondaries sweep back from the humerus. The primaries fan out from a separate wrist.
  arm.dark.ball(coal, [i * 0.336, 0.02, -0.088], [0.399, 0.098, 0.226], [0, i * 0.134, 0.104 * i]);
  for (let j = 0; j < 6; j++) {
    const x = 0.076 + j * 0.102;
    arm.feather(
      [i * x, 0, 0.02],
      [i * (x + 0.068), 0.044, -0.284],
      [i * (x + 0.19), -0.099, -0.587 - 0.062 * j],
      0.125,
      [1, 0, 0],
      j % 2 ? coal : raven,
      j % 2 ? sun : gold,
      0.788,
    );
    arm.feather(
      [i * (x - 0.014), 0.022, 0.047],
      [i * (x + 0.081), 0.156, -0.118],
      [i * (x + 0.207), 0.032, -0.494 - 0.032 * j],
      0.111,
      [1, 0, 0],
      raven,
      raven,
    );
  }
  const count = 4 + stage;
  for (let j = 0; j < count; j++) {
    const f = j / (count - 1);
    const span = (1 - 0.609 * f * f) * (0.634 + 0.18 * stage);
    hand.feather(
      [i * 0.013, 0.01, -0.248 * f],
      [i * span * 0.66, 0.073 - 0.065 * f, 0.058 - 0.815 * f],
      [i * span, 0.11 - 0.264 * f, 0.127 - 1.21 * f],
      0.146,
      [0, 0, 1],
      j % 2 ? coal : raven,
      j % 2 ? sun : gold,
      0.458 + 0.149 * f,
    );
    hand.feather(
      [i * -0.06, 0.023, -0.21 * f],
      [i * span * 0.334, 0.164, -0.365 * f],
      [i * span * 0.562, 0.101 - 0.115 * f, 0.054 - 0.739 * f],
      0.099,
      [0, 0, 1],
      j % 2 ? slate : raven,
      j % 2 ? slate : raven,
    );
  }
  const wing = arm.attach(body, [i * 0.167, 0.11, 0.192]);
  wing.name = i > 0 ? "WingLeft" : "WingRight";
  const wrist = hand.attach(wing, [i * 0.626, 0.048, -0.132]);
  wrist.name = "Primaries";
  const arc = new Pieces();
  for (let j = 0; j < 7; j++) {
    const vertex = (k: number): Point => [
      i * (0.028 + 0.103 * k),
      0.08 + 0.063 * Math.sin(2.86 * k),
      0.125 + 0.072 * Math.sin(4 * k),
    ];
    arc.plume(j % 2 ? white : sun, vertex(j), vertex(j + 0.59), vertex(j + 1), 0.006, 0.94);
  }
  const spark = new Group();
  spark.add(arc.mesh(light));
  wrist.add(spark);
  return { i, wing, wrist, spark };
}

function train(body: Group, stage: number) {
  const tails = [];
  for (const i of [0, -1, 1]) {
    const b = new Plumage();
    const length = (0.692 + 0.301 * stage) * (i === 0 ? 1 : 0.818);
    b.feather(
      [0, 0, 0],
      [i * 0.136, 0.191, -length * 0.508],
      [i * 0.36, 0.042 + i * 0.086, -length],
      0.147,
      [1, 0, 0],
      coal,
      i ? gold : sun,
      0.265,
    );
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
    const tail = b.attach(body, [i * 0.062, 0.024, -0.354]);
    tail.name = "TailFeathers";
    tails.push({ tail, i });
  }
  return tails;
}

function talon(body: Group, i: number) {
  const b = new Pieces(),
    foot = new Pieces();
  b.ball(coal, [0, -0.055, 0], [0.091, 0.123, 0.108]);
  b.loft(
    slate,
    [
      [0, -0.083, 0, 0.05, 0.06],
      [0, -0.148, -0.04, 0.043, 0.045],
      [0, -0.236, -0.014, 0.031, 0.034],
      [0, -0.31, 0.014, 0.033, 0.035],
    ],
    8,
  );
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
  const { head, eyes, crest } = crown(body, stage);
  if (mounted) {
    // Leave the rider room to lean without crossing the trailing crest.
    head.position.z += 0.051;
    crest.scale.z = 0.81;
  }
  const wings = sides.map((i) => pinion(body, i, stage));
  const tail = train(body, stage);
  const feet = sides.map((i) => talon(body, i));
  const showHeart = petHeart(root, 1.957, 0.49);
  let air = mounted ? 0 : 1,
    phase = 0,
    pace = 0,
    walk = 0;
  return {
    root,
    body,
    saddleHeight: 0.352,
    dispose: () => disposeParts(root),
    animate(t: number, dt: number, { speed, sit, roll, happy }: CatPose, flying = false) {
      showHeart(t, happy);
      const delta = Math.min(0.08, dt);
      air = MathUtils.damp(air, mounted ? Number(flying) : 1 - sit, 6, delta);
      pace = MathUtils.damp(pace, Math.abs(speed) / root.scale.x, 8, delta);
      const rush = Math.min(1, pace / 5),
        stride = Math.min(1, pace * 1.77) * (1 - air);
      const delight = happy < 1 ? Math.sin(happy * Math.PI) : 0;
      phase =
        (phase + delta * (5.1 + (3 - stage) * 0.56 + rush * 1.62 + delight * 2)) % (2 * Math.PI);
      walk = (walk + delta * (4 + Math.min(15, pace * 3.66))) % (2 * Math.PI);
      const glide = rush * 0.69 * Math.max(0, Math.sin(t * 1.47)) ** 2;
      const flap = Math.sin(phase) * (1 - glide),
        idle = Math.sin(2.14 * t);
      const rollAngle = MathUtils.smoothstep(roll, 0, 1) * Math.PI * 2;
      const tuck = Math.sin(rollAngle / 2) ** 2;
      pivot.rotation.z = rollAngle;
      pivot.position.y = (0.503 + 0.303 * air) * (1 - Math.cos(rollAngle)) + 0.562 * tuck;
      body.position.y =
        0.503 +
        0.004 * idle +
        air * (0.303 + 0.061 * (1 - glide) * Math.cos(phase + 0.36)) +
        0.039 * stride * Math.sin(walk) ** 2 +
        0.109 * delight;
      body.rotation.x = air * (0.043 + 0.161 * rush + 0.04 * Math.sin(phase - 0.63)) - 0.051 * sit;
      body.rotation.z = 0.037 * stride * Math.sin(walk) + air * 0.018 * Math.sin(t * 1.81);
      head.rotation.y = (mounted ? 0.081 : 0.233) * Math.sin(1.303 * t) * (1 - 0.735 * rush);
      head.rotation.x = -body.rotation.x * 0.816 + 0.051 * idle + 0.029 * Math.sin(phase - 0.641);
      head.rotation.z = 0.057 * Math.sin(1.732 * t) + 0.136 * delight;
      eyes.scale.y = 1 - 0.958 * Math.max(0, 1 - Math.abs(((t + 0.6) % 4.01) - 1.2) / 0.091);
      crest.rotation.x = 0.075 * Math.sin(phase - 0.775) + 0.127 * rush;
      for (const { i, wing, wrist, spark } of wings) {
        const spread = air * (1 - 0.062 * rush) * (1 - tuck);
        wing.scale.setScalar((0.73 + 0.09 * stage) * (0.611 + 0.389 * spread));
        // Sweep the shoulder back on landing, lag the wrist behind the power stroke.
        wing.rotation.set(
          0.163 * (1 - air) + 0.094 * air * Math.cos(phase),
          i * ((1 - spread) * 1.184 + air * (0.122 + 0.108 * Math.cos(phase))),
          i * ((1 - air) * (-0.115 + 0.039 * idle) + spread * (0.233 + 0.515 * flap)),
          "YZX",
        );
        wrist.rotation.set(
          0.112 * Math.cos(phase - 0.67) * air,
          i * ((1 - spread) * 0.427 + spread * (0.168 + 0.185 * Math.cos(phase - 0.537))),
          i *
            ((1 - spread) * 0.149 +
              spread * (0.024 + 0.337 * (1 - glide) * Math.sin(phase - 0.963))),
          "YZX",
        );
        const pulse = Math.max(0, Math.sin(t * 2.9 + 0.26 * i) - 0.59) / 0.41;
        spark.visible = stage === 3 && pulse > 0.055 && air > 0.54;
        if (spark.visible) {
          spark.position.z = 0.13 + 0.021 * Math.sin(t * 13);
          spark.scale.set(1, pulse, 0.59 + pulse * 0.41);
        }
      }
      for (const { tail: part, i } of tail) {
        part.rotation.x =
          0.043 + 0.12 * Math.sin(phase - 0.92 - i * 0.536) + 0.062 * i - 0.176 * rush;
        part.rotation.y = 0.112 * Math.sin(2.184 * t + i * 0.563) + i * 0.034 * flap;
        part.rotation.z = 0.067 * i * idle;
      }
      for (const { leg, toes, i } of feet) {
        leg.rotation.x =
          air * (0.39 + 0.643 * rush + 0.063 * Math.sin(phase - 0.76 + i * 0.116)) +
          i * 0.571 * stride * Math.sin(walk);
        leg.position.y = -0.173 + 0.092 * stride * Math.max(0, i * Math.cos(walk));
        toes.rotation.x =
          air * (0.952 + 0.114 * flap) - (1 - air) * (leg.rotation.x + body.rotation.x);
      }
    },
  };
}
