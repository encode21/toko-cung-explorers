/** @jsxImportSource @/game/jsx */
import { memo, Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  type BufferGeometry,
  type Points,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Brazier, Masonry, Skylight } from "./Atmosphere";
import { bounds, fields } from "../../../relay/arena-world.mjs";
import { buildCaldera } from "./caldera";
import { CraterLava, LavaBursts } from "./CraterLava";
import { Field } from "./Field";

/** Light and haze of the maps fought on foot. */
const air: Record<string, { sky: string; fog: [number, number]; sun: string; bounce: string }> = {
  downtown: { sky: "#b9cbd8", fog: [40, 135], sun: "#fff0d2", bounce: "#a9b2bb" },
  redrock: { sky: "#e6c6a2", fog: [45, 140], sun: "#ffd9a0", bounce: "#d09a74" },
  crackdown: { sky: "#b7c0c3", fog: [32, 125], sun: "#ffe8c8", bounce: "#9da19f" },
  nusantara: { sky: "#bcdcea", fog: [48, 145], sun: "#fff3d6", bounce: "#a3c7b4" },
};
// Batch the fixed architecture. All walkable surfaces come from the relay map.
function build(gun: boolean, size: number, stage: number, dungeon: boolean) {
  const map = bounds(gun, size, stage, dungeon);
  const { wall: w, depth: d, boxes } = map;
  let lava: BufferGeometry | undefined;
  const stone = stage === 2 ? "#806965" : "#757482";
  const parts: BufferGeometry[][] = [[], []];
  function add(
    shape: BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
    a = 0,
    light = false,
  ) {
    const geom = shape.index ? shape.toNonIndexed() : shape;
    geom.rotateY(a);
    geom.translate(x, y, z);
    const pos = geom.getAttribute("position"),
      norm = geom.getAttribute("normal"),
      uv = geom.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(norm.getX(i)),
        ny = Math.abs(norm.getY(i));
      uv.setXY(
        i,
        (nx > 0.62 ? pos.getZ(i) : pos.getX(i)) / 3.4,
        (ny > 0.62 ? pos.getZ(i) : pos.getY(i)) / 3.4,
      );
    }
    const color = new Color(c),
      n = geom.getAttribute("position").count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.toArray(colors, 3 * i);
    geom.setAttribute("color", new Float32BufferAttribute(colors, 3));
    parts[light ? 1 : 0]!.push(geom);
  }
  const box = (
    x: number,
    y: number,
    z: number,
    b: number,
    h: number,
    t: number,
    c: string,
    a = 0,
    light = false,
  ) => add(new BoxGeometry(b, h, t), c, x, y, z, a, light);
  function disk(r: number, y: number, c: string, light = false, h = 0.06) {
    add(new CylinderGeometry(r, r, h, 48), c, 0, y - h / 2, 0, 0, light);
  }
  if (gun) {
    box(0, -0.2, 0, w * 2, 0.4, d * 2, "#928f85");
    for (let i = -w; i <= w; i += 4) {
      box(i, 0.005, 0, 0.035, 0.008, 2 * d, "#506474");
      box(0, 0.005, i, 2 * w, 0.008, 0.035, "#506474");
    }
    for (const s of [-1, 1]) {
      // Broken lane lines and twin chevrons guide both teams toward the outer sites.
      for (const end of [-1, 1]) {
        const lane = s * (w - 9);
        for (let i = 5; i < d - 9; i += 3) box(lane, 0.018, end * i, 0.13, 0.016, 1.65, "#f3d084");
        for (const offset of [-1, 1])
          for (const mark of [4, 5])
            box(
              lane + offset * 0.52,
              0.034,
              end * mark,
              1.34,
              0.018,
              0.19,
              "#ffe7a6",
              -offset * end * 0.6,
            );
      }
      box(0, 1.7, s * (d + 0.18), w * 2, 3.4, 0.36, "#41576a");
      box(s * (w + 0.18), 1.7, 0, 0.36, 3.4, d * 2, "#41576a");
      for (let i = -w; i <= w; i += 4) {
        box(i, 2.7, s * d, 0.25, 5.4, 0.25, "#354758");
        box(s * w, 2.7, i, 0.25, 5.4, 0.25, "#354758");
        box(i, 3.1, s * d, 3.8, 0.14, 0.18, s === 1 ? "#48ceff" : "#ff785e", 0, true);
        box(s * w, 3.1, i, 0.18, 0.14, 3.8, "#ffcc5a", 0, true);
        box(i, 0.019, 6 * s, 2.2, 0.015, 0.14, "#efd7a4");
      }
    }
    for (let j = 0; j < 34; j++) {
      const a = j * 2.4,
        r = w * Math.SQRT2 + 14 + (j % 7) * 4,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        h = 9 + ((j * 19) % 24);
      box(x, h / 2, z, 7, h, 8, j % 2 ? "#7093af" : "#567d9b", a);
      for (let i = 4; i < h; i += 2.4) box(x, i, z, 7.15, 1.6, 8.15, "#3c607f", a);
      for (let i = 0; i < 6; i++)
        box(
          x + Math.cos(a) * (i - 2.5) * 1.18,
          h / 2,
          z - Math.sin(a) * (i - 2.5) * 1.18,
          0.14,
          h,
          8.32,
          "#b6b5ab",
          a,
        );
    }
    // A perimeter of concrete galleries, terracotta barracks and service alleys.
    for (const s of [-1, 1])
      for (let j = -Math.round(w / 6.4); j <= Math.round(w / 6.4); j++) {
        const q = j * 6.4,
          h = 7 + ((j * j + 7) % 8);
        for (const axis of [0, 1]) {
          const block = (
            xx: number,
            yy: number,
            zz: number,
            b: number,
            v: number,
            l: number,
            c: string,
          ) => (axis ? box(zz * s, yy, xx, l, v, b, c) : box(xx, yy, zz * s, b, v, l, c));
          const front = (axis ? w : d) + 1.4;
          block(q, h / 2, front + 3, 6.28, h, 6, "#b8aa91");
          for (let k = 1; k < h - 1; k += 2.85) {
            block(q, k + 0.02, front, 6.32, 0.25, 0.55, "#827868");
            for (const offset of [-1.88, 0, 1.88]) {
              block(q + offset, k + 1.3, front, 1.41, 1.97, 0.13, "#343944");
              block(q + offset, k + 1.3, front - 0.09, 0.08, 1.94, 0.19, "#96866b");
              block(q + offset, k + 1.6, front - 0.09, 1.41, 0.09, 0.18, "#938772");
            }
          }
          block(q, h, front + 3, 6.5, 0.48, 6.65, "#766652");
          block(q, h + 0.4, front + 3, 5.6, 0.48, 5.5, "#964937");
          block(q, h + 0.76, front + 3, 4.9, 0.4, 4.98, "#a75540");
          block(q + 1.7, h + 1.24, front + 3, 0.7, 1.75, 0.79, "#897c6a");
        }
      }
    disk(3.8, 0.035, "#465d69");
  } else if (dungeon) {
    lava = buildCaldera(map, stage, add);
  } else {
    box(0, -0.58, 0, 145, 0.14, 145, "#fa5017", 0, true);
    for (let j = 0; j < 189; j++) {
      const a = j * 2.4,
        r = 12 + ((j * 13) % 10);
      box(
        Math.sin(a) * r,
        -0.496,
        Math.cos(a) * r,
        1 + (j % 4),
        0.024,
        0.07 + (j % 3) * 0.063,
        j % 3 ? "#ffb329" : "#982717",
        a + 0.38,
        true,
      );
    }
    box(0, -0.62, 0, w * 2, 1.1, d * 2, "#30263a");
    for (let x = -w; x < w; x += 2)
      for (let z = -d; z < d; z += 2)
        box(x + 1, -0.12, z + 1, 1.963, 0.24, 1.963, (x * 3 + z * 7) % 6 === 0 ? "#665568" : stone);
    if (stage === 1) {
      box(0, 0.012, 0, 4, 0.02, 4, "#ff5c12", 0, true);
      for (let i = 0; i < 6; i++)
        box(i * 0.69 - 1.74, 0.026, 0, 0.08, 0.01, 3.6, "#ffca52", 0.13, true);
    } else {
      disk(10.18, 0.016, "#473c40");
      disk(10.03, 0.023, "#d7a257");
      disk(9.93, 0.029, "#766f72");
      for (let i = 0; i < 40; i++) {
        const a = i * Math.PI * 0.05;
        box(Math.sin(a) * 7.36, 0.038, Math.cos(a) * 7.36, 0.021, 0.011, 5.04, "#443d43", a);
      }
      disk(4.93, 0.048, "#d2a15d");
      disk(4.84, 0.052, stone);
      disk(1.57, 0.056, "#dfad58");
      disk(1.42, 0.061, "#7f5941");
      disk(1.31, 0.065, "#d3a858");
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI * 0.125;
        const ray = new CylinderGeometry(0.01, 0.39, i % 2 ? 1.62 : 2.7, 4)
          .scale(1, 1, 0.035)
          .rotateX(Math.PI / 2);
        const r = i % 2 ? 2.22 : 2.86;
        add(ray, "#e8b460", Math.sin(a) * r, 0.08, Math.cos(a) * r, a);
      }
      for (let i = 0; i < 20; i++) {
        const a = i * Math.PI * 0.1;
        box(Math.sin(a) * 9.96, 0.053, Math.cos(a) * 9.96, 0.37, 0.036, 0.37, "#ffc25a", a + 0.785);
      }
    }
    for (const s of [-1, 1]) {
      box(s * w, 0.04, 0, 0.19, 0.15, d * 2, "#ff942e", 0, true);
      box(0, 0.04, s * d, w * 2, 0.15, 0.19, "#ff942e", 0, true);
      for (const t of [-1, 1]) {
        const z = s * (d + 2);
        for (let i = 0; i < 9; i++) {
          const b = 4.4 - i * 0.43,
            x = (2.4 + b / 2) * t;
          box(x, i * 0.89 + 0.43, z, b, 0.88, b, "#803f2e");
          box(x, i * 0.89 + 0.793, z, b + 0.42, 0.19, b + 0.42, "#55464b");
          box(x, i * 0.89 + 0.688, z, b + 0.22, 0.075, b + 0.28, "#b8855c");
          box(x + t * b * 0.49, i * 0.89 + 0.923, z, 0.34, 0.35, b + 0.47, "#605058");
          for (let j = 0; j < 3; j++)
            box(x, i * 0.89 + 0.16 + j * 0.214, z, b + 0.015, 0.018, b + 0.01, "#472f2a");
        }
        for (let j = 0; j < 6; j++)
          box(0, 0.072 + j * 0.159, s * (d + 0.31 + j * 0.47), 4.83, 0.162, 0.5, "#7d7374");
        const pole = 8.22 * t;
        box(pole, 3.55, z, 0.085, 7.8, 0.085, "#a98358");
        box(pole, 6.84, z, 2.7, 0.092, 0.092, "#805233");
        box(pole, 4.8, z, 1.91, 4.04, 0.14, "#95282a");
        for (let j = 0; j < 12; j++) {
          const a = (j * Math.PI) / 6;
          add(
            new CylinderGeometry(0.016, 0.076, 0.42, 4).rotateZ(a),
            "#efae4c",
            pole - Math.sin(a) * 0.478,
            5.36 + Math.cos(a) * 0.478,
            z - s * 0.11,
          );
        }
        add(
          new CylinderGeometry(0.32, 0.32, 0.19, 18).rotateX(Math.PI / 2),
          "#e19e3f",
          pole,
          5.36,
          z - s * 0.091,
        );
        box(pole, 3.2, z, 1.95, 0.091, 0.16, "#b67840");
        box(t * 3.7, 0.73, s * (d - 1), 1.21, 1.46, 1.21, "#615961");
        box(t * 3.7, 1.48, s * (d - 1), 1.54, 0.24, 1.54, "#958889");
        add(new CylinderGeometry(0.67, 0.35, 0.34, 9), "#402c23", t * 3.7, 1.72, s * (d - 1));
      }
      // Broken volcanic ridges leave the caldera visible through both gates.
      add(new CylinderGeometry(3, 21, 14, 31), "#52566d", 0, 2, 44 * s);
      for (let i = 0; i < 35; i++) {
        const a = i * 2.4;
        const ridge = new CylinderGeometry(0.5, 2.77, 14, 5).rotateX(0.64);
        add(ridge, i % 2 ? "#424456" : "#646579", Math.sin(a) * 7, 2, 44 * s + Math.cos(a) * 7, a);
      }
    }
    for (let i = 0; i < 74; i++) {
      const a = i * 2.4,
        r = 17 + (i % 8),
        h = 6 + ((i * 13) % 16),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (Math.abs(x) < 10) continue;
      add(new DodecahedronGeometry(1).scale(4.5, h, 4), i % 3 ? "#403b4b" : "#544a54", x, 0, z, a);
      if (i % 3 === 0)
        add(
          new CylinderGeometry(0.14, 0.6, h * 0.54, 6),
          "#ff6520",
          x * 0.84,
          h * 0.23,
          z * 0.84,
          a,
          true,
        );
    }
  }
  for (const { x, z, w: b, d: t, h, kind } of boxes) {
    if (kind === "pillar") {
      box(x, h / 2, z, b, h, t, "#2d283a");
      for (const y of [0.22, 0.6, h - 0.52, h - 0.18])
        box(x, y, z, b + 0.19, 0.21, t + 0.19, "#956143");
      box(x, h / 2, z, b + 0.01, h - 0.5, 0.16, "#ff8d28", 0, true);
      box(x, h / 2, z, 0.16, h - 0.5, t + 0.01, "#ff8d28", 0, true);
      add(new DodecahedronGeometry(0.43), "#ffba47", x, h + 0.46, z, 0, true);
    } else if (kind === "tower" || kind === "launch" || kind === "roof") {
      box(x, h * 0.5, z, b, h, t, kind === "tower" ? "#b5a288" : "#c1b9a3");
      for (let v = 2.5; v < h - 1.22; v += 2.44) {
        box(x, v, z, b + 0.18, 0.2, t + 0.18, "#857761");
        for (const s of [-1, 1]) {
          for (let i = -b / 2 + 0.9; i < b / 2 - 0.3; i += 1.6) {
            box(x + i, v + 1.2, z + (s * t) / 2, 0.85, 1.38, 0.05, "#25313c");
            box(x + i, v + 0.49, z + (s * t) / 2, 1.09, 0.13, 0.3, "#decbae");
            box(x + i, v + 1.2, z + (s * t) / 2, 0.056, 1.38, 0.116, "#837c71");
            box(x + i, v + 1.53, z + (s * t) / 2, 0.88, 0.063, 0.113, "#89837b");
          }
          for (let i = -t / 2 + 0.83; i < t / 2 - 0.2; i += 1.6)
            box(x + (s * b) / 2, v + 1.18, z + i, 0.9 * 0.1, 1.39, 0.83, "#28303a");
        }
      }
      for (const s of [-1, 1]) {
        box(x + s * (b / 2 - 0.18), h / 2, z, 0.23, h, t + 0.25, "#7d7768");
        box(x + s * (b / 2 - 0.33), h + 0.04, z, 0.07, 0.04, t - 0.5, "#ffe39f");
        for (let i = 0; i < t - 0.7; i += 0.69)
          box(
            x + s * (b / 2 - 0.42),
            h + 0.037,
            z + i - t / 2 + 0.37,
            0.35,
            0.02,
            0.3,
            i % 1 > 0.5 ? "#252b30" : "#ffb835",
            -0.42,
          );
      }
      if (kind === "tower") {
        add(new CylinderGeometry(1.35, 1.7, 5, 12), "#bcad8d", x, h + 2.5, z);
        add(new CylinderGeometry(2.1, 2.1, 0.38, 12), "#544d41", x, h + 5, z);
        add(new CylinderGeometry(1.62, 1.62, 1.83, 12), "#274358", x, h + 6, z);
        add(new CylinderGeometry(0.23, 2.42, 2.41, 8), "#4f7c73", x, h + 8, z);
        box(x, h + 9, z, 0.07, 5, 0.07, "#273044");
        for (let i = 0; i < 2; i++)
          box(x + 0.97, h + 11 - i * 0.57, z, 1.91, 0.57, 0.04, i ? "#f4eadb" : "#cc2920");
      }
      box(x, h - 0.107, z, b + 0.06, 0.245, t + 0.06, "#526170");
      box(x, h - 0.99, z, b + 0.04, 1, t + 0.04, "#2d5161");
      for (const s of [-1, 1]) {
        for (let i = 0; i < t; i += 2)
          box(x + (s * b) / 2, h - 1, z + i - t / 2, 0.12, 1.22, 0.15, "#b5c6c0");
        box(x, 1.24, z + (s * t) / 2, 3.5, 2.48, 0.06, "#455667");
        for (let j = 0; j < 7; j++)
          box(x, j * 0.32 + 0.18, z + (s * t) / 2, 3.4, 0.04, 0.08, "#829095");
      }
    } else if (kind === "mast") {
      box(x, h / 2, z, b, h, t, "#8b8274");
      for (let j = 0; j < 6; j++) {
        box(x, j * 1.85 + 0.17, z, b + 0.24, 0.21, t + 0.24, "#675d4f");
        box(x, j * 1.85 + 0.32, z, b + 0.1, 0.12, t + 0.1, "#b2a080");
        box(x, j * 1.85 + 1, z, b + 0.02, 1.03, 0.47, "#332f32");
        box(x, j * 1.85 + 1, z, 0.47, 1.03, t + 0.02, "#332f32");
      }
      box(x, h - 0.52, z, b + 0.03, 0.58, t + 0.03, "#e8c791", 0, true);
      box(x, h - 0.12, z, b + 0.51, 0.245, t + 0.51, "#564c45");
    } else {
      const color = kind === "crate" ? "#b89061" : z > 0 ? "#287994" : "#b84b32";
      box(x, h / 2, z, b, h - 0.024, t, color);
      for (let j = 0; j < 10; j++) {
        const offset = (j - 4.5) / 10;
        for (const s of [-1, 1])
          box(
            x + (b > t ? offset * b : (s * b) / 2),
            h / 2,
            z + (b > t ? (s * t) / 2 : offset * t),
            0.096,
            h,
            0.096,
            color,
          );
      }
      for (const y of [0.08, h - 0.08]) box(x, y, z, b + 0.06, 0.16, t + 0.06, "#354755");
      for (const s of [-1, 1]) box(x + s * 0.22 * b, h * 0.71, z, 0.49, 0.28, t + 0.075, "#ffe6a3");
    }
  }
  const geometry = parts.map((p) => mergeGeometries(p));
  if (lava) geometry.push(lava);
  return geometry;
}
function Embers({ dungeon }: { dungeon: boolean }) {
  const ref = useRef<Points>(null);
  const pos = useMemo(
    () =>
      Float32Array.from({ length: dungeon ? 1800 : 480 }, (_, i) =>
        i % 3 === 1
          ? Math.random() * 12
          : dungeon && i % 3 === 2
            ? Math.random() * 92 - 24
            : Math.random() * 38 - 19,
      ),
    [dungeon],
  );
  useFrame((_, dt) => {
    const attr = ref.current!.geometry.getAttribute("position");
    for (let i = 0; i < attr.count; i++)
      attr.setY(i, (attr.getY(i) + dt * (0.36 + (i % 5) * 0.31)) % 12);
    attr.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#ffba62" size={dungeon ? 0.039 : 0.065} />
    </points>
  );
}
export const Battleground = memo(function Battleground({
  gun,
  size,
  field = "",
  stage,
  dungeon,
}: {
  gun: boolean;
  size: number;
  field?: string;
  stage: number;
  dungeon: boolean;
}) {
  const foot = gun ? air[field] : undefined;
  const geometry = useMemo(
    () => (foot ? [] : build(gun, size, stage, dungeon)),
    [foot, gun, size, stage, dungeon],
  );
  useEffect(() => () => geometry.forEach((g) => g.dispose()), [geometry]);
  const caldera = useMemo(
    () => (dungeon ? bounds(false, size, stage, true) : null),
    [dungeon, size, stage],
  );
  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  // The low sun reaches every corner of the larger maps.
  const reach = foot ? fields[field]!.depth + 10 : dungeon ? 68 : 35;
  const sky = foot ? foot.sky : gun ? "#bbd1df" : dungeon ? "#2c2647" : "#b3b0c0";
  return (
    <>
      <color attach="background" args={[sky]} />
      <fog
        attach="fog"
        args={[sky, foot?.fog[0] ?? (gun ? 21 : dungeon ? 8 : 13), foot?.fog[1] ?? (gun ? 86 : 64)]}
      />
      {!dungeon && <Skylight />}
      <hemisphereLight
        args={[
          gun ? "#fff8f2" : dungeon ? "#cbd0ff" : "#eee7ff",
          foot ? foot.bounce : gun ? "#b6ccde" : dungeon ? "#a04a4c" : "#ff9273",
          gun ? 1.27 : dungeon ? 2.18 : 1.43,
        ]}
      />
      <directionalLight
        castShadow
        shadow-mapSize={foot ? [2048, 2048] : [1536, 1536]}
        shadow-camera-near={0.5}
        shadow-camera-far={foot ? 170 : 109}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-bias={-0.00027}
        shadow-normalBias={0.022}
        position={foot ? [46, 68, -34] : [23, 34, -17]}
        intensity={gun ? 3 : dungeon ? 1.17 : 2.1}
        color={foot?.sun ?? "#ffe6b6"}
      />
      <directionalLight
        position={[-7, 6, -8]}
        color={gun ? "#9bdcfe" : "#ff6630"}
        intensity={gun ? 0.45 : 1.2}
      />
      {foot && (
        <Suspense
          fallback={
            <mesh rotation-x={-Math.PI / 2} receiveShadow>
              <planeGeometry args={[200, 200]} />
              <meshStandardMaterial color={foot.bounce} />
            </mesh>
          }
        >
          <Field id={field} />
        </Suspense>
      )}
      {geometry.map((geo, i) => (
        <mesh castShadow={!i && !dungeon} receiveShadow key={geo.uuid} geometry={geo}>
          {i === 2 ? (
            <CraterLava />
          ) : i ? (
            <meshBasicMaterial vertexColors />
          ) : (
            <Masonry volcanic={dungeon} />
          )}
        </mesh>
      ))}
      {!gun && (
        <>
          <Embers dungeon={dungeon} />
          {caldera && !still && <LavaBursts map={caldera} />}
          {!dungeon &&
            [-1, 1].map((s) => <Brazier key={s} x={s * 3.7} z={stage === 1 ? -15 : -11} />)}
        </>
      )}
    </>
  );
});
