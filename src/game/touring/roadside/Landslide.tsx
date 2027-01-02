/** @jsxImportSource @/game/jsx */
import { useFrame, useThree } from "@react-three/fiber";
import { BallCollider, CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import { useEffect, useMemo, useRef, useState } from "react";
import * as T from "three";
import { LOW_QUALITY } from "@/game/engine/quality";
import { MountainNatureBatch } from "@/game/mountain/MountainNatureBatch";
import { mountainTexture } from "@/game/mountain/MountainTextures";
import { useShrub } from "@/game/world/BoulevardTrees";
import type { OutdoorPart } from "@/game/world/OutdoorBatch";
import { beam, registerRaised } from "../raised";
import type { Site } from "./events";
import { FROM, HALF, TO, slideDepth, slideNoise } from "./slide";

type Ground = (l: number, v: number) => number;
const COLS = 15,
  ROWS = 13;

/** Real ground under the slide, read once from the road and hillside that are already drawn. */
function readGround(scene: T.Scene, at: (l: number, v: number) => [number, number]) {
  const land: T.Object3D[] = [];
  scene.traverse((o) => {
    if (o.name === "TouringRoad" || o.name === "TouringLand") land.push(o);
  });
  const ray = new T.Raycaster();
  const down = new T.Vector3(0, -1, 0);
  const heights: number[] = [];
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const [x, z] = at(FROM + ((TO - FROM) * i) / (COLS - 1), -HALF + (2 * HALF * j) / (ROWS - 1));
      ray.set(new T.Vector3(x, 900, z), down);
      const hit = ray.intersectObjects(land, false)[0];
      if (!hit) return;
      heights.push(hit.point.y);
    }
  return (l: number, v: number) => {
    const u = T.MathUtils.clamp(((l - FROM) / (TO - FROM)) * (COLS - 1), 0, COLS - 1.001),
      w = T.MathUtils.clamp(((v + HALF) / (2 * HALF)) * (ROWS - 1), 0, ROWS - 1.001);
    const i = Math.floor(u),
      k = Math.floor(w) * COLS + i;
    const row = (n: number) => T.MathUtils.lerp(heights[n]!, heights[n + 1]!, u - i);
    return T.MathUtils.lerp(row(k), row(k + COLS), w % 1);
  };
}

function sheet(
  from: number,
  to: number,
  cols: number,
  rows: number,
  vertex: (l: number, v: number) => { p: [number, number, number]; c: T.Color; a?: number },
  flip: boolean,
) {
  const p: number[] = [],
    c: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const l = from + ((to - from) * i) / cols,
        v = -HALF + (2 * HALF * j) / rows;
      const at = vertex(l, v);
      p.push(...at.p);
      c.push(at.c.r, at.c.g, at.c.b, at.a ?? 1);
      uv.push(l / 3.4, v / 3.4);
      if (!i || !j) continue;
      const k = j * (cols + 1) + i,
        a = k - cols - 2;
      if (flip) index.push(a, a + 1, k - 1, a + 1, k, k - 1);
      else index.push(a, k - 1, a + 1, a + 1, k - 1, k);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(c, 4));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A weathered boulder: an icosahedron pushed in and out, with flat worn faces. */
function boulder() {
  const g = new T.IcosahedronGeometry(1, 2);
  const p = g.getAttribute("position"),
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const bump =
      0.16 * Math.sin(v.x * 3.1 + v.y * 2.3) +
      0.12 * Math.sin(v.z * 4.3 - v.x * 2.1) +
      0.05 * Math.sin(v.y * 9 + v.z * 7);
    const r = Math.min(1 + bump, 0.97 / Math.max(Math.abs(v.x), Math.abs(v.y * 1.1)));
    p.setXYZ(i, v.x * r, v.y * r * 0.78, v.z * r * 0.9);
  }
  g.computeVertexNormals();
  return g;
}

function build(site: Site, at: (l: number, v: number) => [number, number], ground: Ground) {
  const { side } = site;
  const tone = new T.Color(),
    other = new T.Color();
  const mix = (a: string, b: string, t: number) =>
    tone
      .set(a)
      .lerp(other.set(b), T.MathUtils.clamp(t, 0, 1))
      .clone();
  const top = (l: number, v: number) => ground(l, v) + Math.max(0, slideDepth(l, v, site.id));
  const spot = (l: number, v: number, lift = 0): [number, number, number] => {
    const [x, z] = at(l, v);
    return [x, top(l, v) + lift, z];
  };
  // The triangle winding follows the side of the road that the hill is on.
  const flip = side < 0;
  const soil = sheet(
    0,
    TO,
    LOW_QUALITY ? 34 : 64,
    LOW_QUALITY ? 36 : 72,
    (l, v) => {
      const [x, z] = at(l, v);
      const depth = slideDepth(l, v, site.id);
      const n = slideNoise(l * 0.5, v * 0.7, 3);
      // Fresh subsoil on the scar, dark wet clay where it came to rest.
      const c = mix("#c98d58", "#8a6a4a", (13 - l) / 9 + 0.5 * n);
      c.multiplyScalar(0.82 + 0.34 * slideNoise(l * 1.7, v * 1.3, 8));
      c.lerp(other.set("#5d4733"), T.MathUtils.clamp(0.75 - depth * 1.3, 0, 0.75));
      return { p: [x, ground(l, v) + depth, z], c };
    },
    flip,
  );
  // A thin film of mud, washed across the line and dragged along by tyres.
  const mud = sheet(
    FROM,
    7,
    28,
    44,
    (l, v) => {
      const [x, z] = at(l, v);
      const patch = slideNoise(l * 0.55, v * 0.3, 21);
      const streak = slideNoise(l * 2.6, v * 0.12, 5);
      const reach = T.MathUtils.smoothstep(l, FROM + 0.3, 2.4);
      const ends = 1 - T.MathUtils.smoothstep(Math.abs(v), 7, HALF - 0.5);
      return {
        p: [x, ground(l, v) + 0.028, z],
        c: mix("#4b3826", "#6d5238", patch),
        a: Math.min(
          0.9,
          ends * (reach * (0.1 + 1.1 * patch * patch + 0.3 * streak) + 0.42 * streak ** 2 * patch),
        ),
      };
    },
    flip,
  );
  const stones: OutdoorPart[] = [],
    bark: OutdoorPart[] = [],
    leaves: OutdoorPart[] = [];
  let seed = 977 + site.id * 131;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const count = LOW_QUALITY ? 60 : 130;
  for (let i = 0; i < count; i++) {
    const big = i < 16;
    // Heavy blocks roll furthest. Small stones lie everywhere.
    const l = big ? 1.9 + 5.5 * rng() : 0.7 + 17 * rng() ** 1.7,
      v = (big ? 15 : 22) * (rng() - 0.5);
    const loose = slideDepth(l, v, site.id) < 0.02;
    const r = big ? 0.25 + 0.65 * rng() ** 2 : 0.045 + 0.13 * rng() ** 2;
    if (loose && (big || l > 5.2)) continue;
    stones.push({
      p: spot(l, v, r * (loose ? 0.45 : 0.12)),
      s: [r, r * (0.75 + 0.4 * rng()), r * (0.8 + 0.5 * rng())],
      ry: rng() * 6,
      rx: rng() - 0.5,
      rz: rng() - 0.5,
      color: ["#7d776f", "#686259", "#74634f", "#5c5751"][i % 4]!,
    });
  }
  // Two trees came down with the slope and lie with their crowns towards the road.
  // Everything that can be climbed: the soil itself, the heavy blocks and the two trunks.
  const logs: { a: T.Vector3; b: T.Vector3; r: number }[] = [];
  const turn = new T.Quaternion(),
    euler = new T.Euler(),
    up = new T.Vector3(0, 1, 0);
  const limb = (a: T.Vector3, b: T.Vector3, r: number) => {
    const d = b.clone().sub(a);
    euler.setFromQuaternion(turn.setFromUnitVectors(up, d.clone().normalize()));
    bark.push({
      p: [a.x, a.y, a.z],
      s: [r, d.length(), r],
      rx: euler.x,
      ry: euler.y,
      rz: euler.z,
      color: "#8c7860",
    });
  };
  for (const [root, tip, bend, r] of [
    [9.6, 3.1, 4.6, 0.24],
    [13.5, 7.4, -3.4, 0.17],
  ] as const) {
    const a = new T.Vector3(...spot(root, bend, 0.45)),
      b = new T.Vector3(...spot(tip, bend * 0.35, 0.62));
    limb(a, b, r);
    logs.push({ a, b, r });
    // Torn roots.
    for (let i = 0; i < 9; i++) {
      const way = new T.Vector3(rng() - 0.5, rng() - 0.35, rng() - 0.5).normalize();
      limb(a, a.clone().addScaledVector(way, 0.5 + 0.7 * rng()), 0.05);
    }
    for (let i = 0; i < 7; i++) {
      const from = a.clone().lerp(b, 0.5 + 0.07 * i);
      const way = new T.Vector3(rng() - 0.5, 0.15 + 0.5 * rng(), rng() - 0.5).normalize();
      const end = from.clone().addScaledVector(way, 0.7 + 0.8 * rng());
      limb(from, end, 0.045);
      for (let k = 0; k < 3; k++) {
        const s = 0.7 + 0.5 * rng();
        leaves.push({
          p: [
            end.x + (rng() - 0.5) * 0.7,
            end.y + (rng() - 0.4) * 0.4,
            end.z + (rng() - 0.5) * 0.7,
          ],
          s: [s, s * 0.8, s],
          ry: rng() * 6,
          rx: rng() - 0.5,
          color: k ? "#63733a" : "#7b7c40",
        });
      }
    }
  }
  // Turf and bushes torn loose at the edges.
  for (let i = 0; i < 46; i++) {
    const l = 3.5 + 20 * rng(),
      v = (rng() < 0.5 ? -1 : 1) * (4 + 8 * rng());
    const depth = slideDepth(l, v, site.id);
    if (depth < -0.12 || depth > 0.9) continue;
    const s = 0.55 + 0.8 * rng();
    leaves.push({
      p: spot(l, v, 0.18 * s),
      s: [s * 1.3, s * 0.8, s * 1.2],
      ry: rng() * 6,
      rz: 0.8 * (rng() - 0.5),
      color: i % 3 ? "#5c6b33" : "#84763f",
    });
  }
  const sin = Math.sin(site.yaw),
    cos = Math.cos(site.yaw);
  const [x, z] = at((FROM + TO) / 2, 0);
  const far = Math.hypot((TO - FROM) / 2, HALF);
  const walk: [Float32Array, Uint32Array] = [
    new Float32Array(soil.getAttribute("position").array),
    new Uint32Array(soil.index!.array),
  ];
  const rocks = stones.filter((r) => r.s[0] > 0.25);
  const raised = [
    {
      box: { x0: x - far, x1: x + far, z0: z - far, z1: z + far },
      height(x: number, z: number, base: number) {
        const dx = x - site.p[0],
          dz = z - site.p[2];
        const l = side * (dx * cos - dz * sin),
          v = dx * sin + dz * cos;
        const depth = l > 0 && l < TO && Math.abs(v) < HALF ? slideDepth(l, v, site.id) : 0;
        return depth > 0 ? ground(l, v) + depth : base;
      },
    },
    ...rocks.map(({ p: [x, y, z], s: [r] }) => {
      const reach = r * 1.35;
      return {
        box: { x0: x - reach, x1: x + reach, z0: z - reach, z1: z + reach },
        height(u: number, w: number, base: number) {
          const d = ((u - x) ** 2 + (w - z) ** 2) / reach ** 2;
          return d < 1 ? base + Math.max(0, y + r * 0.72 - base) * (1 - d) ** 2 : base;
        },
      };
    }),
    ...logs.map(({ a, b, r }) => beam([a.x, a.y + r, a.z], [b.x, b.y + r, b.z], r)),
  ];
  return { soil, mud, stones, bark, leaves, rocks, logs, raised, walk };
}

const trunk = new T.CylinderGeometry(0.62, 1, 1, 9, 1).translate(0, 0.5, 0);
let rock: T.BufferGeometry | undefined;

/** The hillside that came down over one lane, laid over the ground as it really is. */
export function Landslide({ site }: { site: Site }) {
  const scene = useThree((s) => s.scene);
  const next = useRef(0);
  const [slide, show] = useState<ReturnType<typeof build>>();
  const plants = useShrub();
  const materials = useMemo(() => {
    const map = mountainTexture("ground").texture;
    return {
      soil: new T.MeshStandardMaterial({
        map,
        bumpMap: map,
        bumpScale: 5,
        vertexColors: true,
        color: new T.Color(1.8, 1.68, 1.55),
        roughness: 0.93,
      }),
      mud: new T.MeshStandardMaterial({
        bumpMap: map,
        bumpScale: 1.5,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        roughness: 0.58,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    };
  }, []);
  useEffect(
    () => () => {
      materials.soil.dispose();
      materials.mud.dispose();
    },
    [materials],
  );
  useEffect(
    () => () => {
      slide?.soil.dispose();
      slide?.mud.dispose();
    },
    [slide],
  );
  useEffect(() => (slide ? registerRaised(slide.raised) : undefined), [slide]);
  useFrame(({ clock }) => {
    if (slide || clock.elapsedTime < next.current) return;
    next.current = clock.elapsedTime + 0.6;
    const sin = Math.sin(site.yaw),
      cos = Math.cos(site.yaw);
    const at = (l: number, v: number): [number, number] => [
      site.p[0] + l * site.side * cos + v * sin,
      site.p[2] - l * site.side * sin + v * cos,
    ];
    const ground = readGround(scene, at);
    if (ground) show(build(site, at, ground));
  });
  if (!slide) return null;
  return (
    <group name="Longsor">
      <RigidBody type="fixed" colliders={false} userData={{ rampDeck: true }}>
        <TrimeshCollider args={slide.walk} />
        {slide.rocks.map(({ p, s }, i) => (
          <BallCollider key={i} args={[s[0] * 0.8]} position={p} />
        ))}
        {slide.logs.map(({ a, b, r }, i) => (
          <CuboidCollider
            key={"batang" + i}
            args={[r * 0.8, a.distanceTo(b) / 2, r * 0.8]}
            position={a.clone().lerp(b, 0.5)}
            quaternion={new T.Quaternion().setFromUnitVectors(
              new T.Vector3(0, 1, 0),
              b.clone().sub(a).normalize(),
            )}
          />
        ))}
      </RigidBody>
      <mesh geometry={slide.soil} material={materials.soil} castShadow receiveShadow />
      <mesh geometry={slide.mud} material={materials.mud} receiveShadow />
      <MountainNatureBatch
        name="LongsorBatu"
        items={slide.stones}
        geometry={(rock ??= boulder())}
        surface="rock"
        shadows={!LOW_QUALITY}
      />
      <MountainNatureBatch
        name="LongsorBatang"
        items={slide.bark}
        geometry={trunk}
        surface="bark"
        shadows={!LOW_QUALITY}
      />
      <MountainNatureBatch
        name="LongsorDaun"
        items={slide.leaves}
        geometry={plants.geometry}
        leafMap={plants.map}
        skyExposure={0.7}
        wind
      />
    </group>
  );
}
