import {
  BufferAttribute,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { DogBreed } from "./dogCoats";

type Canine = DogBreed | "husky" | "shiba";
const { smoothstep } = MathUtils;

// Night rim, iris, reflected light. All coats of a breed share one texture.
const colors = {
  husky: ["#162451", "#1a8ee2", "#63f8ff"],
  samoyed: ["#182341", "#397cb4", "#91efff"],
  shiba: ["#37172b", "#a64b17", "#ffca46"],
  doberman: ["#251628", "#813815", "#ff9f34"],
  poodle: ["#341a28", "#8b492f", "#ffbf6d"],
} as const;
let dome: SphereGeometry | undefined;
const irises = new Map<Canine, MeshBasicMaterial>();

export function paint(size: number, pixel: (color: Color, u: number, v: number) => void) {
  const data = new Uint8Array(size * size * 4);
  const c = new Color();
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      pixel(c, (x + 0.5) / size, (y + 0.5) / size);
      const i = (y * size + x) * 4;
      data[i] = c.r * 255;
      data[i + 1] = c.g * 255;
      data[i + 2] = c.b * 255;
      data[i + 3] = 255;
    }
  const map = new DataTexture(data, size, size);
  map.colorSpace = SRGBColorSpace;
  map.generateMipmaps = true;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

export const rgb = (color: string) => new Color(color).convertLinearToSRGB();
function makeEye(kind: Canine) {
  const [deep, mid, light] = colors[kind];
  const black = rgb("#10152e"),
    night = rgb(deep),
    iris = rgb(mid),
    shine = rgb(light),
    white = rgb("#ffffff"),
    shade = rgb("#a4b8d6");
  return paint(128, (c, u, v) => {
    const x = 2 * u - 1,
      y = 2 * v - 1;
    const rim = Math.hypot(x, y),
      r = Math.hypot(x, y + 0.069);
    c.copy(white).lerp(shade, 0.7 * smoothstep(y, -0.28, 1));
    if (r < 0.808) {
      const shimmer = 0.09 * (1 + Math.cos(37 * Math.atan2(y + 0.069, x) + 2 * r));
      c.copy(night)
        .lerp(iris, smoothstep(-y, -0.59, 0.46))
        .lerp(shine, smoothstep(-y, 0.32, 0.8) * (0.8 + shimmer))
        .lerp(night, smoothstep(r, 0.689, 0.789));
      const pupil = Math.hypot(x * 1.06, y + 0.042);
      c.lerp(black, 1 - smoothstep(pupil, 0.558, 0.6));
      if (pupil < 0.58) c.lerp(iris, 0.26 * smoothstep(-y, 0.23, 0.65));
      c.lerp(shine, 0.24 * smoothstep(y, 0.2, 0.6));
    }
    c.lerp(black, smoothstep(rim, 0.928 - y * 0.104, 0.968 - y * 0.104));
    const sparkle = Math.min(
      Math.hypot(x + 0.255, y - 0.345) - 0.169,
      Math.hypot(x - 0.254, y - 0.12) - 0.078,
      Math.hypot(x + 0.225, y + 0.538) - 0.047,
    );
    c.lerp(white, 1 - smoothstep(sparkle, -0.012, 0.015));
  });
}

// Keep the cornea flush when the lids close. The two eyes use one draw call
// and their own vertex data so a blink never changes another dog's gaze.
export function dogEyes(
  head: Group,
  kind: Canine,
  x: number,
  y: number,
  radius: number,
  depth: (outward: number, up: number, dome: number) => number,
) {
  let material = irises.get(kind);
  if (!material) {
    material = new MeshBasicMaterial({ map: makeEye(kind), toneMapped: false });
    irises.set(kind, material);
  }
  dome ??= new SphereGeometry(1, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
  const geometry = mergeGeometries([dome, dome]);
  const unit = dome.getAttribute("position");
  const pos = geometry.getAttribute("position"),
    uv = geometry.getAttribute("uv");
  if (pos instanceof BufferAttribute) pos.setUsage(DynamicDrawUsage);
  if (uv instanceof BufferAttribute) uv.setUsage(DynamicDrawUsage);
  const eyes = new Group();
  eyes.position.y = y;
  eyes.name = kind === "husky" ? "HuskyEyes" : "Eyes";
  eyes.add(new Mesh(geometry, material));
  head.add(eyes);

  const skew = kind === "husky" ? 0 : kind === "shiba" ? 0.035 : 0.105;
  const aspect = kind === "husky" ? 1.057 : 1.105;
  let last = -1;
  function blink() {
    const open = Math.max(0.055, eyes.scale.y);
    if (open === last) return;
    last = open;
    const closed = 1 - open;
    for (let i = 0; i < pos.count; i++) {
      const index = i % unit.count,
        side = i < unit.count ? -1 : 1;
      const u = unit.getX(index),
        v = unit.getY(index);
      const dx = radius * (side * u - skew * v * open);
      const dy = radius * (v * aspect - (0.115 * closed * (1 - u * u)) / open);
      const z = depth(dx, dy * open, unit.getZ(index) * open);
      pos.setXYZ(i, (x + dx) * side, dy, z + closed * radius * 0.083);
      // The lids crop the iris without flattening the pupil. A closed
      // eyelid samples the ink at the edge of the texture.
      const lid = open < 0.14 || (closed > 0.04 && v > 0.9);
      uv.setXY(i, 0.5 + 0.5 * u, lid ? 1 : 0.5 + 0.5 * v * open);
    }
    pos.needsUpdate = true;
    uv.needsUpdate = true;
  }
  blink();
  geometry.computeBoundingSphere();
  // Local eyelid curvature increases as the group compresses vertically.
  geometry.boundingSphere!.radius += radius;
  return Object.assign(eyes, { blink });
}

// The bridge is steeper on the shorter snouts. Bend the rim back into
// the socket, leaving the curved lens above the coat.
export function fittedEyes(head: Group, kind: Exclude<Canine, "husky">, stage: number) {
  const socket = {
    shiba: [0.109, 0.033, 0.247, 0.063, 0.52, 0.25, 2.9],
    samoyed: [0.104, 0.036, 0.202, 0.052, 0.59, 0.34, 5.0],
    poodle: [0.089, 0.038, 0.201, 0.043, 0.76, 0.47, 6.4],
    doberman: [0.079, 0.032, 0.201, 0.041, 0.85, 0.36, 8.6],
  } as const;
  const [x, y, z, width, yaw, pitch, bend] = socket[kind];
  const radius = width * [1.12, 1.07, 1.02, 1][stage]!;
  return dogEyes(
    head,
    kind,
    x,
    y,
    radius,
    (dx, dy, dome) =>
      z - yaw * dx - pitch * dy - bend * (dx * dx + dy * dy) - 0.003 + radius * 0.42 * dome,
  );
}
