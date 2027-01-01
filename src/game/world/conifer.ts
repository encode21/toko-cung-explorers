import * as T from "three";
import { LOW_QUALITY } from "../engine/quality";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Cutout texture whose clear pixels keep the leaf colour, so mipmaps never fringe black. */
export function cutoutTexture(canvas: HTMLCanvasElement, fill: [number, number, number]) {
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3]! < 8) {
      data[i] = fill[0];
      data[i + 1] = fill[1];
      data[i + 2] = fill[2];
      data[i + 3] = 0;
    }
  const map = new T.DataTexture(new Uint8Array(data.buffer), width, height);
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = true;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

function lcg(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

/** One bough: the stem starts at the bottom centre, twigs hang needles on both sides. */
function boughTexture() {
  const random = lcg(4211);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.lineCap = "round";
  const line = (x: number, y: number, u: number, v: number, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  };
  line(128, 512, 128, 30, 6, "#5b4a35");
  for (let i = 0; i < 26; i++) {
    const t = i / 26,
      side = i % 2 ? 1 : -1;
    const y = 500 - t * 455;
    const reach =
      (26 + 88 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.82))) * (0.7 + random() * 0.4);
    const lean = 0.55 + random() * 0.4;
    const [u, v] = [128 + side * reach, y - reach * lean];
    line(128, y, u, v, 2.4, "#66573c");
    for (let n = 0; n < 30; n++) {
      const s = 0.06 + (0.98 * n) / 30;
      const [x, z] = [128 + side * reach * s, y - reach * lean * s];
      const a = Math.atan2(-lean, side) + (n % 2 ? 1 : -1) * (0.45 + random() * 0.6);
      const length = 8 + random() * 11;
      line(
        x,
        z,
        x + Math.cos(a) * length,
        z + Math.sin(a) * length,
        2.1,
        `hsl(${92 + random() * 34} 24% ${50 + random() * 34}%)`,
      );
    }
  }
  return cutoutTexture(canvas, [128, 150, 116]);
}

/**
 * Mountain cemara made of drooping bough cards. The far version keeps every upright bough in
 * place and only drops hidden ones, so the outline never changes while the player drives.
 */
function coniferGeometry(far: boolean) {
  const random = lcg(907);
  const cards: T.BufferGeometry[] = [];
  const thin = far && LOW_QUALITY;
  const TIERS = thin ? 9 : 15;
  for (let tier = 0; tier < TIERS; tier++) {
    const h = tier / (TIERS - 1);
    const arms = h < 0.6 ? 5 : 4;
    for (let arm = 0; arm < arms; arm++) {
      const yaw = (arm * 2 * Math.PI) / arms + tier * 0.83 + random() * 0.5;
      const y = 1.7 + h * 5.7 + random() * 0.3;
      const length = (1.95 * (1 - h) + 0.42) * (0.7 + random() * 0.5);
      const droop = 0.3 - 1.15 * h + random() * 0.25;
      // A flat card reads from above, the upright one from the road.
      for (const upright of [false, true]) {
        if (far && !upright && (arm + tier) % 3) continue;
        const g = new T.PlaneGeometry(
          length * (upright ? 0.46 : 0.66) * (thin ? 1.34 : 1),
          length,
          1,
          far ? 1 : 2,
        );
        g.translate(0, length / 2, 0);
        const p = g.getAttribute("position");
        for (let i = 0; i < p.count; i++) {
          const t = p.getY(i) / length;
          p.setZ(i, -0.24 * length * t * t);
        }
        if (upright) g.rotateY(Math.PI / 2 - 0.35);
        g.rotateX(Math.PI / 2 + droop);
        g.rotateY(yaw);
        g.translate(0, y, 0);
        const normal = g.getAttribute("normal");
        const colors: number[] = [];
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            z = p.getZ(i),
            r = Math.hypot(x, z);
          // Shade the crown as one soft volume: outward and up, dark beside the trunk.
          const n = new T.Vector3(x, 0.75 + 0.5 * r, z).normalize();
          normal.setXYZ(i, n.x, n.y, n.z);
          const shade = 0.5 + 0.42 * Math.min(1, r / (length * 0.9)) + 0.16 * h;
          colors.push(shade, shade, shade);
        }
        g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
        cards.push(g);
      }
    }
  }
  const geometry = mergeGeometries(cards)!;
  cards.forEach((card) => card.dispose());
  return geometry;
}

let shared: { geometry: T.BufferGeometry; far: T.BufferGeometry; map: T.Texture } | undefined;
/** Shared by Bromo, the mountain, the city and the home yard. Built on first use, never disposed. */
export const conifer = () =>
  (shared ??= {
    geometry: coniferGeometry(false),
    far: coniferGeometry(true),
    map: boughTexture(),
  });
