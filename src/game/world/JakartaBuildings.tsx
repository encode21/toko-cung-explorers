/** @jsxImportSource @/game/jsx */
import { fixedCityBounds } from "./visual-matrices";
import { useCityBody } from "./CityColliders";
import { Mall } from "../mall/Mall";
import { MALL } from "../mall/layout";
import { EntertainmentBuildings } from "../entertainment/EntertainmentBuildings";
import { CEILING, HALLS } from "../entertainment/layout";
import { walls } from "../entertainment/fronts";
import { cityPaving } from "./light-paving";
import { doorSide, paintLobby, paintSign, paintWindow } from "./shop-windows";
import { Shrubs } from "./BoulevardTrees";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { useOwnedInstancedMesh } from "../engine/use-owned-instanced-mesh";
import { quietHours } from "../time/atmosphere";
import { artificialLightLevels } from "../time/model";
import { useSceneTime } from "../time/scene-time";
import { JAKARTA_BLOCKS, JAKARTA_ROAD_RECTS } from "./jakarta";
import { contains, rect } from "./outdoor-layout";
import { CulledOutdoorBatch, OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { LampGlow } from "./RoadsideProps";
import { snowTop } from "./snow";
import { BuildingDetail } from "./BuildingDetail";
import { worldRequest } from "@/services/world/client";
import {
  placeCustomerShops,
  useCustomerShops,
  type CustomerShop,
  type Shopfront,
} from "./customer-shops";
import { CustomerShopfront } from "./CustomerShopfront";
import type { Lamp } from "./roadside";

// Lay out whole floors and window bays per wall. The ground floor is reserved for shopfronts.
const lit = { value: 0 };
const facade = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.15 });
facade.onBeforeCompile = (shader) => {
  shader.uniforms["nightLit"] = lit;
  shader.uniforms["quietHours"] = quietHours;
  const varyings = "varying vec3 vAccent; varying vec4 vBuilding; varying vec2 vBays;";
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${varyings}`)
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec3 dims = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      float seed = fract(dot(instanceMatrix[3].xz, vec2(.231,.159)));
      vec2 pos=instanceMatrix[3].xz;
      bool kuningan=pos.x>=69. && pos.x<=491. && pos.y>=-1000. && pos.y< -480.;
      bool scbd=pos.x>=-160. && pos.x<=164. && pos.y>=-480. && pos.y< -310.;
      vAccent=kuningan ? vec3(.10,.83,.68) : scbd ? vec3(.55,.39,1.) :
        abs(pos.x+160.)<130. && pos.y< -480. ? vec3(.32,.69,1.) : vec3(.93,.56,.24);
      vAccent=mix(vAccent, vec3(.92,.61,.32), .52*smoothstep(.45,.86,seed));
      // A stepped-back storey sits entirely above the lobby.
      float base = max(0., instanceMatrix[3].y - .5 * dims.y + .04);
      bool upper = base > .01;
      float lobby = upper ? 0. : (dims.y > 30. ? 4.5 : 3.5);
      float span = abs(normal.x) > .5 ? dims.z : dims.x;
      float above = (position.y + .5) * dims.y - lobby;
      vBays.x = uv.x * max(1., floor(span / (2.4 + seed) + .5));
      vBays.y = above / max(1., dims.y - lobby) * max(1., floor((dims.y - lobby) / 3.6 + .5));
      if (upper) above += base - 3.5;
      vBuilding = vec4(above, seed, dims.y + base, abs(normal.y) > .5 ? 0. : min(dims.x, dims.z));`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>\n${varyings} uniform float nightLit,quietHours;`,
    )
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float pane = 0., lobbyShade = 0.;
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
        if (vBuilding.x < 0. && vBuilding.w > 19.) {
          // A frosted band at eye level and a recessed timber ceiling behind the street glazing.
          float floorY = vBuilding.x + (vBuilding.z > 30. ? 4.5 : 3.5);
          float band = 1. - smoothstep(.08,.12,abs(floorY - 1.32));
          float slat = step(.39,fract(vBays.x * 9.)) * step(-1.18,vBuilding.x);
          // The inner columns, bench and pendant sit behind the fixed strip on the glass.
          float depth = vBays.x + .34*(ray.x + ray.z);
          float aisle = abs(fract(depth / 3. + seed) - .5);
          float inner = floorY + .66*ray.y;
          float bench = (1.-smoothstep(.17,.2,aisle))*(1.-smoothstep(.85,.94,inner));
          float column = smoothstep(.416,.432,aisle);
          float drop = abs(inner - (vBuilding.z > 30. ? 2.86 : 2.28));
          float pendant = (1.-smoothstep(.055,.07,aisle))*(1.-smoothstep(.06,.11,drop));
          lobbyShade = max(.66*column,max(.76*bench,.5*slat));
          glazing = mix(glazing,vec3(.68,.44,.22),.74*slat);
          glazing = mix(glazing,vec3(.37,.22,.12),.65*column);
          glazing = mix(glazing,vec3(.24,.37,.36),.54*bench);
          glazing += vec3(1.,.72,.41)*pendant;
          glazing = mix(glazing,vec3(.48,.68,.7),.55*band);
        }
        // Keep narrow shop walls in the existing shell draw. Fade fine trim before it aliases.
        if (tower < .5 && vBuilding.w <= 19. && vBuilding.x >= 0. && aa.x < .055) {
          vec2 cell = fract(vBays);
          float detail = 1. - smoothstep(.016, .055, max(aa.x, aa.y));
          float jamb = min(reveal.x, reveal.y);
          float rimMask = smoothstep(-.055,-.035,jamb) * (1. - smoothstep(-.01,.012,jamb));
          float sill = smoothstep(.103,.119,cell.y) * (1.-smoothstep(.166,.18,cell.y))
                     * smoothstep(.078,.1,edge.x);
          float shadow = smoothstep(.055,.115,cell.y) * (1.-step(.116,cell.y)) * step(.11,edge.x);
          vec3 trim = mix(vec3(.12,.15,.16),vec3(.35,.28,.20),step(.57,seed));
          diffuseColor.rgb = mix(diffuseColor.rgb, trim, rimMask * detail);
          diffuseColor.rgb *= 1. + (.36*sill - .38*shadow) * detail;
          float split = abs(cell.x - mix(.5,.39,step(.65,seed)));
          float mullion = 1. - smoothstep(.009,.019+aa.x,split);
          float rail = (1.-smoothstep(.01,.02+aa.y,abs(cell.y-.673))) * step(.32,seed);
          float curtain = (1.-smoothstep(.21,.26+.08*bay,edge.x)) * step(.41,bay);
          float shade = (1.-smoothstep(.53,.56,cell.y)) * (1.-step(.16,bay));
          float bars = max(mullion,rail);
          glazing = mix(glazing,vec3(.28,.24,.19),detail*(.66*curtain+.28*shade));
          glazing = mix(glazing,trim*.42,bars*detail);
          lobbyShade = detail * max(.96*bars, max(.65*curtain,.55*shade));
        }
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
        float occupancy=smoothstep(.6,.65,room-.23*quietHours);
        float lobbyPower=.8-.44*quietHours;
        if(vBuilding.z>30.){
          // Linear lighting follows the mullions and the occasional sky lobby.
          float trim=step(.92,fract(vBays.y))*step(.91,fract(floor(vBays.y)*.115+vBuilding.y));
          float sides=1.-smoothstep(.18,.29,abs(fract(vBays.x*.125)-.5));
          lamp=mix(lamp,vAccent,.23*lobbyLit);
          totalEmissiveRadiance+=vAccent*nightLit*pane*(.018+.088*sides+.42*trim+.18*lobbyLit*height);
        }
        totalEmissiveRadiance += lamp * nightLit * pane * max(occupancy, lobbyLit*lobbyPower)
          * (.22 + .62 * height * height) * (.75 + .5 * fract(room * 7.3)) * (1.-lobbyShade);
      }
      // Warm uplight climbs the stone from the forecourt and fades within a few floors.
      if (vBuilding.w > 0.) totalEmissiveRadiance += vec3(.95,.62,.3) * nightLit * (1.-pane)
        * .3 * exp(-max(0., vBuilding.x + 4.) * .16);`,
    );
};
facade.customProgramCacheKey = () => "jakarta-facade-v9";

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

// Encode the atlas row in the existing instance colour, so shops can be laid
// out by address without a draw call (or a material) per business.
const rowColors = STORES.map((_, i) => "#" + new THREE.Color(i / 16, 1, 1).getHexString());
const signPlane = new THREE.PlaneGeometry();
/** Pair each sign with its display or lobby glass in the same instanced draw. */
function signMaterial(labels: readonly (readonly [string, string])[], shop = false) {
  const canvas = document.createElement("canvas");
  const stride = 168;
  canvas.width = 320;
  canvas.height = labels.length * stride;
  const ctx = canvas.getContext("2d")!;
  ctx.textAlign = "center";
  labels.forEach(([title, color], i) => {
    const y = (labels.length - i - 1) * stride;
    paintSign(ctx, y, title, color, shop);
    ctx.save();
    ctx.translate(0, y + 48);
    ctx.beginPath();
    ctx.rect(0, 0, 320, 120);
    ctx.clip();
    if (shop) paintWindow(ctx, title, color);
    else paintLobby(ctx, color);
    ctx.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map });
  material.onBeforeCompile = (shader) => {
    shader.uniforms["nightLit"] = lit;
    shader.uniforms["quietHours"] = quietHours;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
      uniform float nightLit, quietHours;`,
      )
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
      float slot = floor(instanceColor.r * 16. + .5);
      bool windowPane = gl_InstanceID % 2 == 1;
      float row = windowPane ? 2. + uv.y * 116. : ${stride - 46}. + uv.y * 44.;
      vMapUv.y = (slot * ${stride}. + row) / ${canvas.height}.;`,
      )
      .replace(
        "#include <color_vertex>",
        `#include <color_vertex>
      vColor.rgb = vec3(1.);
      if (windowPane) vColor.rgb *= mix(vec3(.92),vec3(.86,.68,.49)*(1.-.66*quietHours),nightLit);`,
      );
  };
  material.customProgramCacheKey = () => `storefront-${canvas.height}`;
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
const volumes: { id: string; p: OutdoorPart["p"]; half: OutdoorPart["s"] }[] = [];
const shrubs: OutdoorPart[] = [];
/** Keep the skyline and paved forecourts visible beyond the fine detail range. */
const masonry: OutdoorPart[] = [];
/** Lobby and shop light that falls on those forecourts at night. */
const spill: OutdoorPart[] = [];
/** Tiled roofs: hipped on homes and detached shops, gabled on narrow shop units. */
const hips: OutdoorPart[] = [];
const gables: OutdoorPart[] = [];
const shopfronts: Shopfront[] = [];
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
  if (b.x === MALL.x && b.z === MALL.z) continue;
  const x = (Math.floor(b.x / TILE) + 0.5) * TILE;
  const z = (Math.floor(b.z / TILE) + 0.5) * TILE;
  const key = `${x},${z}`;
  if (!details.has(key)) details.set(key, { x, z, parts: [], signs: [], names: [] });
  const { parts, signs, names } = details.get(key)!;
  const ry = YAW[b.front];
  const sin = Math.round(Math.sin(ry)),
    cos = Math.round(Math.cos(ry));
  const w = sin ? b.d : b.w,
    d = sin ? b.w : b.d;
  const seed = Math.abs(Math.floor(b.x * 17 + b.z * 23));
  // A street-scale podium stays at the original lot line. Only the upper floors step back.
  const tower = !b.residential && (b.kind === "tower" || (b.kind === "office" && b.h >= 43));
  const base = tower ? 4.5 + 3.6 * (2 + (seed % 3)) : b.h;
  const h = base + GROUND_Y;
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
  const hall = HALLS.find((v) => v.block === b);
  if (hall) {
    // Keep the cinema roof and its blank upper walls in the same masonry
    // batch at every distance. The office facade shader paints windows on boxes.
    const cinema = hall.kind === "cinema";
    const top = cinema ? 16.6 : h;
    const upper = box(0, (top + CEILING) / 2, 0, w, top - CEILING, d, cinema ? "#eadacc" : b.color);
    if (cinema) {
      masonry.push(
        upper,
        box(0, top - 0.24, 0, w + 0.14, 0.09, d + 0.14, "#c2a389"),
        box(0, top + 0.08, 0, w + 0.32, 0.16, d + 0.32, "#fff2dc"),
      );
    } else {
      shells.push(upper);
      parts.push(box(0, h, 0, w + 0.5, 0.65, d + 0.5, trim));
    }
    // In town the whole block is solid. Room furniture and floor load only after entry.
    masonry.push(box(0, CEILING / 2, 0, w, CEILING, d, cinema ? "#eadacc" : walls[hall.kind]));
    volumes.push({ id: b.id, p: [b.x, top / 2, b.z], half: [w / 2, top / 2, d / 2] });
    if (cinema) {
      const front = b.z + d / 2;
      volumes.push({
        id: b.id + "-machine",
        p: [b.x - 6.38, 1.04, front + 0.55],
        half: [1.18, 1.04, 0.41],
      });
      for (const s of [-1, 1])
        volumes.push({
          id: b.id + "-pot" + s,
          p: [b.x + s * 2.86, 0.31, front + 0.45],
          half: [0.255, 0.31, 0.255],
        });
    }
    continue;
  }
  const shop = b.kind === "ruko" && !b.residential;
  volumes.push({
    id: b.id,
    p: [b.x, GROUND_Y + base / 2, b.z],
    half: [b.w / 2, base / 2, b.d / 2],
  });
  if (!shop) shells.push(box(0, GROUND_Y + base / 2, 0, w, base, d, b.color));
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
    // A different stride per lot keeps neighbours distinct without fixed pairings.
    const stride = [1, 5, 7, 11][(seed >> 3) % 4]!;
    const first = seed + Math.floor(seed / 13) + Math.floor(Math.abs(b.z) / 40);
    for (let i = 0; i < units; i++) {
      const pick = seed + i * 5;
      const c = (i - (units - 1) / 2) * uw;
      const slot = (first + i * stride) % STORES.length;
      const [title, color] = STORES[slot]!;
      const door = doorSide(title);
      const eatery = /SOTO|NASI|BAKMI|GULTIK|RAMEN|KEDAI|ROTI/.test(title);
      const cafe = /KEDAI|ROTI/.test(title);
      const cloth = eatery && !cafe && title !== "RAMEN";
      const signFace = f + (cafe ? 1.04 : 1.3);
      const wall = PAINT[pick % PAINT.length]!;
      const tall = Math.max(6.4, b.h * (units > 1 ? [1, 0.84, 0.92][pick % 3]! : 1));
      const top = tall + GROUND_Y;
      const form = (["flat", "terrace", "tiled", "screen", "tiled"] as const)[(pick >> 1) % 5]!;
      const terrace = form === "terrace" && tall > 9.5;
      // Stack the two volumes so their side and rear windows never share a face.
      const back = terrace ? 3 : 0;
      const roofD = d - back,
        roofV = -back / 2;
      const lower = tall - 3.6;
      const eave = units > 1 ? 0 : 0.35;
      const bottom = terrace ? lower : 0;
      shells.push(box(c, GROUND_Y + (tall + bottom) / 2, roofV, uw, tall - bottom, roofD, wall));
      // A wide lot gets side panels instead of stretching a single door across the facade.
      const partStart = parts.length;
      const glass = Math.min(uw, 10);
      if (uw > glass + 1) {
        for (const side of [-1, 1]) {
          const u = c + side * (uw + glass) * 0.235;
          const span = (uw - glass) * 0.44;
          parts.push(
            box(u, 1.36, f + 0.09, span, 2.6, 0.16, cafe ? "#714b39" : "#526669"),
            box(u, 0.54, f + 0.18, span, 0.96, 0.07, color),
            box(u, 2.16, f + 0.19, span, 0.1, 0.09, trim),
          );
        }
      }
      parts.push(
        box(c, 1.36, f + 0.04, glass * 0.91, 2.6, 0.12, "#324c54"),
        box(c + door * glass * 0.14, 1.36, f + 0.15, 0.11, 2.6, 0.17, trim),
        box(c + door * glass * 0.37, 1.36, f + 0.15, 0.09, 2.6, 0.17, trim),
        box(c + door * glass * 0.17, 1.09, f + 0.22, 0.05, 0.47, 0.09, "#e6c793"),
        box(
          c - door * glass * 0.16,
          1,
          f + 0.22,
          glass * 0.59,
          0.1,
          eatery ? 0.68 : 0.33,
          "#85563b",
        ),
        box(c - door * glass * 0.16, 0.15, f + 0.15, glass * 0.59, 0.18, 0.18, trim),
        box(c, 3.4, signFace - 0.16, Math.min(uw * 0.84, 8), 0.92, 0.3, color),
        box(c, 2.84, f + 0.65, uw * 0.98, 0.21, 1.38, cafe ? "#5c382a" : color),
        box(c, 2.74, f + 1.29, uw * 0.98, 0.08, 0.14, trim),
      );
      // Match the 320 x 120 window artwork, including its mirrored entrances. The
      // jambs and shelf lips sit in front of the stock when seen along the pavement.
      const at = (px: number) => c + door * (px / 320 - 0.5) * glass * 0.9;
      const frame = cafe ? "#69412d" : eatery ? "#76452c" : "#34454a";
      parts.push(
        box(at(2), 1.37, f + 0.24, 0.115, 2.57, 0.31, frame),
        box(at(104), 2.57, f + 0.28, glass * 0.59, 0.14, 0.37, frame),
        box(at(104), 2.49, f + 0.36, glass * 0.51, 0.035, 0.08, eatery ? "#ffda91" : "#d6f5ec"),
      );
      if (title === "LAUNDRY KILOAN" || title === "BENGKEL MOTOR") {
        for (const x of [72, 137]) parts.push(box(at(x), 1.78, f + 0.2, 0.065, 1.48, 0.26, frame));
      } else if (title !== "BAKMI AYAM" && title !== "RAMEN") {
        const start = title === "KEDAI KOPI" ? 131 : eatery ? 75 : 8;
        const end = /BUKU|FOTOKOPI/.test(title) ? 125 : 196;
        const y = title === "TOKO KASET" ? 1.73 : eatery && title !== "KEDAI KOPI" ? 1.56 : 1.66;
        const span = Math.abs(at(end) - at(start));
        const u = at((end + start) / 2);
        parts.push(
          box(u, y, f + 0.23, span, 0.065, 0.27, frame),
          box(u, y + 0.048, f + 0.355, span, 0.035, 0.04, "#e2bc81"),
          box(at(start), 1.76, f + 0.22, 0.065, 1.42, 0.24, frame),
        );
      }
      // Everything projects from the existing tile batch, inside the one-storey awning.
      if (cafe) {
        // Timber canopy and a bench along the display, clear of the shop entrance.
        const u = c - door * glass * 0.16;
        const span = Math.min(3.2, glass * 0.54);
        parts.push(
          box(u, 0.51, f + 0.83, span, 0.13, 0.46, "#ac683b"),
          box(u, 0.84, f + 0.62, span, 0.2, 0.07, "#bd8152"),
        );
        for (const side of [-1, 1]) {
          parts.push(
            box(u + side * span * 0.4, 0.34, f + 0.83, 0.09, 0.56, 0.36, "#392e25"),
            box(u + side * span * 0.4, 0.72, f + 0.62, 0.07, 0.4, 0.07, "#392e25"),
            box(c + side * uw * 0.46, 1.39, f + 1, 0.14, 2.68, 0.14, "#533629"),
            box(c + side * uw * 0.46, 2.62, f + 0.65, 0.18, 0.22, 1.44, "#87563e"),
          );
        }
      } else if (eatery) {
        const ledge = c - door * glass * 0.32;
        parts.push(
          box(c, 2.56, f + 1.27, uw * 0.98, 0.22, 0.08, color),
          box(ledge, 1.13, f + 0.37, 0.58, 0.17, 0.23, "#b9794c"),
          box(ledge - 0.1, 1.31, f + 0.37, 0.13, 0.26, 0.13, "#bb3927"),
          box(ledge + 0.1, 1.29, f + 0.37, 0.13, 0.23, 0.13, "#f3cb6d"),
        );
        if (cloth) {
          for (let j = -3; j <= 3; j++)
            parts.push(box(c + j * uw * 0.14, 2.56, f + 1.32, uw * 0.061, 0.22, 0.04, "#ffe1a8"));
        } else {
          // Short split curtains over the noodle counter.
          for (let j = 0; j < 5; j++)
            parts.push(
              box(
                c + door * (j * 0.12 - 0.4) * glass,
                2.29,
                f + 1.27,
                glass * 0.11,
                0.45,
                0.05,
                "#29364c",
              ),
            );
        }
      } else {
        // A low stepped display at the window, with a clear path to the door.
        const shelf = c - door * glass * 0.32;
        parts.push(
          box(shelf, 0.32, f + 0.46, 1.24, 0.54, 0.65, "#423931"),
          box(shelf, 0.61, f + 0.46, 1.31, 0.07, 0.72, trim),
          box(shelf - 0.25, 0.82, f + 0.41, 0.52, 0.36, 0.4, "#d6ad72"),
          box(shelf - 0.25, 0.84, f + 0.41, 0.08, 0.35, 0.41, "#ffe6bc"),
          box(shelf + 0.26, 0.75, f + 0.51, 0.43, 0.21, 0.33, color),
        );
      }
      const sign = box(c, 3.4, signFace, Math.min(uw * 0.84, 8), 0.92, 1, rowColors[slot]!);
      if (units === 1)
        shopfronts.push({
          block: b.id,
          sign: [b.x + (f + 1.45) * sin, 3.4, b.z + (f + 1.45) * cos],
          yaw: ry,
          width: uw,
          tile: key,
          partStart,
          partEnd: parts.length,
          signStart: signs.length,
        });
      signs.push(sign, box(c, 1.36, f + 0.115, glass * 0.9, 2.58, 1, rowColors[slot]!));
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
      } else if (form === "flat" && tall > 9.5 && units === 1) {
        // A deep wraparound visor and an offset end pier on wider commercial lots.
        const pier = c + door * (uw / 2 - 0.48);
        const floors = Math.round((tall - 3.5) / 3.6);
        for (let i = 1; i <= floors; i++) {
          const y = GROUND_Y + 3.5 + ((tall - 3.5) * i) / floors;
          parts.push(
            box(c, y, 0.4, uw + 0.84, 0.28, d + 1.24, trim),
            box(c, y - 0.2, f + 0.48, uw + 0.72, 0.12, 0.94, color),
          );
        }
        parts.push(box(pier, (top + 4.6) / 2, f + 0.54, 0.93, top - 3.35, 1.1, color));
      } else if (form === "flat" && !eatery) {
        // Recess the upper floor behind a staggered row of timber sunshades.
        const height = top - 3.94;
        const y = 3.94 + height / 2;
        parts.push(box(c, top - 0.06, f + 0.35, uw * 0.95, 0.14, 0.75, trim));
        for (let k = 0; k < 4; k++) {
          const offset = door * uw * (0.13 + k * 0.098);
          parts.push(box(c + offset, y, f + 0.22, uw * 0.052, height, 0.45, "#915737"));
        }
      } else if (!eatery && pick % 3 !== 0) {
        // Split sunbreaks over the upper floor of narrow workshops.
        const y = top - 0.4;
        for (const side of [-1, 1]) {
          const u = c + side * uw * 0.24;
          parts.push(
            box(u, y, f + 0.45, uw * 0.45, 0.13, 0.92, color),
            box(u + side * uw * 0.21, y - 1.25, f + 0.28, 0.13, 2.56, 0.6, trim),
            box(u, y - 2.5, f + 0.18, uw * 0.45, 0.14, 0.44, trim),
          );
        }
      } else if (tall > 9.5) {
        // One balcony per shop, on the floor line that the facade shader uses.
        const floors = Math.max(1, Math.floor((tall - 3.5) / 3.6 + 0.5));
        const y = 3.5 + (tall - 3.5) / floors + GROUND_Y;
        const wide = uw * (cafe ? 0.84 : 0.62);
        const balcony = c + (cafe ? 0 : door * uw * 0.14);
        parts.push(
          box(balcony, y, f + 0.55, wide, 0.18, 1.1, trim),
          box(balcony, y + 0.98, f + 1.05, wide, 0.08, 0.08, color),
          box(balcony - wide / 2, y + 0.55, f + 0.55, 0.08, 0.94, 1.06, color),
          box(balcony + wide / 2, y + 0.55, f + 0.55, 0.08, 0.94, 1.06, color),
        );
        for (let k = 1; k < 6; k++)
          parts.push(
            box(balcony + (k / 6 - 0.5) * wide, y + 0.53, f + 1.05, 0.05, 0.88, 0.05, color),
          );
        parts.push(
          box(balcony + wide * 0.3, y + 0.45, f + 0.25, 0.85, 0.6, 0.4, "#dfe3e2"),
          box(balcony - wide * 0.2, y + 0.77, f + 1.17, wide * 0.4, 0.32, 0.34, "#a85231"),
          box(balcony - wide * 0.2, y + 1, f + 1.17, wide * 0.42, 0.24, 0.39, "#547a41"),
        );
      } else {
        // A sun hood over the second storey, with a pair of side screens.
        const hood = top - 0.32;
        const timber = pick % 2 ? "#875944" : "#536960";
        parts.push(box(c, hood, f + 0.37, uw * 0.95, 0.15, 0.82, trim));
        for (const side of [-1, 1])
          parts.push(
            box(c + side * uw * 0.44, (hood + 3.93) / 2, f + 0.25, 0.28, hood - 3.93, 0.54, timber),
          );
      }
    }
  } else {
    const steel = b.kind === "tower" && b.id.startsWith("scbd-");
    const bronze = b.kind === "tower" && b.id.startsWith("kuningan-");
    const accent = steel ? "#344557" : bronze ? "#896849" : seed % 3 ? "#455e6c" : "#ae8b61";
    const lobby = b.h > 30 ? 4 : 3;
    const mall = b.kind === "mall";
    parts.push(
      box(0, lobby / 2, f + 0.08, 4.36, lobby, 0.2, "#1c3340"),
      box(0, 2.88, f + 0.37, 4.14, 0.16, 0.46, "#26353a"),
      box(0, lobby - 0.21, f + 1.19, 3.74, 0.08, 0.19, "#ffdb99"),
      box(0, 1.42, f + 0.2, 0.085, 2.84, 0.07, trim),
      box(0, 1.32, f + 0.2, 4, 0.18, 0.02, "#92b6b9"),
      box(0, 2.74, f + 0.2, 4, 0.1, 0.05, accent),
      box(0, 0.075, f + 0.82, 3.6, 0.03, 1.45, "#414c51"),
      box(0, lobby, f + 0.8, mall ? 5 : w * 0.64, 0.35, 1.75, accent),
      box(0, h, 0, w + 0.5, 0.65, d + 0.5, trim),
      box(0, h + 0.33, 0, w - 0.5, 0.04, d - 0.5, "#8b8f8e"),
      box(0, lobby + 0.62, 0, w + 0.44, 0.34, d + 0.44, trim),
    );
    // Slim stone piers between the window bays that the facade shader lays out from this seed.
    const at = b.x * 0.231 + b.z * 0.159;
    const bays = Math.max(1, Math.floor(w / (2.4 + at - Math.floor(at)) + 0.5));
    if (steel) {
      // Two-storey entrance trusses below the dark SCBD curtain wall.
      for (const side of [-1, 1]) {
        const span = w * 0.14;
        const rise = 11.5;
        for (const slant of [-1, 1])
          parts.push({
            ...box(
              side * w * 0.33 + (slant * span) / 2,
              rise / 2,
              f + 0.68,
              0.42,
              Math.hypot(rise, span),
              0.55,
              "#cedadc",
            ),
            rz: -slant * Math.atan2(span, rise),
          });
        parts.push(box(side * (w / 2 - 0.32), h / 2, f + 0.23, 0.6, h, 0.48, accent));
      }
      parts.push(
        box(0, 11.65, f + 0.45, w, 0.38, 1.05, accent),
        box(0, lobby, f + 1.68, w * 0.64, 0.11, 0.08, "#bdcdd2"),
      );
    } else if (bronze) {
      // Deep brass fins frame the stone entrances along Rasuna Said.
      for (const side of [-1, 1])
        for (let k = 0; k < 3; k++) {
          const u = side * (w * 0.36 + k * 0.62);
          parts.push(box(u, h / 2, f + 0.47, 0.25, h, 0.98, k === 1 ? "#c2a075" : accent));
        }
      parts.push(
        box(0, lobby + 2.23, f + 0.44, w * 0.72, 0.27, 0.94, trim),
        box(0, lobby, f + 1.68, w * 0.64, 0.14, 0.1, "#f2ce91"),
      );
    } else {
      for (let i = 0; i <= bays; i += 2) {
        const u = (i / bays - 0.5) * (w - 0.3);
        if (Math.abs(u) > 2.3) parts.push(box(u, h / 2, f + 0.17, 0.42, h, 0.4, trim));
      }
    }
    if (mall || b.kind === "tower") {
      masonry.push(box(0, -0.051, 0.6, w + 5.6, 0.05, d + 3.6, "#b3a999"));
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
        masonry.push(at(0, -0.051, reach / 2, [wide, 0.05, reach], "#b3a999"));
        for (let u = -wide / 2; u <= wide / 2 + 0.1; u += wide / Math.round(wide / 3))
          masonry.push(at(u, -0.048, reach / 2, [0.07, 0.05, reach], "#8f8a80"));
        for (let v = 3; v < reach; v += 3)
          masonry.push(at(0, -0.048, v, [wide, 0.05, 0.07], "#8f8a80"));
        const tint = b.id.startsWith("kuningan-")
          ? "#a8ffeb"
          : b.id.startsWith("scbd-")
            ? "#c3baff"
            : "#ffe5c8";
        spill.push(at(0, 0.09, 4, [wide * 1.25, 1, 17], tint));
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
            const slot = (seed + turn * 3 + (side < 0 ? shops + 1 : 0) + i) % STORES.length;
            const color = STORES[slot]![1];
            parts.push(
              at(u, 2.56, 0.8, [unit - 0.35, 0.16, 1.3], color),
              at(u, 2.42, 1.42, [unit - 0.35, 0.3, 0.07], color),
              at(u, 3.06, 1.38, [unit - 0.5, 0.8, 0.12], color),
              at(
                u - doorSide(STORES[slot]![0]) * unit * 0.14,
                0.91,
                0.55,
                [unit * 0.56, 0.08, 0.3],
                trim,
              ),
            );
            signs.push(
              at(u, 3.06, 1.45, [unit - 0.5, 0.8, 1], rowColors[slot]!),
              at(u, 1.21, 0.41, [unit - 0.44, 2.32, 1], rowColors[slot]!),
            );
          }
      }
    }
    for (const side of [-1, 1]) {
      parts.push(
        box(side * 0.22, 1.2, f + 0.28, 0.06, 0.84, 0.09, "#ddb777"),
        box(side * 1.24, 1.43, f + 0.22, 0.058, 2.79, 0.08, "#9eaaa7"),
        box(side * 2.04, lobby / 2, f + 0.42, 0.34, lobby, 0.78, accent),
        box(side * 2.04, 1.6, f + 0.82, 0.08, 1.85, 0.04, "#e4c792"),
        box(side * 1.95, lobby / 2, f + 1.5, 0.16, lobby, 0.16, accent),
        box(side * 1.95, 0.36, f + 1.5, 0.27, 0.72, 0.27, trim),
      );
      if (mall) continue;
      const u = side * Math.min(w * 0.3, 7);
      parts.push(box(u, 0.32, f + 1, 2.7, 0.52, 0.8, "#b9b4a8"));
      for (const k of [-0.8, 0, 0.8])
        shrubs.push(box(u + k, 0.9, f + 1, 1, 0.8, 0.8, k ? "#5f8d4c" : "#709545"));
    }
    const logo = rowColors[(seed + Math.floor(seed / 11)) % TOWERS.length]!;
    names.push(
      box(0, lobby + 1.35, f + 0.48, Math.min(w * 0.5, 11), 1.15, 0.18, logo),
      box(0, lobby / 2, f + 0.19, 3.84, lobby - 0.12, 0.015, logo),
    );
    if (tower) {
      const form = (seed >> 3) % 4;
      const side = seed % 2 ? 1 : -1;
      const width = w * (form === 1 ? 0.7 : 0.84);
      const depth = d * (form === 2 ? 0.72 : 0.82);
      const u = form === 1 ? side * w * 0.095 : 0;
      const rise = b.h - base;
      const roof = h + rise;
      const step = form === 0 ? Math.round((rise * 0.23) / 3.6) * 3.6 : 0;
      // Keep the air above each setback clear instead of extending the lobby collider to the roof.
      const upper = (id: string, part: OutdoorPart) => {
        const [a, height, c] = part.s;
        volumes.push({
          id: b.id + id,
          p: part.p,
          half: [(sin ? c : a) / 2, height / 2, (sin ? a : c) / 2],
        });
        return part;
      };
      shells.push(
        upper("-tower", box(u, h + (rise - step) / 2, 0, width, rise - step, depth, b.color)),
      );
      // Wrap the podium around the corner and leave a planted terrace above the lobby.
      for (let y = h - 3.6; y > 5; y -= 3.6)
        masonry.push(box(0, y, 0, w + 1.2, 0.46, d + 1.2, trim));
      masonry.push(box(0, h + 0.54, f - 0.46, w - 0.55, 0.56, 0.64, accent));
      for (const k of [-0.32, 0, 0.32])
        shrubs.push(box(k * w, h + 0.96, f - 0.68, w * 0.31, 0.84, 0.92, "#597954"));
      if (step) {
        // An offset penthouse with a smaller mechanical floor above it.
        const offset = side * width * 0.1;
        shells.push(
          upper(
            "-penthouse",
            box(offset, roof - step / 2, 0, width * 0.7, step, depth * 0.76, b.color),
          ),
        );
        masonry.push(
          box(0, roof - step, 0, width + 1, 0.95, depth + 1, trim),
          box(offset, roof, 0, width * 0.74, 0.72, depth * 0.8, trim),
          box(offset, roof + 1.6, 0, width * 0.46, 3.2, depth * 0.48, accent),
        );
      } else if (form === 1) {
        // A tall service spine on one side of the curtain wall.
        masonry.push(
          upper(
            "-spine",
            box(-side * w * 0.34, h + rise / 2 + 2, 0, w * 0.18, rise + 4, depth * 0.52, trim),
          ),
          box(-side * w * 0.36, h + rise / 2 + 1, 0, w * 0.045, rise + 2, depth * 0.59, accent),
          box(u, roof, 0, width + 1.2, 1.1, depth + 1.2, accent),
        );
      } else if (form === 2) {
        // Projecting floor plates make a horizontal silhouette against the vertical towers.
        const floors = Math.round(rise / 3.6);
        for (let i = floors; i > 0; i -= Math.ceil(floors / 9))
          masonry.push(box(0, h + (rise * i) / floors, 0, width + 1.9, 0.95, depth + 1.9, trim));
        masonry.push(box(0, roof + 1.5, 0, width * 0.8, 3, depth * 0.8, accent));
      } else {
        // A pale arch spans the glass. Seven chords share the existing box batch.
        const angle = Math.PI / 7;
        const radius = (width / 2) * Math.cos(angle / 2);
        for (const edge of [-1, 1])
          masonry.push(box((edge * width) / 2, h + rise / 2, 0, 1.1, rise, depth * 0.3, trim));
        for (let i = -3; i <= 3; i++) {
          const a = i * angle;
          masonry.push({
            ...box(
              radius * Math.sin(a),
              roof + radius * Math.cos(a),
              0,
              (2 * radius + 1.12) * Math.tan(angle / 2),
              1.1,
              depth * 0.3,
              trim,
            ),
            rz: -a,
          });
        }
        masonry.push(box(0, roof + 1.2, 0, width * 0.65, 2.4, depth * 0.76, accent));
      }
    } else if (h <= 30) {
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

export function JakartaBuildings({ trees, lamps }: { trees: OutdoorPart[]; lamps: Lamp[] }) {
  const shellBody = useCityBody();
  const shops = useCustomerShops((s) => s.shops);
  useEffect(() => {
    let active = true;
    // Keep the pavement and the view of each sign clear from the street.
    const fronts = shopfronts.filter(({ sign: [x, , z], yaw }) => {
      const cx = x + Math.sin(yaw) * 3;
      const cz = z + Math.cos(yaw) * 3;
      return (
        !trees.some(({ p }) => Math.abs(p[0] - cx) < 3.5 && Math.abs(p[2] - cz) < 3.5) &&
        !lamps.some(({ base }) => Math.abs(base.x - cx) < 3 && Math.abs(base.z - cz) < 3)
      );
    });
    const refresh = async () => {
      const data = await worldRequest<{ shops: CustomerShop[] }>("customer-shops").catch(
        () => null,
      );
      if (active && data)
        useCustomerShops.setState({ shops: placeCustomerShops(data.shops, fronts) });
    };
    void refresh();
    const timer = window.setInterval(refresh, 600_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [trees, lamps]);
  // Replace only the ground floor. Sign and window share a shader and must stay paired.
  const tiles = useMemo(
    () =>
      [...details].map(([key, tile]) => {
        const tenants = shops.filter((s) => s.front.tile === key);
        const fronts = tenants.map((s) => s.front);
        const parts = fronts.length
          ? tile.parts.filter((_, i) => !fronts.some((f) => i >= f.partStart && i < f.partEnd))
          : tile.parts;
        const signs = fronts.length
          ? tile.signs.filter(
              (_, i) => !fronts.some((f) => i === f.signStart || i === f.signStart + 1),
            )
          : tile.signs;
        return { ...tile, key, parts, signs, tenants };
      }),
    [shops],
  );
  const board = useMemo(() => signMaterial(STORES, true), []);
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
      <EntertainmentBuildings />
      <Mall />
      <CulledOutdoorBatch items={shells} material={facade} shadows={false} castShadow />
      <CulledOutdoorBatch items={masonry} shadows={false} />
      <LampGlow heads={[]} pools={spill} paving={cityPaving} />
      <CulledOutdoorBatch items={hips} geometry={roof} material={tileMaterial} />
      <CulledOutdoorBatch items={gables} geometry={gable} material={tileMaterial} />
      <Shrubs items={shrubs} snow />
      {tiles.map((tile) => (
        <BuildingDetail key={tile.key} x={tile.x} z={tile.z} radius={TILE * Math.SQRT1_2}>
          {tile.tenants.map(({ id, label, area, front }) => (
            <group
              key={id}
              name={id}
              position={[front.sign[0], 0, front.sign[2]]}
              rotation-y={front.yaw}
            >
              <CustomerShopfront name={label} area={area} width={front.width} />
            </group>
          ))}
          <OutdoorBatch items={tile.parts} shadows={false} />
          {tile.signs.length > 0 && (
            <OutdoorBatch
              items={tile.signs}
              geometry={signPlane}
              material={board}
              shadows={false}
            />
          )}
          {tile.names.length > 0 && (
            <OutdoorBatch items={tile.names} material={nameplate} shadows={false} />
          )}
        </BuildingDetail>
      ))}
      <RigidBody {...fixedCityBounds} ref={shellBody} name="JakartaBuildingShells">
        {volumes.map(({ id, p, half }) => (
          <CuboidCollider key={id} args={half} position={p} />
        ))}
      </RigidBody>
    </group>
  );
}
