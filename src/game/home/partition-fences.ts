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

export function foliage(p: ScreenParts, x: number, y: number, z: number, w: number) {
  p.ball(x, y, z, w, "#47742b", w * 0.72, w * 0.88);
  for (let i = 0; i < 4; i++) {
    const dx = Math.cos((i * Math.PI) / 2) * w * 0.31,
      dz = Math.sin((i * Math.PI) / 2) * w * 0.31;
    p.ball(
      x + dx,
      y + 0.096,
      z + dz,
      w * 0.402,
      i % 2 ? "#739435" : "#81ae3e",
      w * 0.414,
      w * 0.38,
    );
    p.ball(x + dx, y + 0.19, z + dz, w * 0.143, i % 2 ? white : "#ffed9c");
  }
}

export function fence(p: ScreenParts, { id, w, h }: PanelSize) {
  const x = w / 2;
  switch (id) {
    case "jeruji":
    case "kisi": {
      const metal = id === "jeruji";
      const t = metal ? 0.048 : 0.108;
      p.frame(0, h / 2 + 0.09, w, h - 0.18, t, white, 0.106);
      if (metal) p.grid(0, h / 2 + 0.09, w, h - 0.18, 13, 16, 0.019, white, 0.035);
      else p.lattice(0, h / 2 + 0.09, w - 0.16, h - 0.34, 3, 0.088, cream);
      for (const s of sides) {
        const a = s * (x - t / 2);
        p.box(a, 0.142, t, 0.28, 0.093, white);
        p.box(a, 0.036, t, 0.072, 0.79, white);
        for (const f of sides)
          p.items.push({
            p: [a, 0.192, f * 0.163],
            s: [t, 0.424, 0.042],
            shape: "box",
            color: white,
            rx: -f * 0.77,
          });
      }
      break;
    }
    case "hantu": {
      for (const s of sides) {
        for (let i = 0; i < 4; i++)
          p.box(
            s * (x - 0.213),
            0.179 + i * 0.337,
            0.32,
            0.332,
            0.312,
            i % 2 ? "#8c8890" : "#746f7e",
          );
        for (const y of [0.1, 1.388]) p.box(s * (x - 0.213), y, 0.42, 0.2, 0.436, "#9d979f");
        p.bar(0, 1.418, s * 0.973, 1.078, 0.103, dark);
      }
      p.box(0, 0.37, w - 0.54, 0.104, 0.111, dark);
      for (let i = -3; i <= 3; i++) {
        const y = 1.549 - Math.abs(i) * 0.1;
        p.box(i * 0.267, y / 2 + 0.075, 0.066, y - 0.12, 0.06, dark);
        p.items.push(shape([i * 0.267, y + 0.078, 0], [0.162, 0.287, 0.16], dark, "cone"));
      }
      break;
    }
    case "duri":
      p.box(0, 0.153, w, 0.306, 0.244, "#b6b0aa");
      p.frame(0, 1.192, w, 1.96, 0.085, iron, 0.11);
      p.lattice(0, 1.196, w - 0.084, 1.86, 9, 0.024, dark);
      for (let i = 0; i < 14; i++)
        p.items.push(
          shape([i * 0.166 - 1.079, 2.366, 0], [0.484, 0.416, 0.41], dark, "rim", {
            ry: Math.PI / 2,
          }),
        );
      p.box(0, 2.56, w, 0.024, 0.027, iron);
      break;
    case "botani":
      for (const s of sides) {
        p.items.push(shape([s * 0.91, 0.57, 0], [0.474, 1.14, 0.5], "#fffbfa", "cone"));
        p.items.push(shape([s * 0.91, 1.022, 0], [0.479, 0.617, 0.484], white, "taper"));
        p.items.push(shape([s * 0.91, 0.753, 0], [0.307, 0.092, 0.319], gold, "cylinder"));
        foliage(p, s * 0.91, 1.496, 0, 0.651);
      }
      for (let i = -6; i < 6; i++) {
        const point = (i: number) => 0.746 + i * i * 0.011;
        p.bar(i * 0.146, point(i), (i + 1) * 0.146, point(i + 1), 0.197, white);
        p.bar(
          i * 0.146,
          point(i) + 0.043,
          (i + 1) * 0.146,
          point(i + 1) + 0.043,
          0.11,
          "#eae1ec",
          0.061,
        );
      }
      break;
    case "karang":
      p.box(0, 0.046, w, 0.092, 0.251, cream);
      for (let i = -2; i <= 2; i++) {
        const a = i * 0.485,
          b = 1.298 - Math.abs(i) * 0.067,
          c = Math.abs(i) === 2 ? "#f77067" : "#ffce69";
        p.items.push(shape([a, b / 2, 0], [0.154, b, 0.154], c, "cylinder"));
        for (const s of sides) {
          p.items.push(
            shape([a + s * 0.076, b + 0.062, 0], [0.136, 0.302, 0.132], c, "cylinder", {
              rz: -s * 0.636,
            }),
          );
          p.ball(a + s * 0.155, b + 0.17, 0, 0.145, c);
          if (Math.abs(i) === 2) {
            const t = 0.67 + s * 0.215;
            p.bar(a, t, a + s * 0.136, t + 0.179, 0.114, c);
            p.ball(a + s * 0.136, t + 0.179, 0, 0.123, c);
          }
        }
      }
      break;
    case "antre":
    case "antri": {
      const cord = id === "antre";
      for (const i of cord ? [-1, 0, 1] : [-1, 1]) {
        const a = i * (x - 0.16);
        p.items.push(
          shape([a, 0.058, 0], [0.313, 0.116, 0.32], iron, "cylinder"),
          shape([a, 0.55, 0], [0.076, 1.069, 0.076], dark, "cylinder"),
        );
        p.ball(a, 1.024, 0, 0.15, cord ? gold : iron);
        if (i < 1 && cord)
          for (let j = 0; j < 8; j++) {
            const y = (j: number) => 0.778 + 0.012 * (j - 4) ** 2;
            p.bar(a + j * 0.13, y(j), a + (j + 1) * 0.13, y(j + 1), 0.061, "#98343a");
          }
      }
      if (!cord) p.box(0, 0.951, w - 0.33, 0.138, 0.049, "#6992ee");
      break;
    }
    case "kebunb":
    case "kebuna":
    case "segi":
    case "santopagar":
    case "santobola":
    case "pagares":
    case "balkon": {
      const santo = id.startsWith("santo"),
        ice = id === "pagares" || id === "balkon";
      const c = ice ? aqua : santo ? blue : oak,
        post = santo ? white : c;
      for (const s of sides) {
        const X = s * (x - 0.152);
        p.box(X, 0.568, 0.176, 1.136, 0.199, post);
        p.box(X, 0.065, 0.239, 0.13, 0.274, post);
        p.box(X, 1.107, 0.239, 0.112, 0.271, post);
        if (id === "santobola" || id === "pagares") p.ball(X, h - 0.183, 0, 0.239, c);
        if (id === "segi") {
          p.bar(s * 0.189, 0.259, s * 0.42, 0.548, 0.058, c);
          p.bar(s * 0.189, 1.057, s * 0.42, 0.768, 0.058, c);
          p.box(s * 0.42, 0.654, 0.058, 0.24, 0.069, c);
        }
      }
      for (const y of [0.21, 1.038]) p.box(0, y, w, 0.136, 0.17, c);
      if (id === "segi") p.grid(0, 0.648, 1.66, 0.807, 6, 4, 0.044, c, 0.055);
      else if (ice) {
        if (id === "pagares") p.pane(0, 0.631, w - 0.302, 0.802);
        else p.grid(0, 0.621, w - 0.32, 0.83, 7, 1, 0.072, c, 0.082);
      } else if (id === "kebuna") p.box(0, 0.625, w - 0.361, 0.125, 0.132, c);
      else
        for (const s of sides)
          p.bar(s * (x - 0.214), 0.235, -s * (x - 0.214), 1, 0.108, c, s * 0.011);
      break;
    }
    case "marmer":
      p.box(0, 0.337, w - 0.1, 0.611, 0.774, "#eae3cc");
      for (const y of [0.07, 0.641]) p.box(0, y, w, 0.14, 0.889, white);
      p.box(0, 0.215, w - 0.053, 0.1, 0.809, gold);
      p.box(0, 0.714, w - 0.168, 0.026, 0.68, walnut);
      for (let i = -1; i <= 1; i++) foliage(p, i * 0.63, 0.892, 0, 0.708);
      break;
    case "kafecerah":
    case "kafegelap": {
      const c = id === "kafecerah" ? "#b56b44" : "#75412a";
      p.box(0, 0.41, w - 0.117, 0.797, 0.586, c);
      for (const y of [0.062, 0.783]) p.box(0, y, w, 0.124, 0.699, c);
      p.frame(0, 0.415, w - 0.283, 0.446, 0.034, walnut, 0.601);
      p.items.push(shape([0, 1.058, 0], [w - 0.298, 0.516, 0.56], "#85a43e", "coach"));
      break;
    }
    case "pot":
      p.box(0, 0.45, w, 0.9, 0.5, iron);
      for (const i of [-3, -1, 1, 3]) {
        p.items.push(shape([0.298 * i, 1, 0], [0.198, 0.228, 0.198], white, "taper"));
        for (const j of [-1, 0, 1])
          p.items.push(
            shape(
              [0.298 * i + j * 0.057, 1.226, 0],
              [0.08, 0.321, 0.106],
              j ? "#64863b" : "#9dc952",
              "sphere",
              { rz: -j * 0.351 },
            ),
          );
      }
      break;
    case "laser":
    case "neon": {
      const n = id === "laser" ? 2 : 5;
      for (let i = 0; i < n; i++) {
        const a = (i / (n - 1) - 0.5) * (w - 0.236);
        p.box(a, h * 0.476, 0.174, h * 0.949, 0.21, "#767a99");
        p.box(a, h * 0.518, 0.087, h * 0.621, 0.235, aqua);
        p.box(a, h - 0.131, 0.22, 0.126, 0.231, iron);
      }
      for (const y of [0.144, h - 0.324]) p.box(0, y, w, 0.202, 0.331, "#c0cbda");
      p.box(0, 0.071, w - 0.068, 0.142, 0.37, iron);
      p.box(0, h - 0.317, w - 0.031, 0.056, 0.347, "#ffdf62");
      if (n === 2)
        for (let i = 0; i < 3; i++) p.box(0, 0.424 + i * 0.201, w - 0.292, 0.042, 0.062, "#fc779c");
      break;
    }
    default:
      return false;
  }
  return true;
}
