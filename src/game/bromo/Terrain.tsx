/** @jsxImportSource @/game/jsx */
import { useMemo, useEffect } from "react";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as T from "three";
import { useGame } from "@/state/game-store";
import { mountainTexture } from "../mountain/MountainTextures";
import { elevation, routes, type Point } from "./model";
import { useRenderBudget, selectBudgetLow } from "../engine/AdaptiveQuality";

function ground(
  x0: number,
  z0: number,
  nx: number,
  nz: number,
  step: number,
  omit?: [number, number],
) {
  const gridSize = (nx + 1) * (nz + 1);
  // Up to 600 additional samples join the coarse mesh to the 1,500 m square of 10 m tiles.
  let next = gridSize;
  const positions = new Float32Array((gridSize + (omit ? 600 : 0)) * 3);
  const colors = new Float32Array(positions.length);
  const index: number[] = [];
  const green = new T.Color("#697943"),
    meadow = new T.Color("#a5ac55"),
    sand = new T.Color("#837970"),
    ash = new T.Color("#554b47"),
    stone = new T.Color("#685c51"),
    c = new T.Color();
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * step,
        z = z0 + j * step,
        y = elevation(x, z);
      const k = j * (nx + 1) + i;
      positions.set([x, y, z], 3 * k);
      const steep = Math.hypot(elevation(x + 10, z) - y, elevation(x, z + 10) - y) / 10;
      const variation =
        Math.sin(0.013 * x + 0.008 * z) * 0.045 + Math.cos(0.009 * x - 0.026 * z) * 0.06;
      const cone = Math.hypot((x + 5600) * 0.85, z + 5350) < 1510;
      const plain = z < -2650 && y < 720 && x > -7860 && z > -8260;
      c.copy(green).lerp(meadow, T.MathUtils.clamp((z + 3400) / 1800 + variation, 0, 1) * 0.7);
      if (z > -1400) c.copy(green).lerp(meadow, 0.28 + 0.14 * Math.sin(x * 0.02 + z * 0.009));
      if (plain || cone) c.lerp(sand, cone ? 1 : T.MathUtils.clamp((720 - y) / 58, 0, 1));
      c.lerp(cone ? ash : stone, T.MathUtils.clamp((steep - 0.18) * 1.8, 0, 0.92)).multiplyScalar(
        1 + variation,
      );
      const batok = Math.hypot(x + 5950, z + 6400);
      if (batok < 680 && y > 668)
        c.lerp(
          green,
          T.MathUtils.clamp((y - 668) / 140, 0, 0.95) *
            (0.84 + 0.16 * Math.sin(Math.atan2(x + 5950, z + 6400) * 26)),
        );
      c.toArray(colors, k * 3);
      if (i === nx || j === nz) continue;
      if (
        omit &&
        x >= omit[0] - 500 &&
        x < omit[0] + 1000 &&
        z >= omit[1] - 500 &&
        z < omit[1] + 1000
      )
        continue;
      const b = k + nx + 1;
      if (omit) {
        // Split the one edge touching a detailed tile, keeping the other three unchanged.
        const [cx, cz] = omit,
          dx = x - cx,
          dz = z - cz;
        const side =
          dx >= -500 && dx < 1000
            ? dz === 1000
              ? 3
              : dz === -500 - step
                ? 1
                : -1
            : dz >= -500 && dz < 1000
              ? dx === 1000
                ? 0
                : dx === -500 - step
                  ? 2
                  : -1
              : -1;
        if (side !== -1) {
          const corners = [k, b, b + 1, k + 1];
          const a = corners[side]!,
            end = corners[(side + 1) % 4]!,
            opposite = corners[(side + 2) % 4]!;
          const ux = x + (side === 2 || side === 3 ? step : 0),
            uz = z + (side === 1 || side === 2 ? step : 0);
          let prev = a;
          for (let n = 10; n < step; n += 10) {
            const u = ux + (side === 1 ? n : side === 3 ? -n : 0),
              v = uz + (side === 0 ? n : side === 2 ? -n : 0);
            positions.set([u, elevation(u, v), v], next * 3);
            c.toArray(colors, next * 3);
            index.push(prev, next, opposite);
            prev = next++;
          }
          index.push(prev, end, opposite, a, opposite, corners[(side + 3) % 4]!);
          continue;
        }
      }
      index.push(k, b, b + 1, k, b + 1, k + 1);
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(positions.subarray(0, 3 * next), 3));
  geometry.setAttribute("color", new T.BufferAttribute(colors.subarray(0, 3 * next), 3));
  const triangles = new Uint32Array(index);
  geometry.setIndex(new T.BufferAttribute(triangles, 1));
  geometry.computeVertexNormals();
  return { geometry, positions, triangles };
}
function Tile({ x, z }: { x: number; z: number }) {
  const tile = useMemo(() => ground(x, z, 50, 50, 10), [x, z]);
  const forest = mountainTexture("ground"),
    rock = mountainTexture("rock");
  const material = useMemo(() => {
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.98 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms["earth"] = { value: forest.texture };
      shader.uniforms["stone"] = { value: rock.texture };
      shader.uniforms["earthReady"] = forest.ready;
      shader.uniforms["stoneReady"] = rock.ready;
      shader.vertexShader =
        "varying vec3 worldPoint;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n worldPoint=position;",
        );
      shader.fragmentShader =
        "varying vec3 worldPoint; uniform sampler2D earth,stone; uniform float earthReady,stoneReady;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec2 uvGround=worldPoint.xz*.155;
        float mineral=1.-smoothstep(.0,.026,diffuseColor.g-diffuseColor.r);
        vec3 e=texture2D(earth,uvGround).rgb;
        vec3 r=texture2D(stone,uvGround*.6).rgb;
        float grain=mix(mix(1.,.65+dot(e,vec3(1.65)),earthReady),mix(1.,.58+dot(r,vec3(.75)),stoneReady),mineral);
        diffuseColor.rgb *= clamp(grain,.45,1.65);`,
        );
    };
    return mat;
  }, [forest, rock]);
  useEffect(() => () => tile.geometry.dispose(), [tile]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <RigidBody type="fixed" colliders={false} userData={{ rampDeck: true, mountainTrail: true }}>
      <mesh geometry={tile.geometry} material={material} receiveShadow />
      <TrimeshCollider args={[tile.positions, tile.triangles]} friction={0.92} />
    </RigidBody>
  );
}

function roadMesh() {
  const verts: number[] = [],
    colors: number[] = [],
    faces: number[] = [];
  for (const [name, route] of Object.entries(routes)) {
    const trail = name === "walk",
      dirt = name === "sand";
    const strip = (
      a: Point,
      b: Point,
      left: number,
      right: number,
      color: string,
      raise: number,
    ) => {
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        length = Math.hypot(dx, dz);
      if (length < 0.01) return;
      const shade = new T.Color(color);
      const steps = Math.ceil(length / 2);
      for (let j = 0; j <= steps; j++) {
        const k = verts.length / 3;
        for (const w of [left, right]) {
          const x = a[0] + (dx * j) / steps + (dz * w) / length,
            z = a[1] + (dz * j) / steps - (dx * w) / length;
          verts.push(x, elevation(x, z) + raise, z);
          colors.push(shade.r, shade.g, shade.b);
        }
        if (j) faces.push(k - 2, k, k + 1, k - 2, k + 1, k - 1);
      }
    };
    route.forEach((a, i) => {
      const b = route[i + 1];
      if (!b) return;
      const highway = a[1] > 2300,
        r = highway ? 9 : trail ? 2.3 : dirt ? 4.4 : 5.8;
      strip(
        a,
        b,
        -r,
        r,
        dirt ? "#a7957d" : trail ? "#beaa89" : highway ? "#918e86" : "#484b4b",
        0.095,
      );
      if (trail) return;
      for (const s of [-1, 1]) {
        const w = (dirt ? 1 : r - 0.32) * s;
        strip(a, b, w - 0.09, w + 0.09, dirt ? "#725f51" : "#f8eed2", 0.125);
      }
      if (!dirt && (i % 2 === 0 || highway)) strip(a, b, -0.095, 0.095, "#ffca5b", 0.13);
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}
export function Terrain() {
  const cell = (v: number) => Math.floor((v + 9900) / 500) * 500 - 9900;
  const x = useGame((s) => cell(s.playerPos[0])),
    z = useGame((s) => cell(s.playerPos[2]));
  const low = useRenderBudget(selectBudgetLow) && z > -8900;
  const far = useMemo(
    () => ground(-9900, -9900, low ? 90 : 180, low ? 135 : 270, low ? 100 : 50, [x, z]),
    [x, z, low],
  );
  const roads = useMemo(roadMesh, []);
  useEffect(() => () => far.geometry.dispose(), [far]);
  useEffect(() => () => roads.dispose(), [roads]);
  const tiles = [];
  for (let i = x - 500; i <= x + 500; i += 500)
    for (let j = z - 500; j <= z + 500; j += 500) {
      if (i >= -9900 && i < -900 && j >= -9900 && j < 3600)
        tiles.push(<Tile key={i + "/" + j} x={i} z={j} />);
    }
  return (
    <>
      <mesh geometry={far.geometry}>
        <meshStandardMaterial vertexColors roughness={1} />
      </mesh>
      {tiles}
      <mesh geometry={roads} receiveShadow>
        <meshStandardMaterial side={T.DoubleSide} vertexColors roughness={0.95} />
      </mesh>
    </>
  );
}
