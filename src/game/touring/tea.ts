import * as T from "three";
import type { OutdoorPart } from "../world/OutdoorBatch";

// Cross-section through a contour. The earthen bank supports two rounded
// hedges with a picking aisle in between, then a wider path on the uphill edge.
const profile = [
  [0, 0, "#364829"],
  [0.46, 1.23, "#607e1d"],
  [0.76, 1.72, "#52651b"],
  [0.89, 2.44, "#75941f"],
  [1.13, 2.83, "#acc94e"],
  [1.6, 2.88, "#809c22"],
  [1.76, 2.31, "#344719"],
  [1.94, 2.96, "#719512"],
  [2.24, 3.12, "#a1ba31"],
  [2.74, 3.15, "#79941c"],
  [2.87, 2.86, "#49581c"],
  [3.2, 3.2, "#364829"],
] as const;
const levels = profile.map(([y, height, color]) => ({ y, height, ink: new T.Color(color) }));
const rise = levels.at(-1)!.y;

type Sample = { x: number; y: number; z: number; amount: number; elevation: number; base: T.Color };

// Cut the terrain triangles along world-space contours so adjacent tiles
// meet at the same height, including where a row curves away from the road.
export function terraceTea(land: T.BufferGeometry, cover: Float32Array) {
  const p = land.getAttribute("position"),
    c = land.getAttribute("color");
  const samples: Sample[] = Array.from(cover, (amount, i) => ({
    x: p.getX(i),
    y: p.getY(i) * 1.55 + 1.6 * Math.sin(p.getX(i) * 0.055 + p.getZ(i) * 0.058),
    elevation: p.getY(i),
    z: p.getZ(i),
    amount,
    base: new T.Color().fromBufferAttribute(c, i),
  }));
  const points: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    faces: number[] = [];
  const ink = new T.Color();
  const hedges: OutdoorPart[] = [];
  function plantRow(a: Sample, b: Sample, dy: number) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const n = Math.round(Math.hypot(dx, dz) / 1.45);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        amount = a.amount + (b.amount - a.amount) * t;
      if (amount < 0.35) continue;
      const x = a.x + dx * t,
        z = a.z + dz * t;
      const jitter = Math.sin(x * 13.31 + z * 7.37);
      hedges.push({
        p: [
          x,
          a.elevation + (b.elevation - a.elevation) * t + dy * 0.49 * amount - 0.15 + jitter * 0.09,
          z,
        ],
        s: [2.5, 1.18 + jitter * 0.12, 2.42],
        ry: x + z,
        color: jitter < -0.2 ? "#859f25" : "#a3b83e",
      });
    }
  }
  function add(poly: Sample[]) {
    const start = points.length / 3;
    for (const { x, y, z, amount, base, elevation } of poly) {
      const h = y - Math.floor(y / rise) * rise;
      let j = 1;
      while (j < levels.length - 1 && levels[j]!.y < h) j++;
      const a = levels[j - 1]!,
        b = levels[j]!;
      const t = (h - a.y) / (b.y - a.y);
      const height =
        elevation +
        amount *
          (0.49 * (a.height + (b.height - a.height) * t - h) +
            0.055 * Math.sin(x * 1.62 + z * 0.8));
      const sun = 1 + 0.11 * Math.sin(x * 0.23 + z * 0.09) + 0.1 * Math.sin(z * 0.56 - x * 0.32);
      ink
        .lerpColors(a.ink, b.ink, t)
        .multiplyScalar(sun)
        .lerp(base, 1 - amount);
      points.push(x, height, z);
      colors.push(ink.r, ink.g, ink.b);
      uv.push(x * 0.24, height * 0.16 + z * 0.24);
    }
    for (let i = 2; i < poly.length; i++) faces.push(start, start + i - 1, start + i);
  }
  const indices = land.index!.array;
  for (let i = 0; i < indices.length; i += 3) {
    const a = samples[indices[i]!]!,
      b = samples[indices[i + 1]!]!,
      c = samples[indices[i + 2]!]!;
    let poly = [a, b, c];
    if (a.amount || b.amount || c.amount) {
      const low = Math.min(a.y, b.y, c.y),
        high = Math.max(a.y, b.y, c.y);
      for (let band = Math.floor(low / rise); band * rise < high; band++) {
        for (let j = 1; j < levels.length; j++) {
          const cut = band * rise + levels[j]!.y;
          if (cut <= low || cut >= high) continue;
          const below: Sample[] = [],
            above: Sample[] = [];
          let prev = poly.at(-1)!;
          for (const v of poly) {
            if ((prev.y - cut) * (v.y - cut) < 0) {
              const t = (cut - prev.y) / (v.y - prev.y);
              const hit = {
                elevation: prev.elevation + (v.elevation - prev.elevation) * t,
                x: prev.x + (v.x - prev.x) * t,
                y: cut,
                z: prev.z + (v.z - prev.z) * t,
                amount: prev.amount + (v.amount - prev.amount) * t,
                base: prev.base.clone().lerp(v.base, t),
              };
              below.push(hit);
              above.push(hit);
            }
            if (v.y <= cut) below.push(v);
            if (v.y >= cut) above.push(v);
            prev = v;
          }
          if (j === 3 || j === 7) {
            const [u, v] = below.filter((k) => k.y === cut);
            if (u && v) plantRow(u, v, levels[j]!.height - levels[j]!.y);
          }
          add(below);
          poly = above;
        }
      }
    }
    add(poly);
  }
  land.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  land.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  land.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  land.setIndex(faces);
  return hedges;
}

export function teaMaterial() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  let seed = 381;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.fillStyle = "#707070";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6400; i++) {
    const l = 90 + Math.floor(rnd() * 165);
    ctx.fillStyle = `rgb(${l},${l},${l})`;
    ctx.beginPath();
    ctx.ellipse(
      rnd() * 256,
      rnd() * 256,
      1 + rnd(),
      2 + rnd() * 4,
      rnd() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    map,
    color: new T.Color(1.25, 1.25, 1.25),
  });
}
