import { BufferAttribute, Group, MeshBasicMaterial } from "three";
import { Pieces } from "./pieces";

const red = "#bd282b",
  mane = "#86192a",
  dark = "#611228",
  gold = "#ffbd43",
  honey = "#ffe190",
  ink = "#28152b";
const whiskerLight = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });

function antler(b: Pieces, s: number, stage: number) {
  if (stage === 0) {
    b.ball(gold, [s * 0.18, 0.281, -0.038], [0.074, 0.103, 0.08], [-0.53, 0, -s * 0.197]);
    return;
  }
  const age = stage / 3;
  const h = 0.55 + age * 0.45;
  b.loft(
    gold,
    [
      [0.156 * s, 0.203, 0, 0.069, 0.063],
      [0.225 * s, 0.246 + 0.094 * h, -0.098, 0.084, 0.086],
      [0.263 * s, 0.246 + 0.233 * h, -0.184, 0.063, 0.066],
      [0.302 * s, 0.246 + 0.356 * h, -0.312 * h, 0.05, 0.052],
      [0.32 * s, 0.246 + 0.513 * h, -0.38 * h, 0.04, 0.04],
      [0.368 * s, 0.246 + 0.633 * h, -0.471 * h, 0.024, 0.025],
      [0.381 * s, 0.246 + 0.729 * h, -0.488 * h, 0, 0],
    ],
    8,
  );
  if (stage > 1)
    b.loft(
      gold,
      [
        [0.251 * s, 0.246 + 0.206 * h, -0.177, 0.044, 0.044],
        [0.36 * s, 0.246 + 0.251 * h, -0.26 * h, 0.046, 0.049],
        [0.467 * s, 0.246 + 0.262 * h, -0.4 * h, 0.029, 0.03],
        [0.507 * s, 0.246 + 0.354 * h, -0.461 * h, 0, 0],
      ],
      7,
    );
  if (stage === 3)
    b.loft(
      gold,
      [
        [0.317 * s, 0.246 + 0.467 * h, -0.367 * h, 0.034, 0.036],
        [0.394 * s, 0.246 + 0.479 * h, -0.474 * h, 0.034, 0.035],
        [0.467 * s, 0.246 + 0.52 * h, -0.575 * h, 0.024, 0.024],
        [0.489 * s, 0.246 + 0.61 * h, -0.619 * h, 0, 0],
      ],
      7,
    );
}

function face(b: Pieces, eyes: Pieces, s: number, stage: number) {
  // Each eye looks partway forward. Keep the black rim visible beneath the swept brow.
  const young = 1 - stage / 3;
  const size = 1 + 0.13 * young;
  const turn = 0.804 * s;
  const tilt = (0.49 - young * 0.46) * s;
  function oval(c: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    eyes.ball(c, [s * x, y, z], [w * size, h * (0.94 + young * 0.63), d], [0, turn, tilt]);
  }
  oval(ink, 0.226, 0, 0.236, 0.151, 0.084, 0.041);
  oval("#bdfff5", 0.234, 0, 0.241, 0.133, 0.073, 0.041);
  oval("#13849b", 0.236, -0.006, 0.273, 0.093, 0.072, 0.027);
  oval("#42e0d4", 0.242, -0.019, 0.278, 0.072, 0.052, 0.023);
  oval("#081934", 0.239, -0.006, 0.286, 0.025 + young * 0.043, 0.061, 0.026);
  oval("#fffce8", 0.235, -0.004, 0.321, 0.015, 0.015, 0.014);
  if (stage > 0)
    b.plume(
      gold,
      [s * 0.13, 0.013 + 0.086 * young, 0.375],
      [s * 0.306, 0.125, 0.31],
      [s * 0.412, 0.252, -0.148],
      0.054,
      0.8,
    );
  if (stage === 3)
    b.plume(
      gold,
      [s * 0.138, 0.024, 0.369],
      [s * 0.211, 0.114, 0.336],
      [s * 0.228, 0.204, 0.249],
      0.051,
      0.82,
      [1, 0, 0],
    );
  if (stage >= 2)
    b.plume(
      gold,
      [s * 0.236, 0.074, 0.29],
      [s * 0.304, 0.153, 0.214],
      [s * 0.303, 0.231, 0.123],
      0.039,
    );
  b.plume(
    gold,
    [s * 0.21, -0.096, 0.233],
    [s * 0.356, -0.064, 0.133],
    [s * 0.38, 0.033, 0.008],
    0.026,
  );
  if (stage >= 2)
    b.plume(
      gold,
      [s * 0.307, -0.065, 0.142],
      [s * 0.35, -0.099, 0.121],
      [s * 0.4, -0.035, 0.036],
      0.018,
    );
  b.ball("#ca3032", [s * 0.112, -0.056, 0.675], [0.087, 0.082, 0.09]);
  b.ball(dark, [s * 0.126, -0.011, 0.732], [0.042, 0.019, 0.022], [-0.5, s * 0.22, s * 0.24]);
  if (stage > 0)
    b.tube(
      "#fff4d7",
      [0.119 * s, -0.2, 0.586],
      0.03,
      0.003,
      0.069 + stage * 0.019,
      [0.21, 0, s * 0.09],
      7,
    );
  if (stage >= 2)
    b.tube(honey, [0.15 * s, -0.164, 0.421], 0.023, 0.002, 0.077, [0.12, 0, s * 0.092], 6);
}

function skull(b: Pieces, eyes: Pieces, stage: number) {
  b.loft(
    red,
    [
      [0, 0.025, -0.297, 0, 0],
      [0, 0.029, -0.202, 0.235, 0.217],
      [0, 0.001, -0.06, 0.344, 0.303],
      [0, 0.023, 0.086, 0.332, 0.27],
      [0, 0.021, 0.201, 0.269, 0.224],
      [0, -0.018, 0.316, 0.185, 0.158],
      [0, -0.04, 0.445, 0.152, 0.125],
      [0, -0.071, 0.578, 0.134, 0.116],
      [0, -0.079, 0.686, 0.17, 0.122],
      [0, -0.095, 0.744, 0.142, 0.087],
      [0, -0.101, 0.786, 0, 0],
    ],
    16,
  );
  // Angular ruff behind the cheek, layered from the lower jaw up to the ears.
  for (const s of [-1, 1]) {
    for (let j = 0; j < 1 + stage * 2; j++) {
      const y = (j - stage) * 0.078;
      const flare = 0.305 + 0.04 * stage * Math.cos(y * 6.6);
      b.plume(
        j % 2 ? "#a01a28" : mane,
        [s * 0.143, y, 0.135],
        [s * flare, y - 0.03, -0.107],
        [s * (flare - 0.048), y * 1.84, -0.215 - 0.061 * stage - 0.025 * j],
        0.111,
        0.77,
      );
    }
    b.plume(
      red,
      [s * 0.195, 0.082, -0.086],
      [s * 0.408, 0.234, -0.199],
      [s * 0.502, 0.309, -0.381],
      0.098,
    );
    b.plume(
      gold,
      [s * 0.245, 0.115, -0.088],
      [s * 0.416, 0.247, -0.171],
      [s * 0.484, 0.298, -0.339],
      0.049,
    );
    antler(b, s, stage);
    face(b, eyes, s, stage);
  }
  for (let j = 0; j < stage; j++) {
    b.plume(
      j === 1 ? dark : mane,
      [0, 0.084 + j * 0.074, 0.386 - j * 0.164],
      [0, 0.311 + j * 0.037, 0.209 - j * 0.14],
      [0, 0.375 + j * 0.024, 0.112 - j * 0.239],
      0.091,
      0.74,
      [1, 0, 0],
    );
  }
}

function lowerJaw(head: Group, stage: number) {
  const b = new Pieces();
  b.loft(
    red,
    [
      [0, -0.038, -0.104, 0, 0],
      [0, -0.043, 0, 0.188, 0.066],
      [0, -0.065, 0.17, 0.155, 0.05],
      [0, -0.091, 0.373, 0.138, 0.051],
      [0, -0.092, 0.511, 0.135, 0.058],
      [0, -0.088, 0.553, 0, 0],
    ],
    10,
  );
  b.ball(dark, [0, -0.04, 0.298], [0.149, 0.054, 0.229], [0.09, 0, 0]);
  b.ball("#f16369", [0, -0.044, 0.403], [0.102, 0.02, 0.112]);
  for (const s of [-1, 1])
    if (stage >= 2)
      b.tube("#fff4d7", [s * 0.145, -0.041, 0.335], 0.002, 0.023, 0.101, [-0.11, 0, s * -0.118], 7);
  const jaw = b.attach(head, [0, -0.135, 0.16]);
  for (const s of [-1, 0, 1])
    b.plume(
      s ? mane : dark,
      [s * 0.039, 0, 0],
      [s * 0.099, -0.084, -0.053],
      [s * 0.105, -0.131 - (s ? 0 : 0.094), -0.285 + Math.abs(s) * 0.096],
      0.056,
      0.82,
      [1, 0, 0],
    );
  const beard = b.attach(jaw, [0, -0.133, 0.449]);
  beard.visible = stage > 0;
  beard.scale.setScalar(stage === 0 ? 1 : stage / 3);
  return { jaw, beard };
}

// Use two phase-shifted bends so the wave runs down the whiskers without rebuilding tubes.
function whiskers(head: Group, stage: number) {
  const b = new Pieces();
  for (const s of [-1, 1]) {
    b.loft(
      "#ffdc67",
      [
        [0.115 * s, -0.148, 0.69, 0.018, 0.018],
        [0.246 * s, -0.226, 0.728, 0.014, 0.014],
        [0.461 * s, -0.317, 0.616, 0.012, 0.012],
        [0.581 * s, -0.306, 0.281, 0.012, 0.012],
        [0.608 * s, -0.126, -0.083, 0.0105, 0.0105],
        [0.577 * s, 0.16, -0.336, 0.0105, 0.0105],
        [0.607 * s, 0.272, -0.594, 0.008, 0.008],
        [0.684 * s, 0.248, -0.755, 0, 0],
      ],
      6,
    );
  }
  const streamers = b.mesh(whiskerLight);
  const geometry = streamers.geometry;
  // Keep the root on the lip as the whiskers grow past the ear.
  streamers.scale.z = 0.21 + stage * 0.263;
  streamers.scale.y = 0.49 + stage * 0.17;
  streamers.position.set(0, -0.148 * (1 - streamers.scale.y), 0.69 * (1 - streamers.scale.z));
  const points = geometry.getAttribute("position");
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [0, Math.PI / 2].map((phase) => {
    const bends = new Float32Array(points.count * 3);
    for (let j = 0; j < points.count; j++) {
      const s = Math.sign(points.getX(j));
      const u = Math.max(0, (0.69 - points.getZ(j)) / 1.445);
      const a = phase - 4.81 * u + s * 0.34;
      bends[3 * j] = s * 0.085 * u * Math.cos(a);
      bends[3 * j + 1] = 0.139 * u * Math.sin(a);
    }
    return new BufferAttribute(bends, 3);
  });
  streamers.updateMorphTargets();
  head.add(streamers);
  return streamers.morphTargetInfluences!;
}

export function redDragonHead(parent: Group, stage: number) {
  const frame = new Pieces(),
    iris = new Pieces();
  skull(frame, iris, stage);
  const head = frame.attach(parent, [0, 0, 0]);
  const eyes = iris.attach(head, [0, 0.038, 0]);
  const { jaw, beard } = lowerJaw(head, stage);
  const silk = whiskers(head, stage);
  const young = 1 - stage / 3;
  head.scale.set(1 + 0.19 * young, 1 + 0.17 * young, 1 - 0.38 * young);
  return {
    head,
    animate(t: number, movement: number, happy: number) {
      const breath = Math.sin(2.42 * t);
      const grin = happy < 1.5 ? Math.sin((Math.PI * happy) / 1.5) : 0;
      const close = Math.max(0, Math.cos(1.69 * t + 1.05)) ** 120;
      eyes.scale.y = 1 - 0.978 * close;
      jaw.rotation.x = 0.03 + 0.022 * breath + 0.085 * movement + 0.193 * grin;
      beard.rotation.x = 0.085 * breath + 0.151 * movement;
      beard.rotation.y = 0.131 * Math.sin(2.17 * t - 0.54);
      const phase = 2.49 * t + 0.21 * Math.sin(t);
      const strength = 0.64 + 0.35 * movement;
      silk[0] = strength * Math.cos(phase);
      silk[1] = strength * Math.sin(phase);
    },
  };
}
