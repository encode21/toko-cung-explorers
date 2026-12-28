import type { AssetPart, Shape } from "@/game/assets/parts";
import { LOW_QUALITY } from "@/game/engine/quality";
import { CONCERT_CENTER } from "./venue-layout";

const wood = "#aa6336",
  oak = "#df9c5a",
  edge = "#663925",
  teal = "#12575c",
  dark = "#16383d",
  cream = "#fff1cd";
const sides = [-1, 1];
const front = Math.PI / 2;
function makeBooth(juice: boolean) {
  const body: AssetPart[] = [],
    bulbs: AssetPart[] = [],
    signs: AssetPart[] = [];
  const color = juice ? "#ffab24" : "#f05f49";
  function put(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: string,
    shape: Shape = "box",
    rx = 0,
    rz = 0,
    target = body,
  ) {
    target.push({ p: [x, y, z], s: [w, h, d], color: tint, shape, rx, rz });
  }
  // Stained timber counter, toe kick, grooved front and pass-through.
  put(0, 0.49, 0, 3.84, 0.84, 1.88, edge);
  put(0, 0.09, 0, 3.94, 0.18, 1.96, dark);
  put(0, 0.84, 0, 3.94, 0.13, 1.96, teal);
  put(0, 0.945, 0, 4, 0.09, 2.04, oak, "bevel");
  for (let i = -10; i <= 10; i++)
    put(i * 0.18, 0.48, 0.956, 0.166, 0.58, 0.042, i % 3 ? wood : "#c27c44");
  for (const s of sides) {
    for (const z of [-0.83, 0.83]) {
      put(s * 1.84, 1.73, z, 0.12, 1.56, 0.12, wood);
      put(s * 1.84, 1.09, z, 0.144, 0.2, 0.144, teal);
    }
    put(s * 1.84, 2.39, 0, 0.13, 0.13, 2.46, edge);
    put(s * 1.66, 2.19, 0.84, 0.08, 0.57, 0.09, oak, "box", 0, s * 0.78);
    put(0, 2.39, s * 0.84, 3.78, 0.15, 0.13, edge);
    put(s * 1.04, 2.56, 1.14, 0.09, 0.43, 0.09, edge);
    put(s * 1.29, 2.27, 0.76, 0.13, 0.18, 0.13, teal, "cylinder");
    put(s * 1.29, 2.16, 0.76, 0.17, 0.12, 0.17, cream, "cylinder", 0, 0, bulbs);
  }
  put(0, 2.294, 0.78, 2.22, 0.052, 0.07, cream, "box", 0, 0, bulbs);
  put(0, 0.89, 0.989, 3.67, 0.027, 0.036, cream, "box", 0, 0, bulbs);

  // Gabled fabric and a half-round scallop below each stripe.
  for (let i = -4; i <= 4; i++) {
    const tint = i % 2 ? cream : color,
      x = i * 0.48;
    for (const s of sides) put(x, 2.72, s * 0.66, 0.48, 0.073, 1.42, tint, "box", s * 0.34);
    put(x, 2.405, 1.313, 0.48, 0.17, 0.061, tint);
    put(x, 2.33, 1.312, 0.48, 0.064, 0.27, tint, "cylinder", front);
  }
  put(0, 2.965, 0, 4.34, 0.065, 0.085, cream);
  // A lit nameboard with a small pictogram. No free-standing signs in the queue.
  put(0, 2.98, 1.17, 3.31, 0.71, 0.13, edge, "bevel");
  put(0, 2.98, 1.24, 3.24, 0.65, 0.04, color, "bevel", 0, 0, signs);
  put(0, 2.98, 1.27, 3.17, 0.58, 0.036, dark, "bevel", 0, 0, signs);
  put(-1.23, 2.98, 1.301, 0.46, 0.034, 0.46, cream, "cylinder", front, 0, signs);
  if (juice) {
    put(-1.23, 2.95, 1.32, 0.29, 0.018, 0.29, "#ff8a10", "cylinder", front, 0, signs);
    put(-1.174, 3.091, 1.339, 0.15, 0.072, 0.026, "#57934a", "bevel", 0, 0.46, signs);
  } else {
    put(-1.23, 2.98, 1.325, 0.026, 0.392, 0.021, edge, "box", 0, -0.48, signs);
    for (const i of [-1, 0, 1])
      put(
        -1.21 + i * 0.042,
        3.02 + i * 0.081,
        1.345,
        0.165,
        0.082,
        0.024,
        i === 0 ? wood : color,
        "bevel",
        0,
        -0.48,
        signs,
      );
  }
  put(0, 0.485, 0.994, 1.88, 0.37, 0.046, teal, "bevel", 0, 0, signs);

  // Back shelf and stacks of takeaway cups.
  put(0, 1.37, -0.85, 3.62, 0.79, 0.085, teal);
  put(0, 1.46, -0.68, 3.69, 0.072, 0.36, oak);
  for (const x of [-1.49, -1.29, 1.29, 1.49]) {
    put(x, 1.645, -0.68, 0.17, 0.3, 0.17, cream, "taper");
    put(x, 1.727, -0.68, 0.17, 0.044, 0.17, color, "cylinder");
  }
  // The orange drink available on tap is served at both stalls.
  put(0, 1.025, 0.64, 0.88, 0.069, 0.5, teal);
  for (const x of [-0.264, 0, 0.264]) {
    put(x, 1.213, 0.64, 0.22, 0.308, 0.22, "#ff9d17", "taper");
    put(x, 1.379, 0.64, 0.235, 0.03, 0.235, cream, "cylinder");
    put(x + 0.018, 1.47, 0.64, 0.025, 0.19, 0.025, teal, "box", 0, -0.2);
  }
  if (juice) {
    for (const x of [0.86, 1.39]) {
      put(x, 1.085, 0.5, 0.44, 0.19, 0.44, teal, "cylinder");
      put(x, 1.444, 0.5, 0.426, 0.534, 0.426, x < 1 ? "#ff9900" : "#fbd550", "cylinder");
      put(x, 1.749, 0.5, 0.47, 0.08, 0.47, teal, "cylinder");
      put(x, 1.245, 0.78, 0.078, 0.082, 0.18, edge);
      put(x, 1.247, 0.888, 0.087, 0.109, 0.044, cream);
    }
    put(-1.11, 1.07, 0.52, 1.14, 0.16, 0.83, oak);
    for (const z of [0.35, 0.62])
      for (const x of [-1.41, -1.11, -0.81])
        put(x, 1.232, z, 0.294, 0.287, 0.294, z > 0.5 ? "#ff9721" : "#ffb21b", "sphere");
    if (!LOW_QUALITY)
      for (const x of [-1.26, -0.96]) {
        put(x, 1.434, 0.487, 0.293, 0.288, 0.293, color, "sphere");
        put(x + 0.046, 1.578, 0.489, 0.136, 0.04, 0.062, "#57853a", "box", 0, 0.35);
      }
    for (let i = -2; i <= 2; i++) put(-1.11 + i * 0.211, 1.162, 0.915, 0.19, 0.146, 0.052, wood);
  } else {
    // Charcoal grill with glazed skewers and a tray of leaf-wrapped snacks.
    put(-1.1, 1.085, 0.52, 1.135, 0.19, 0.72, dark);
    for (let i = -2; i <= 2; i++) {
      const x = -1.1 + i * 0.199;
      put(x, 1.2, 0.57, 0.035, 0.034, 0.91, oak);
      for (const z of [0.24, 0.42, 0.6])
        put(x, 1.252, z, 0.164, 0.123, 0.151, z > 0.5 ? "#df7637" : "#b94c28", "box", 0, i * 0.17);
    }
    put(1.1, 1.034, 0.521, 1.16, 0.09, 0.789, oak);
    for (const x of [0.716, 0.973, 1.23, 1.487]) {
      put(x, 1.191, 0.523, 0.242, 0.235, 0.582, "#639657", "bevel");
      put(x, 1.191, 0.523, 0.04, 0.24, 0.587, cream);
    }
  }
  return {
    x: CONCERT_CENTER + (juice ? -9.45 : 9.45),
    label: juice ? "Es Jeruk Cung" : "Jajan Mampang",
    body,
    signs,
    bulbs,
  };
}

export const CONCERT_BOOTHS = [makeBooth(true), makeBooth(false)];
