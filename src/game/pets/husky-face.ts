import { Color, Group, MathUtils, MeshStandardMaterial, SphereGeometry } from "three";
import { dogEyes, paint, rgb } from "./dog-eyes";
import { Pieces } from "./pieces";
import { fog, snow } from "./husky-coat";

const { smoothstep } = MathUtils;
const sides = [-1, 1];

// Paint once in sRGB. Angular UVs keep the white blaze and brows attached
// to the shape of the skull, even on the rounder puppy head.
function makeMask() {
  const dark = rgb("#424c68"),
    silver = rgb("#8995ae"),
    cream = rgb(snow),
    blush = rgb("#ffa8a1");
  return paint(256, (c, u, v) => {
    const a = u * Math.PI,
      y = 2 * v - 1;
    const brow = 1 - Math.hypot((a - 0.452) / 0.43, (y - 0.054) / 0.62);
    const stripe = 0.064 + 0.12 * smoothstep(y, 0.38, 0.98) - a;
    const cheek = Math.min(1.95 + y * 0.49 - a, -0.023 - y - 0.22 * (a - 1.21) ** 2);
    const mark = Math.max(cheek, brow * 0.45, stripe * 0.77);
    c.copy(dark).lerp(
      silver,
      0.16 + 0.75 * smoothstep(a, 0.5, 1.7) * (1 - smoothstep(y, -0.2, 0.8)),
    );
    c.lerp(cream, smoothstep(mark, -0.037, 0.028));
    const orbit = ((a - 0.393) / 0.32) ** 2 + ((y - 0.13) / 0.407) ** 2;
    if (orbit < 1) c.lerp(silver, 0.43 * (1 - orbit));
    const flush = ((a - 0.71) / 0.19) ** 2 + ((y + 0.224) / 0.146) ** 2;
    if (flush < 1) c.lerp(blush, 0.39 * (1 - flush) ** 2);
  });
}

let mask: MeshStandardMaterial | undefined;

const fullness = (y: number) => Math.exp(-6 * (y + 0.24) ** 2);
const widthAt = (y: number) => 0.302 + 0.023 * fullness(y) - 0.011 * y;
const depthAt = (y: number) => 0.25 + 0.009 * fullness(y);

function face(head: Group, stage: number) {
  mask ??= new MeshStandardMaterial({ map: makeMask(), roughness: 0.85 });
  const surface = new Pieces();
  if (!surface.poseOnly) {
    const skull = new SphereGeometry(1, 48, 28);
    const pos = skull.getAttribute("position"),
      uv = skull.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      uv.setXY(i, Math.abs(Math.atan2(x, z)) / Math.PI, (1 + y) / 2);
      pos.setXYZ(i, x * widthAt(y), y * 0.252, z * depthAt(y) - 0.012 * y);
    }
    skull.computeVertexNormals();
    surface.geometry(skull, "#ffffff");
    skull.setAttribute("uv", uv);
  }
  const mesh = surface.mesh(mask);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = "HuskyMask";
  head.add(mesh);
  const radius = [0.084, 0.08, 0.075, 0.074][stage]!;
  const x = 0.119,
    y = 0.032;
  return dogEyes(head, "husky", x, y, radius, (dx, dy, dome) => {
    const latitude = (dy + y) / 0.252;
    const z = Math.sqrt(Math.max(0, 1 - latitude ** 2 - ((x + dx) / widthAt(latitude)) ** 2));
    return z * depthAt(latitude) - 0.012 * latitude + 0.001 + 0.028 * dome;
  });
}

// A rolled rim and a recessed inner cup share one continuous ear surface.
// Shape the opening in local UVs so the short puppy ears keep the same lining.
function ear(b: Pieces, side: number, stage: number) {
  if (b.poseOnly) return;
  const tip = [0.358, 0.44, 0.428, 0.417][stage]!;
  const baseX = 0.17,
    peak = [0.232, 0.226, 0.236, 0.223][stage]!;
  const ear = new SphereGeometry(1, 28, 16);
  const p = ear.getAttribute("position");
  b.geometry(ear, fog);
  const colors = ear.getAttribute("color");
  const edge = new Color(fog),
    ivory = new Color(snow);
  const peach = new Color("#ffb9ac"),
    shadow = new Color("#d96777"),
    tint = new Color();
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j),
      y = p.getY(j),
      z = p.getZ(j),
      t = (y + 1) / 2;
    const width = 0.16 - 0.108 * t;
    const hollow = z - 0.424 - 0.08 * side * x;
    const inset = smoothstep(hollow, 0.07, 0.46);
    const depth = z * (0.112 - 0.05 * t) - 0.045 * inset;
    p.setXYZ(
      j,
      side * (baseX + (peak - baseX) * t) + x * width,
      0.064 + (tip - 0.064) * t,
      -0.047 + depth + 0.014 * t - side * x * 0.014,
    );
    tint.copy(edge).lerp(ivory, smoothstep(hollow, -0.11, 0.064));
    tint.lerp(peach, smoothstep(hollow, 0.14, 0.381));
    tint.lerp(shadow, 0.91 * smoothstep(hollow, 0.31, 0.65) * (1 - smoothstep(t, 0.28, 0.88)));
    colors.setXYZ(j, tint.r, tint.g, tint.b);
  }
  ear.computeVertexNormals();
  for (let j = 0; j < 2; j++) {
    const y = 0.064 + (tip - 0.064) * (0.34 + 0.099 * j);
    b.plume(
      snow,
      [side * 0.112, y, 0.026],
      [side * 0.152, y + 0.019, 0.037],
      [side * (0.205 - 0.015 * j), y + 0.049, 0.024],
      0.021,
      0.7,
      [0, 1, 0],
    );
  }
}

export function huskyHead(body: Group, stage: number) {
  const b = new Pieces();
  for (const s of sides) ear(b, s, stage);

  const nose = [0.334, 0.35, 0.366, 0.376][stage]!;
  const z = nose - 0.36;
  // Open smile and lower jaw under the raised bridge.
  b.loft(
    snow,
    [
      [0, -0.138, 0.152, 0.123, 0.047],
      [0, -0.17, 0.225, 0.119, 0.055],
      [0, -0.198, 0.269 + z * 0.72, 0.097, 0.036],
      [0, -0.207, 0.308 + z, 0.075, 0.025],
      [0, -0.205, 0.331 + z, 0, 0],
    ],
    20,
  );
  b.loft(
    "#481e35",
    [
      [0, -0.089, 0.209, 0.141, 0.019],
      [0, -0.13, 0.26 + z * 0.25, 0.105, 0.035],
      [0, -0.159, 0.311 + z, 0.089, 0.048],
      [0, -0.163, 0.33 + z, 0.075, 0.043],
      [0, -0.161, 0.342 + z, 0, 0],
    ],
    20,
  );
  b.loft(
    snow,
    [
      [0, -0.062, 0.16, 0.177, 0.102],
      [0, -0.079, 0.232, 0.15, 0.085],
      [0, -0.069, 0.292 + z * 0.38, 0.117, 0.076],
      [0, -0.074, 0.341 + z, 0.106, 0.067],
      [0, -0.082, nose, 0.076, 0.042],
      [0, -0.084, nose + 0.018, 0, 0],
    ],
    26,
  );
  for (const s of sides) {
    b.plume(
      "#603146",
      [0.067 * s, -0.144, 0.306 + z],
      [0.112 * s, -0.124, 0.257],
      [0.143 * s, -0.087, 0.234],
      0.008,
      0.72,
    );
  }
  // A rounded triangular nose with inset nostrils and a satin highlight.
  b.loft(
    "#37323d",
    [
      [0, -0.098, nose + 0.015, 0, 0],
      [0, -0.083, nose + 0.015, 0.043, 0.038],
      [0, -0.055, nose + 0.012, 0.067, 0.046],
      [0, -0.025, nose + 0.006, 0.066, 0.039],
      [0, -0.01, nose + 0.003, 0.047, 0.03],
      [0, -0.003, nose + 0.002, 0, 0],
    ],
    20,
  );
  for (const s of sides)
    b.ball(
      "#100e20",
      [0.036 * s, -0.064, nose + 0.051],
      [0.012, 0.009, 0.005],
      [0, 0.42 * s, 0.4 * s],
    );
  b.ball("#9995ab", [-0.019, -0.024, nose + 0.044], [0.02, 0.006, 0.004], [-0.49, -0.15, 0]);

  const head = b.attach(body, [0, 0.384, 0.401]);
  head.name = "HuskyHead";
  const eyes = face(head, stage);
  const tongue = new Pieces();
  tongue.loft(
    "#ff7d7a",
    [
      [0, 0.017, -0.047, 0.029, 0.009],
      [0, 0.007, -0.009, 0.049, 0.019],
      [0, -0.016, 0.024, 0.055, 0.02],
      [0, -0.05, 0.043, 0.05, 0.018],
      [0, -0.071, 0.046, 0.037, 0.014],
      [0, -0.085, 0.046, 0, 0],
    ],
    16,
    (x, y) => [
      "#c6375d",
      (1 - smoothstep(Math.abs(x), 0.001, 0.005)) * 0.51 + smoothstep(y, -0.024, 0.014) * 0.48,
    ],
    { subdivisions: 3 },
  );
  const pant = tongue.attach(head, [0, -0.141, 0.323 + z]);
  pant.name = "HuskyTongue";
  return { head, eyes, pant };
}
