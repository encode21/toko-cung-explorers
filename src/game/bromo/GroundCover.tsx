/** @jsxImportSource @/game/jsx */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { useOwnedInstancedMesh } from "../engine/use-owned-instanced-mesh";
import { LOW_QUALITY } from "../engine/quality";
import { sceneLighting } from "../time/lighting";
import { reducedMotion } from "../vehicles/visual";
import { useShrub } from "../world/BoulevardTrees";
import { grassGeometry } from "../world/natural-grass-geometry";
import { elevation, inBromo, nearRoad, plainSand, terrain } from "./model";
import { atStop } from "./track";
import { useGame } from "@/state/game-store";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { GARDEN_SIZE, ngadasBeds } from "./ngadas";

const hash = (i: number, j: number, k: number) => {
  const n = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

/** 0 on roads, sand, ash and built places; 1 in open meadow. */
function meadow(x: number, z: number) {
  // Allow for the widening approach at Pakis and the gaps between sampled road points.
  const clear = 6.5 + 4 * T.MathUtils.smoothstep(z, 2215, 2296);
  if (!inBromo(x, z) || nearRoad(x, z, clear) || atStop(x, z, 4)) return 0;
  if (x > -8532 && x < -8504 && Math.abs(z - 2260) < 17) return 0;
  if (Math.hypot(x + 5610, z + 9650) < 50) return 0;
  if (x > -8560 && x < -8440 && z > -1860 && z < -1745) return 0;
  if (Math.hypot(x + 5400, z + 5400) < 1200) return 0;
  const y = terrain(x, z);
  const steep = Math.hypot(terrain(x + 6, z) - y, terrain(x, z + 6) - y) / 6;
  return (1 - plainSand(x, z, y)) * (1 - T.MathUtils.smoothstep(steep, 0.6, 1.1));
}

type Layer = {
  name: string;
  geometry: T.BufferGeometry;
  map?: T.Texture;
  step: number;
  radius: number;
  /** Share of the cells that grow something, and the size range in metres. */
  density: number;
  size: [number, number];
  lift: number;
  /** Footprint against the height, so bushes sprawl instead of reading as balls. */
  wide: [number, number];
  colors: string[];
};

/**
 * World-fixed cells wrap around the camera. Pack only live plants into the draw range.
 * Recycling one cell swaps in the last plant without rebuilding any of the others.
 */
function Cover({ name, geometry, map, step, radius, density, size, lift, wide, colors }: Layer) {
  const [ref, attach] = useOwnedInstancedMesh();
  const n = Math.ceil((2 * radius) / step);
  const cells = useMemo(() => new Float64Array(n * n).fill(NaN), [n]);
  const slots = useMemo(() => new Int32Array(n * n), [n]);
  const owners = useMemo(() => new Int32Array(n * n), [n]);
  const last = useRef([NaN, NaN]);
  const tones = useMemo(() => colors.map((c) => new T.Color(c)), [colors]);
  const uniforms = useMemo(
    () => ({
      coverTime: { value: 0 },
      coverEye: { value: new T.Vector3() },
      coverSky: { value: 1 },
    }),
    [],
  );
  const material = useMemo(() => {
    const m = new T.MeshStandardMaterial({
      roughness: 1,
      side: T.DoubleSide,
      vertexColors: !!geometry.getAttribute("color"),
      ...(map ? { map, alphaTest: 0.34 } : {}),
    });
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader =
        "uniform float coverTime; uniform vec3 coverEye;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vec2 root = instanceMatrix[3].xz;
          transformed *= 1. - smoothstep(${(radius * 0.62).toFixed(1)}, ${(radius * 0.97).toFixed(1)}, distance(root, coverEye.xz));
          transformed.x += sin(coverTime * 1.7 + root.x * .31 + root.y * .23) * .07 * max(0., position.y);`,
        );
      // Blades and leaves take the light of the ground they stand on, never a black back face.
      shader.fragmentShader =
        "uniform float coverSky;\n" +
        shader.fragmentShader
          .replace(
            "#include <normal_fragment_begin>",
            "#include <normal_fragment_begin>\nnormal = normalize(mix(normal * faceDirection, (viewMatrix * vec4(0., 1., 0., 0.)).xyz, .8));",
          )
          .replace(
            "#include <opaque_fragment>",
            "outgoingLight = max(outgoingLight, coverSky * diffuseColor.rgb * .34);\n#include <opaque_fragment>",
          );
    };
    m.customProgramCacheKey = () => `bromo-cover-${radius}-${!!map}`;
    return m;
  }, [geometry, map, radius, uniforms]);
  useEffect(() => () => material.dispose(), [material]);
  // A replaced mesh starts empty.
  useLayoutEffect(() => {
    if (ref.current) ref.current.count = 0;
    slots.fill(-1);
    cells.fill(NaN);
    last.current = [NaN, NaN];
  }, [cells, slots, geometry, material, ref]);
  const o = useMemo(() => new T.Object3D(), []);
  useFrame(({ camera, clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    uniforms.coverTime.value = reducedMotion() ? 0 : clock.elapsedTime;
    uniforms.coverEye.value.copy(camera.position);
    uniforms.coverSky.value = 1 - 0.77 * sceneLighting.street;
    const ci = Math.floor(camera.position.x / step),
      cj = Math.floor(camera.position.z / step);
    if (ci === last.current[0] && cj === last.current[1]) return;
    last.current = [ci, cj];
    const half = Math.floor(n / 2);
    for (let i = ci - half; i < ci - half + n; i++)
      for (let j = cj - half; j < cj - half + n; j++) {
        const slot = (((i % n) + n) % n) * n + (((j % n) + n) % n);
        const id = i * 100003 + j;
        if (cells[slot] === id) continue;
        cells[slot] = id;
        const x = (i + hash(i, j, 1)) * step,
          z = (j + hash(i, j, 2)) * step;
        // Broad drifts of dense and thin growth, as on the real slopes.
        const drift = 0.62 + 0.38 * Math.sin(x * 0.043 + 1.7 * Math.sin(z * 0.031));
        if (hash(i, j, 3) < density * drift * meadow(x, z)) {
          const s = size[0] + (size[1] - size[0]) * hash(i, j, 4) ** 1.6;
          o.position.set(x, elevation(x, z) + s * lift, z);
          o.rotation.set(0, hash(i, j, 5) * 6.28, 0);
          o.scale.set(s * wide[0], s, s * wide[1]);
          o.updateMatrix();
          if (slots[slot]! < 0) slots[slot] = mesh.count++;
          const index = slots[slot]!;
          owners[index] = slot;
          mesh.setMatrixAt(index, o.matrix);
          mesh.setColorAt(index, tones[Math.floor(hash(i, j, 6) * tones.length)]!);
        } else if (slots[slot]! >= 0) {
          const index = slots[slot]!;
          slots[slot] = -1;
          const tail = --mesh.count;
          if (index !== tail) {
            const moved = owners[tail]!;
            owners[index] = moved;
            slots[moved] = index;
            mesh.instanceMatrix.copyAt(index, mesh.instanceMatrix, tail);
            mesh.instanceColor!.copyAt(index, mesh.instanceColor!, tail);
          }
        }
      }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={attach}
      name={name}
      args={[geometry, material, n * n]}
      frustumCulled={false}
      receiveShadow
      userData={{ ignoreCameraCollision: true }}
      dispose={null}
    />
  );
}

type Shrub = ReturnType<typeof useShrub>;
function GardenBeds({ x, z, shrub }: { x: number; z: number; shrub: Shrub }) {
  const rows = useMemo(() => ngadasBeds(x, z), [x, z]);
  if (!rows.length) return null;
  return (
    <MountainNatureBatch
      name="Ladang Ngadas"
      items={rows}
      geometry={shrub.geometry}
      leafMap={shrub.map}
      distance={GARDEN_SIZE}
      wind
    />
  );
}

function NgadasGardens({ shrub }: { shrub: Shrub }) {
  const x = useGame((s) => Math.floor(s.playerPos[0] / GARDEN_SIZE));
  const z = useGame((s) => Math.floor(s.playerPos[2] / GARDEN_SIZE));
  const gardens = [];
  for (let i = x - 1; i <= x + 1; i++)
    for (let j = z - 1; j <= z + 1; j++) {
      const a = i * GARDEN_SIZE,
        b = j * GARDEN_SIZE;
      if (a < -7300 && a + GARDEN_SIZE > -9800 && b < 400 && b + GARDEN_SIZE > -1600)
        gardens.push(<GardenBeds key={i + "/" + j} x={a} z={b} shrub={shrub} />);
    }
  return gardens;
}

const GRASS = ["#8d9c55", "#a0a45c", "#7c8f4b", "#b3ad6b"];
const BUSH = ["#74864b", "#8a9156", "#667a45"];
/** Fills the open slopes between the roads and the trees. */
export function GroundCover() {
  const shrub = useShrub();
  const grass = useMemo(grassGeometry, []);
  useEffect(() => () => grass.dispose(), [grass]);
  return (
    <>
      <NgadasGardens shrub={shrub} />
      <Cover
        name="Rumput lereng"
        geometry={grass}
        step={LOW_QUALITY ? 1.8 : 1.2}
        radius={LOW_QUALITY ? 34 : 52}
        density={1.25}
        size={[0.22, 0.62]}
        lift={-0.05}
        wide={[1, 1]}
        colors={GRASS}
      />
      <Cover
        name="Semak lereng"
        geometry={shrub.geometry}
        map={shrub.map}
        step={LOW_QUALITY ? 13 : 9}
        radius={LOW_QUALITY ? 130 : 210}
        density={0.75}
        size={[0.45, 1.25]}
        lift={0.27}
        wide={[2.3, 1.45]}
        colors={BUSH}
      />
    </>
  );
}
