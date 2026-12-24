/** @jsxImportSource @/game/jsx */
import { Shrubs } from "./BoulevardTrees";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { useOwnedInstancedMesh } from "../engine/use-owned-instanced-mesh";
import { artificialLightLevels } from "../time/model";
import { useSceneTime } from "../time/scene-time";
import { JAKARTA_BLOCKS } from "./jakarta";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { snowTop } from "./snow";
import { BuildingDetail } from "./BuildingDetail";

// Lay out whole floors and window bays per wall. The ground floor is reserved for shopfronts.
const lit = { value: 0 };
const facade = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.15 });
facade.onBeforeCompile = (shader) => {
  shader.uniforms["nightLit"] = lit;
  const varyings = "varying vec4 vBuilding; varying vec2 vBays;";
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${varyings}`)
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec3 dims = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      float seed = fract(dot(instanceMatrix[3].xz, vec2(.231,.159)));
      float lobby = dims.y > 30. ? 4.5 : 3.5;
      float span = abs(normal.x) > .5 ? dims.z : dims.x;
      float above = (position.y + .5) * dims.y - lobby;
      vBays.x = uv.x * max(1., floor(span / (2.4 + seed) + .5));
      vBays.y = above / max(1., dims.y - lobby) * max(1., floor((dims.y - lobby) / 3.6 + .5));
      vBuilding = vec4(above, seed, dims.y, abs(normal.y) > .5 ? 0. : min(dims.x, dims.z));`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${varyings} uniform float nightLit;`)
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float pane = 0.;
      if (vBuilding.w > 0.) {
        float seed = vBuilding.y;
        float tower = step(30., vBuilding.z);
        vec2 inset = mix(vec2(.17,.20), vec2(.014+.042*seed,.021+.098*seed), tower);
        vec2 aa = clamp(fwidth(vBays) * .5, vec2(.002), vec2(.28));
        vec2 edge = .5 - abs(fract(vBays) - .5);
        vec2 windowMask = smoothstep(inset - aa, inset + aa, edge);
        pane = windowMask.x * windowMask.y * step(0., vBuilding.x);
        // Street-level glazing with metal mullions on the broader office and civic lots.
        if (vBuilding.x < 0. && vBuilding.w > 19.) {
          pane = smoothstep(.04 - aa.x, .04 + aa.x, edge.x)
               * step(vBuilding.z > 30. ? -4.1 : -3.1, vBuilding.x)
               * step(vBuilding.x, -.5);
        }
        vec3 glazing = mix(vec3(.025,.06,.102),vec3(.08,.19,.32),seed);
        // View-dependent sky and skyline bands on the curtain wall. Each bay tilts slightly.
        vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition),normalize(vNormal)),viewMatrix);
        float bay = fract(sin(dot(floor(vBays),vec2(32.7,73.5))) * 13758.545);
        float az = atan(ray.x,ray.z) * 6. + .025*bay + seed;
        float elevation = ray.y + .018*bay + .003*sin(vBays.x*6.28);
        float building = fract(sin(floor(az)*41.13)*1771.7);
        float sky = smoothstep(.035,.066,elevation - building*.27);
        float fins = smoothstep(.37,.49,abs(fract(az*9.)-.5));
        vec3 reflection = mix(vec3(.037,.079,.155) * (.6+building+fins*.67),
          mix(vec3(.57,.77,.98),vec3(.065,.27,.69),smoothstep(.15,.86,elevation)),sky);
        reflection += .18*sky*smoothstep(.39,.76,sin(az*1.6+sin(elevation*22.))*cos(elevation*17.));
        glazing = mix(glazing, reflection, mix(.35,.62,tower) * (.82 + .33*bay) * (1.-nightLit*.7));
        // Recessed reveals, dark window gaskets and partial roller blinds.
        vec2 reveal = edge - inset;
        float rim = 1. - smoothstep(.005,.036 + aa.x, min(reveal.x,reveal.y));
        float blind = step(.76,bay)*smoothstep(.65,.67,fract(vBays.y)+bay*.14);
        glazing = mix(glazing,vec3(.21,.26,.30),blind*.54) * (1.-.35*rim);
        diffuseColor.rgb *= mix(vec3(.92,.95,1.), vec3(.68,.77,.90),tower*.38);
        glazing *= .8 + .36 * fract(vBays.y) + .55 * max(0., vBuilding.x) / vBuilding.z;
        diffuseColor.rgb = mix(diffuseColor.rgb, glazing, pane);
        diffuseColor.rgb *= mix(.68, 1., smoothstep(-4., 5., vBuilding.x));
      }`,
    )
    .replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
       roughnessFactor = mix(roughnessFactor,.16,pane);`,
    )
    .replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb*pane*(1.-nightLit)*.32;
      if (nightLit > 0. && pane > 0.) {
        float room = fract(sin(dot(floor(vBays), vec2(41.3,289.1)) + vBuilding.y) * 15731.7);
        totalEmissiveRadiance += vec3(.85,.62,.35) * nightLit * pane * step(.63, room);
      }`,
    );
};
facade.customProgramCacheKey = () => "jakarta-facade-v3";

const STORES = [
  ["SOTO BETAWI", "#a7392c"],
  ["FOTOKOPI", "#245c7c"],
  ["KEDAI KOPI", "#674435"],
  ["WARUNG NASI", "#2b7157"],
  ["TOKO ROTI", "#c86f31"],
  ["BENGKEL MOTOR", "#354959"],
  ["BAKMI AYAM", "#b64538"],
  ["LAUNDRY KILOAN", "#258689"],
] as const;

/** One atlas shared by the painted ruko signs. */
function signMaterial() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = STORES.length * 64;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "900 38px sans-serif";
  ctx.textAlign = "center";
  STORES.forEach(([title, color], i) => {
    const y = (STORES.length - i - 1) * 64;
    ctx.fillStyle = color;
    ctx.fillRect(0, y, 512, 64);
    ctx.fillStyle = "#fff3d6";
    ctx.fillText(title, 256, y + 45, 442);
    ctx.fillRect(12, y + 13, 6, 38);
    ctx.fillRect(494, y + 13, 6, 38);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
      vMapUv.y = (float(gl_InstanceID % ${STORES.length}) + .04 + .92 * uv.y) / ${STORES.length}.;`,
    );
  };
  return material;
}

const GROUND_Y = -0.04;
const TILE = 128;
const ROOF_TILES = ["#a75e42", "#974634", "#68737a", "#b66b4e"];
const PORCH_COLORS = ["#477376", "#945039", "#627658", "#40576a", "#c28a44"];
const YAW = { north: Math.PI, south: 0, east: Math.PI / 2, west: -Math.PI / 2 };
const shells: OutdoorPart[] = [];
const shrubs: OutdoorPart[] = [];
const houses = JAKARTA_BLOCKS.filter((b) => b.residential);
const details = new Map<
  string,
  { x: number; z: number; parts: OutdoorPart[]; signs: OutdoorPart[] }
>();

for (const b of JAKARTA_BLOCKS) {
  const x = (Math.floor(b.x / TILE) + 0.5) * TILE;
  const z = (Math.floor(b.z / TILE) + 0.5) * TILE;
  const key = `${x},${z}`;
  if (!details.has(key)) details.set(key, { x, z, parts: [], signs: [] });
  const { parts, signs } = details.get(key)!;
  const h = b.h + GROUND_Y;
  const ry = YAW[b.front];
  const sin = Math.round(Math.sin(ry)),
    cos = Math.round(Math.cos(ry));
  const w = sin ? b.d : b.w,
    d = sin ? b.w : b.d;
  const seed = Math.abs(Math.floor(b.x * 17 + b.z * 23));
  const trim = seed % 2 ? "#dfddd0" : "#ede3cd";
  // Local +Z points at the street. The deepest projection fits inside the 2 m setback.
  const box = (
    u: number,
    y: number,
    v: number,
    width: number,
    height: number,
    depth: number,
    color: string,
  ): OutdoorPart => ({
    p: [b.x + u * cos + v * sin, y, b.z + v * cos - u * sin],
    s: [width, height, depth],
    ry,
    color,
  });
  shells.push(box(0, GROUND_Y + b.h / 2, 0, w, b.h, d, b.color));
  const f = d / 2;
  parts.push(box(0, 0, f + 0.7, w, 0.12, 1.5, "#adaea6"));
  if (b.residential) {
    const accent = PORCH_COLORS[seed % PORCH_COLORS.length]!;
    const side = seed % 2 ? 1 : -1;
    const porch = seed % 3;
    const span = w * (porch === 0 ? 0.38 : 0.85);
    const centre = porch === 0 ? side * w * 0.22 : 0;
    parts.push(
      box(0, h, 0, w + 0.7, 0.18, d + 0.7, "#664739"),
      box(side * w * 0.22, 1.22, f + 0.06, 1.28, 2.34, 0.16, accent),
      box(side * (w * 0.22 - 0.46), 1.15, f + 0.19, 0.06, 0.34, 0.08, "#d9b778"),
      box(-side * w * 0.19, 1.56, f + 0.05, w * 0.36, 1.48, 0.15, "#385462"),
      box(-side * w * 0.19, 1.56, f + 0.14, 0.09, 1.5, 0.08, trim),
      box(-side * w * 0.19, 0.8, f + 0.14, w * 0.39, 0.13, 0.33, trim),
      box(centre, 2.7, f + 0.67, span, 0.19, 1.45, trim),
      box(centre, 2.64, f + 1.39, span, 0.2, 0.09, accent),
    );
    if (porch > 0) {
      for (const edge of [-1, 1]) {
        const post = edge * (span / 2 - 0.18);
        parts.push(
          box(post, 1.34, f + 1.16, 0.19, 2.59, 0.19, trim),
          box(post, 0.34, f + 1.16, 0.32, 0.6, 0.32, accent),
        );
      }
    }
    if (porch === 2) {
      parts.push(
        box(-side * w * 0.19, 0.31, f + 1.19, w * 0.4, 0.5, 0.2, trim),
        box(-side * w * 0.19, 0.59, f + 1.19, w * 0.4, 0.1, 0.26, accent),
      );
    }
    // Leave the doorway clear. Even the broadest crown stays inside the lot setback.
    for (let i = 0; i < 1 + (seed % 4); i++) {
      const u = -side * (w * 0.29 - i * 0.78);
      const v = f + (porch === 2 ? 0.66 : 1.15);
      const rise = 0.55 + ((seed + 3 * i) % 7) * 0.1;
      parts.push(box(u, 0.25, v, 0.46, 0.39, 0.46, i % 2 ? "#b86340" : "#595853"));
      shrubs.push(box(u, 0.4 + rise / 2, v, 0.71, rise, 0.68, i % 2 ? "#709545" : "#417857"));
    }
  } else if (b.kind === "ruko") {
    const color = STORES[signs.length % STORES.length]![1];
    parts.push(
      box(0, 1.36, f + 0.04, w * 0.91, 2.6, 0.12, "#324c54"),
      box(w * 0.26, 1.24, f + 0.13, 1.52, 2.38, 0.1, "#638188"),
      box(-w * 0.13, 1.36, f + 0.13, 0.14, 2.6, 0.1, trim),
      box(-w * 0.13, 0.43, f + 0.12, w * 0.66, 0.73, 0.2, trim),
      box(w * 0.26 - 0.56, 1.15, f + 0.19, 0.08, 0.58, 0.08, trim),
      box(0, 2.78, f + 0.65, w * 0.98, 0.26, 1.38, color),
      box(0, 2.94, f + 1.27, w * 0.98, 0.08, 0.14, trim),
      box(0, h, 0, w + 0.35, 0.3, d + 0.35, trim),
      box(w * 0.22, h + 0.55, -d * 0.15, 1.8, 0.95, 2, "#849192"),
    );
    signs.push(box(0, 3.4, f + 0.05, Math.min(w * 0.84, 8), 0.92, 0.12, "#ffffff"));
  } else {
    const accent = seed % 3 ? "#455e6c" : "#ae8b61";
    const lobby = h > 30 ? 4 : 3;
    parts.push(
      box(0, 1.6, f + 0.08, 4, 3.2, 0.2, "#486877"),
      box(0, 1.6, f + 0.2, 0.13, 3.2, 0.07, trim),
      box(0, lobby, f + 0.8, w * 0.64, 0.35, 1.75, accent),
      box(0, h, 0, w + 0.5, 0.65, d + 0.5, accent),
    );
    if (h > 30) {
      const crown = Math.min(h * 0.055, 6);
      parts.push(box(0, h + crown / 2, 0, w * 0.62, crown, d * 0.58, "#738895"));
      if (seed % 2) {
        for (const side of [-1, 1])
          parts.push(box(side * (w / 2 - 0.6), h / 2 + 1, 0, 1.15, h + 2, d + 0.58, trim));
      } else {
        for (const level of [0.36, 0.72])
          parts.push(box(0, h * level, 0, w + 0.8, 1.3, d + 0.8, accent));
      }
    }
  }
}

const roof = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);
const tileMaterial = snowTop(new THREE.MeshStandardMaterial({ flatShading: true }));
function LimasanRoofs() {
  const [ref, attach] = useOwnedInstancedMesh();
  useLayoutEffect(() => {
    const mesh = ref.current!,
      matrix = new THREE.Matrix4(),
      color = new THREE.Color();
    houses.forEach((b, i) => {
      const rise = Math.min(b.w, b.d) * 0.23;
      matrix.makeScale(b.w + 0.8, rise, b.d + 0.8).setPosition(b.x, b.h + rise / 2, b.z);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.set(ROOF_TILES[i % ROOF_TILES.length]!));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [ref]);
  return (
    <instancedMesh
      ref={attach}
      args={[roof, tileMaterial, houses.length]}
      castShadow
      dispose={null}
    />
  );
}

export function JakartaBuildings() {
  const board = useMemo(signMaterial, []);
  useEffect(() => {
    const setLight = ({ minutes }: { minutes: number }) => {
      lit.value = artificialLightLevels(minutes).street;
    };
    setLight(useSceneTime.getState());
    const unsubscribe = useSceneTime.subscribe(setLight);
    return () => {
      unsubscribe();
      board.map?.dispose();
      board.dispose();
    };
  }, [board]);
  return (
    <group name="JakartaBuildings">
      <OutdoorBatch items={shells} material={facade} shadows={false} castShadow />
      <LimasanRoofs />
      <Shrubs items={shrubs} snow />
      {[...details].map(([key, tile]) => (
        <BuildingDetail key={key} x={tile.x} z={tile.z} radius={TILE * Math.SQRT1_2}>
          <OutdoorBatch items={tile.parts} shadows={false} />
          {tile.signs.length > 0 && (
            <OutdoorBatch items={tile.signs} material={board} shadows={false} />
          )}
        </BuildingDetail>
      ))}
      <RigidBody type="fixed" colliders={false} name="JakartaBuildingShells">
        {JAKARTA_BLOCKS.map((b) => (
          <CuboidCollider
            key={b.id}
            args={[b.w / 2, b.h / 2, b.d / 2]}
            position={[b.x, b.h / 2 + GROUND_Y, b.z]}
          />
        ))}
      </RigidBody>
    </group>
  );
}
