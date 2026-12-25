/** @jsxImportSource @/game/jsx */
import { Shrubs } from "./BoulevardTrees";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { useOwnedInstancedMesh } from "../engine/use-owned-instanced-mesh";
import { artificialLightLevels } from "../time/model";
import { useSceneTime } from "../time/scene-time";
import { JAKARTA_BLOCKS, JAKARTA_ROAD_RECTS } from "./jakarta";
import { contains, rect } from "./outdoor-layout";
import { CulledOutdoorBatch, OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { LampGlow } from "./RoadsideProps";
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
        // Shophouses and homes show small barred windows and a painted plinth along their sides.
        if (vBuilding.x < 0. && vBuilding.w <= 19.) {
          pane = smoothstep(.27 - aa.x, .27 + aa.x, edge.x) * step(-2.3, vBuilding.x)
               * step(vBuilding.x, -1.1) * (1. - .75 * step(.8, fract(vBays.x * 9.)));
          diffuseColor.rgb *= vBuilding.x < -2.75 ? mix(vec3(.5,.42,.36), vec3(.42,.5,.52), step(.5, seed)) : vec3(1.);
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
        // Neighbouring towers differ: green-grey, blue or warm bronze glass.
        glazing *= seed < .3 ? vec3(.86,1.06,.9) : seed > .68 ? vec3(1.3,1.04,.76) : vec3(1.);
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
        // Rooms differ in warmth and are brightest under the ceiling lamps, darker at the sill.
        float lobbyLit = step(vBuilding.x, 0.);
        float height = mix(fract(vBays.y), clamp(1. + vBuilding.x / 4., 0., 1.), lobbyLit);
        vec3 lamp = mix(vec3(.78,.42,.14), vec3(.5,.56,.6), step(.88, room));
        totalEmissiveRadiance += lamp * nightLit * pane * max(step(.63, room), lobbyLit * .8)
          * (.22 + .62 * height * height) * (.75 + .5 * fract(room * 7.3));
      }
      // Warm uplight climbs the stone from the forecourt and fades within a few floors.
      if (vBuilding.w > 0.) totalEmissiveRadiance += vec3(.95,.62,.3) * nightLit * (1.-pane)
        * .3 * exp(-max(0., vBuilding.x + 4.) * .16);`,
    );
};
facade.customProgramCacheKey = () => "jakarta-facade-v7";

const STORES = [
  ["SOTO BETAWI", "#a7392c"],
  ["FOTOKOPI", "#245c7c"],
  ["KEDAI KOPI", "#674435"],
  ["WARUNG NASI", "#2b7157"],
  ["TOKO ROTI", "#c86f31"],
  ["BENGKEL MOTOR", "#354959"],
  ["BAKMI AYAM", "#b64538"],
  ["LAUNDRY KILOAN", "#258689"],
  ["GULTIK", "#8a4a22"],
  ["TOKO BUKU", "#2f4d7d"],
  ["RAMEN", "#9c2f3a"],
  ["TOKO KASET", "#5b3f73"],
] as const;

// Invented names, not taken from real buildings.
const TOWERS = [
  ["MENARA CUNG", "#17364a"],
  ["WISMA SAGU", "#3b2f26"],
  ["GEDUNG MELATI", "#1f4a3d"],
  ["PLAZA KENANGA", "#5a2436"],
  ["GRAHA CENDANA", "#2c2f3a"],
  ["MENARA SEMERU", "#17364a"],
  ["HOTEL PURNAMA", "#4a3514"],
  ["WISMA KUTILANG", "#26384f"],
] as const;

/** One atlas shared by the painted signs of a street. */
function signMaterial(STORES: readonly (readonly [string, string])[]) {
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
/** Sun-faded house paint, so a shop row reads as many owners instead of one developer. */
const PAINT = [
  "#e8dabf",
  "#b7d0c5",
  "#f1d59f",
  "#e4b798",
  "#c4d3dd",
  "#f6efe0",
  "#e8c4b8",
  "#c0caa8",
  "#d8a48e",
];
const YAW = { north: Math.PI, south: 0, east: Math.PI / 2, west: -Math.PI / 2 };
const shells: OutdoorPart[] = [];
const shrubs: OutdoorPart[] = [];
/** Paved forecourts of malls and towers, always drawn so the ground never changes on approach. */
const forecourts: OutdoorPart[] = [];
/** Lobby and shop light that falls on those forecourts at night. */
const spill: OutdoorPart[] = [];
/** Tiled roofs: hipped on homes and detached shops, gabled on narrow shop units. */
const hips: OutdoorPart[] = [];
const gables: OutdoorPart[] = [];
const details = new Map<
  string,
  { x: number; z: number; parts: OutdoorPart[]; signs: OutdoorPart[]; names: OutdoorPart[] }
>();

/** Metres from a wall straight out to a street, or 0 without one nearby or with a building between. */
function streetReach(x: number, z: number, nx: number, nz: number) {
  for (let reach = 1; reach <= 36; reach++) {
    const p = { x: x + nx * reach, z: z + nz * reach };
    if (JAKARTA_ROAD_RECTS.some((r) => contains(r, p))) return reach;
    if (JAKARTA_BLOCKS.some((o) => contains(rect(o.x, o.z, o.w, o.d), p))) return 0;
  }
  return 0;
}

for (const b of JAKARTA_BLOCKS) {
  const x = (Math.floor(b.x / TILE) + 0.5) * TILE;
  const z = (Math.floor(b.z / TILE) + 0.5) * TILE;
  const key = `${x},${z}`;
  if (!details.has(key)) details.set(key, { x, z, parts: [], signs: [], names: [] });
  const { parts, signs, names } = details.get(key)!;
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
  const shop = b.kind === "ruko" && !b.residential;
  if (!shop) shells.push(box(0, GROUND_Y + b.h / 2, 0, w, b.h, d, b.color));
  const f = d / 2;
  parts.push(box(0, 0, f + 0.7, w, 0.12, 1.5, "#adaea6"));
  if (b.residential) {
    const accent = PORCH_COLORS[seed % PORCH_COLORS.length]!;
    const rise = Math.min(w, d) * 0.23;
    hips.push(box(0, b.h + rise / 2, 0, w + 0.8, rise, d + 0.8, ROOF_TILES[hips.length % 4]!));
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
  } else if (shop) {
    // Wide lots split into narrow shops of different owners. All stay inside the lot's collider.
    const units = seed % 5 < 3 && w > 12.5 ? (w > 17 ? 3 : 2) : 1;
    const uw = w / units;
    for (let i = 0; i < units; i++) {
      const pick = seed + i * 5;
      const c = (i - (units - 1) / 2) * uw;
      const color = STORES[signs.length % STORES.length]![1];
      const wall = PAINT[pick % PAINT.length]!;
      const tall = Math.max(6.4, b.h * (units > 1 ? [1, 0.84, 0.92][pick % 3]! : 1));
      const top = tall + GROUND_Y;
      const form = (["flat", "terrace", "tiled", "screen", "tiled"] as const)[(pick >> 1) % 5]!;
      const terrace = form === "terrace" && tall > 9.5;
      // The top floor of a terrace steps back 3 m; its shell reaches the ground inside the lower one.
      const back = terrace ? 3 : 0;
      const roofD = d - back,
        roofV = -back / 2;
      const lower = tall - 3.6;
      const eave = units > 1 ? 0 : 0.35;
      shells.push(box(c, GROUND_Y + tall / 2, roofV, uw, tall, roofD, wall));
      parts.push(
        box(c, 1.36, f + 0.04, uw * 0.91, 2.6, 0.12, "#324c54"),
        box(c + uw * 0.26, 1.24, f + 0.13, 1.52, 2.38, 0.1, "#638188"),
        box(c - uw * 0.13, 1.36, f + 0.13, 0.14, 2.6, 0.1, trim),
        box(c - uw * 0.13, 0.43, f + 0.12, uw * 0.66, 0.73, 0.2, trim),
        box(c + uw * 0.26 - 0.56, 1.15, f + 0.19, 0.08, 0.58, 0.08, trim),
        box(c, 2.78, f + 0.65, uw * 0.98, 0.26, 1.38, color),
        box(c, 2.94, f + 1.27, uw * 0.98, 0.08, 0.14, trim),
      );
      signs.push(box(c, 3.4, f + 0.05, Math.min(uw * 0.84, 8), 0.92, 0.12, "#ffffff"));
      if (form === "tiled") {
        const tile = ROOF_TILES[pick % ROOF_TILES.length]!;
        if (units === 1) {
          const rise = Math.min(w, d) * 0.23;
          hips.push(box(0, tall + rise / 2, 0, w + 0.9, rise, d + 0.9, tile));
        } else {
          // The wall-coloured core shows as the gable end under the tiles.
          const rise = uw * 0.36;
          gables.push(
            box(c, top + rise / 2, 0, uw + 0.3, rise, d + 0.5, tile),
            box(c, top + rise / 2 - 0.16, 0, uw, rise, d + 0.62, wall),
          );
        }
      } else {
        parts.push(
          box(c, top, roofV, uw + eave, 0.3, roofD + 0.35, trim),
          box(
            c,
            top + 0.17,
            roofV,
            uw - 0.35,
            0.04,
            roofD - 0.35,
            pick % 3 ? "#8b8578" : "#7b7f7c",
          ),
        );
        // A stair head and a water tank on its stand, as on every Jakarta shophouse.
        const side = pick % 2 ? 1 : -1;
        const tank = pick % 5 < 3 ? "#d9772b" : "#3f7fae";
        const u = c + side * uw * 0.26,
          v = roofV + roofD * 0.2;
        parts.push(
          box(u, top + 0.75, v, 1.35, 1.2, 1.35, "#6d6a63"),
          box(u, top + 2, v, 1.5, 1.35, 1.05, tank),
          box(u, top + 2, v, 1.05, 1.35, 1.5, tank),
          box(u, top + 2.78, v, 0.85, 0.22, 0.85, tank),
          box(c - side * uw * 0.2, top + 1.25, v, 2.1, 2.1, 2, trim),
          box(c - side * uw * 0.2, top + 2.36, v, 2.5, 0.14, 2.4, color),
        );
      }
      if (terrace) {
        shells.push(box(c, GROUND_Y + lower / 2, 0, uw, lower, d, wall));
        parts.push(
          box(c, lower + 0.42, f - 0.1, uw, 0.95, 0.2, trim),
          box(c, lower + 0.95, f - 0.1, uw, 0.1, 0.34, color),
          box(c, lower + 2.5, f - 2, uw * 0.8, 0.14, 2, color),
        );
        for (const k of [-0.3, 0, 0.3])
          shrubs.push(
            box(c + k * uw, lower + 0.55, f - 0.65, 1.1, 0.9, 0.8, k ? "#5f8d4c" : "#709545"),
          );
      } else if (form === "screen") {
        // A flat front that climbs past the roof, with slim fins across the windows.
        parts.push(box(c, top + 0.35, f + 0.2, uw * 0.94, 1.9, 0.36, color));
        for (let k = 0; k < 5; k++)
          parts.push(
            box(
              c + (k / 4 - 0.5) * uw * 0.86,
              (top + 3.6) / 2,
              f + 0.2,
              0.14,
              top - 4.4,
              0.4,
              trim,
            ),
          );
      } else if (tall > 9.5) {
        // One balcony per shop, on the floor line that the facade shader uses.
        const floors = Math.max(1, Math.floor((tall - 3.5) / 3.6 + 0.5));
        const y = 3.5 + (tall - 3.5) / floors + GROUND_Y;
        const wide = uw * 0.84;
        parts.push(
          box(c, y, f + 0.55, wide, 0.18, 1.1, trim),
          box(c, y + 0.98, f + 1.05, wide, 0.08, 0.08, color),
          box(c - wide / 2, y + 0.55, f + 0.55, 0.08, 0.94, 1.06, color),
          box(c + wide / 2, y + 0.55, f + 0.55, 0.08, 0.94, 1.06, color),
        );
        for (let k = 1; k < 8; k++)
          parts.push(box(c + (k / 8 - 0.5) * wide, y + 0.53, f + 1.05, 0.05, 0.88, 0.05, color));
        parts.push(box(c + wide * 0.3, y + 0.45, f + 0.25, 0.85, 0.6, 0.4, "#dfe3e2"));
      }
    }
  } else {
    const accent = seed % 3 ? "#455e6c" : "#ae8b61";
    const lobby = h > 30 ? 4 : 3;
    const mall = b.kind === "mall";
    parts.push(
      box(0, 1.6, f + 0.08, 4, 3.2, 0.2, "#486877"),
      box(0, 1.6, f + 0.2, 0.13, 3.2, 0.07, trim),
      box(0, lobby, f + 0.8, mall ? 5 : w * 0.64, 0.35, 1.75, accent),
      box(0, h, 0, w + 0.5, 0.65, d + 0.5, trim),
      box(0, h + 0.33, 0, w - 0.5, 0.04, d - 0.5, "#8b8f8e"),
      box(0, lobby + 0.62, 0, w + 0.44, 0.34, d + 0.44, trim),
    );
    // Slim stone piers between the window bays that the facade shader lays out from this seed.
    const at = b.x * 0.231 + b.z * 0.159;
    const bays = Math.max(1, Math.floor(w / (2.4 + at - Math.floor(at)) + 0.5));
    for (let i = 0; i <= bays; i += 2) {
      const u = (i / bays - 0.5) * (w - 0.3);
      if (Math.abs(u) > 2.3) parts.push(box(u, h / 2, f + 0.17, 0.42, h, 0.4, trim));
    }
    if (mall || b.kind === "tower") {
      forecourts.push(box(0, -0.051, 0.6, w + 5.6, 0.05, d + 3.6, "#b3a999"));
      // Every side that looks onto a street gets paving; malls also line it with shops, leaving the
      // entrance clear at the front.
      for (let turn = 0; turn < 4; turn++) {
        const yaw = ry + (turn * Math.PI) / 2;
        const nx = Math.round(Math.sin(yaw)),
          nz = Math.round(Math.cos(yaw));
        const wide = turn % 2 ? d : w,
          out = (turn % 2 ? w : d) / 2;
        const reach = streetReach(b.x + nx * out, b.z + nz * out, nx, nz);
        if (turn && !reach) continue;
        const at = (
          u: number,
          y: number,
          v: number,
          size: [number, number, number],
          color: string,
        ): OutdoorPart => ({
          p: [b.x + u * nz + (out + v) * nx, y, b.z + (out + v) * nz - u * nx],
          s: size,
          ry: yaw,
          color,
        });
        // The promenade runs out under the raised pavement, so it always meets the kerb.
        forecourts.push(at(0, -0.051, reach / 2, [wide, 0.05, reach], "#b3a999"));
        for (let u = -wide / 2; u <= wide / 2 + 0.1; u += wide / Math.round(wide / 3))
          forecourts.push(at(u, -0.048, reach / 2, [0.07, 0.05, reach], "#8f8a80"));
        for (let v = 3; v < reach; v += 3)
          forecourts.push(at(0, -0.048, v, [wide, 0.05, 0.07], "#8f8a80"));
        spill.push(at(0, 0.09, 4, [wide * 1.25, 1, 17], "#e0e0e0"));
        if (!mall) {
          // The front already has planters beside its entrance.
          if (turn)
            for (const side of [-1, 1]) {
              const u = side * wide * 0.27;
              parts.push(at(u, 0.32, 1, [wide * 0.26, 0.52, 0.8], "#b9b4a8"));
              for (let k = -1.5; k <= 1.5; k++)
                shrubs.push(
                  at(u + k * wide * 0.062, 0.9, 1, [1.3, 0.8, 0.8], k > 0 ? "#5f8d4c" : "#709545"),
                );
            }
          continue;
        }
        const gap = turn ? 0 : 2.9,
          row = wide / 2 - gap - 0.2,
          shops = Math.max(1, Math.round(row / 4.8)),
          unit = row / shops;
        for (const side of [-1, 1])
          for (let i = 0; i < shops; i++) {
            const u = side * (gap + (i + 0.5) * unit);
            const color = STORES[signs.length % STORES.length]![1];
            parts.push(
              at(u, 2.56, 0.8, [unit - 0.35, 0.16, 1.3], color),
              at(u, 2.42, 1.42, [unit - 0.35, 0.3, 0.07], color),
              at(u + unit * 0.24, 1.1, 0.12, [1, 2.2, 0.12], "#638188"),
              at(u - unit * 0.16, 0.3, 0.12, [unit * 0.52, 0.52, 0.16], trim),
            );
            signs.push(at(u, 3.24, 0.44, [unit - 0.5, 0.8, 0.12], "#ffffff"));
          }
      }
    }
    for (const side of [-1, 1]) {
      if (mall) {
        parts.push(box(side * 1.95, 1.5, f + 1.5, 0.16, 3, 0.16, accent));
        continue;
      }
      const u = side * Math.min(w * 0.3, 7);
      parts.push(
        box(u, 0.32, f + 1, 2.7, 0.52, 0.8, "#b9b4a8"),
        box(side * 1.95, 1.5, f + 1.5, 0.16, 3, 0.16, accent),
      );
      for (const k of [-0.8, 0, 0.8])
        shrubs.push(box(u + k, 0.9, f + 1, 1, 0.8, 0.8, k ? "#5f8d4c" : "#709545"));
    }
    names.push(box(0, lobby + 1.35, f + 0.45, Math.min(w * 0.5, 11), 1.15, 0.18, "#ffffff"));
    if (h <= 30) {
      // Cooling plant and a stair head, because low roofs are seen from the LRT and the bridges.
      parts.push(box(-w * 0.27, h + 1.35, -d * 0.22, 4.2, 2, 3.4, "#cfc9bb"));
      for (let i = 0; i < 4; i++)
        parts.push(
          box(
            w * 0.08 + (i % 2) * 3.1,
            h + 0.9,
            (i < 2 ? -1 : 1) * d * 0.15,
            2.1,
            1.1,
            1.5,
            "#aeb6b8",
          ),
          box(
            w * 0.08 + (i % 2) * 3.1,
            h + 1.48,
            (i < 2 ? -1 : 1) * d * 0.15,
            1.2,
            0.1,
            1.2,
            "#4b5458",
          ),
        );
    }
    if (h > 30) {
      const crown = Math.min(h * 0.055, 6);
      parts.push(box(0, h + crown / 2, 0, w * 0.62, crown, d * 0.58, "#738895"));
      // Stepped crowns, sails and masts keep neighbouring roofs from sharing one outline.
      const top = seed % 3;
      if (top === 0)
        parts.push(
          box(0, h + crown * 1.35, 0, w * 0.4, crown * 0.7, d * 0.36, trim),
          box(0, h + crown * 1.7 + 4, 0, 0.35, 8, 0.35, "#b9c2c6"),
        );
      else if (top === 1)
        for (const side of [-1, 1])
          parts.push(box(side * w * 0.34, h + crown * 0.8, 0, 0.7, crown * 1.6, d * 0.8, trim));
      else parts.push(box(0, h + crown + 0.3, 0, w * 0.82, 0.6, d * 0.8, accent));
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
/** A box pinched to a ridge along its depth. */
const gable = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
for (let i = 0; i < gable.attributes["position"]!.count; i++)
  if (gable.attributes["position"]!.getY(i) > 0) gable.attributes["position"]!.setX(i, 0);
gable.computeVertexNormals();

export function JakartaBuildings() {
  const board = useMemo(() => signMaterial(STORES), []);
  const nameplate = useMemo(() => signMaterial(TOWERS), []);
  useEffect(() => {
    const setLight = ({ minutes }: { minutes: number }) => {
      lit.value = artificialLightLevels(minutes).street;
    };
    setLight(useSceneTime.getState());
    const unsubscribe = useSceneTime.subscribe(setLight);
    return () => {
      unsubscribe();
      for (const material of [board, nameplate]) {
        material.map?.dispose();
        material.dispose();
      }
    };
  }, [board, nameplate]);
  return (
    <group name="JakartaBuildings">
      <OutdoorBatch items={shells} material={facade} shadows={false} castShadow />
      <CulledOutdoorBatch items={forecourts} shadows={false} />
      <LampGlow heads={[]} pools={spill} />
      <OutdoorBatch items={hips} geometry={roof} material={tileMaterial} />
      <OutdoorBatch items={gables} geometry={gable} material={tileMaterial} />
      <Shrubs items={shrubs} snow />
      {[...details].map(([key, tile]) => (
        <BuildingDetail key={key} x={tile.x} z={tile.z} radius={TILE * Math.SQRT1_2}>
          <OutdoorBatch items={tile.parts} shadows={false} />
          {tile.signs.length > 0 && (
            <OutdoorBatch items={tile.signs} material={board} shadows={false} />
          )}
          {tile.names.length > 0 && (
            <OutdoorBatch items={tile.names} material={nameplate} shadows={false} />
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
