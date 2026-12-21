import {
  type PlantMesh,
  type Point,
  type PlantModel,
  turn,
  radial,
  jade,
  twig,
  ivory,
} from "./plant-geometry";

const bark = "#865033",
  wood = "#ac6a3c";

function roots(p: PlantMesh, r: number) {
  for (let i = 0; i < 6; i++)
    p.rod([0, r * 1.6, 0], radial([0, 0, 0], (i * turn) / 6, r * 2.4), r * 0.7, bark, 0.016);
}

// Fronds have a curved spine, gaps between leaflets, and a hanging tip.
function palm(
  height: number,
  lean: number,
  base: number,
  colors: string[],
  trailing = false,
): PlantModel {
  return (p) => {
    roots(p, Math.min(base, 0.152));
    const rings = Math.ceil(height * 6);
    const at = (t: number): Point => [lean * t * (1.35 - 0.35 * t), height * t, 0];
    for (let i = 0; i < rings; i++) {
      const t = i / rings,
        r = base * (1 - 0.55 * t + 0.12 * Math.cos(7 * t));
      p.rod(at(t), at((i + 1) / rings), r, i % 2 ? wood : "#9d6239", r * 0.87, 9);
    }
    const crown = at(1);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        run = i < 9 ? 1.12 : 0.87,
        slope = i < 9 ? Math.max(-height * 0.54, -0.32 + 0.19 * Math.cos(i)) : 0.36;
      const green = colors[i % colors.length]!;
      const point = (t: number): Point => radial(crown, a, run * t, slope * t + 1.64 * t * (1 - t));
      for (let j = 0; j < 10; j++) {
        const t = j / 10,
          w = 0.04 + 0.17 * Math.sin(Math.PI * t) ** 0.7;
        const start = point(t),
          end = point(t + 0.1);
        for (const sign of [-1, 1]) {
          const side = (u: number) => radial(point(u), a + sign * Math.PI * 0.5, w, -w * 0.54);
          p.quad(start, side(t + 0.049), side(t + 0.136), end, green);
        }
      }
    }
    for (let i = 0; i < 4; i++)
      p.blob(
        radial(crown, i * 1.56, 0.135, -0.08),
        0.102,
        0.128,
        0.102,
        i % 2 ? "#b4b437" : "#85972a",
        true,
      );
    if (trailing)
      for (let i = 0; i < 5; i++) {
        const start = at(0.35 + i * 0.13),
          end = radial(start, 0.7, 0.14, -0.32 - 0.26 * (i % 3));
        p.rod(start, end, 0.012, twig);
        for (let k = 0; k < 7; k++)
          p.leaf(
            [end[0], end[1] + 0.067 * k, end[2]],
            k * 2.4,
            0.116,
            -0.16,
            0.055,
            jade[k % 3]!,
            0.074,
            3,
          );
      }
  };
}

function banana(kind: "banana" | "red" | "spiked"): PlantModel {
  return (p) => {
    const red = kind === "red",
      spiked = kind === "spiked";
    roots(p, 0.139);
    for (let i = 0; i < 5; i++)
      p.rod(
        [0, i * 0.18, 0],
        [0, (i + 1) * 0.18, 0],
        0.17 - 0.018 * i,
        i % 2 ? "#87903b" : "#9c6e31",
        0.142 - 0.018 * i,
        10,
      );
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4,
        h = i * 0.089 - 0.21,
        r = 1 - i * 0.044;
      const at = radial([0, 0.78, 0], a, 0.22, 0.22 + h * 0.35);
      p.rod([0, 0.62, 0], at, 0.029, red ? "#a23b33" : twig, 0.018);
      const w = spiked ? 0.085 : 0.216;
      p.leaf(at, a, r, h, w, jade[i % 4]!, 0.32, 8);
      const along = (t: number) => radial(at, a, r * t, h * t + 0.32 * 4 * t * (1 - t) + 0.008);
      for (let j = 0; j < 8; j++)
        p.rod(along(j / 8), along((j + 1) / 8), 0.009, red ? "#f57453" : "#b8d74c", 0.006, 3);
      if (red)
        for (const sign of [-1, 1]) {
          const edge = (t: number) =>
            radial(
              along(t),
              a + (sign * Math.PI) / 2,
              w * Math.sin(Math.PI * t) ** 0.72,
              -0.32 * w * Math.sin(Math.PI * t) ** 0.72,
            );
          for (let j = 0; j < 8; j += 2)
            p.rod(edge(j / 8), edge((j + 2) / 8), 0.013, "#f15a46", 0.011, 3);
        }
    }
    if (kind === "banana") {
      const end: Point = [0.23, 0.86, 0.31];
      p.rod([0, 1, 0], end, 0.026, twig);
      for (let i = 0; i < 18; i++) {
        const base = radial(end, i * 2.4, 0.035, -i * 0.016),
          tip = radial(base, i * 2.4, 0.12, 0.066);
        p.rod(base, tip, 0.053, i % 3 ? "#accb32" : "#c5db39", 0.032);
      }
      p.blob([0.23, 0.49, 0.31], 0.054, 0.118, 0.063, "#9f2862", true);
    } else
      for (let i = 0; i < 8; i++) {
        const q = radial([0, 0, 0], i * 0.79, 0.36);
        p.rosette(q, 0.25, 0.46, 6);
        if (red) p.flower(radial(q, 0, 0.05, 0.32), 0.129, "#ffb3b9", 5);
      }
  };
}

function pine(palette: string[], crystal = false): PlantModel {
  return (p) => {
    p.rod([0, 0, 0], [0, 1, 0], 0.135, wood, 0.085, 10);
    palette.forEach((col, k) => {
      const r = 0.73 * (1 - (k * 0.69) / palette.length),
        y = 0.29 + (k * 1.3) / palette.length;
      const at = (i: number, t: number): Point =>
        radial(
          [0, y + t * (crystal ? 0.91 : 0.99), 0],
          (i * turn) / 28,
          r * (1 - t) * (i % 2 ? 0.81 : 1),
          i % 2 ? 0 : -0.085 * (1 - t),
        );
      for (let j = 0; j < 28; j++) {
        p.tri([0, y + 0.07, 0], at(j, 0), at(j + 1, 0), col);
        p.quad(at(j, 0), at(j + 1, 0), at(j + 1, 0.13), at(j, 0.13), col);
        p.tri(at(j, 0.13), at(j + 1, 0.13), at(j, 1), col);
      }
    });
    if (crystal) {
      const y = 0.29 + 1.3 * (1 - 1 / palette.length) + 0.88;
      p.rod([0, y - 0.12, 0], [0, y + 0.11, 0], 0.008, "#e6a9ff", 0.115);
      p.rod([0, y + 0.11, 0], [0, y + 0.38, 0], 0.115, "#af78ee", 0);
    }
  };
}

function blossom(drooping: boolean): PlantModel {
  return (p) => {
    roots(p, 0.203);
    const fork: Point = [-0.22, 0.78, 0],
      main: Point = [0.06, 1.35, 0];
    p.rod([0, 0, 0], fork, 0.251, bark, 0.14, 10);
    p.rod(fork, main, 0.15, bark, 0.117);
    const colors = drooping
      ? ["#469144", "#6fb748", "#8ecd50", "#b3de55"]
      : ["#ed6196", "#f88bb4", "#ffadc7", "#ffcbdb"];
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        q = radial(main, a, i < 6 ? 0.86 : 0.42, i < 6 ? 0.19 + 0.185 * Math.cos(i * 3) : 0.72);
      const elbow = radial(fork, a, 0.48, 0.31);
      p.rod(fork, elbow, 0.115, bark, 0.07);
      p.rod(elbow, q, 0.078, wood, 0.046);
      for (let j = 0; j < 6; j++)
        p.blob(
          radial(q, j * 2.4, 0.35 - 0.048 * j, j * 0.088),
          0.447,
          0.32,
          0.442,
          colors[Math.floor(j * 0.63)]!,
          !drooping,
        );
      if (drooping)
        for (let j = 0; j < 4; j++) {
          const stem = radial(q, (j * turn) / 4, 0.44, -0.09);
          for (let k = 0; k < 5; k++) {
            const r = 0.146 - 0.019 * k;
            p.blob(
              radial(stem, a, 0.035 * k, -k * (0.13 + 0.041 * Math.sin(i + j))),
              r,
              r * 1.44,
              r,
              ["#9761e6", "#b37cff", "#cfa0ff"][Math.floor(k / 2)]!,
            );
          }
        }
    }
  };
}
function birch(tall: boolean): PlantModel {
  return (p) => {
    const start: Point = [0, 0, 0],
      fork: Point = [tall ? 0.12 : -0.085, tall ? 1.12 : 0.7, 0];
    p.rod(start, fork, 0.112, ivory, 0.073, 9);
    for (let i = 0; i < 7; i++)
      p.box(
        [(fork[0] * i) / 7, 0.061 + (fork[1] * i) / 7, 0],
        0.197 - i * 0.007,
        0.033,
        0.17,
        "#635457",
        i * 1.67,
      );
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4,
        elbow = radial(fork, a, 0.38, 0.28 + i * 0.034);
      const end = radial(elbow, a, 0.18, i * 0.14);
      p.rod(fork, elbow, 0.073, "#f3e1d7", 0.06);
      p.rod(elbow, end, 0.062, ivory, 0.028);
      p.rod(elbow, radial(elbow, a - 1, 0.25, 0.34), 0.046, ivory, 0.017);
      p.blob(end, 0.42, 0.235, 0.387, "#c3dff6", true);
      p.blob(radial(end, a, 0.067, 0.142), 0.31, 0.243, 0.28, "#fbffff", true);
    }
  };
}
function shrub(snow: boolean): PlantModel {
  return (p) => {
    for (let i = 0; i < 11; i++) {
      const q = radial([0, 0.2, 0], i * 2.4, 0.49 - i * 0.041, i * 0.022);
      p.blob(q, 0.32, 0.283, 0.311, jade[i % 3]!, true);
      if (snow)
        p.blob(radial(q, 0, 0.01, 0.106), 0.35, 0.25, 0.33, i % 2 ? "#e3f6ff" : "#fffaff", true);
      else
        for (let j = 0; j < 4; j++)
          p.flower(
            radial(q, i * 2.4 + j * 0.61, 0.25, 0.137 + 0.09 * Math.sin(j)),
            0.078,
            ivory,
            5,
          );
    }
  };
}
function roadside(round: boolean): PlantModel {
  return (p) => {
    roots(p, 0.115);
    p.rod([0, 0, 0], [0, 1.6, 0], 0.113, bark, 0.058);
    p.blob([0, 1.62, 0], 0.67, round ? 0.77 : 0.94, 0.69, "#489648", true);
    p.blob(
      [0, round ? 1.85 : 2.19, 0],
      round ? 0.65 : 0.48,
      0.66,
      round ? 0.63 : 0.46,
      "#7eb942",
      true,
    );
    for (let i = 0; i < 6; i++)
      p.blob(radial([0, 1.27, 0], (i * turn) / 6, 0.377), 0.315, 0.36, 0.32, "#438746", true);
  };
}

export const trees: Record<string, PlantModel> = {
  sikas: (p) => {
    p.rod([0, 0, 0], [0, 0.53, 0], 0.196, bark, 0.14, 10);
    for (let j = 0; j < 30; j++)
      p.blob(
        radial([0, 0.056, 0], j * 2.4, 0.16, j * 0.015),
        0.076,
        0.1,
        0.076,
        j % 2 ? wood : bark,
      );
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        h = i * 0.054 - 0.18;
      const at = (t: number) =>
        radial([0, 0.45, 0], a, t * (0.96 - i * 0.027), h * t + 1.09 * t * (1 - t));
      for (let j = 0; j < 10; j++) {
        const point = at(j / 10),
          end = at((j + 1) / 10);
        p.rod(point, end, 0.009, twig, 0.007, 3);
        for (const s of [-1, 1])
          p.leaf(
            point,
            a + s * 0.91,
            0.217 - 0.009 * j,
            0.028 + h * 0.05,
            0.071,
            jade[i % 4]!,
            0.02,
            2,
          );
      }
    }
  },
  pisanghias: banana("banana"),
  tropisduri: banana("spiked"),
  tropisbintang: banana("red"),
  kelapajalar: palm(1.5, 2.12, 0.174, jade, true),
  kelapatipis: palm(1.12, 0, 0.096, ["#105836", "#267d3f", "#49983f"]),
  kelapasemak: palm(0.74, 0.04, 0.247, ["#509235", "#8fc530", "#b0d947"]),
  kelapamini: palm(0.48, 0, 0.14, jade),
  kelapalengkung: palm(2.2, 0.91, 0.172, jade),
  kelapatropis: palm(2.36, 0.07, 0.157, ["#459836", "#69ae2d", "#98d62d"]),
  kelapatinggi: palm(3.1, -0.18, 0.144, ["#206a36", "#308045", "#499a40"]),
  kelapaemas: palm(0.97, 0.12, 0.143, ["#f59a2a", "#f9c42f", "#ffe15a"]),
  sakuramimpi: blossom(false),
  wisteria: blossom(true),
  pinuspink: pine(["#f476ac", "#ff9fc2", "#afdafa"]),
  pinusbiru: pine(["#5b62cf", "#6aaffb", "#baf6ff"]),
  pinuses: pine(["#2587ba", "#23beba", "#6edce9"], true),
  pinusungu: pine(["#8443b5", "#ab75e8", "#dca4f7"], true),
  pohones: pine(["#53e0e7", "#fff5ae", "#fa99ce", "#a7f1ae", "#a6ecfe", "#ffbce3"]),
  birchsaljua: birch(false),
  birchsaljub: birch(true),
  semaksalju: shrub(true),
  semakbunga: shrub(false),
  tepijalan1: roadside(true),
  tepijalan2: roadside(false),
};
