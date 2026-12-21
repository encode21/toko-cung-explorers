import {
  type PlantModel,
  type PlantMesh,
  type Point,
  radial,
  turn,
  jade,
  twig,
  ivory,
  soil,
} from "./plant-geometry";

const origin: Point = [0, 0, 0];
const loam = "#825035",
  straw = "#e4b270",
  grass = "#79b639";
const tulips = {
  rose: ["#fd71a2", "#a36cdd", "#ffd861"],
  sage: ["#569cff", "#ffb628", "#a984fa"],
  cream: ["#ff4142", "#ffd333", "#fff2dc"],
};

export function pitcher(p: PlantMesh, hex: string) {
  p.pot(
    origin,
    [
      [0, 0.23],
      [0.046, 0.258],
      [0.18, 0.3],
      [0.34, 0.25],
      [0.39, 0.19],
      [0.51, 0.23],
      [0.53, 0.19],
    ],
    hex,
  );
  const handle = (i: number): Point => [
    0.217 + 0.184 * Math.sin((i * Math.PI) / 8),
    0.318 + 0.139 * Math.cos((i * Math.PI) / 8),
    0,
  ];
  for (let j = 0; j < 8; j++) p.rod(handle(j), handle(j + 1), 0.033, hex);
  p.pot(
    [0, 0.051, 0],
    [
      [0, 0.26],
      [0.035, 0.278],
    ],
    ivory,
    1,
    14,
    hex,
  );
}

function tulip(p: PlantMesh, at: Point, h: number, a: number, col: string) {
  const head = radial(at, a, 0.16 * h, h * 0.79);
  p.rod(at, head, 0.024, twig, 0.018, 5);
  for (const s of [-1, 1])
    p.leaf(
      at,
      a + s * 1.24,
      h * 0.215,
      h * (s > 0 ? 0.71 : 0.52),
      0.069,
      s > 0 ? "#5dad38" : "#8bca42",
      0.048,
    );
  p.blob(head, 0.109, 0.136, 0.105, col, true);
  for (let i = 0; i < 4; i++)
    p.leaf(radial(head, a + i * 1.57, 0.075, -0.06), a + i * 1.57, 0.023, 0.193, 0.059, col);
}
function bouquet(color: keyof typeof tulips, shape: "jug" | "basket" | "bed"): PlantModel {
  return (p) => {
    const colors = tulips[color];
    if (shape === "jug") {
      pitcher(p, { rose: "#f799ac", sage: "#88be99", cream: "#ffdf9c" }[color]);
      for (let i = 0; i < 6; i++)
        tulip(p, radial([0, 0.49, 0], i * 2.4, 0.13), 0.47 + i * 0.044, i * 2.4, colors[i % 2]!);
      return;
    }
    if (shape === "basket") {
      for (let i = 0; i < 5; i++)
        p.pot(
          [0, 0.058 * i, 0],
          [
            [0, 0.66 + i * 0.044],
            [0.046, 0.688 + i * 0.044],
            [0.064, 0.65 + i * 0.044],
          ],
          i % 2 ? "#c18850" : straw,
          0.58,
          24,
        );
      for (let i = 0; i < 24; i++) {
        const a = (i * turn) / 24;
        p.rod(
          [0.665 * Math.sin(a), 0.01, 0.387 * Math.cos(a)],
          [0.845 * Math.sin(a), 0.29, 0.49 * Math.cos(a)],
          0.021,
          straw,
          0.021,
          4,
        );
      }
      for (let i = 0; i < 12; i++)
        tulip(
          p,
          [((i % 4) - 1.5) * 0.316, 0.28, (Math.floor(i / 4) - 1) * 0.26],
          0.55 + 0.08 * Math.cos(i),
          i * 2.4,
          colors[(i + Math.floor(i / 4)) % 3]!,
        );
    } else {
      p.box([0, 0.144, 0], 1.6, 0.28, 1.6, soil);
      for (let k = 0; k < 4; k++)
        for (let i = 0; i < 6; i++) {
          const a = (k * Math.PI) / 2;
          const q = radial(
            radial([0, 0.154, 0], a, 0.862),
            a + Math.PI / 2,
            (i - 2.5) * 0.289 + 0.072,
          );
          p.box(q, 0.277, 0.308, 0.161, i % 2 ? "#d26c4a" : "#aa4935", a);
          p.box([q[0], 0.317, q[2]], 0.279, 0.05, 0.18, "#ef9772", a);
        }
      for (let i = 0; i < 16; i++)
        tulip(
          p,
          [((i % 4) - 1.5) * 0.376, 0.26, (Math.floor(i / 4) - 1.5) * 0.371],
          0.6 + 0.095 * Math.cos(i),
          1.7 * i,
          colors[(i + Math.floor(i / 4)) % 3]!,
        );
    }
  };
}
function flowerPatch(hex: string): PlantModel {
  return (p) => {
    p.blob([0, 0.057, 0], 0.78, 0.094, 0.704, "#376d44", true);
    for (let i = 0; i < 7; i++) {
      const a = (i * turn) / 6,
        q = radial([0, 0.116, 0], a, i === 6 ? 0 : 0.389);
      p.rosette(q, 0.326, 0.242, 9, jade, 0.26);
      const tip = radial(q, a, 0.044, i === 6 ? 0.487 : 0.278 + 0.1 * Math.sin(i * 4));
      p.rod(q, tip, 0.016, twig);
      p.flower(tip, 0.156, hex, 8);
    }
  };
}

function edging(p: PlantMesh, logs = false) {
  p.pot(
    origin,
    [
      [0, 0.84],
      [0.21, 0.84],
    ],
    loam,
    1,
    24,
    grass,
  );
  for (let j = 0; j < 24; j++) {
    const a = (j * turn) / 24;
    if (logs) {
      const q = radial(origin, a, 0.853);
      p.rod(
        q,
        radial(q, 0, 0, 0.316 + (j % 2) * 0.065),
        0.12,
        j % 2 ? "#ba7341" : "#965033",
        0.106,
        9,
      );
    } else
      p.blob(radial([0, 0.156, 0], a, 0.857), 0.166, 0.169, 0.164, j % 2 ? "#b99b7a" : "#d9c2a2");
    const q = radial([0, 0.209, 0], a, 0.65);
    p.rosette(q, 0.163, 0.226, 5, jade, 0.25);
    if (j % 2) p.flower(radial(q, a, 0.034, 0.203), 0.084, ivory, 5);
  }
}

function hedge(type: "end" | "straight" | "corner" | "arc"): PlantModel {
  return (p) => {
    if (type === "arc") {
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI) / 28,
          b = ((i + 1) * Math.PI) / 28;
        const edge = (ang: number, h: number) => radial([0, h, 0], ang, 0.96);
        p.tri([0, 0.69, 0], edge(a, 0.69), edge(b, 0.69), grass);
        p.quad(edge(a, 0), edge(a, 0.69), edge(b, 0.69), edge(b, 0), loam);
        p.box(edge((a + b) / 2, 0.365), 0.099, 0.73, 0.067, ivory, (a + b) / 2);
        p.leaf(edge(a, 0.686), a, 0.036, 0.053, 0.03, "#99cf4b");
      }
      for (const s of [0, Math.PI / 2])
        p.box(radial([0, 0.345, 0], s, 0.48), 0.021, 0.69, 0.96, loam, s);
      return;
    }
    p.box([0, 0.34, 0], 0.941, 0.68, 0.941, loam);
    p.box([0, 0.683, 0], 0.954, 0.095, 0.954, grass);
    for (const k of type === "straight" ? [0, 2] : type === "corner" ? [0, 1] : [0, 1, 2]) {
      const a = (k * Math.PI) / 2;
      for (let j = 0; j < 8; j++)
        p.box(
          radial(radial([0, 0.36, 0], a, 0.479), a + Math.PI / 2, (j - 3.5) * 0.118),
          0.109,
          0.72,
          0.05,
          j % 2 ? ivory : "#e9dbc8",
          a,
        );
      p.box(radial([0, 0.666, 0], a, 0.48), 0.978, 0.068, 0.093, "#e8d6b8", a);
    }
    for (let i = 0; i < 20; i++)
      p.leaf(
        [((i % 5) - 2) * 0.18, 0.728, (Math.floor(i / 5) - 1.5) * 0.22],
        i * 2.4,
        0.064,
        0.048,
        0.025,
        "#a3d648",
      );
  };
}

export const gardens: Record<string, PlantModel> = {
  kupubiru: flowerPatch("#47aeff"),
  kupuungu: flowerPatch("#a877fc"),
  kupupink: flowerPatch("#ff6eab"),
  kupukuning: flowerPatch("#ffe42f"),
  vastulipa: bouquet("cream", "jug"),
  vastulipb: bouquet("sage", "jug"),
  vastulipc: bouquet("rose", "jug"),
  bakultulipa: bouquet("cream", "basket"),
  bakultulipb: bouquet("sage", "basket"),
  bakultulipc: bouquet("rose", "basket"),
  petaktulipa: bouquet("cream", "bed"),
  petaktulipb: bouquet("sage", "bed"),
  petaktulipc: bouquet("rose", "bed"),
  kerantaman: (p) => {
    edging(p);
    p.pot(
      [0, 0.199, 0.103],
      [
        [0, 0.41],
        [0.097, 0.413],
        [0.131, 0.43],
        [0.131, 0.348],
        [0.072, 0.347],
      ],
      "#c6ae92",
      1,
      14,
      "#61d6e2",
    );
    const brass = "#e49f3b",
      top: Point = [0, 1.065, -0.383];
    p.rod([0, 0.212, -0.383], top, 0.084, brass, 0.083, 12);
    p.rod([0, 0.917, -0.383], [0, 0.917, 0.047], 0.071, brass, 0.073, 12);
    p.rod([0, 0.943, 0.044], [0, 0.771, 0.044], 0.08, brass, 0.091, 12);
    p.rod([-0.168, 1.096, -0.383], [0.168, 1.096, -0.383], 0.048, "#ba4435");
    p.blob(top, 0.11, 0.121, 0.11, brass, true);
    p.blob([0, 0.674, 0.044], 0.031, 0.056, 0.031, "#88effa");
  },
  pagartaman: (p) => {
    for (let i = 0; i < 6; i++) {
      p.box([(i - 2.5) * 0.291, 0.101, 0], 0.288, 0.2, 0.303, i % 2 ? "#b59e91" : "#dac8b5");
      p.box([(i - 2.5) * 0.291, 0.201, 0], 0.271, 0.045, 0.28, "#ebdcc5");
      if (i % 2 === 1) p.rosette([(i - 2.82) * 0.291, 0.213, 0], 0.129, 0.169, 6);
    }
  },
  bakungu: (p) => {
    p.box([0, 0.16, 0], 1.62, 0.32, 0.68, "#a34430");
    p.box([0, 0.308, 0], 1.69, 0.08, 0.744, "#d47146");
    p.box([0, 0.35, 0], 1.57, 0.015, 0.64, soil);
    for (let i = 0; i < 11; i++) {
      const q: Point = [(i - 5) * 0.13, 0.351, i % 2 ? 0.145 : -0.145],
        tip = radial(q, i * 2.4, 0.077, 0.635 + 0.25 * Math.cos(i));
      p.rosette(q, 0.229, 0.421, 6);
      p.rod(q, tip, 0.017, twig);
      p.rod(tip, radial(tip, 0, 0.084, 0.086), 0.042, "#8a49d8", 0.114);
      p.flower(radial(tip, 0, 0.089, 0.092), 0.127, "#bd85ff", 5, ivory);
    }
  },
  kebunbalok: (p) => {
    edging(p, true);
    for (let i = 0; i < 9; i++) {
      const q = radial([0, 0.22, 0], i * 2.4, 0.44 - i * 0.045),
        h = 0.567 + i * 0.081;
      p.rod(q, radial(q, 0, 0, h), 0.024, twig);
      for (let k = 0; k < 7; k++) {
        const r = 0.128 - 0.012 * k;
        p.blob(
          radial(q, k * 2.4, 0.054, h - 0.42 + 0.069 * k),
          r,
          r * 1.3,
          r,
          i % 3 ? "#9965ee" : "#ff4a5d",
        );
      }
    }
  },
  kebunbundar: (p) => {
    edging(p);
    p.rod([0, 0.215, 0], [0, 0.7, 0], 0.096, loam);
    for (let k = 0; k < 4; k++)
      p.rod([0, 0.48 + k * 0.28, 0], [0, 1.22 + k * 0.271, 0], 0.596 - 0.09 * k, jade[k]!, 0, 14);
    for (let i = 0; i < 8; i++)
      p.flower(radial([0, 0.544, 0], i * 2.4, 0.577 - i * 0.042, i * 0.165), 0.091, "#fff899", 5);
  },
  kebunberi: (p) => {
    p.rod(origin, [0, 1, 0], 0.142, loam);
    for (let k = 0; k < 3; k++) {
      p.blob(
        [0, 0.283 + k * 0.413, 0],
        0.77 - k * 0.198,
        0.365,
        0.74 - k * 0.191,
        jade[k + 1]!,
        true,
      );
      for (let i = 0; i < 15; i++) {
        const a = (i * turn) / 15,
          r = 0.707 - k * 0.181;
        const q = radial([0, 0.382 + k * 0.41, 0], a, r, 0.079 * Math.cos(i * 1.35));
        p.blob(q, 0.061, 0.066, 0.061, "#df213c");
        p.leaf(radial(q, 0, 0, 0.045), a, 0.064, 0.023, 0.033, jade[0]!);
      }
    }
  },
  kebuntutup: hedge("end"),
  kebunlurus: hedge("straight"),
  kebunsudut: hedge("corner"),
  kebunlengkung: hedge("arc"),
};
