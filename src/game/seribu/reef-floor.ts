import { FurnitureMesh, type Point } from "../home/furniture-mesh.ts";

const { cos, sin, PI } = Math;

// Bake contact shade into the bases so even the smallest details read on bright sand.
function shadeBase(mesh: FurnitureMesh, height: number) {
  const geometry = mesh.finish();
  const color = geometry.getAttribute("color");
  const position = geometry.getAttribute("position");
  for (let i = 0; i < color.count; i++) {
    const light = Math.min(1, Math.max(0, position.getY(i) / height));
    color.setXYZ(
      i,
      color.getX(i) * (0.24 + 0.76 * light),
      color.getY(i) * (0.32 + 0.68 * light),
      color.getZ(i) * (0.55 + 0.45 * light),
    );
  }
  return geometry;
}

export function starfishGeometry() {
  const m = new FurnitureMesh();
  // Distance from centre, half width and crest height. The five wedges meet at the disc.
  const profile = [
    [0.001, 0.001 * Math.tan(PI / 5), 0.057],
    [0.06, 0.06 * Math.tan(PI / 5), 0.05],
    [0.115, 0.032, 0.036],
    [0.178, 0.022, 0.024],
    [0.227, 0.013, 0.014],
    [0.239, 0.003, 0.003],
  ] as const;
  for (let i = 0; i < 5; i++) {
    const a = (2 * PI * i) / 5;
    const at = (row: number, side: number): Point => {
      const [r, w, h] = profile[row]!;
      const reach = Math.max(0, r - 0.06);
      const x = r * (1 - 0.06 * (1 + cos(i * 3)) * reach);
      const z = w * side + sin(i * 4) * reach ** 2;
      const y = h - (row ? h + 0.002 : 0.0008) * side ** 2;
      return [x * cos(a) - z * sin(a), y, z * cos(a) + x * sin(a)];
    };
    m.surface(4, 5, (u, v) => at(v * 5, u * 2 - 1), "#ff6529");
    for (let j = 1; j <= 3; j++) {
      const d = 0.025 - j * 0.0036;
      m.oval(...at(j, 0), d, d * 0.89, d, "#ffe798", undefined, 4);
    }
  }
  m.oval(0, 0.056, 0, 0.026, 0.021, 0.026, "#fff3bc", undefined, 4);
  return shadeBase(m, 0.032);
}

export function shellGeometry() {
  const m = new FurnitureMesh();
  const colors = ["#ffd498", "#ffecc9", "#ff9a82", "#ffdea5"];
  const radius = [0.065, 0.26, 0.5, 0.76, 0.92, 1];
  const height = [0.007, 0.028, 0.042, 0.033, 0.015, 0.007];
  for (let i = 0; i < 11; i++) {
    const fan = (u: number, row: number): Point => {
      const angle = ((i + u) / 11 - 0.5) * 2.35;
      const rib = 1 - Math.abs(2 * u - 1);
      const r = radius[row]! * (1 + 0.03 * rib);
      const y = (height[row]! + 0.011 * r * rib) * cos(angle * 1.18);
      return [0.147 * r * sin(angle), y, 0.219 * r * cos(angle) - 0.116];
    };
    m.surface(2, 5, (u, v) => fan(1 - u, v * 5), colors[i % colors.length]!);
    // Turn the scalloped rim down onto the sand.
    m.surface(
      2,
      1,
      (u, v) => {
        const [x, y, z] = fan(1 - u, 5);
        return [x, v ? -0.002 : y, z + v * 0.002];
      },
      "#fff4dd",
    );
  }
  m.oval(0, 0.004, -0.098, 0.096, 0.021, 0.036, "#ff936f", undefined, 7);
  return shadeBase(m, 0.012);
}

export function grassGeometry() {
  const m = new FurnitureMesh();
  const colors = ["#4fc18d", "#a4cf54", "#27c8a5", "#65c555"];
  for (let i = 0; i < 16; i++) {
    const a = 2.4 * i,
      spread = i / 15;
    const h = 0.51 - 0.27 * spread + 0.047 * sin(i * 2.2);
    m.surface(
      2,
      5,
      (u, v) => {
        const width = (u - 0.5) * (0.039 + 0.016 * cos(i * 3)) * (1 - 0.96 * v ** 3);
        const bend = spread * (0.045 + 0.19 * v ** 2) + 0.032 * v * sin(a + v * 6);
        const r = bend + (u === 0.5 ? 0.007 * (1 - v) : 0);
        return [r * cos(a) - width * sin(a), h * v - 0.012, r * sin(a) + width * cos(a)];
      },
      colors[i % colors.length]!,
    );
  }
  return shadeBase(m, 0.4);
}
