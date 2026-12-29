import type { AssetPart, Shape } from "../assets/parts";
import type { OutdoorPart } from "../world/OutdoorBatch";

const black = "#252329",
  ink = "#19181d",
  red = "#dc2435",
  gold = "#dba962",
  cream = "#fff2de",
  warm = "#ffdf99";
const boxes: AssetPart[] = [],
  bulbs: AssetPart[] = [],
  glass: AssetPart[] = [];
type Print = "ticket" | "self" | "snack" | "oyen" | "flying" | "combo" | "drinks";
type Board = {
  print: Print;
  position: [number, number, number];
  width: number;
  height: number;
  angle: number;
};
const boards: Board[] = [];
export const counterSolids: OutdoorPart[] = [];

// Each counter faces out from the wall. u runs along it, v towards the customer.
// The right wall faces -X. Convert to unrotated world-aligned extents for Jakarta's colliders.
function station(cx: number, cz: number, side = false) {
  const angle = side ? -Math.PI / 2 : 0;
  const point = (u: number, y: number, v: number): [number, number, number] =>
    side ? [cx - v, y, cz + u] : [cx + u, y, cz + v];
  function put(
    u: number,
    y: number,
    v: number,
    w: number,
    h: number,
    d: number,
    color: string,
    shape: Shape = "box",
    pieces = boxes,
  ) {
    pieces.push({ p: point(u, y, v), s: [w, h, d], color, shape, ry: angle });
  }
  function obstacle(u: number, v: number, w: number, h: number, d: number) {
    counterSolids.push({
      p: point(u, 0.02 + h / 2, v),
      s: side ? [d, h, w] : [w, h, d],
      color: black,
    });
  }
  function board(print: Print, u: number, y: number, v: number, width: number, height: number) {
    boards.push({ print, position: point(u, y, v), width, height, angle });
  }
  function marquee(name: Print, w: number) {
    put(0, 4.39, 0.42, w, 1.04, 0.86, ink);
    put(0, 3.89, 0.87, w, 0.04, 0.06, gold);
    put(0, 4.9, 0.87, w, 0.04, 0.06, gold);
    board(name, 0, 4.39, 0.856, Math.min(w - 0.05, 5.9), 0.965);
    const n = Math.floor(w / 0.42);
    for (let i = 0; i < n; i++) {
      const x = w * ((i + 0.5) / n - 0.5);
      put(x, 4.935, 0.745, 0.135, 0.08, 0.135, black);
      put(x, 4.975, 0.745, 0.116, 0.209, 0.116, warm, "dome", bulbs);
      if (i % 3 === 1) put(x, 3.865, 0.57, 0.145, 0.025, 0.145, cream, "cylinder", bulbs);
    }
  }
  function desk(v: number, w: number) {
    obstacle(0, v, w, 0.96, 0.75);
    put(0, 0.47, v, w - 0.08, 0.87, 0.68, "#ad9ca2");
    put(0, 0.09, v, w - 0.07, 0.14, 0.7, black);
    put(0, 0.915, v, w, 0.105, 0.75, black);
    put(0, 0.841, v + 0.35, w - 0.095, 0.026, 0.02, gold);
    for (let i = 0; i < 6; i++) {
      const x = (w - 0.125) * ((i + 0.5) / 6 - 0.5);
      put(x, 0.493, v + 0.342, (w - 0.125) / 6 - 0.038, 0.615, 0.025, "#f1e5de");
      put(x, 0.493, v + 0.357, (w - 0.125) / 6 - 0.127, 0.516, 0.016, "#ded4d2");
    }
  }
  function register(u: number, v: number) {
    put(u, 0.982, v, 0.41, 0.025, 0.281, ink);
    put(u, 1.073, v, 0.082, 0.2, 0.085, black);
    put(u, 1.248, v, 0.525, 0.334, 0.065, black, "bevel");
    put(u, 1.25, v - 0.034, 0.485, 0.287, 0.008, "#79aeb5", "box", bulbs);
    put(u, 1.25, v + 0.035, 0.122, 0.04, 0.008, gold);
    put(u + 0.42, 1.026, v + 0.14, 0.159, 0.12, 0.149, "#42424a");
    put(u + 0.42, 1.069, v + 0.217, 0.102, 0.021, 0.013, "#7bebbd", "box", bulbs);
  }
  return { put, board, obstacle, marquee, desk, register };
}

function ticketOffice() {
  const { put, board, marquee, desk, register } = station(5.95, 2.1);
  marquee("ticket", 6.61);
  desk(1.85, 6);
  for (const [i, print] of (["flying", "oyen", "combo"] as const).entries()) {
    const x = (i - 1) * 1.89;
    register(x, 1.82);
    put(x, 3.12, 0.44, 1.81, 1.42, 0.155, ink);
    put(x, 3.12, 0.527, 1.69, 1.305, 0.032, black);
    board(print, x, 3.12, 0.55, 0.88, 1.255);
    for (const side of [-1, 1]) put(x + side * 0.69, 3.12, 0.55, 0.019, 0.79, 0.018, gold);
  }
  // Two staggered openings keep the queue walkable with a full avatar capsule.
  const queue = station(0, 0);
  for (let i = 0; i < 3; i++) {
    const left = i % 2 === 0 ? 2.3 : 3.53,
      right = i % 2 === 0 ? 4.67 : 5.9,
      z = 5.4 + i * 1.2;
    queue.obstacle((left + right) / 2, z, right - left + 0.12, 0.94, 0.12);
    queue.put((left + right) / 2, 0.848, z, right - left, 0.148, 0.033, red);
    for (const x of [left, (left + right) / 2, right]) {
      queue.put(x, 0.046, z, 0.318, 0.05, 0.318, "#74767a", "cylinder");
      queue.put(x, 0.49, z, 0.048, 0.885, 0.048, "#c5c5bc", "cylinder");
      queue.put(x, 0.923, z, 0.089, 0.064, 0.089, "#8f9196", "cylinder");
    }
  }
}

function kiosks() {
  const { put, board, obstacle, marquee } = station(-6.025, 2.1);
  marquee("self", 5.85);
  obstacle(0, 0.32, 5.25, 3.05, 0.64);
  put(0, 1.55, 0.29, 5.25, 3.06, 0.58, black);
  for (const [i, print] of (["combo", "oyen", "flying"] as const).entries()) {
    const x = (i - 1) * 1.693;
    put(x, 2.555, 0.6, 1.6, 0.827, 0.039, "#445a74");
    put(x, 2.555, 0.627, 1.45, 0.016, 0.012, "#86adba", "box", bulbs);
    put(x, 1.157, 0.603, 1.504, 1.796, 0.059, ink);
    board(print, x - 0.25, 1.249, 0.637, 0.889, 1.32);
    put(x + 0.474, 1.431, 0.66, 0.339, 0.56, 0.075, "#3c414a");
    put(x + 0.474, 1.523, 0.699, 0.251, 0.218, 0.01, "#6fbcb4", "box", bulbs);
    put(x + 0.474, 1.232, 0.709, 0.205, 0.032, 0.047, black);
    put(x, 0.417, 0.656, 0.52, 0.092, 0.057, "#a29fa4");
    put(x, 0.409, 0.69, 0.457, 0.046, 0.022, ink);
  }
}

function snackBar() {
  const { put, board, obstacle, marquee, desk, register } = station(9.58, 9, true);
  marquee("snack", 6.63);
  desk(1.86, 6.37);
  register(-0.55, 1.8);
  obstacle(0, 0.294, 6.28, 1, 0.587);
  put(0, 0.5, 0.29, 6.28, 0.96, 0.58, "#dad5cf");
  put(0, 0.992, 0.31, 6.29, 0.076, 0.621, black);
  // Coolers and popcorn kettles line the back wall, leaving the server's face clear.
  for (let i = 0; i < 2; i++) {
    const x = -2.5 + i * 1.19;
    put(x, 1.927, 0.26, 1.155, 1.842, 0.566, red);
    board("drinks", x, 1.881, 0.554, 1.06, 1.59);
    put(x, 2.766, 0.534, 1.042, 0.043, 0.025, cream, "box", bulbs);
    const a = 0.62 + i * 1.352;
    put(a, 1.131, 0.273, 1.231, 0.201, 0.565, red);
    put(a, 2.421, 0.273, 1.231, 0.212, 0.565, red);
    put(a, 2.42, 0.561, 1.13, 0.029, 0.014, warm, "box", bulbs);
    put(a, 1.787, 0.282, 1.17, 1.08, 0.536, "#ceeee9", "box", glass);
    for (const s of [-1, 1]) {
      put(a + 0.581 * s, 1.789, 0.534, 0.044, 1.139, 0.039, "#d2c7b7");
    }
    put(a, 2.204, 0.251, 0.058, 0.247, 0.06, "#a99385");
    put(a, 2.06, 0.251, 0.47, 0.203, 0.454, "#827579", "taper");
    put(a, 2.176, 0.251, 0.506, 0.05, 0.5, "#dad6d4", "cylinder");
    put(a, 1.29, 0.275, 1.126, 0.139, 0.469, "#ffeab5");
    for (let k = 0; k < 12; k++) {
      put(
        a + (k - 5.5) * 0.088,
        1.345 + 0.034 * Math.cos(k * 2.67 + i),
        0.33,
        0.167,
        0.164,
        0.296,
        k % 2 ? "#fff3ca" : "#ffe593",
        "dome",
      );
    }
  }
  // Takeaway boxes, striped tubs and nested paper cups.
  for (const start of [-2.61, 1.59])
    for (let i = 0; i < 3; i++) {
      const x = start + 0.467 * i;
      put(x, 1.19, 1.83, 0.403, 0.438, 0.329, red);
      put(x, 1.191, 2, 0.188, 0.097, 0.018, cream);
      put(x, 1.409, 1.83, 0.334, 0.098, 0.253, "#aa2231");
    }
  for (let i = 0; i < 4; i++) {
    const x = 0.313 + i * 0.229;
    put(x, 1.097, 1.91, 0.201, 0.277, 0.201, cream, "taper");
    put(x, 1.143, 1.91, 0.196, 0.061, 0.196, red, "cylinder");
    put(x, 1.236, 1.91, 0.213, 0.024, 0.213, "#fff8ee", "cylinder");
    put(x, 1.316, 1.91, 0.019, 0.155, 0.019, red);
  }
}
ticketOffice();
kiosks();
snackBar();

export const counterArt = { boxes, bulbs, glass, boards };
