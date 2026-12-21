/** @jsxImportSource @/game/jsx */
import {
  BoxGeometry,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from "three";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { FISHING_DECKS, FISHING_RAILS } from "./pier-layout";

// One shared plank. Long fibres follow the grain, with dark seams and two bolts at each end.
function timber() {
  const width = 512,
    height = 48;
  const pixels = new Uint8Array(width * height * 4);
  for (let v = 0; v < height; v++) {
    for (let u = 0; u < width; u++) {
      const grain = v + 1.1 * Math.sin(u / 61 + v / 9) + 0.45 * Math.sin(u / 22 - v / 6);
      const edge = Math.min(v, height - 1 - v, u, width - 1 - u);
      const bolt = Math.hypot(Math.min(u, width - 1 - u) - 12, Math.min(v, height - 1 - v) - 10);
      const light =
        222 +
        10 * Math.sin(grain * 0.86) +
        13 * Math.sin(grain * 2.3) +
        9 * Math.sin(grain * 5.1 + u * 0.03) +
        7 * Math.sin(u * 35 + v * 51);
      const shade = bolt < 2.6 ? 79 : Math.min(255, light - 18 * Math.max(0, 3 - edge));
      pixels.set([shade, shade, shade, 255], (v * width + u) * 4);
    }
  }
  const map = new DataTexture(pixels, width, height);
  map.colorSpace = SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return new MeshStandardMaterial({ map, roughness: 0.89 });
}

const plank = new BoxGeometry(1, 1, 1);
const wood = timber();
const rope = new TubeGeometry(
  new QuadraticBezierCurve3(
    new Vector3(-0.5, 0, 0),
    new Vector3(0, -0.24, 0),
    new Vector3(0.5, 0, 0),
  ),
  10,
  0.024,
  6,
  false,
);
const boards: OutdoorPart[] = [],
  beams: OutdoorPart[] = [],
  piles: OutdoorPart[] = [],
  ropes: OutdoorPart[] = [];
const tones = ["#c69a74", "#bb946f", "#c5a283", "#d0a980", "#b88a67", "#caa07a", "#c4a385"];
for (const d of FISHING_DECKS) {
  const count = Math.ceil(d.depth / 0.35);
  for (let i = 0; i < count; i++) {
    const z = d.z - d.depth / 2 + ((i + 0.5) * d.depth) / count;
    const step = d.width / Math.ceil(d.width / 4.8);
    for (let start = 0, j = 0; start < d.width; j++) {
      const span = Math.min(d.width - start, !j && d.width > 5 && i % 2 ? step / 2 : step);
      boards.push({
        p: [d.x - d.width / 2 + start + span / 2, 0.1, z],
        s: [span - 0.012, 0.2, d.depth / count - 0.013],
        color: tones[(i * 3 + j) % tones.length]!,
        ry: ((i + j) % 2) * Math.PI,
      });
      start += span;
    }
  }
  for (const side of [-1, 1]) {
    beams.push(
      {
        p: [d.x + side * (d.width / 2 - 0.14), -0.18, d.z],
        s: [0.24, 0.38, d.depth],
        color: "#624433",
      },
      {
        p: [d.x, -0.19, d.z + side * (d.depth / 2 - 0.15)],
        s: [d.width, 0.36, 0.26],
        color: "#73503b",
      },
    );
  }
}

const posts = new Set<string>();
for (const [x0, z0, x1, z1] of FISHING_RAILS) {
  const length = Math.hypot(x1 - x0, z1 - z0);
  const count = Math.ceil(length / 3);
  const dx = (x1 - x0) / count,
    dz = (z1 - z0) / count;
  const ry = -Math.atan2(dz, dx);
  for (let i = 0; i <= count; i++) {
    const x = x0 + dx * i,
      z = z0 + dz * i;
    if (!posts.has(x + ":" + z)) {
      posts.add(x + ":" + z);
      piles.push(
        { p: [x, -1.5, z], s: [0.26, 5.4, 0.26], color: "#73503a" },
        { p: [x, 1.165, z], s: [0.29, 0.09, 0.29], color: "#30464a" },
        { p: [x, 1.015, z], s: [0.285, 0.115, 0.285], color: "#d5b582" },
        { p: [x, -1.03, z], s: [0.28, 0.66, 0.28], color: "#374238" },
      );
    }
    if (i === count) break;
    for (const y of [0.63, 1.02]) {
      ropes.push({
        p: [x + dx / 2, y, z + dz / 2],
        s: [length / count, 1, 1],
        ry,
        color: "#e7cea0",
      });
    }
    beams.push({
      p: [x + dx / 2, -0.68, z + dz / 2],
      s: [Math.hypot(length / count, 0.85), 0.16, 0.14],
      ry,
      rz: (i % 2 ? 1 : -1) * Math.atan2(0.85, length / count),
      color: "#664d39",
    });
  }
}

export function PierTimber() {
  return (
    <>
      <OutdoorBatch items={boards} geometry={plank} material={wood} />
      <OutdoorBatch items={beams} />
      <OutdoorBatch items={piles} shape="round" />
      <OutdoorBatch items={ropes} geometry={rope} shadows={false} />
    </>
  );
}
