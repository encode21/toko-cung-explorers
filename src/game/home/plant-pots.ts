import {
  type PlantMesh,
  type PlantModel,
  type Point,
  turn,
  jade,
  twig,
  ivory,
  radial,
  soil,
} from "./plant-geometry";
import { pitcher } from "./plant-garden";

const zero: Point = [0, 0, 0],
  bark = "#855032",
  charcoal = "#36323b",
  leafy = ["#225b53", "#348453", "#5fb04d", "#98cb54"];
function planter(p: PlantMesh, r: number, h: number, hex = ivory, base: Point = zero): Point {
  p.pot(
    base,
    [
      [0, r * 0.72],
      [h * 0.08, r * 0.77],
      [h * 0.85, r * 0.975],
      [h * 0.86, r * 1.04],
      [h, r * 1.04],
      [h, r * 0.91],
    ],
    hex,
  );
  return [base[0], base[1] + h, base[2]];
}
function stand(p: PlantMesh, r: number) {
  for (const s of [-1, 1]) {
    for (const t of [-1, 1])
      p.box([s * r * 0.73, 0.22, t * r * 0.73], 0.053, 0.44, 0.053, "#ae7241");
    p.box([s * r * 0.73, 0.203, 0], 0.053, 0.057, 1.68 * r, bark);
    p.box([0, 0.203, s * r * 0.73], 1.68 * r, 0.057, 0.053, bark);
  }
  return planter(p, r, 0.499, ivory, [0, 0.226, 0]);
}

function wildflower(col: string, style: "square" | "round" | "fluted"): PlantModel {
  return (p) => {
    if (style === "square") {
      p.box([0, 0.135, 0], 0.437, 0.27, 0.423, ivory);
      p.box([0, 0.27, 0], 0.39, 0.015, 0.38, soil);
    } else if (style === "round") {
      p.pot(
        zero,
        [
          [0, 0.189],
          [0.09, 0.264],
          [0.221, 0.286],
          [0.288, 0.236],
          [0.31, 0.212],
        ],
        ivory,
      );
    } else {
      planter(p, 0.22, 0.31);
      for (let i = 0; i < 18; i++)
        p.rod(
          radial([0, 0.021, 0], (i * turn) / 18, 0.162),
          radial([0, 0.282, 0], (i * turn) / 18, 0.22),
          0.023,
          "#f5e1cc",
        );
    }
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        base = radial([0, 0.262, 0], a, 0.071),
        elbow = radial(base, a, 0.183, 0.188);
      const tip = radial(elbow, a, 0.135 - 0.011 * i, 0.153 + i * 0.021);
      p.rod(base, elbow, 0.008, twig, 0.007, 4);
      p.rod(elbow, tip, 0.007, twig, 0.005, 4);
      p.leaf(base, a, 0.243, 0.157, 0.064, jade[i % 4]!, 0.079);
      for (const s of [-1, 1]) p.leaf(elbow, a + s * 1.32, 0.115, 0.081, 0.041, jade[(i + 1) % 4]!);
      p.flower(tip, 0.103 - 0.003 * i, col, 6, "#ffa38b");
      p.flower(radial(elbow, a, 0.06, 0.078), 0.047, col, 5);
    }
  };
}

function bonsai(p: PlantMesh, at: Point, h: number, r: number, orange = false) {
  const fork = radial(at, 0.65, 0.041, h * 0.59);
  const radius = Math.min(0.066, h * 0.059);
  p.rod(at, fork, radius, bark, radius * 0.69);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    const end = radial(fork, a, r * (1 - k * 0.127), h * (0.061 + k * 0.071));
    p.rod(fork, end, radius * 0.56, bark, radius * 0.3);
    for (let i = 0; i < 9; i++) {
      const q = radial(end, i * 2.4, r * (0.42 - 0.038 * i), 0.043 + i * 0.022);
      p.rod(end, q, 0.009, twig, 0.006, 4);
      p.leaf(q, i * 2.4, r * 0.445, 0.13, 0.072, leafy[(k + i) % 4]!, 0.072);
    }
    if (orange) {
      const fruit = radial(end, a, r * 0.289, 0.021);
      p.blob(fruit, 0.096, 0.102, 0.096, k % 2 ? "#ff9028" : "#ffba33", true);
      p.leaf(radial(fruit, 0, 0, 0.092), a + 0.2, 0.104, 0.029, 0.041, twig);
    }
  }
}

function fatsia(tall: boolean): PlantModel {
  return (p) => {
    const base = planter(p, 0.376, tall ? 0.681 : 0.422, tall ? bark : "#573731");
    for (const s of tall ? [-1, 1] : [0]) {
      const crown = radial(base, s * 1.4, Math.abs(s) * 0.189, tall ? 1.16 + s * 0.271 : 0.624);
      p.rod(base, crown, 0.059, "#896642", 0.037);
      for (let k = 0; k < 12; k++) {
        const a = k * 2.4,
          tip = radial(crown, a, 0.378 - 0.022 * k, k * 0.054 - 0.195);
        p.rod(crown, tip, 0.011, twig);
        for (let j = -3; j <= 3; j++)
          p.leaf(
            tip,
            a + j * 0.42,
            0.302 - 0.027 * Math.abs(j),
            0.126 * Math.sin(k) - 0.086,
            0.054,
            leafy[k % 4]!,
            0.09,
            3,
          );
      }
    }
  };
}
function cactus(arms: boolean): PlantModel {
  return (p) => {
    const base = planter(p, 0.171, 0.324);
    const top = radial(base, 0, 0, 0.578);
    p.rod(base, top, 0.106, "#328462", 0.104, 12);
    p.blob(top, 0.105, 0.097, 0.105, "#4ca266", true);
    for (let i = 0; i < 10; i++) {
      const a = (i * turn) / 10;
      p.rod(radial(base, a, 0.096), radial(top, a, 0.096), 0.017, "#71b562", 0.017);
      for (let k = 0; k < 7; k++)
        p.blob(radial(base, a, 0.113, 0.047 + 0.079 * k), 0.009, 0.012, 0.008, "#f3d694");
    }
    if (arms)
      for (const s of [-1, 1]) {
        const at: Point = [0, 0.547 + s * 0.052, 0],
          bend: Point = [s * 0.18, at[1], 0],
          tip: Point = [s * 0.18, 0.726 + s * 0.068, 0];
        p.rod(at, bend, 0.049, "#409358");
        p.blob(bend, 0.054, 0.054, 0.054, "#409358", true);
        p.rod(bend, tip, 0.053, "#4a9b61");
        p.blob(tip, 0.054, 0.054, 0.054, "#61b15b", true);
      }
  };
}

function clay(type: "coin" | "rosette" | "green"): PlantModel {
  return (p) => {
    p.pot(
      zero,
      [
        [0, 0.223],
        [0.095, 0.321],
        [0.258, 0.304],
        [0.311, 0.245],
        [0.331, 0.26],
        [0.35, 0.26],
        [0.35, 0.214],
      ],
      "#734432",
    );
    if (type === "coin") {
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4,
          end = radial([0, 0.346, 0], a, 0.275 - 0.017 * i, 0.217 + 0.031 * i);
        p.rod([0, 0.347, 0], end, 0.008, twig);
        p.blob(end, 0.106, 0.057, 0.099, jade[1 + (i % 3)]!, true);
      }
    } else
      p.rosette(
        [0, 0.33, 0],
        0.42,
        type === "green" ? 0.567 : 0.388,
        23,
        type === "green" ? jade : ["#2e745b", "#60be99", "#a2d784"],
        type === "green" ? 0.206 : 0.29,
      );
  };
}

export const pottedPlants: Record<string, PlantModel> = {
  vaslavender: (p) => {
    for (let i = 0; i < 16; i++)
      p.blob(radial([0, 0, 0], (i * turn) / 16, 0.32), 0.119, 0.017, 0.119, ivory);
    pitcher(p, "#a481dc");
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        at: Point = [0, 0.48, 0],
        tip = radial(at, a, 0.37 - 0.019 * i, 0.46 + 0.032 * i);
      p.rod(at, tip, 0.009, twig, 0.006, 4);
      p.leaf(radial(at, a, 0.115, 0.284), a, 0.146, 0.229, 0.027, jade[i % 4]!);
      for (let k = 0; k < 7; k++)
        p.blob(
          radial(tip, a, -0.006 * k, -0.027 * k),
          0.027 + k * 0.003,
          0.035,
          0.027 + k * 0.003,
          i % 2 ? "#9860e6" : "#bb86f1",
        );
    }
  },
  potembun: (p) => {
    p.pot(
      zero,
      [
        [0, 0.197],
        [0.07, 0.273],
        [0.211, 0.299],
        [0.317, 0.277],
        [0.316, 0.247],
      ],
      "#986bd0",
    );
    p.rosette([0, 0.31, 0], 0.531, 0.404, 24, ["#4a9d29", "#9dce32", "#cbe748"], 0.239);
    for (let i = 0; i < 8; i++)
      p.leaf([0, 0.32, 0], i * 0.785, 0.432, -0.19, 0.089, "#83c53b", 0.14);
  },
  vashijau: (p) => {
    p.pot(
      zero,
      [
        [0, 0.132],
        [0.051, 0.148],
        [0.384, 0.154],
        [0.422, 0.079],
        [0.508, 0.079],
        [0.509, 0.064],
      ],
      "#55be92",
      1,
      16,
      "#1a624b",
    );
    p.rod([0.08, 0.063, 0.126], [0.082, 0.341, 0.126], 0.012, "#abf6c8");
    p.rod([0, 0.497, 0], [-0.051, 0.741, 0], 0.013, twig);
    p.leaf([-0.051, 0.734, 0], 0.23, 0.283, 0.34, 0.163, "#1b6343", 0.187, 9);
  },
  liarputih: wildflower("#fffef9", "round"),
  liarpink: wildflower("#ff86ad", "fluted"),
  liarkuning: wildflower("#ffcf35", "square"),
  pothitam: (p) => {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.426,
        z = i === 1 ? -0.233 : 0.16,
        y = [0.541, 1.03, 0.331][i]!;
      for (const s of [-1, 1])
        for (const t of [-1, 1])
          p.box([x + s * 0.204, y / 2, z + t * 0.204], 0.027, y, 0.027, charcoal);
      p.box([x, y, z], 0.447, 0.311, 0.441, charcoal);
      p.box([x, y + 0.153, z], 0.391, 0.025, 0.39, soil);
      p.rosette([x, y + 0.159, z], 0.303, 0.593 - i * 0.095, 17, jade, 0.134);
    }
  },
  pottua: (p) => {
    p.box([0, 0.262, 0], 0.593, 0.524, 0.593, ivory);
    p.box([0, 0.526, 0], 0.521, 0.021, 0.527, soil);
    p.rod([0, 0.518, 0], [0, 1.505, 0], 0.043, bark);
    for (let i = 0; i < 6; i++)
      p.rosette([0, 0.564 + 0.169 * i, 0], 0.437 - 0.026 * i, 0.397, 13, leafy, 0.236);
  },
  potkeranjang: (p) => {
    const base = planter(p, 0.361, 0.45, "#ebc596");
    for (let i = 0; i < 9; i++)
      p.pot(
        [0, i * 0.047, 0],
        [
          [0, 0.288 + 0.01 * i],
          [0.023, 0.297 + 0.01 * i],
        ],
        i % 2 ? "#dfa974" : "#ffe6ba",
      );
    for (const s of [-1, 1]) {
      const q: Point = [s * 0.191, 1.03 + s * 0.128, 0];
      p.rod(base, q, 0.048, bark, 0.031);
      bonsai(p, q, 0.528, 0.413);
    }
  },
  poinsettia: (p) => {
    const base = planter(p, 0.252, 0.341);
    p.rosette(base, 0.491, 0.352, 17, leafy, 0.254);
    for (let i = 0; i < 5; i++) {
      const q = radial(base, i * 1.57, i === 4 ? 0 : 0.281, 0.264 + i * 0.041);
      p.rod(base, q, 0.014, twig);
      for (let j = 0; j < 9; j++)
        p.leaf(
          q,
          j * 2.4,
          0.217 - 0.008 * j,
          0.011 * j,
          0.063,
          j % 2 ? "#d52237" : "#ff4641",
          0.033,
        );
      p.blob(radial(q, 0, 0, 0.041), 0.055, 0.051, 0.054, "#ffc42f");
    }
  },
  hortensia: (p) => {
    const q = planter(p, 0.338, 0.434, "#779be9");
    p.rosette(q, 0.57, 0.371, 17, jade, 0.24);
    for (let k = 0; k < 5; k++) {
      const tip = radial(q, k * 1.57, k === 4 ? 0 : 0.292, 0.241 + 0.063 * k);
      p.rod(q, tip, 0.017, twig);
      p.blob(tip, 0.212, 0.211, 0.22, "#706ad1", true);
      for (let j = 0; j < 19; j++)
        p.flower(
          radial(
            tip,
            j * 2.4,
            0.211 * Math.cos(j * 0.126 - 0.741),
            0.211 * Math.sin(j * 0.126 - 0.741),
          ),
          0.109,
          ["#7aafff", "#897bfa", "#ac9cf4"][j % 3]!,
          4,
          "#d5f7ff",
        );
    }
  },
  sayapputih: (p) =>
    p.rosette(
      planter(p, 0.271, 0.384, "#3187e4"),
      0.584,
      0.858,
      18,
      ["#bee9ed", ivory, "#ffffff"],
      0.243,
    ),
  daunlebar: (p) => {
    const at = stand(p, 0.329);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        b = radial(at, a, 0.371 - i * 0.022, 0.164 + i * 0.053);
      p.rod(at, b, 0.012, twig);
      p.leaf(b, a, 0.344, 0.116 + i * 0.055, 0.166, leafy[i % 4]!, 0.162, 8);
    }
  },
  fatsiasedang: fatsia(false),
  fatsiabesar: fatsia(true),
  ficushijau: (p) => bonsai(p, planter(p, 0.296, 0.478, "#b9633d"), 1.1, 0.413),
  jerukmini: (p) => bonsai(p, planter(p, 0.316, 0.391, "#c98940"), 0.705, 0.49, true),
  puringemas: (p) => {
    const q = planter(p, 0.257, 0.439, "#955434");
    p.rod(q, [0, 0.98, 0], 0.033, bark);
    for (let i = 0; i < 23; i++)
      p.leaf(
        [0, 0.451 + i * 0.025, 0],
        i * 2.4,
        0.464 - 0.014 * i,
        0.223 + i * 0.011,
        0.093,
        ["#376934", "#77a937", "#e6bd31", "#fa8c21"][i % 4]!,
        0.133,
      );
  },
  duopot: (p) => {
    for (const s of [-1, 1])
      p.rosette(
        planter(p, 0.326, 0.522 + s * 0.133, charcoal, [0.323 * s, 0, -0.156 * s]),
        0.412,
        0.63 + s * 0.146,
        19,
        leafy,
        0.251,
      );
  },
  pilarbunga: (p) => {
    p.pot(
      zero,
      [
        [0, 0.266],
        [0.09, 0.266],
        [0.174, 0.165],
        [0.791, 0.131],
        [0.833, 0.216],
        [0.868, 0.183],
        [1.12, 0.317],
        [1.146, 0.281],
      ],
      ivory,
    );
    p.rosette([0, 1.132, 0], 0.484, 0.342, 17, jade, 0.17);
    for (let i = 0; i < 14; i++) {
      p.leaf(
        [0, 1.136, 0],
        i * 2.4,
        0.391 + 0.121 * Math.cos(i * 4),
        -0.512 + 0.149 * Math.sin(i),
        0.059,
        jade[i % 4]!,
        0.235,
        8,
      );
      p.flower(
        radial([0, 1.132, 0], i * 2.4, 0.345, 0.15 + 0.085 * Math.sin(i)),
        0.114,
        "#ffce4b",
        5,
        "#ff9325",
      );
    }
  },
  vasbulu: (p) => {
    const base = planter(p, 0.218, 0.476, "#dfa08a");
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        tip = radial(base, a, 0.18 + 0.089 * Math.sin(i), 0.487 + 0.15 * Math.cos(i));
      p.rod(base, tip, 0.009, "#c49362");
      for (let j = 0; j < 11; j++)
        p.leaf(
          radial(tip, a, j * 0.011, j * 0.024),
          j * 2.4,
          0.096,
          0.181,
          0.036,
          i % 2 ? ivory : "#f5a6c3",
          0.014,
        );
    }
  },
  anggrekalami: (p) =>
    p.rosette(planter(p, 0.261, 0.296, "#d39d6e"), 0.457, 0.792, 18, leafy, 0.123),
  potanggrek: (p) => p.rosette(planter(p, 0.215, 0.561), 0.347, 0.637, 17, jade, 0.103),
  kaktuslengan: cactus(true),
  kaktustiang: cactus(false),
  gerabahdaun: clay("green"),
  gerabahkoin: clay("coin"),
  gerabahroset: clay("rosette"),
  cemarapilin: (p) => {
    const base = planter(p, 0.26, 0.443);
    p.rod(base, [0, 1.553, 0], 0.033, bark);
    for (let i = 0; i < 41; i++) {
      const r = 0.178 - 0.0028 * i;
      p.blob(
        radial([0, 0.551 + i * 0.027, 0], i * 0.387, r * 0.91),
        r,
        r * 0.98,
        r,
        jade[1 + Math.floor(i / 15)]!,
        true,
      );
    }
  },
  cemaralancip: (p) => {
    const base = planter(p, 0.237, 0.398);
    p.rod(base, [0, 0.699, 0], 0.052, bark);
    p.pot(
      [0, 0.493, 0],
      [
        [0, 0.113],
        [0.119, 0.219],
        [0.346, 0.24],
        [0.79, 0.119],
        [1.112, 0.004],
      ],
      "#54a141",
    );
  },
  cemarabundar: (p) => {
    const base = planter(p, 0.236, 0.359);
    p.rod(base, [0, 0.912, 0], 0.054, bark);
    p.blob([0, 0.964, 0], 0.35, 0.39, 0.35, "#6eb83d", true);
    p.blob([0, 1.079, 0], 0.311, 0.309, 0.312, "#8dc635", true);
  },
  tinggialami: (p) => {
    const base = stand(p, 0.287);
    p.rod(base, [0, 1.15, 0], 0.047, bark);
    p.rosette([0, 1.118, 0], 0.471, 0.579, 27, ["#689c25", "#88cc3e", "#b8d84c"], 0.231);
  },
};
