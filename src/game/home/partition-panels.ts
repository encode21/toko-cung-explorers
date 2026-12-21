import {
  ScreenParts,
  type PanelSize,
  cream,
  white,
  dark,
  oak,
  walnut,
  gold,
  iron,
  blue,
  aqua,
  rose,
  sides,
} from "./partition-parts";
import { shape } from "./lamp-details";

function fan(p: ScreenParts, x: number, y: number, w: number, c: string) {
  p.items.push(shape([x, y, 0], [w, w, 1.45], c, "arch"));
  for (let i = 1; i < 8; i++)
    p.bar(
      x,
      y,
      x + Math.cos((i * Math.PI) / 8) * w * 0.46,
      y + Math.sin((i * Math.PI) / 8) * w * 0.46,
      0.033,
      c,
    );
}
function arabic(p: ScreenParts, id: string) {
  p.box(0, 1.61, 2.4, 3.22, 0.16, cream);
  for (let i = -3; i <= 3; i++) p.box(i * 0.35, 3.35, 0.21, 0.3, 0.21, cream);
  for (const y of [0.12, 1.2, 3.16]) p.box(0, y, 2.4, 0.115, 0.28, "#e1b982");
  const triple = id === "araba",
    violet = "#7a398f";
  if (id === "arabjendela") {
    p.grid(0, 0.65, 2.31, 0.93, 8, 3, 0.04, gold, 0.195);
    for (const s of sides) {
      p.items.push(
        shape([0, 2.19, s * 0.1], [1.5, 0.068, 1.5], violet, "cylinder", { rx: Math.PI / 2 }),
      );
      p.ring(0, 2.19, 1.56, gold, 0.57, s * 0.132);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        p.bar(
          0.6 * Math.cos(a),
          2.19 + 0.6 * Math.sin(a),
          0.6 * Math.cos(a + Math.PI / 2),
          2.19 + 0.6 * Math.sin(a + Math.PI / 2),
          0.035,
          cream,
          s * 0.13,
        );
      }
    }
  } else
    for (const x of triple ? [-0.71, 0, 0.71] : [0]) {
      const w = triple ? 0.56 : 1.55,
        y = triple ? 2.4 : 2.1;
      p.box(x, (1.26 + y) / 2, w, y - 1.26, 0.22, violet);
      p.ball(x, y, 0, w, violet, w, 0.221);
      for (const s of sides) {
        p.bar(x - w / 2, y, x, triple ? 2.86 : 2.95, 0.048, gold, s * 0.12);
        p.bar(x + w / 2, y, x, triple ? 2.86 : 2.95, 0.048, gold, s * 0.12);
        if (!triple)
          for (let i = -2; i <= 2; i++) {
            p.bar(i * 0.29, 1.37, i * 0.29, 2.55, 0.026, cream, s * 0.116);
            for (const d of sides)
              p.bar(i * 0.29, 1.75, i * 0.29 + d * 0.145, 2.14, 0.028, cream, s * 0.119);
          }
      }
    }
}
function artwork(p: ScreenParts, id: string, w: number, h: number) {
  p.frame(0, h / 2, w, h, 0.092, dark, 0.21);
  if (id === "seni") {
    const colors = ["#ff4547", gold, "#90bbfa", rose, "#82e2bc", aqua];
    p.box(0, h / 2, w - 0.15, h - 0.15, 0.08, dark);
    const edges = [0.1, 0.63, 1.18, 1.54, 2.3];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 6; j++) {
        const a = edges[i]!,
          b = edges[i + 1]!;
        p.box(
          (a + b - w) / 2,
          0.375 + 0.55 * j,
          b - a - 0.038,
          0.512,
          0.126,
          colors[(i * 2 + j * 5) % 6]!,
        );
      }
    for (const s of sides)
      p.items.push(shape([0.4, 1.03, s * 0.085], [1.51, 1.51, 0.36], dark, "arch"));
  } else {
    const colors = ["#693770", "#9b5570", "#db7655", "#efaa47", "#f7d466", "#ffeca1"];
    colors.forEach((c, i) => p.box(0, 0.375 + i * 0.55, w - 0.18, 0.55, 0.082, c));
    p.grid(0, h / 2, w - 0.15, h - 0.2, 4, 6, 0.027, dark, 0.121);
    for (const s of sides) {
      p.bar(-0.12, 0.09, 0.04, 1.7, 0.211, walnut, s * 0.041);
      for (const d of sides)
        for (let i = 0; i < 3; i++) {
          const y = 0.96 + i * 0.54;
          p.bar(0, y, d * 0.73, y + 0.53, 0.098, walnut, s * 0.081);
          p.bar(d * 0.73, y + 0.53, d * 1.12, y + 0.6, 0.047, walnut, s * 0.081);
          p.bar(d * 0.42, y + 0.3, d * 0.45, y + 0.87, 0.049, walnut, s * 0.081);
        }
      p.bar(0.03, 1.67, -0.15, 3.37, 0.114, walnut, s * 0.07);
    }
  }
}

export function panel(p: ScreenParts, { id, w, h }: PanelSize) {
  const slab = (c: string, d = 0.16) => p.box(0, h / 2, w, h, d, c);
  const cap = (c: string, t = 0.105) => {
    for (const y of [t / 2, h - t / 2]) p.box(0, y, w, t, 0.27, c);
  };
  switch (id) {
    case "perapian":
    case "bata":
    case "putih":
      p.bricks(w, h, id !== "putih");
      if (id === "perapian") {
        p.box(0, 0.64, 1.94, 0.84, 0.15, "#221b2a", 0.14);
        for (const x of sides) p.box(x * 0.97, 0.64, 0.05, 0.89, 0.05, gold, 0.21);
        for (const y of [0.19, 1.1]) p.box(0, y, 2.17, 0.107, 0.42, iron, 0.038);
        for (let i = -5; i <= 5; i++) {
          const t = 0.27 + ((i * i) % 7) * 0.077;
          p.items.push(
            shape(
              [i * 0.158, 0.27 + t / 2, 0.23],
              [0.15, t, 0.035],
              i % 2 ? "#ff9f19" : "#fa5622",
              "cone",
            ),
          );
          p.ball(i * 0.158, 0.305, 0.23, 0.14, gold, 0.09, 0.034);
        }
      }
      break;
    case "kulit":
      slab(walnut);
      for (let i = 0; i < 14; i++)
        for (let j = 0; j < 6; j++) {
          const k = (i * 17 + j * 11) % 7;
          p.box(
            ((i - 6.5) * w) / 14,
            ((j + 0.5) * h) / 6,
            w / 14 - 0.009,
            h / 6 - 0.012,
            0.19 + k * 0.015,
            [oak, "#a36136", "#844927", "#673523"][k % 4]!,
          );
        }
      break;
    case "arabjendela":
    case "araba":
    case "arabb":
      arabic(p, id);
      break;
    case "lilac":
      p.boards(w, h, 11, ["#eac1f5", "#d6a5ee", "#dba9f2"]);
      cap("#af81d4");
      break;
    case "pohon":
    case "seni":
      artwork(p, id, w, h);
      break;
    case "besi":
    case "teralis":
    case "mewah":
    case "kaca": {
      const base = id === "besi" ? 1.13 : id === "mewah" ? 0.25 : 0.077;
      const c = id === "teralis" ? iron : dark;
      p.box(0, base / 2, w, base, 0.21, c);
      if (id !== "kaca") {
        p.frame(0, (h + base) / 2, w, h - base, 0.074, c, 0.199);
        p.grid(
          0,
          (h + base) / 2,
          w,
          h - base,
          id === "teralis" ? 9 : 4,
          id === "teralis" ? 12 : 4,
          0.048,
          c,
          0.08,
        );
      } else cap(iron, 0.068);
      if (id === "kaca" || id === "mewah") {
        p.pane(0, (h + base) / 2, w - 0.02, h - base - 0.064);
        for (const s of sides)
          for (let i = 0; i < 2; i++)
            p.bar(
              0.16 + i * 0.17,
              1.65,
              0.95 + i * 0.17,
              2.91,
              i ? 0.028 : 0.09,
              "#daf8ff",
              s * 0.012,
            );
      }
      break;
    }
    case "hitam":
      slab("#343340");
      p.frame(0, h / 2, w, h, 0.126, oak, 0.21);
      for (let i = -5; i <= 5; i++)
        for (let j = 0; j < 16; j++)
          p.box(i * 0.19, 0.31 + j * 0.19, 0.044, 0.044, 0.17, "#181821");
      for (const s of sides) {
        p.items.push(
          shape([s * 0.47, 2.39, 0.099], [0.48, 0.64, 0.019], s === 1 ? cream : "#efbd68", "box", {
            rz: s * 0.11,
          }),
        );
        p.ball(s * 0.47, 2.64, 0.132, 0.067, rose);
        p.box(s * 0.56, 1.21, 0.282, 0.264, 0.278, "#c86240", 0.15);
        p.ball(s * 0.56, 1.512, 0.167, 0.247, "#8fba49", 0.425);
        p.ball(s * 0.56 + 0.12, 1.475, 0.167, 0.115, "#548c40", 0.226);
      }
      p.box(0, 1.04, 2.08, 0.091, 0.38, oak, 0.105);
      break;
    case "mint":
    case "santotinggi":
    case "santovent":
    case "santojendela": {
      const mint = id === "mint",
        small = id === "santotinggi";
      slab(white);
      cap(cream);
      if (id !== "santovent") {
        const a = mint ? 0.86 : small ? 0.72 : 1.49,
          b = mint ? 2.68 : small ? 0.85 : 1.67,
          y = small ? 1.64 : 1.85;
        const c = mint ? "#22b6aa" : blue;
        p.box(0, y, a, b, 0.194, c);
        p.frame(0, y, a, b, 0.076, c, 0.254);
        p.grid(0, y, a, b, 2, small ? 5 : 8, 0.042, mint ? white : "#479cdc", 0.211);
        p.box(0, y - b / 2, a + 0.18, 0.105, 0.28, c);
      }
      if (small || id === "santovent")
        for (const x of small ? [-0.21, 0.21] : [-0.41, 0, 0.41])
          p.box(x, 2.81, 0.156, 0.35, 0.17, iron);
      break;
    }
    case "arch":
      p.box(0, 0.349, w, 0.698, 0.224, cream);
      p.frame(0, 1.511, w, 1.674, 0.113, cream, 0.199);
      p.grid(0, 1.511, w, 1.674, 4, 3, 0.046, cream, 0.14);
      p.pane(0, 1.511, w - 0.19, 1.64);
      fan(p, 0, 2.298, w, cream);
      break;
    case "es":
    case "esmini":
      slab("#b4faff");
      p.grid(0, h / 2, w, h, 3, 4, 0.043, "#d7ffff", 0.188);
      for (let i = 0; i < 4; i++)
        for (const s of sides)
          for (const face of sides)
            p.bar(
              s * 1.18,
              ((i + 0.27) * h) / 4,
              s * 0.14,
              ((i + 0.86) * h) / 4,
              0.049,
              aqua,
              face * 0.089,
            );
      cap("#e7ffff");
      break;
    case "hinoki":
    case "hanjijendela":
    case "hanji": {
      const c = id === "hinoki" ? "#d18b4a" : "#993f22";
      slab(cream);
      cap(c, 0.158);
      if (id !== "hanji") {
        const a = id === "hinoki" ? w : 1.69,
          b = id === "hinoki" ? h : 1.86;
        p.frame(0, h / 2, a, b, 0.114, c, 0.243);
        p.grid(0, h / 2, a, b, 6, 9, 0.044, c, 0.21);
        if (id === "hanjijendela") p.frame(0, h / 2, a - 0.34, b - 0.36, 0.06, c, 0.254);
      }
      break;
    }
    case "natalmerah":
    case "natalputih":
    case "natalhijau": {
      const c = id === "natalmerah" ? "#b21d32" : id === "natalputih" ? white : "#207d47";
      slab(c);
      p.frame(0, h / 2, w, h, 0.16, c, 0.251);
      p.grid(0, h / 2, w, h, 2, 2, 0.17, c, 0.248);
      for (const s of sides)
        for (const y of [0.91, 2.59]) p.frame(s * 0.559, y, 0.899, 1.43, 0.053, c, 0.202);
      break;
    }
    case "tropis":
      p.boards(w, h, 9, [oak, walnut, "#864323"]);
      p.boards(w, 1.19, 42, ["#dda452", "#f2c15c", "#ffdd75"], 0, 0.22);
      p.box(0, 1.25, w, 0.14, 0.261, walnut);
      cap(walnut);
      break;
    case "retromerah":
    case "retroputih":
      slab(id === "retromerah" ? "#d12a2c" : white);
      cap(iron);
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 2; j++)
          p.box((i - 5.5) * 0.2, 1.18 + j * 0.2, 0.2, 0.2, 0.217, (i + j) % 2 ? dark : white);
      for (const y of [1.05, 1.51]) p.box(0, y, w, 0.059, 0.249, iron);
      break;

    case "rotan":
      for (const s of sides) {
        const x = s * 0.5;
        p.box(x, 1.09, 0.93, 1.86, 0.097, cream);
        p.frame(x, 1.06, 0.985, 1.99, 0.068, oak, 0.13);
        p.grid(x, 1.06, 0.96, 1.88, 9, 2, 0.019, "#e1b976", 0.112);
        fan(p, x, 2.045, 0.985, oak);
        p.box(x, 0.08, 0.128, 0.16, 0.592, oak);
      }
      break;
    case "sulur":
      p.frame(0, h / 2, w, h, 0.145, walnut, 0.195);
      p.lattice(0, h / 2, w - 0.19, h - 0.18, 5, 0.057, oak);
      for (const s of sides)
        for (let i = 0; i < 5; i++) {
          const x = s * (0.966 - i * 0.196),
            y = 2.12 + 0.255 * i;
          p.ball(x, y, 0, 0.412, "#46823b", 0.69, 0.335);
          p.ball(x, y + 0.16, 0.154, 0.219, i % 2 ? rose : "#ff456d", 0.214, 0.14);
        }
      break;
    case "kapsul":
      slab("#ced4df");
      cap(iron, 0.24);
      p.frame(0, h / 2, w, h, 0.2, iron, 0.51);
      p.frame(0, 1.7, 1.44, 2.25, 0.126, white, 0.39);
      p.box(0, 0.135, 1.97, 0.27, 0.885, iron);
      p.box(0, 1.79, 1.187, 1.94, 0.205, "#565886");
      for (const s of sides) {
        p.box(s * 0.518, 1.79, 0.068, 1.73, 0.224, rose);
        p.items.push(
          shape([0, 1.66, s * 0.155], [0.739, 0.137, 0.739], rose, "cylinder", { rx: Math.PI / 2 }),
        );
        p.ring(0, 1.66, 0.884, white, 2.5, s * 0.196);
      }
      break;
    case "tua":
      slab("#aa9e77");
      for (let j = 0; j < 12; j++)
        p.box(
          (j - 5.5) * 0.2,
          0.27 + ((7 * j) % 5) * 0.043,
          0.2,
          0.54 + ((7 * j) % 5) * 0.086,
          0.191,
          "#787447",
        );
      p.box(0, 0.175, w, 0.35, 0.241, walnut);
      p.box(0, 0.399, w, 0.09, 0.22, oak);
      break;
    case "beton":
    case "betonlubang":
      slab("#b2aaa0");
      p.box(0, 0.167, w, 0.334, 0.265, iron);
      for (const x of [-0.94, -0.26, 0.26, 0.94])
        for (const y of [0.56, 1.36, 2.28, 3.09]) p.ball(x, y, 0, 0.051, "#817e77", 0.051, 0.173);
      if (id === "betonlubang") {
        p.box(0, 2.19, 1.71, 0.351, 0.204, dark);
        p.frame(0, 2.19, 1.7, 0.36, 0.052, "#827a75", 0.23);
      }
      break;
    case "mesir":
      for (const x of [-0.688, 0, 0.688]) {
        p.items.push(shape([x, 1.64, 0], [0.364, 3.22, 0.364], "#db8345", "cylinder"));
        for (const y of [0.125, 0.416, 2.964, 3.17])
          p.box(x, y, 0.417, 0.21, 0.41, y > 3 ? blue : gold);
      }
      p.box(0, 3.375, w, 0.25, 0.46, oak);
      p.box(0, 0.051, w, 0.102, 0.439, oak);
      break;
    case "lab":
      slab(iron);
      for (const s of sides) {
        p.box(s * 0.59, h / 2, 1.112, h - 0.19, 0.207, white);
        p.frame(s * 0.59, h / 2, 1, h - 0.4, 0.042, "#aabccd", 0.243);
        p.box(s * 0.59, 2.22, 0.749, 0.514, 0.236, iron);
        p.box(s * 0.59, 2.22, 0.622, 0.4, 0.247, aqua);
        p.box(s * 0.59, 0.45, 0.667, 0.043, 0.22, iron);
      }
      break;
    case "pasir":
      slab("#f2bf68");
      cap(oak, 0.185);
      for (const y of [0.268, 0.651, 2.946, 3.34]) p.box(0, y, w, 0.056, 0.201, gold);
      for (const face of sides) {
        p.ring(0, 1.78, 0.61, blue, 1.1, face * 0.103);
        for (const s of sides)
          for (let j = 0; j < 3; j++)
            p.bar(
              s * 0.295,
              1.73 + j * 0.111,
              s * (0.826 + j * 0.124),
              1.73 + j * 0.19,
              0.082,
              blue,
              0.091 * face,
            );
      }
      for (let i = 0; i < 8; i++)
        for (const y of [0.357, 3.04])
          for (const face of sides)
            p.bar(
              -1.16 + i * 0.29,
              y + (i % 2) * 0.213,
              -0.87 + i * 0.29,
              y + (1 - (i % 2)) * 0.213,
              0.079,
              blue,
              face * 0.094,
            );
      break;
    case "duas":
    case "duam":
    case "dual":
    case "birus":
    case "birum":
    case "birul": {
      const cyan = id.startsWith("biru"),
        c = cyan ? white : "#5c5560";
      slab(cyan ? "#65c9e5" : dark);
      cap(cream, 0.136);
      p.box(0, 1.12, w, 0.145, 0.262, c);
      for (let j = 0; j < Math.round(w / 1.2); j++) {
        const x = (j + 0.5) * 1.2 - w / 2;
        p.frame(x, 0.603, 0.978, 0.72, 0.048, c, 0.222);
        p.frame(x, 2.26, 0.978, 1.91, 0.059, c, 0.222);
        p.frame(x, 2.26, 0.813, 1.753, 0.027, c, 0.187);
      }
      break;
    }
    case "putihmini":
    case "peach":
    case "birumini":
    case "krim":
    case "emas": {
      const trim = id === "emas" ? gold : id === "krim" ? oak : white;
      slab(
        {
          peach: "#ffc0a6",
          birumini: "#7095b7",
          krim: "#fff3bc",
          emas: dark,
          putihmini: "#efefef",
        }[id],
      );
      cap(trim, 0.141);
      for (const s of sides) p.frame(s * 0.588, h / 2, 0.988, h - 0.5, 0.058, trim, 0.2);
      break;
    }
    case "cermin":
      slab("#b0ddea");
      p.frame(0, h / 2, w, h, 0.09, walnut, 0.23);
      for (const s of sides)
        for (let i = 0; i < 4; i++) p.box(s * (0.834 + i * 0.094), h / 2, 0.074, h, 0.25, walnut);
      for (const s of sides)
        for (const y of [1.48, 1.87])
          p.bar(-0.72, y - 0.899, 0.72, y + 0.899, y > 1.6 ? 0.064 : 0.135, "#e2ffff", s * 0.078);
      break;
    case "kayu":
      p.boards(w, h, 5, [oak, walnut, "#784326"]);
      for (const y of [0.54, h - 0.54]) p.box(0, y, w, 0.224, 0.258, walnut);
      break;
    default:
      throw new Error("Unknown partition: " + id);
  }
}
