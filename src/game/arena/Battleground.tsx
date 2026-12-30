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
import { bounds } from "../../../relay/arena-world.mjs";
import { buildCaldera } from "./caldera";
import { CraterLava, LavaBursts } from "./CraterLava";
import { Field } from "./Field";
import { Cinema } from "./Cinema";
import { Dressing } from "./Dressing";
import { Dusk } from "./dusk";
import { selectBudgetTier, useRenderBudget } from "../engine/AdaptiveQuality";

// Batch the fixed architecture. All walkable surfaces come from the relay map.
function build(size: number, stage: number, dungeon: boolean) {
  const map = bounds(false, size, stage, dungeon);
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
  if (dungeon) {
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
  const tier = useRenderBudget(selectBudgetTier);
  const high = tier === "HIGH",
    low = tier === "LOW";
  const geometry = useMemo(
    () => (gun ? [] : build(size, stage, dungeon)),
    [gun, size, stage, dungeon],
  );
  useEffect(() => () => geometry.forEach((g) => g.dispose()), [geometry]);
  const caldera = useMemo(
    () => (dungeon ? bounds(false, size, stage, true) : null),
    [dungeon, size, stage],
  );
  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  // The low sun reaches every corner of the larger maps.
  const { wall, depth } = bounds(true, size, 0, false, field);
  const reach = dungeon ? 68 : gun ? Math.max(wall, depth) + 10 : 35;
  const sky = dungeon ? "#2c2647" : "#b3b0c0";
  return (
    <>
      {gun ? (
        <>
          <Dusk field={field} reach={reach} low={low} />
          <Dressing field={field} size={size} low={low} mirror={high} />
          {high && <Cinema field={field} size={size} />}
        </>
      ) : (
        <>
          <color attach="background" args={[sky]} />
          <fog attach="fog" args={[sky, dungeon ? 8 : 13, 64]} />
          {!dungeon && <Skylight />}
          <hemisphereLight
            args={[
              dungeon ? "#cbd0ff" : "#eee7ff",
              dungeon ? "#a04a4c" : "#ff9273",
              dungeon ? 2.18 : 1.43,
            ]}
          />
          <directionalLight
            castShadow
            shadow-mapSize={[1536, 1536]}
            shadow-camera-near={0.5}
            shadow-camera-far={109}
            shadow-camera-left={-reach}
            shadow-camera-right={reach}
            shadow-camera-top={reach}
            shadow-camera-bottom={-reach}
            shadow-bias={-0.00027}
            shadow-normalBias={0.022}
            position={[23, 34, -17]}
            intensity={dungeon ? 1.17 : 2.1}
            color="#ffe6b6"
          />
          <directionalLight position={[-7, 6, -8]} color="#ff6630" intensity={1.2} />
        </>
      )}
      {gun && (
        <Suspense
          fallback={
            <mesh rotation-x={-Math.PI / 2} receiveShadow>
              <planeGeometry args={[200, 200]} />
              <meshStandardMaterial color="#8d8a84" />
            </mesh>
          }
        >
          <Field id={field} size={size} />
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
