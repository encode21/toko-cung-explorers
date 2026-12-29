import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import type { Pieces } from "./pieces";

type XYZ = [number, number, number];

// Fold each blade along the vein. Short notches separate the tips on the palm fronds.
// Both faces are visible from below the canopy as well as from above.
export function blade(
  b: Pieces,
  c: string,
  [x, y, z]: XYZ,
  angle: number,
  run: number,
  rise: number,
  arch: number,
  width: number,
  { palm = false, tip }: { palm?: boolean; tip?: string } = {},
) {
  const dx = Math.cos(angle),
    dz = Math.sin(angle);
  const pos: number[] = [],
    indices: number[] = [];
  const count = palm ? 16 : tip ? 4 : 7;
  for (let j = 0; j <= count; j++) {
    const t = j / count,
      bend = 4 * t * (1 - t),
      d = run * t;
    const w = width * (0.024 + Math.pow(Math.sin(Math.PI * t), 0.65));
    for (const side of [-1, 0, 1]) {
      const cut = palm && (j + (side > 0 ? 1 : 0)) % 3 === 0 && j > 2 && side !== 0;
      const offset = side * w * (cut ? 0.61 : 1);
      const along = d + Math.abs(offset) * (palm ? 0.92 : 0.28);
      pos.push(
        x + dx * along - dz * offset,
        y + rise * t + arch * bend - Math.abs(offset) * (0.4 + 0.19 * side),
        z + dz * along + dx * offset,
      );
    }
    if (j === 0) continue;
    for (let i = 0; i < 2; i++) {
      const k = (j - 1) * 3 + i;
      indices.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
    }
  }
  // Share vertices along each face of the exterior leaves, never across opposite normals.
  const geo = new BufferGeometry(),
    n = pos.length / 3;
  geo.setAttribute("position", new Float32BufferAttribute([...pos, ...pos], 3));
  geo.setIndex([...indices, ...indices.reverse().map((k) => k + n)]);
  const surface = tip ? geo : geo.toNonIndexed();
  surface.computeVertexNormals();
  b.geometry(surface, c);
  if (tip) {
    // Bake lighter veins and sunlit tips into the existing facade mesh.
    const colors = surface.getAttribute("color");
    const base = new Color(c),
      light = new Color(tip),
      tint = new Color();
    for (let i = 0; i < n; i++) {
      const t = Math.floor(i / 3) / count;
      tint.copy(base).lerp(light, 0.76 * t * t + (i % 3 === 1 ? 0.16 : 0));
      colors.setXYZ(i, tint.r, tint.g, tint.b);
      colors.setXYZ(i + n, tint.r, tint.g, tint.b);
    }
  }
}

// Stagger the bracts along each stem like a heliconia flower spike.
function heliconia(b: Pieces, [x, y, z]: XYZ, h: number, side: number) {
  b.tube("#508138", [x, y + h / 2, z], 0.009, 0.016, h, [0, 0, 0], 5);
  for (let j = 0; j < 4; j++) {
    const a = Math.PI / 2 + (j % 2 ? -1 : 1) * side * 1.27,
      s = 1 - j * 0.16;
    blade(
      b,
      j % 2 ? "#e0291f" : "#ff631e",
      [x, y + h - 0.15 + j * 0.05, z],
      a,
      0.161 * s,
      0.119 * s,
      -0.008,
      0.076 * s,
      { tip: "#ffb631" },
    );
  }
}

/** A shallow planting bed. All leaves fan away from the wall in local +Z. */
export function flowerBox(b: Pieces, [x, y, z]: XYZ, width: number, clumps: number) {
  b.box("#eca962", [x, y - 0.035, z], [width - 0.05, 0.095, 0.445], 0.046);
  b.box("#553f30", [x, y + 0.013, z], [width - 0.19, 0.022, 0.334], 0.01);
  const spacing = (width - 0.79) / (clumps - 1);
  for (let j = 0; j < clumps; j++) {
    const cx = x + (j - (clumps - 1) / 2) * spacing;
    const phase = 2.4 * j + width;
    // Dip in the middle to keep the lower edge of the cat medallion visible.
    const size = 0.81 + 0.13 * Math.cos(phase) - 0.1 * Math.max(0, 1 - Math.abs(cx - x));
    // Upright broad leaves, then a lower layer curling over the lip.
    for (let i = 0; i < 7; i++) {
      const a = 0.22 + 0.45 * i + 0.18 * Math.sin(phase + i);
      const tilt = Math.cos(phase + 2.7 * i);
      const h = size * (0.53 + 0.32 * tilt);
      blade(
        b,
        i % 2 ? "#115640" : "#206747",
        [cx, y, z - 0.075],
        a,
        0.53 - 0.37 * h,
        h,
        0.251 - 0.126 * tilt,
        0.113 + 0.021 * Math.sin(phase + i),
        { tip: i % 2 ? "#6eb74c" : "#41aa74" },
      );
    }
    for (let i = 0; i < 5; i++) {
      const a = 0.34 + 0.62 * i + 0.21 * Math.cos(phase + i);
      blade(
        b,
        "#36732f",
        [cx + 0.066 * Math.sin(phase), y, z + 0.102],
        a,
        0.342,
        -0.038 + 0.112 * Math.sin(phase + 4 * i),
        0.168 + 0.062 * Math.cos(i + phase * 0.65),
        0.073,
        { tip: i % 2 ? "#89c747" : "#badf4f" },
      );
    }
    // Offset lower shoots to close gaps without lining them up with the flowers.
    if (j + 1 < clumps) {
      for (const side of [-1, 1]) {
        blade(
          b,
          "#2b6737",
          [cx + spacing / 2, y, z + 0.077],
          Math.PI / 2 + side * 0.61 + 0.147 * Math.sin(phase),
          0.326,
          0.11 + 0.11 * side * Math.cos(phase),
          0.189,
          0.093,
          { tip: "#8aba43" },
        );
      }
    }
    if (j % 3 !== 1) {
      heliconia(
        b,
        [cx + 0.117 * Math.cos(phase), y, z + 0.118],
        size * 0.88 + 0.054,
        j % 2 ? 1 : -1,
      );
    }
  }
}
