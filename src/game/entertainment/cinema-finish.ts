import { BufferGeometry, CanvasTexture, Float32BufferAttribute, SRGBColorSpace } from "three";
import { CINEMA, STUDIOS, STUDIO_DOORS } from "./layout.ts";

// A single printed atlas for the walls, floor tiles, posters, wayfinding and light pools.
// UVs are inset by half a texel to avoid bleed at oblique angles.
export function cinemaFinish() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext("2d")!;
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  function panel(u: number, v: number, w: number, h: number) {
    return (
      x: number,
      y: number,
      z: number,
      width: number,
      height: number,
      yaw = 0,
      flat = false,
    ) => {
      const base = vertices.length / 3,
        c = Math.cos(yaw),
        s = Math.sin(yaw);
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const i = (a * width) / 2,
          j = (b * height) / 2;
        vertices.push(
          x + i * c - (flat ? j * s : 0),
          y + (flat ? 0 : j),
          z - i * s - (flat ? j * c : 0),
        );
        uv.push((u + w / 2 + (a * (w - 2)) / 2) / 2048, 1 - (v + h / 2 - (b * (h - 2)) / 2) / 2048);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
  }
  function fill(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function circle(x: number, y: number, r: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function print(s: string, x: number, y: number, size: number, color: string, w = 490) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.font = "900 " + size + "px Arial, sans-serif";
    ctx.fillText(s, x, y, w);
  }
  function pool(x: number, y: number, r: number, colour: string) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, colour);
    gradient.addColorStop(1, "transparent");
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const pi = Math.PI,
    f = CINEMA.block.d / 2;
  // Charcoal brick with a warm wash from the ceiling tracks.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 1024, 512);
  ctx.clip();
  fill(0, 0, 1024, 512, "#686363");
  for (let j = 0; j < 22; j++)
    for (let k = -1; k < 18; k++) {
      const shade = Math.round(48 + 3 * Math.cos(j * 34 + k * 97));
      fill((k + (j % 2) * 0.5) * 60, j * 24, 58, 22, `rgb(${shade + 4},${shade + 1},${shade})`);
    }
  for (const x of [0, 340, 680, 1024]) pool(x, 99, 210, "rgba(255,198,120,.24)");
  const ao = ctx.createLinearGradient(0, 350, 0, 512);
  ao.addColorStop(0, "transparent");
  ao.addColorStop(1, "#090614aa");
  ctx.fillStyle = ao;
  ctx.fillRect(0, 350, 1024, 162);
  ctx.restore();
  const brick = panel(0, 0, 1024, 512);
  brick(0, 3.455, -f + 0.307, 4.85, 6.9);
  for (const s of STUDIOS) {
    brick(s * 9.568, 3.46, 7.87, 11.57, 6.9, (-s * pi) / 2);
    brick(s * 6.12, 3.46, 2.109, 6.94, 6.9);

    brick(s * 2.406, 1.372, -5.8, 9.45, 2.72, (-s * pi) / 2);
    brick(s * 2.406, 4.78, -5.9, 15.46, 3.99, (-s * pi) / 2);
    brick(s * 2.406, 1.372, -13.175, 0.935, 2.72, (-s * pi) / 2);
    brick(s * 6.18, 1.92, f - 0.334, 6.87, 3.79, pi);
  }
  // Porcelain with a darker inset under the café, grout and soft contact shading.
  function tile(x: number, y: number, w: number, h: number, n: number, m: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    fill(0, 0, w, h, "#b4a89e");
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        let b = Math.round(223 + 5 * Math.sin(i * 73 + j * 89));
        if (n > 10 && i < 6) b = (i + j) % 2 ? 148 : 159;
        fill(
          (i * w) / n,
          (j * h) / m,
          w / n - 1.25,
          h / m - 1.25,
          `rgb(${b + 7},${b + 1},${b - 6})`,
        );
      }
    if (n > 10) {
      for (const i of [66, 415, 727]) pool(i, 28, 191, "#2b140d4d");
      for (const j of [142, 254, 370]) {
        pool(145, j, 103, "#29190f57");
        pool(972, j, 154, "#40201260");
      }
      pool(785, 340, 198, "#fff9c444");
      pool(143, 534, 167, "#1e162367");
      pool(511, 572, 229, "#fffbea91");
    } else {
      for (const i of [0, w]) for (let j = 3; j < h; j += 124) pool(i, j, 120, "#341d1751");
    }
    ctx.restore();
  }
  tile(0, 522, 1024, 624, 20, 12);
  panel(0, 522, 1024, 624)(0, 0.026, 7.873, 19.18, 11.64, 0, true);
  tile(1032, 0, 264, 840, 5, 16);
  panel(1032, 0, 264, 840)(0, 0.027, -5.79, 4.865, 15.74, 0, true);
  // Projector-era lobby prints.
  const prints = ["OYEN", "KOTA", "OMBAK", "POP!"].map((title, i) => {
    const x = 1308 + (i % 2) * 368,
      y = Math.floor(i / 2) * 506;
    const base = ["#005987", "#202547", "#0a6b78", "#f2bf37"][i]!,
      ink = i === 3 ? "#1e1737" : "#ffe4ac";
    ctx.save();
    ctx.translate(x, y);
    fill(0, 0, 358, 495, "#8d5939");
    fill(6, 6, 346, 483, "#f8d699");
    fill(15, 15, 328, 465, "#301f16");
    fill(21, 21, 316, 453, base);
    ctx.beginPath();
    ctx.rect(22, 22, 314, 451);
    ctx.clip();
    for (let k = 0; k < 24; k++) {
      ctx.save();
      ctx.translate(180, 258);
      ctx.rotate((k * pi) / 12);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-38, -500);
      ctx.lineTo(38, -500);
      ctx.closePath();
      ctx.fillStyle = "#ffffff10";
      ctx.fill();
      ctx.restore();
    }
    circle(180, 255, 118, ["#ffbc48", "#fc7367", "#ffa951", "#b81e30"][i]!);
    if (i === 0) {
      ctx.fillStyle = "#fa8132";
      ctx.beginPath();
      ctx.moveTo(75, 256);
      ctx.lineTo(86, 147);
      ctx.lineTo(161, 210);
      ctx.lineTo(211, 210);
      ctx.lineTo(274, 155);
      ctx.lineTo(287, 272);
      ctx.fill();
      circle(180, 271, 106, "#fa8132");
      circle(180, 307, 66, "#fff3cf");
      for (const s of STUDIOS) {
        circle(180 + s * 45, 266, 17, "#432339");
        circle(184 + s * 45, 261, 5, "white");
      }
      circle(180, 292, 12, "#522434");
      fill(72, 354, 216, 24, "#de3635");
    } else if (i === 1) {
      for (let k = 0; k < 10; k++) {
        const top = 240 + 50 * Math.sin(3 * k + 1) + 33 * Math.cos(k * 4);
        fill(11 + k * 34, top, 31, 410 - top, "#121c3b");
        for (let j = 0; j < 6; j++)
          if ((j + k) % 3) fill(17 + k * 34, top + 8 + j * 14, 13, 5, "#ffc451");
      }
    } else if (i === 2) {
      for (let j = 0; j < 4; j++)
        for (let k = -1; k < 5; k++)
          circle(
            k * 96 - j * 12,
            308 + j * 38 + Math.cos(k) * 20,
            74,
            j % 2 ? "#127799" : "#75dfd2",
          );
    } else {
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 6; k++)
          circle(99 + 31 * k, 196 + 26 * j + 9 * Math.cos(k), 21, "#fff9cb");
      for (let k = 0; k < 7; k++) fill(80 + k * 28, 250, 28, 122, k % 2 ? "#dc2b28" : "#ffe7b1");
    }
    print(title, 179, 100, 90, ink, 285);
    print(
      ["DAN LAYANG-LAYANG", "DI UJUNG SENJA", "LAUT JAWA", "JAGUNG KARAMEL"][i]!,
      179,
      433,
      21,
      ink,
      290,
    );
    ctx.restore();
    return panel(x, y, 358, 495);
  });
  for (const s of STUDIOS) {
    prints[s === 1 ? 1 : 0]!(s * 0.995, 2.39, -f + 0.317, 1.36, 1.94);
    prints[s === 1 ? 2 : 3]!(s * 1.98, 3.71, 2.26, 0.82, 1.22);
  }
  for (let i = 0; i < 3; i++) {
    prints[2 - i]!(-7.67 + 1.61 * i, 2.1, 13.164, 1.49, 2.44, pi);
    prints[3 - i]!(-9.549, 2.44, 5.2 + i * 2.03, 1.59, 2.45, pi / 2);
  }
  // Door marquees, exit and foyer lintel.
  function plaque(index: number, title: string, sub: string, bg = "#211d22", ink = "#ffbf5e") {
    const x = 1032,
      y = 1030 + index * 166;
    fill(x, y, 1000, 156, bg);
    fill(x + 4, y + 4, 992, 3, ink);
    fill(x + 4, y + 149, 992, 3, ink);
    print(title, x + 500, y + (sub ? 58 : 81), sub ? 88 : 109, ink, 930);
    if (sub) print(sub, x + 500, y + 124, 29, "#fff3db", 940);
    return panel(x, y, 1000, 156);
  }
  for (const s of STUDIOS) {
    const text = s < 0 ? "01" : "02";
    const sign = plaque(s < 0 ? 0 : 1, "STUDIO  " + text, "");
    for (const z of STUDIO_DOORS) sign(s * 2.272, 3.12, z, 2.73, 0.55, (-s * pi) / 2);
  }
  const exit = plaque(2, "KELUAR", "", "#126551", "#fff8e6");
  exit(0, 4.42, f - 0.457, 3.37, 0.66, pi);
  for (const s of STUDIOS)
    for (const z of STUDIO_DOORS) exit(s * 2.785, 3.08, z, 1.94, 0.39, (s * pi) / 2);
  plaque(3, "STUDIO  01    •    02", "")(0, 4.42, 2.324, 3.74, 0.65);
  plaque(4, "BIOSKOP CUNG", "")(0, 4.42, 1.984, 3.74, 0.65, pi);
  // Inlaid enamel route discs. Horizontal plane points along local -Z.
  circle(150, 1356, 140, "#be1429");
  circle(150, 1356, 129, "#fff7cf");
  circle(150, 1356, 121, "#e53230");
  ctx.fillStyle = "#ffd567";
  ctx.beginPath();
  ctx.moveTo(150, 1265);
  for (const [x, y] of [
    [229, 1354],
    [181, 1354],
    [181, 1431],
    [119, 1431],
    [119, 1354],
    [71, 1354],
  ] as const)
    ctx.lineTo(x, y);
  ctx.fill();
  const arrow = panel(0, 1206, 300, 300);
  for (const i of [-1, 0, 1]) arrow(-6.025 + i * 1.693, 0.036, 3.79, 0.843, 0.843, 0, true);
  arrow(6.39, 0.036, 9.12, 0.93, 0.93, -pi / 2, true);
  for (const z of [10, 6.63, 3.5]) arrow(0, 0.036, z, 1.21, 1.21, 0, true);
  for (const s of STUDIOS)
    for (const z of STUDIO_DOORS) arrow(s * 1.07, 0.036, z, 1.015, 1.015, (-s * pi) / 2, true);
  // Cream panels in the hall with ticket stubs, clapperboards and popcorn buckets.
  fill(365, 1248, 503, 215, "#c28322");
  fill(376, 1259, 481, 193, "#ffcc67");
  print("★  TIKET  ★", 616, 1335, 76, "#512d18");
  print("BIOSKOP CUNG", 616, 1412, 41, "#512d18");
  fill(364, 1572, 431, 311, "#211c26");
  for (let k = 0; k < 5; k++) {
    ctx.save();
    ctx.translate(407 + k * 83, 1591);
    ctx.rotate(0.38);
    fill(0, 0, 37, 63, "white");
    ctx.restore();
  }
  print("TAKE  01", 580, 1765, 77, "#fff5ec", 396);
  fill(366, 1668, 426, 12, "white");
  for (const s of STUDIOS) {
    for (const z of [-4.23, -8.8])
      panel(360, 1243, 512, 225)(s * 2.265, 3.19, z, 1.32, 0.63, (-s * pi) / 2);
    panel(358, 1567, 442, 330)(s * 2.252, 2.64, -6.56, 1.1, 0.84, (-s * pi) / 2);
  }
  // Striped popcorn tubs on the tall cream panels.
  for (let i = 0; i < 7; i++) fill(46 + i * 29, 1698, 29, 164, i % 2 ? "#fff4d7" : "#d52f3d");
  for (let i = 0; i < 8; i++) {
    circle(66 + i * 23, 1681 - 31 * Math.sin(i * 0.45), 24, "#ffd177");
    circle(54 + i * 27, 1696, 21, i % 3 ? "#fff6ce" : "#ffdf97");
  }
  fill(36, 1712, 223, 15, "#e33c46");
  for (const s of STUDIOS)
    panel(20, 1610, 256, 270)(s * 2.25, 3.98, -6.54, 1.125, 1.197, (-s * pi) / 2);
  const mesh = new BufferGeometry();
  mesh.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  mesh.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  mesh.setIndex(indices);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return { mesh, texture };
}
