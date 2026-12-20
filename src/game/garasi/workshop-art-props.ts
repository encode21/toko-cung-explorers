import { Euler, Quaternion } from "three";
import type { OutdoorPart } from "@/game/world/OutdoorBatch";

const steel = "#455059",
  charcoal = "#242930",
  black = "#12151b",
  silver = "#c2c5c1";
const red = "#b32e25",
  orange = "#e98523",
  yellow = "#edac2b",
  oak = "#bc7a47",
  teal = "#245362";
const bulb = "#fff0c0",
  white = "#f6f1dd";
const sides = [-1, 1];
const turn = Math.PI / 2;

function batches() {
  return {
    metal: [] as OutdoorPart[],
    round: [] as OutdoorPart[],
    rings: [] as OutdoorPart[],
    lit: [] as OutdoorPart[],
  };
}
type Parts = ReturnType<typeof batches>;

// Build in a common wall frame, +z toward the room. Bake transforms into four static batches.
function wall(parts: Parts, x0: number, z0: number, yaw = 0) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  function add(target: OutdoorPart[]) {
    return (
      color: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      rz = 0,
      rx = 0,
    ) => {
      const item: OutdoorPart = {
        p: [x0 + c * x + s * z, y, z0 - s * x + c * z],
        s: [w, h, d],
        color,
        rz,
        rx,
        ry: yaw,
      };
      if (rx && yaw) {
        const a = new Euler().setFromQuaternion(
          new Quaternion().setFromEuler(new Euler(rx, yaw, rz, "YXZ")),
        );
        item.rx = a.x;
        item.ry = a.y;
        item.rz = a.z;
      }
      target.push(item);
    };
  }
  return {
    box: add(parts.metal),
    rod: add(parts.round),
    ring: add(parts.rings),
    light: add(parts.lit),
  };
}
type Wall = ReturnType<typeof wall>;

function trolley({ box, rod }: Wall, x: number, paint: string) {
  for (const s of sides) {
    rod(black, x + 0.39 * s, 0.083, 0.64, 0.16, 0.08, 0.16, 0, turn);
    box(silver, x + 0.39 * s, 0.14, 0.64, 0.095, 0.13, 0.06);
  }
  box(paint, x, 0.62, 0.41, 0.99, 0.89, 0.64);
  box(black, x, 0.65, 0.736, 0.91, 0.78, 0.025);
  for (let i = 0; i < 5; i++) {
    const y = 0.345 + i * 0.152;
    box(paint, x, y, 0.76, 0.88, 0.135, 0.025);
    box(silver, x, y + 0.045, 0.78, 0.77, 0.025, 0.035);
  }
  box(charcoal, x, 1.1, 0.41, 1.06, 0.085, 0.68);
  box(silver, x + 0.54, 1, 0.44, 0.13, 0.038, 0.43);
  box(yellow, x - 0.29, 1.19, 0.55, 0.22, 0.1, 0.16);
}

function bench(w: Wall, x: number, width: number) {
  const { box, rod, ring, light } = w;
  // Steel tools on the backboard, sized large enough to read from the door.
  box(charcoal, x, 1.98, 0.07, width, 1.65, 0.095);
  box("#626869", x, 1.99, 0.13, width - 0.11, 1.5, 0.04);
  if (x > 0) {
    // Spare alloy wheels and loose fasteners on the alignment bench.
    for (const offset of [-0.98, -0.21]) {
      const dx = x + offset;
      rod(charcoal, dx, 2.147, 0.204, 0.685, 0.11, 0.685, 0, turn);
      ring(silver, dx, 2.147, 0.266, 0.635, 0.635, 0.113);
      for (let i = 0; i < 5; i++)
        box(silver, dx, 2.147, 0.276, 0.067, 0.579, 0.029, (i * Math.PI) / 5);
      rod(steel, dx, 2.147, 0.3, 0.182, 0.117, 0.182, 0, turn);
    }
  } else
    for (let i = 0; i < 7; i++) {
      const dx = x - 0.41 * width + i * 0.222,
        y = 2.47;
      const len = 0.64 - i * 0.044;
      box(silver, dx, y - len * 0.5, 0.19, 0.066, len, 0.036);
      ring(silver, dx, y, 0.195, 0.21, 0.21, 0.11);
      ring(silver, dx, y - len, 0.195, 0.165, 0.165, 0.11);
      rod(black, dx, y + 0.05, 0.18, 0.04, 0.13, 0.04, 0, turn);
    }
  for (let i = 0; i < 4; i++) {
    const dx = x + 0.31 + i * 0.17;
    box(silver, dx, 2.27, 0.19, 0.035, 0.63, 0.04);
    rod(i % 2 ? red : yellow, dx, 2.48, 0.19, 0.095, 0.34, 0.095);
  }
  box(black, x + 0.585, 2.29, 0.24, 0.79, 0.057, 0.11);
  box(oak, x + 1.11, 2.19, 0.22, 0.07, 0.76, 0.055, -0.23);
  box(silver, x + 1.19, 2.525, 0.22, 0.39, 0.16, 0.125, -0.23);
  box(steel, x, 1.22, 0.21, width, 0.14, 0.24);
  for (let i = 0; i < 6; i++) {
    box(i % 2 ? teal : "#3f7791", x - 0.82 + 0.29 * i, 1.43, 0.24, 0.265, 0.2, 0.28);
    box(white, x - 0.82 + 0.29 * i, 1.43, 0.39, 0.15, 0.055, 0.02);
  }
  box(charcoal, x, 2.87, 0.3, width, 0.11, 0.59);
  light(bulb, x, 2.81, 0.52, width - 0.17, 0.045, 0.07);
  for (const s of sides) box(steel, x + s * (width / 2 - 0.18), 0.53, 0.59, 0.13, 1.06, 0.83);
  box(oak, x, 1.1, 0.58, width, 0.13, 1);
  box("#783d25", x, 1.036, 0.58, width, 0.045, 1);
  box(steel, x, 0.26, 0.53, width - 0.15, 0.08, 0.77);
  for (const s of sides) {
    box(s === 1 ? red : teal, x + s * 0.55, 0.55, 0.54, 0.88, 0.46, 0.6);
    box(black, x + s * 0.55, 0.62, 0.54, 0.895, 0.04, 0.62);
    box(silver, x + s * 0.55, 0.62, 0.86, 0.15, 0.09, 0.04);
  }
  for (let i = 0; i < 3; i++) {
    const dx = x - 1.27 + i * 0.18,
      h = 0.28 + 0.055 * ((i + 2) % 3);
    rod([red, teal, yellow][i]!, dx, 1.166 + h / 2, 0.48, 0.14, h, 0.14);
    rod(white, dx, 1.232 + h / 2, 0.48, 0.141, 0.083, 0.141);
    rod(silver, dx, 1.17 + h, 0.48, 0.091, 0.063, 0.091);
  }
  // Blue bench vise with opposed jaws and crossbar handle.
  box(teal, x + 1, 1.28, 0.86, 0.36, 0.24, 0.41);
  for (const s of sides) box(silver, x + 1 + s * 0.115, 1.437, 0.86, 0.087, 0.088, 0.31);
  rod(silver, x + 1, 1.262, 1.17, 0.039, 0.41, 0.039, turn);
}

function tyres({ rod, ring, box }: Wall, x: number, n: number) {
  for (let i = 0; i < n; i++) {
    const y = 0.152 + i * 0.298;
    const dx = x + (i % 2) * 0.037;
    ring(black, dx, y, 0.56, 0.97, 0.97, 1.23, 0, turn);
    for (let j = -1; j <= 1; j++) rod("#22242a", dx, y + 0.076 * j, 0.56, 0.975, 0.056, 0.975);
  }
  // Detached wheel leaning against the stack.
  if (n > 3) {
    const dx = x + 0.25;
    ring(black, dx, 0.42, 1.02, 0.86, 0.86, 0.95, 0, -0.16);
    rod(steel, dx, 0.42, 1.05, 0.565, 0.118, 0.565, 0, turn);
    ring(silver, dx, 0.42, 1.12, 0.528, 0.528, 0.14);
    for (let i = 0; i < 5; i++) box(silver, dx, 0.42, 1.129, 0.052, 0.48, 0.027, (i * Math.PI) / 5);
    rod(charcoal, dx, 0.42, 1.16, 0.128, 0.057, 0.128, 0, turn);
  }
}

function drum({ rod, box }: Wall, x: number, paint: string) {
  rod(paint, x, 0.47, 0.53, 0.62, 0.94, 0.62);
  rod(white, x, 0.46, 0.531, 0.627, 0.26, 0.627);
  for (const y of [0.035, 0.285, 0.644, 0.929]) rod(charcoal, x, y, 0.53, 0.65, 0.035, 0.65);
  rod(silver, x - 0.17, 0.958, 0.53, 0.085, 0.055, 0.085);
  box(paint, x, 0.46, 0.85, 0.128, 0.128, 0.025, Math.PI / 4);
}

function rack({ box, rod }: Wall, x: number) {
  for (const s of sides) {
    box(steel, x + s * 1.45, 1.62, 0.51, 0.099, 3.24, 0.84);
    box("#87a0a5", x + s * 1.45, 1.62, 0.948, 0.115, 3.24, 0.05);
  }
  for (let i = 0; i < 4; i++) box(orange, x, 0.21 + i * 0.84, 0.52, 2.9, 0.105, 0.84);
  for (let row = 0; row < 2; row++)
    for (let i = -1; i <= 1; i++) {
      const y = row * 0.84 + 0.58,
        dx = x + i * 0.91;
      box((row + i) % 2 ? "#a06a40" : "#bf9266", dx, y, 0.56, 0.83, 0.628, 0.64);
      box("#d4af75", dx, y, 0.56, 0.115, 0.639, 0.658);
      box(white, dx - 0.21, y + 0.04, 0.89, 0.16, 0.128, 0.018);
    }
  for (let i = -3; i <= 3; i++) {
    const dx = x + 0.395 * i;
    const oil = i < 0 ? red : teal;
    box(oil, dx, 2.205, 0.61, 0.32, 0.51, 0.4);
    box(silver, dx, 2.19, 0.823, 0.23, 0.22, 0.02);
    rod(black, dx - 0.07, 2.505, 0.61, 0.12, 0.074, 0.12);
  }
}

function compressor({ box, rod, ring }: Wall, x: number) {
  for (const s of sides) rod(black, x + s * 0.54, 0.161, 0.79, 0.31, 0.085, 0.31, 0, turn);
  rod(red, x, 0.56, 0.56, 0.74, 1.66, 0.74, turn);
  for (const s of sides) rod("#7d2521", x + s * 0.72, 0.56, 0.56, 0.765, 0.061, 0.765, turn);
  box(charcoal, x, 0.964, 0.55, 1.2, 0.12, 0.5);
  for (const s of sides) {
    rod(steel, x + s * 0.22, 1.256, 0.55, 0.31, 0.5, 0.31, -s * 0.45);
    for (let i = 0; i < 3; i++)
      rod(
        silver,
        x + s * (0.24 + 0.026 * i),
        1.31 + 0.056 * i,
        0.55,
        0.365,
        0.026,
        0.365,
        -s * 0.45,
      );
  }
  rod(black, x, 1.19, 0.77, 0.33, 0.145, 0.33, 0, turn);
  rod(white, x, 1.19, 0.861, 0.261, 0.04, 0.261, 0, turn);
  box(red, x + 0.027, 1.22, 0.891, 0.02, 0.107, 0.022, -0.78);
  box(steel, x, 2.617, 0.14, 0.176, 0.23, 0.26);
  rod(orange, x - 0.341, 1.826, 0.187, 0.052, 0.704, 0.052, 0.22);
  rod(silver, x - 0.257, 1.439, 0.187, 0.068, 0.158, 0.068, 0.22);
  for (let i = 0; i < 3; i++)
    ring("#e18f39", x, 2.19 + i * 0.046, 0.14 + i * 0.04, 0.95, 0.95, 0.19);
}

function pillar({ box }: Wall, x: number) {
  box(charcoal, x, 3.33, 0.09, 0.32, 6.66, 0.18);
  box(steel, x, 3.33, 0.205, 0.385, 6.66, 0.072);
  box("#292422", x, 0.71, 0.26, 0.46, 1.42, 0.27);
  for (let i = 0; i < 4; i++) box(yellow, x, 0.185 + i * 0.338, 0.403, 0.45, 0.148, 0.02, 0.37);
}

function windows({ box, light }: Wall, x: number) {
  box(black, x, 4.635, 0.063, 3.57, 1.845, 0.07);
  for (let i = -2; i <= 2; i++) {
    light(i % 2 ? "#97b6bb" : "#b7ced3", x + 0.686 * i, 4.62, 0.108, 0.646, 1.677, 0.037);
  }
  box(charcoal, x, 4.48, 0.144, 3.56, 0.078, 0.042);
  box(steel, x, 3.73, 0.18, 3.77, 0.097, 0.32);
}

// I-beam span with alternating braces and suspended fluorescent fittings.
function truss({ box, light }: Wall, half: number, z: number) {
  const panels = Math.ceil(half / 1.05);
  const span = (2 * half) / panels;
  for (const y of [5.81, 6.5]) {
    box(charcoal, 0, y, z, 2 * half, 0.18, 0.21);
    box(steel, 0, y + 0.102, z, 2 * half, 0.043, 0.27);
  }
  for (let i = 0; i < panels; i++) {
    const x = -half + span * (i + 0.5);
    box(
      steel,
      x,
      6.16,
      z,
      Math.hypot(span, 0.65),
      0.084,
      0.091,
      (i % 2 ? 1 : -1) * Math.atan2(0.65, span),
    );
  }
  const fixtures = Math.floor(half / 2.3);
  for (let j = 0; j < fixtures; j++) {
    const x = (j - (fixtures - 1) / 2) * 4.35;
    if ((z < 3 || z > 20) && Math.abs(x) < 1.4) continue;
    for (const s of sides) {
      box(charcoal, x + s * 0.77, 5.416, z, 0.028, 0.72, 0.028);
      light(bulb, x, 4.998, z + s * 0.108, 2.398, 0.078, 0.084);
    }
    box(steel, x, 5.109, z, 2.53, 0.155, 0.402);
  }
}

function gate({ box, light, rod, ring }: Wall, half: number) {
  for (const s of sides) {
    box("#365059", (s * (half + 3.2)) / 2, 3.35, -0.11, half - 3.2, 6.7, 0.22);
    for (let x = 3.95; x < half; x += 0.33) box("#20333a", x * s, 3.35, 0.02, 0.05, 6.7, 0.04);
    box(yellow, (s * (half + 3.2)) / 2, 2.45, 0.047, half - 3.2, 0.19, 0.03);
    // Recessed extinguisher and breaker cabinet leave room for the driver by the gate.
    const x = s * 4.24;
    box(charcoal, x, 1.37, 0.084, 0.58, 1.34, 0.12);
    rod(red, x, 1.24, 0.245, 0.265, 0.77, 0.265);
    rod(white, x, 1.23, 0.245, 0.268, 0.241, 0.268);
    rod(steel, x, 1.69, 0.245, 0.118, 0.13, 0.118);
    box(red, x, 1.787, 0.245, 0.28, 0.051, 0.063, -s * 0.147);
    ring(black, x + s * 0.129, 1.586, 0.233, 0.213, 0.36, 0.119);
    box(steel, s * 5.15, 1.68, 0.168, 0.62, 0.81, 0.212);
    box(charcoal, s * 5.15, 1.75, 0.284, 0.45, 0.28, 0.047);
    light("#ffb435", s * 5.25, 1.734, 0.32, 0.071, 0.066, 0.023);
    box(black, s * 5.15, 2.79, 0.128, 0.053, 1.42, 0.054);
    box(charcoal, (s * (half + 3.2)) / 2, 3.507, 0.137, half - 3.2, 0.099, 0.089);
    box(charcoal, (s * (half + 3.2)) / 2, 0.187, 0.134, half - 3.2, 0.357, 0.216);
    box(charcoal, s * 3.43, 2.42, 0.09, 0.46, 4.84, 0.42);
    box(steel, s * 3.263, 2.36, 0.285, 0.136, 4.72, 0.081);
    for (let i = 0; i < 11; i++)
      box(yellow, s * 3.46, 0.22 + i * 0.41, 0.32, 0.344, 0.178, 0.047, s * 0.48);
    box(black, s * 3.41, 4.73, 0.425, 0.5, 0.38, 0.36);
    light("#ff9218", s * 3.41, 4.976, 0.427, 0.267, 0.157, 0.256);
  }
  box(charcoal, 0, 5.65, -0.1, 6.4, 2.1, 0.2);
  box(steel, 0, 4.93, 0.24, 6.8, 0.66, 0.58);
  light(bulb, 0, 4.73, 0.546, 5.77, 0.075, 0.061);
  box(black, 0, 5.79, 0.35, 3.05, 0.71, 0.17);
}

export function rollingShutter() {
  const parts = batches();
  const { box, light } = wall(parts, 0, 0);
  for (let i = 0; i < 23; i++) {
    const y = -0.1 - i * 0.2;
    box(i % 2 ? "#667073" : "#737c7e", 0, y, 0, 6.395, 0.205, 0.067);
    box(steel, 0, y - 0.084, -0.043, 6.395, 0.035, 0.038);
  }
  for (let i = -2; i <= 2; i++) {
    box(charcoal, i * 1.16, -1.78, -0.08, 1.035, 0.436, 0.079);
    light("#a4c5cc", i * 1.16, -1.78, -0.125, 0.934, 0.332, 0.021);
    box(black, i * 1.16, -1.78, -0.153, 0.035, 0.343, 0.025);
  }
  box(black, 0, -4.517, -0.02, 6.392, 0.167, 0.2);
  return parts;
}

export function workshopProps(half: number) {
  const parts = batches();
  const rear = wall(parts, 0, -11);
  const { box, rod, light } = rear;
  bench(rear, -1.72, 3.22);
  bench(rear, 1.72, 3.22);
  box(charcoal, 0, 4.27, 0.13, 10.25, 2.28, 0.225);
  box(steel, 0, 5.406, 0.27, 10.26, 0.091, 0.315);
  light(bulb, 0, 3.118, 0.29, 9.81, 0.047, 0.061);
  box(charcoal, 0, 6.78, 11.5, 2 * half, 0.16, 23);
  for (let i = -4; i <= 4; i++) box("#393f44", (i * half) / 5, 6.612, 11.5, 0.123, 0.175, 23);
  for (const z of [2.3, 6.9, 11.5, 16.1, 20.7]) truss(rear, half, z);
  for (const s of sides) {
    pillar(rear, s * 5.385);
    trolley(rear, s * 4.31, s === 1 ? red : "#22546b");
    if (s < 0) {
      // Wall clock, lenses and hub.
      rod(charcoal, -4.31, 2.23, 0.125, 0.944, 0.121, 0.944, 0, turn);
      rod(white, -4.31, 2.23, 0.203, 0.796, 0.06, 0.796, 0, turn);
      box(black, -4.398, 2.32, 0.248, 0.044, 0.293, 0.028, 0.767);
      box(black, -4.195, 2.346, 0.248, 0.039, 0.34, 0.027, -0.822);
      rod(red, -4.31, 2.23, 0.277, 0.073, 0.046, 0.073, 0, turn);
    }
    if (half > 10) {
      rack(rear, s * 8.33);
      windows(rear, s * 8.33);
      tyres(rear, s * 6.145, 4);
      pillar(rear, s * 10.23);
    }
    if (half > 14) {
      windows(rear, s * 12.942);
      compressor(rear, s * 11.77);
      tyres(rear, s * 13.598, 5);
    }
    const side = wall(parts, s * half, 0.5, -s * turn);
    for (let i = -2; i <= 2; i++) windows(side, i * 4.6);
    for (const d of sides) {
      for (const i of [2.3, 6.9, 11.34]) pillar(side, d * i);
      side.rod(d === 1 ? orange : steel, 0, 5.99 + d * 0.13, 0.384, 0.174, 22.8, 0.174, turn);
    }
    side.rod(red, 0, 3.32, 0.24, 0.094, 22.8, 0.094, turn);
    bench(side, 0, 3.43);
    if (s > 0) rack(side, -s * 4.62);
    else {
      for (let i = -1; i <= 1; i++) drum(side, 4.62 + i * 0.838, [orange, red, teal][i]!);
      for (let i = 0; i < 2; i++) {
        side.ring(black, 4.06 + i * 1.12, 2.157, 0.19, 1.04, 1.04, 1.09);
        side.ring(steel, 4.06 + i * 1.12, 2.157, 0.21, 0.635, 0.635, 0.482);
      }
    }
    tyres(side, -s * 8.21, 5);
    tyres(side, -s * 9.35, 3);
    compressor(side, s * 4.064);
    trolley(side, s * 5.58, s > 0 ? red : teal);
    for (let i = 0; i < 3; i++) drum(side, s * (7.87 + 0.724 * i), [red, teal, orange][i]!);
    rod("#87372a", s * (half - 1.02), 6.28, 11.5, 0.24, 22.8, 0.24, 0, turn);
  }
  const front = wall(parts, 0, 12, Math.PI);
  gate(front, half);
  for (const s of sides) {
    if (half > 10) windows(front, s * 7.98);
    if (half > 14) windows(front, s * 12.42);
  }
  return parts;
}

export function villageView() {
  const parts = batches();
  const { box, rod } = wall(parts, 0, 12);
  box("#aba497", 0, -0.05, 3.7, 44, 0.1, 7.4);
  box("#616a75", 0, -0.065, 12, 44, 0.129, 10);
  box("#cdb39b", 0, 0.02, 17, 44, 0.16, 2.7);
  box("#82a651", 0, -0.01, 21, 44, 0.17, 6);
  for (let i = -5; i <= 5; i++) box("#ece6ce", i * 4, 0.008, 11.9, 2.2, 0.01, 0.115);
  for (let i = -2; i <= 2; i++) {
    const x = i * 10;
    box(i % 2 ? "#fee3bb" : "#fff2d9", x, 1.923, 21, 8, 3.86, 5.8);
    box("#a75537", x, 3.96, 21, 8.84, 0.36, 6.9);
    for (let j = 0; j < 12; j++)
      box("#e4b58e", x, 4.14 + j * 0.13, 21, 7.91 * (1 - j / 12), 0.14, 6.64);
    box("#825437", x, 3.24, 17.6, 4.26, 0.17, 1.32);
    box("#b77a51", x, 3.47, 17.55, 4.59, 0.31, 1.51);
    for (const s of sides) {
      box("#ba5d39", x + 2.25 * s, 4.88, 21, 5, 0.16, 6.88, -s * 0.388);
      box("#6d4c3f", x + 2.44 * s, 1.74, 18, 1.89, 1.95, 0.12);
      box("#90bbba", x + 2.44 * s, 1.74, 17.92, 1.65, 1.74, 0.07);
      box(white, x + 2.44 * s, 1.74, 17.82, 0.09, 1.74, 0.085);
      box("#f3d3a2", x + s * 1.384, 1.62, 17.04, 0.172, 3.21, 0.178);
      box("#d6d5ba", x + s * 2.083, 0.42, 16.86, 3.34, 0.84, 0.26);
    }
    box("#805136", x, 1.38, 18, 1.64, 2.68, 0.13);
    box("#cfa162", x + 0.6, 1.29, 17.875, 0.081, 0.344, 0.12);
    box("#8a6454", x, 0.135, 16.84, 2.16, 0.08, 1.2);
    rod("#795d3c", x + 4.96, 1.78, 17.69, 0.359, 3.4, 0.359);
    for (let j = -1; j <= 1; j++)
      parts.lit.push({
        color: j ? "#719944" : "#a0c45f",
        p: [x + 4.96 + j, 3.94 - 0.64 * Math.abs(j), 17.69],
        s: [2.74, 2.6, 2.61],
      });
  }
  return parts;
}
