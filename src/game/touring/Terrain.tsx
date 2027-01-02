/** @jsxImportSource @/game/jsx */
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { memo, useMemo, useEffect, useLayoutEffect, useState } from "react";
import * as T from "three";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import type { useShrub } from "../world/BoulevardTrees";
import {
  malangX,
  malangZ,
  biome,
  nearest,
  paths,
  segments,
  restAreas,
  plaza,
  atStop,
  nearJunction,
} from "./model";
import { TouringTrees } from "./TouringTrees";
import { conifer } from "../world/conifer";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { useGame } from "@/state/game-store";
import { usePaced } from "../engine/use-stages";
import { leavingPakis } from "./pakis-world";
import { ridgeFog } from "../time/atmosphere";
import { fadeShadow } from "./atmosphere";
import { terrain } from "../bromo/model";
import { hollows } from "../bromo/sand-material";
import { bumpGlsl } from "./surface";
import { landUse, hamlets } from "./estate";
import { coverAt, farmland, riseAt, seaDistance } from "./regions";
import { beachHeight, seabed } from "./coast";
import { teaMaterial, terraceTea } from "./tea";
import type { shoreField } from "./mirror";
import { atLakefront, pierX, pierY, pierRows } from "./piers";
import { LAKE_Y, lakeDistance, lakeBed } from "./patenggang";
import relief from "./relief.json";
import { registerLand } from "./land";

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * clamp(t);
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const anchors = segments.filter((s) => s.i % 5 === 0);
// Bilinear sampling on the same rotated, compressed DEM as the road alignment.
export function reliefAt(x: number, z: number, base: number) {
  for (const patch of relief) {
    const u = (x - patch.x) / 12,
      v = (z - patch.z) / 12;
    const blend = smooth(Math.min(u, v, patch.w - 1 - u, patch.h.length / patch.w - 1 - v) / 18);
    if (!blend) continue;
    const i = Math.floor(u) + Math.floor(v) * patch.w;
    const row = (k: number) => mix(patch.h[k]!, patch.h[k + 1]!, u % 1);
    return mix(base, mix(row(i), row(i + patch.w), v % 1), blend);
  }
  return base;
}

function tile(cx: number, cz: number) {
  const stops = restAreas.filter(
    ({ id, center: [x, , z] }) =>
      id !== "gbk" && id !== "malang" && Math.abs(cx - x) < 112 && Math.abs(cz - z) < 112,
  );
  const homes = hamlets
    .filter(([x, z]) => Math.abs(x! - cx) < 69 && Math.abs(z! - cz) < 69)
    .map(([x, z, i]) => ({ x: x!, z: z!, y: reliefAt(x!, z!, paths.main[i!]![1]) }));
  const nearby = anchors.filter(({ a: [x, , z] }) => Math.hypot(x - cx, z - cz) < 830);
  const land = new T.PlaneGeometry(96, 96, 24, 24).rotateX(-Math.PI / 2).translate(cx, 0, cz);
  const p = land.getAttribute("position"),
    colors: number[] = [];
  const c = new T.Color();
  const shadeTrees: OutdoorPart[] = [],
    scrub: OutdoorPart[] = [];
  const basin = new Uint8Array(p.count);
  const cover = new Float32Array(p.count);
  const beds = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    const near = nearest(x, z);
    let s = near?.segment;
    let h = near?.y ?? 0,
      d = near?.distance ?? Infinity;
    let sum = 0,
      weight = 0;
    for (const a of nearby) {
      const sq = (a.a[0] - x) ** 2 + (a.a[2] - z) ** 2;
      if (!near && sq < d * d) {
        d = Math.sqrt(sq);
        s = a;
        h = a.a[1];
      }
      const w = 1 / (sq + 4900) ** 2;
      sum += a.a[1] * w;
      weight += w;
    }
    if (!s) continue;
    const side = (x - s.a[0]) * s.dz - (z - s.a[2]) * s.dx > 0;
    const style = biome(s),
      coast = style === "coast" && !side;
    const lake = smooth((535 - Math.hypot((x + 1830) * 0.85, z - 8330)) / 190);
    const waves = Math.sin(x * 0.045) + Math.cos(z * 0.07);
    const foothills =
      0.46 * Math.sin(x * 0.016 + z * 0.012) +
      0.3 * Math.sin(z * 0.026) +
      0.19 * Math.cos(x * 0.061);
    const village = style === "village" || style === "town";
    const slope = coast ? -0.72 : village ? 0.09 : (0.28 + 0.078 * waves) * (side ? 0.66 : 1.24);
    const verge = h - 0.26 + Math.max(0, d - 8.8) * slope;
    const hill = reliefAt(x, z, sum / weight + (village ? 16 : 48) * (1 + foothills));
    let y = mix(verge, coast ? 18 : hill, smooth((d - 33) / 105));
    const signed = side ? d : -d;
    const mapped = coverAt(s, signed);
    const farm = farmland(s, signed);
    const high = s.route === "high";
    const orchard = high && s.i > 907 && s.i < 1025 && side;
    if (coast) {
      const beach = seaDistance(s.i);
      y = seabed(x, z, beachHeight(x, z, h, d, beach));
    } else if (high || style === "coast" || (s.route === "pakis" && x < 8340)) {
      const dem = riseAt(s, signed);
      const delta = orchard ? -Math.min(27, d * 0.19) + dem * 0.25 : dem;
      const base = sum / weight + delta + (high ? 17 : 8) * foothills;
      y = mix(verge, base, smooth((d - 26) / 92));
    } else if (farm) {
      y = mix(verge, sum / weight + 5 + 18 * foothills, smooth((d - 26) / 82));
    }
    let shadeChance = 0;
    if (style === "tea") {
      // Ease the roadside bank into the surveyed hills beyond the first rows.
      const use =
        s.i < 600 ? landUse(x, z) : mapped === 5 ? 2 : mapped === 2 ? 3 : mapped === 4 ? 1 : 0;
      const end = s.i < 600 ? Math.min(s.i - 285, 526 - s.i) : Math.min(s.i - 1251, 1432 - s.i);
      const edge = smooth((d - 9) / 6) * smooth((235 - d) / 73) * smooth(end / 8);
      const orchard = use === 1 || d < 74 || s.i > 1242;
      // Footpaths divide the garden into plots even between mapped tracks.
      const trail = Math.abs(
        Math.sin(0.047 * x - 0.034 * z + 0.57 * Math.sin(0.057 * z + 0.024 * x)),
      );
      // The survey cell is wider than a footpath. Keep shrubs at its margins.
      const mappedPath = use === 2 && (x % 8 === 0 || z % 8 === 0);
      const density = mappedPath ? 0.28 : use === 3 ? 0.54 : orchard ? 1 : 0.38;
      cover[i] = edge * density * smooth(trail / 0.13);
      const hillside = reliefAt(x, z, sum / weight + 8 * foothills);
      const field = hillside + (2.4 * foothills + 1.3 * waves) * smooth((d - 20) / 38);
      const bank = mix(h, hillside, smooth((d - 10) / 22)) - 0.26 + (d - 9) * (side ? -0.12 : 0.2);
      y = mix(y, mix(bank, field, smooth((d - 12) / 36)), edge);
      if (use !== 3) shadeChance = orchard ? 0.021 : 0.087;
    }
    const bankDistance = lakeDistance(x, z);
    const wet = bankDistance < 0;
    if (wet) {
      basin[i] = 1;
      y = lakeBed(x, z, bankDistance);
    } else if (lake || bankDistance < 24) {
      const bank =
        LAKE_Y +
        0.2 +
        Math.min(1, bankDistance * 0.42) +
        Math.max(0, d - 75) * (0.14 + foothills * 0.11) * smooth(bankDistance / 90);
      y = mix(
        y,
        bank,
        Math.max(lake, smooth((24 - bankDistance) / 16)) *
          smooth((x + 2030) / 28) *
          smooth((d - 20) / 16),
      );
    }
    // Feather only the rotated parking footprint. Keep the opposite hillside intact.
    let gap = Infinity;
    for (const {
      center: [a, b, c],
      yaw,
    } of stops) {
      const u = (x - a) * Math.cos(yaw) - (z - c) * Math.sin(yaw);
      const v = (x - a) * Math.sin(yaw) + (z - c) * Math.cos(yaw);
      gap = Math.hypot(Math.max(0, Math.abs(u - 16) - 11), Math.max(0, Math.abs(v) - 19.5));
      if (gap > 28 || d < 8) continue;
      y = mix(d < 11 ? h - 0.24 : b - 0.26, y, smooth((gap - 5) / 23));
      cover[i]! *= smooth((gap - 4) / 13);
    }
    // Seat hillside houses on a level patch at the same DEM height as the building.
    for (const home of homes) {
      const r = Math.hypot(x - home.x, z - home.z);
      if (r >= 20) continue;
      y = mix(home.y - 0.26, y, smooth((r - 8) / 12));
      cover[i]! *= smooth((r - 8) / 8);
      if (r < 10) shadeChance = 0;
    }
    // Keep the hillside behind the northern arcade and the Jami steps. Include
    // one 4 m terrain cell beyond each footprint before blending back to the DEM.
    const square = Math.max(Math.abs(x - malangX) - 96, Math.abs(z - (malangZ - 8)) - 72);
    const forecourt = Math.max(
      Math.abs(x - (malangX - 110)) - 28,
      Math.abs(z - (malangZ - 33)) - 24,
    );
    const margin = Math.min(square, forecourt);
    if (margin < 24) {
      y = mix(369.7, y, smooth(margin / 24));
      // The road to Pakis already descends here. Its asphalt stays above the soil.
      y = Math.min(y, h - 0.26 + Math.max(0, d - 8.8) * 0.35);
    }
    // Keep the shore path level with all three entrances and the timber above the bank.
    const waterfront = atLakefront(x, z);
    if (waterfront && !wet) {
      const approach = smooth((x + 2006) / 6) * smooth((pierX + 6 - x) / 5);
      y = mix(y, pierY - 0.07, approach);
      if (x >= pierX && pierRows.some((row) => Math.abs(z - row) < 6))
        y = Math.min(y, pierY - 0.07);
    }
    if (s.route === "pakis" && x >= 7500) {
      const bed = terrain(x - 16945, z - 5104);
      y = mix(y, bed - 0.04 - smooth((x - 8000) / 55), smooth((x - 7500) / 130));
    }
    const stop = waterfront || margin < 4 || atStop(x, z) || nearJunction(x, z, 23);
    const random = Math.abs(Math.sin(x * 78.233 + z * 12.989) * 43758.5453) % 1;
    if (i % 25 && i >= 25 && !wet && !waterfront && gap > 3) {
      if (d > 25 && d < 222 && random < shadeChance) {
        const k = 0.64 + 0.45 * Math.abs(Math.sin(x + z));
        shadeTrees.push({
          p: [x, y - 0.35, z],
          s: [k * 1.19, k * (1.42 + 0.3 * Math.sin(z)), k * 1.19],
          ry: z,
          color: random < 0.01 ? "#52653d" : "#374e35",
        });
      }
      if (d > 10 && gap < 20 && random < 0.87 - gap * 0.027) {
        const k = 1.2 + 1.5 * Math.abs(Math.sin(x * 0.19 + z * 0.17));
        scrub.push({
          p: [x, y + 0.23, z],
          s: [k * 2.38, k * 1.28, k * 2.16],
          ry: x,
          color: random < 0.24 ? "#849f37" : "#50662c",
        });
      }
    }
    if (
      i % 25 &&
      i >= 25 &&
      !stop &&
      !wet &&
      d > 12 &&
      d < 180 &&
      (s.route !== "pakis" || x < 8340)
    ) {
      if (
        (coast && y > 31 && random < 0.53) ||
        (lake > 0.7 && random < 0.35 && Math.abs(z - 8354) > 24)
      ) {
        const k = 1.6 + random * 4;
        scrub.push({
          p: [x, y + 0.45, z],
          s: [k * 1.6, k, k * 1.6],
          ry: x,
          color: random < 0.23 ? "#819739" : "#516b37",
        });
      } else if (
        !coast &&
        !farm &&
        d > 24 &&
        d < 130 &&
        !plaza(x, z) &&
        z > 1000 &&
        (style === "forest" || style === "village") &&
        random < (style === "forest" ? 0.55 : 0.3)
      ) {
        const k = 1.45 + random * 3;
        scrub.push({
          p: [x, y + 0.44, z],
          s: [k * 1.76, k, k * 1.64],
          ry: z,
          color: random < 0.21 ? "#6b813b" : "#465f2a",
        });
      } else if (farm && d > 31 && d < 142 && high && x % 8 === 0 && z % 8 === 0 && random < 0.78) {
        const k = 3 + random * 2;
        scrub.push({
          p: [x, y + k * 0.33, z],
          s: [k * 1.38, k, k * 1.4],
          ry: x,
          color: random < 0.44 ? "#859837" : "#678739",
        });
      }
    }
    const rural =
      style !== "tea" &&
      !coast &&
      !wet &&
      !stop &&
      !plaza(x, z) &&
      z > 930 &&
      (s.route !== "pakis" || x < 8340);
    if (rural && farm) beds[i] = smooth((d - 11) / 9) * smooth((230 - d) / 54);
    if (
      rural &&
      i % 25 &&
      i >= 25 &&
      d > 32 &&
      d < 265 &&
      (lake ||
        high ||
        style === "coast" ||
        farm ||
        mapped === 3 ||
        style === "forest" ||
        style === "village")
    ) {
      if (
        random < (farm ? 0.029 : mapped === 3 || lake || style === "forest" ? 0.24 : 0.12) &&
        !(lake && x > -2010 && x < -1910 && z > 8270 && z < 8460)
      ) {
        const k = 0.73 + 0.7 * Math.abs(Math.sin(x + z));
        shadeTrees.push({
          p: [x, y - 0.45, z],
          s: [k, k * (farm ? 1 : 1.48), k],
          ry: z,
          color: random < 0.055 ? "#586e37" : "#354f36",
        });
      }
    }
    // At Pakis the main road slopes through the junction on ground of its own.
    if (s.route !== "pakis" && nearJunction(x, z, 23)) y = h - 0.24;
    if (z < 920) y = Math.min(y, -0.24);
    p.setY(i, y);
    c.set(
      coast
        ? y < 31
          ? "#e7cd99"
          : "#79783e"
        : beds[i]! > 0
          ? high
            ? "#749137"
            : "#95a946"
          : mapped === 3
            ? "#425833"
            : village
              ? "#707049"
              : style === "tea"
                ? landUse(x, z) === 2
                  ? "#8e824c"
                  : "#698334"
                : "#58603a",
    );
    const f = 0.84 + 0.1 * waves + 0.1 * Math.sin(z * 0.63 + x * 1.65);
    c.multiplyScalar(f).toArray(colors, i * 3);
  }
  land.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const rows = cover.some((v) => v > 0) ? terraceTea(land, cover) : undefined;
  const planted = !rows && beds.some((v) => v > 0);
  if (planted) land.setAttribute("bed", new T.BufferAttribute(beds, 1));
  land.computeVertexNormals();
  return { geometry: land, rows, shadeTrees, scrub, planted, basin };
}
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
// Contour planting and narrow earth paths, fading to averaged colour in the distance.
material.onBeforeCompile = (shader) => {
  fadeShadow(shader);
  ridgeFog(shader);
  shader.uniforms["hollows"] = { value: hollows };
  shader.vertexShader =
    "varying vec2 soilAt;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nsoilAt=position.xz;",
    );
  shader.fragmentShader =
    `varying vec2 soilAt; uniform sampler2D hollows;
    ` +
    shader.fragmentShader
      .replace(
        "void main() {",
        `    ${bumpGlsl}
    float clods(vec2 p){ return texture2D(hollows,p*.09).r*.03+texture2D(hollows,p.yx*.31).r*.012; }
    void main() {`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
    // Loose soil and short growth up close. The tea atlas has its own detail.
    #ifndef USE_MAP
      float close=1.-smoothstep(10.,55.,length(vViewPosition));
      if(close>0.) {
        float at=clods(soilAt);
        normal=bumped(normal,close*(clods(soilAt+dFdx(soilAt))-at),close*(clods(soilAt+dFdy(soilAt))-at));
        diffuseColor.rgb*=1.+close*(at-.021)*14.;
      }
    #endif`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
    // Keep picking aisles dark and catch light only on upward facing tea crowns.
    #ifdef USE_MAP
      float crown=smoothstep(.12,.38,diffuseColor.g)*smoothstep(.2,.95,(normal*mat3(viewMatrix)).y);
      outgoingLight*=mix(vec3(1.),vec3(1.08,.92,.88)*(.84+.51*crown),morning);
    #endif
    #include <opaque_fragment>`,
      );
};
const fields = material.clone();
fields.onBeforeCompile = (shader, renderer) => {
  material.onBeforeCompile(shader, renderer);
  shader.vertexShader =
    "attribute float bed; varying vec4 field;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n field=vec4(position,bed);",
    );
  shader.fragmentShader =
    "varying vec4 field;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
    vec2 uv=field.xz;
    float noise=fract(sin(dot(floor(uv*5.),vec2(13.71,72.19)))*2317.3);
    float line=field.x*.41+field.z*.29+field.y*.66+sin(field.z*.073)+.034*noise;
    float ridge=smoothstep(.05,.33,abs(fract(line)-.5));
    float path=smoothstep(.025,.047,abs(fract(field.z*.031-field.x*.008+sin(field.x*.04)*.17)-.5));
    float weight=field.w*(1.-smoothstep(.22,.8,fwidth(line)));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.25,.154,.063),diffuseColor.rgb*(.65+.43*ridge+.18*noise),path),weight);`,
    );
};
let tea: T.MeshStandardMaterial | undefined;
function teaSurface() {
  if (!tea) {
    tea = teaMaterial();
    tea.onBeforeCompile = material.onBeforeCompile;
  }
  return tea;
}
type TerrainProps = {
  field: ReturnType<typeof shoreField> | null;
  x: number;
  z: number;
  shrub: ReturnType<typeof useShrub>;
};
const Tile = memo(function Tile({ x, z, near, shrub, field }: TerrainProps & { near: boolean }) {
  const { geometry, rows, shadeTrees, scrub, planted, basin } = useMemo(() => tile(x, z), [x, z]);
  useLayoutEffect(() => field?.update(geometry, basin), [field, geometry, basin]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(
    () => registerLand(x, z, geometry.getAttribute("position").array),
    [x, z, geometry],
  );
  const collider = useMemo(
    () =>
      [
        geometry.getAttribute("position").array as Float32Array,
        new Uint32Array(geometry.index!.array),
      ] as [Float32Array, Uint32Array],
    [geometry],
  );
  return (
    <>
      <mesh
        name="TouringLand"
        geometry={geometry}
        material={rows ? teaSurface() : planted ? fields : material}
        receiveShadow
      />
      {!!scrub.length && (
        <MountainNatureBatch
          name="Orchard"
          rustle
          skyExposure={0.62}
          items={scrub}
          geometry={shrub.geometry}
          leafMap={shrub.map}
          distance={185}
          wind
        />
      )}
      {!!shadeTrees.length && (
        <TouringTrees kind="Pinus" items={shadeTrees} distance={115} solid={near} />
      )}
      {!!shadeTrees.length && (
        <MountainNatureBatch
          name="TeaShade"
          items={shadeTrees}
          geometry={conifer().far}
          leafMap={conifer().map}
          distance={300}
        />
      )}
      {!!rows?.length && (
        <MountainNatureBatch
          name="TeaRows"
          rustle
          skyExposure={0.6}
          items={rows}
          geometry={shrub.geometry}
          leafMap={shrub.map}
          distance={135}
          wind
        />
      )}
      {near && (
        <RigidBody type="fixed" colliders={false} userData={{ rampDeck: true }}>
          <TrimeshCollider args={collider} />
        </RigidBody>
      )}
    </>
  );
});
const tiles = Array.from(
  { length: 81 },
  (_, i) => [((i % 9) - 4) * 96, (Math.floor(i / 9) - 4) * 96] as const,
).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
export function Terrain({ x, z, shrub, field }: TerrainProps) {
  // Coming back from Bromo, this starts 400 m ahead of the driver.
  const [gradual] = useState(() => leavingPakis(useGame.getState().playerPos));
  const near = ([u, v]: (typeof tiles)[number]) => Math.abs(u) <= 96 && Math.abs(v) <= 96;
  const shown = usePaced(tiles, ([u, v]) => [x + u, z + v].join("/"), near, gradual);
  return (
    <>
      {shown.map((tile) => {
        const [u, v] = tile;
        return (
          <Tile
            key={[x + u, z + v].join("/")}
            x={x + u}
            z={z + v}
            shrub={shrub}
            field={field}
            near={near(tile)}
          />
        );
      })}
    </>
  );
}
